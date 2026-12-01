import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { claimAdminRecord, getAdminRecord } from './storage.ts';

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : FALLBACK_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, original);
}

function safeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison to keep timing constant
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getEnvAdminCredentials(): { username: string; password: string } | null {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (username && password) {
    return { username, password };
  }
  return null;
}

export async function isAdminConfigured(): Promise<boolean> {
  if (getEnvAdminCredentials()) {
    return true;
  }
  const record = await getAdminRecord();
  return Boolean(record);
}

export async function claimInitialAdmin(username: string, password: string): Promise<{ ok: true; token: string } | { ok: false; error: string; status: number }> {
  if (getEnvAdminCredentials()) {
    return { ok: false, error: 'Admin credentials are already configured via environment variables.', status: 409 };
  }
  const cleanUsername = username.trim();
  if (!cleanUsername || cleanUsername.length > 64) {
    return { ok: false, error: 'Invalid username.', status: 400 };
  }
  if (!password || password.length < 3 || password.length > 128) {
    return { ok: false, error: 'Password must be between 3 and 128 characters.', status: 400 };
  }

  const claimed = await claimAdminRecord({
    username: cleanUsername,
    passwordHash: hashPassword(password),
    claimedAt: new Date().toISOString(),
  });

  if (!claimed) {
    return { ok: false, error: 'Admin account has already been claimed.', status: 409 };
  }

  return { ok: true, token: issueAdminToken(cleanUsername) };
}

export async function authenticateAdmin(username: string, password: string): Promise<{ ok: true; token: string } | { ok: false; error: string; status: number }> {
  const cleanUsername = username.trim();
  if (!cleanUsername || !password) {
    return { ok: false, error: 'Username and password are required.', status: 400 };
  }

  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    const userMatch = safeStringEqual(cleanUsername, envCreds.username);
    const passMatch = safeStringEqual(password, envCreds.password);
    if (!userMatch || !passMatch) {
      return { ok: false, error: 'Invalid credentials.', status: 401 };
    }
    return { ok: true, token: issueAdminToken(cleanUsername) };
  }

  const record = await getAdminRecord();
  if (!record) {
    return { ok: false, error: 'Admin account is not initialized yet.', status: 409 };
  }

  const userMatch = safeStringEqual(cleanUsername, record.username);
  const passMatch = verifyPasswordHash(password, record.passwordHash);
  if (!userMatch || !passMatch) {
    return { ok: false, error: 'Invalid credentials.', status: 401 };
  }

  return { ok: true, token: issueAdminToken(cleanUsername) };
}

export function issueAdminToken(username: string): string {
  const payload = {
    sub: username,
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminToken(token: string): { valid: boolean; username?: string } {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false };
  }
  const [encodedPayload, providedSignature] = parts;
  const expectedSignature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');

  if (!safeStringEqual(providedSignature, expectedSignature)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'admin' || typeof parsed.exp !== 'number' || Date.now() > parsed.exp || !parsed.sub) {
      return { valid: false };
    }
    return { valid: true, username: parsed.sub };
  } catch {
    return { valid: false };
  }
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: missing Bearer token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verification = verifyAdminToken(token);
  if (!verification.valid) {
    res.status(401).json({ error: 'Unauthorized: invalid or expired admin session.' });
    return;
  }
  next();
}
