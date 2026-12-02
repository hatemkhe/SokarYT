import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { getOrCreateSessionSecret } from './storage.ts';

const FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Fixed single Admin credentials (can still be overridden via ADMIN_USERNAME / ADMIN_PASSWORD env vars)
const FIXED_ADMIN_USERNAME = 'Hatem';
const FIXED_ADMIN_PASSWORD_HASH =
  'scrypt:9eb9f92fb069aa831de70249ac1ebd78:b15bea229f5111ab7aa10712bed8a51148769e17b6bebb88174e9c7bb0dcc0075d2ec48f15a4bfa5d2d631f3946529ad43bcb639812d7d2e3d712f586367c0f5';

let cachedSigningSecret: string | null = null;

async function getSigningSecret(): Promise<string> {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (cachedSigningSecret) {
    return cachedSigningSecret;
  }
  try {
    cachedSigningSecret = await getOrCreateSessionSecret();
    return cachedSigningSecret;
  } catch {
    return FALLBACK_SESSION_SECRET;
  }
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

export async function authenticateAdmin(
  username: string,
  password: string
): Promise<{ ok: true; token: string } | { ok: false; error: string; status: number }> {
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
    return { ok: true, token: await issueAdminToken(cleanUsername) };
  }

  const userMatch = safeStringEqual(cleanUsername, FIXED_ADMIN_USERNAME);
  const passMatch = verifyPasswordHash(password, FIXED_ADMIN_PASSWORD_HASH);
  if (!userMatch || !passMatch) {
    return { ok: false, error: 'Invalid credentials.', status: 401 };
  }

  return { ok: true, token: await issueAdminToken(cleanUsername) };
}

export async function issueAdminToken(username: string): Promise<string> {
  const secret = await getSigningSecret();
  const payload = {
    sub: username,
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export async function verifyAdminToken(token: string): Promise<{ valid: boolean; username?: string }> {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false };
  }
  const [encodedPayload, providedSignature] = parts;
  const secret = await getSigningSecret();
  const expectedSignature = crypto
    .createHmac('sha256', secret)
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

export async function requireAdminAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: missing Bearer token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verification = await verifyAdminToken(token);
  if (!verification.valid) {
    res.status(401).json({ error: 'Unauthorized: invalid or expired admin session.' });
    return;
  }
  next();
}
