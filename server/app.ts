import crypto from 'crypto';
import express, { type Express, type Request, type Response } from 'express';
import {
  authenticateAdmin,
  claimInitialAdmin,
  isAdminConfigured,
  requireAdminAuth,
  verifyAdminToken,
} from './auth.ts';
import {
  createLeakItem,
  deleteLeakItem,
  deleteStoredImage,
  extractManagedImageId,
  getLeakById,
  getLeakIndex,
  getLeakPage,
  getStoredImage,
  saveImageDataUrl,
  updateLeakItem,
} from './storage.ts';
import type { LeakItem, LeakSummary } from './types.ts';

const MAX_IMAGE_LENGTH = 1_500_000; // ~1.1MB base64 data URL cap
const sseClients = new Set<Response>();

type SseBroadcast =
  | { action: 'created'; leak: LeakSummary; version: number }
  | { action: 'updated'; leak: LeakSummary; version: number }
  | { action: 'deleted'; id: string; version: number };

function broadcastDelta(payload: SseBroadcast): void {
  const frame = `event: delta\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

function validateImageInput(
  value: unknown
): { ok: true; kind: 'none' | 'dataUrl' | 'url'; value: string | null } | { ok: false; error: string } {
  if (value === null || value === undefined || value === '') {
    return { ok: true, kind: 'none', value: null };
  }
  if (typeof value !== 'string') {
    return { ok: false, error: 'Image must be a valid string.' };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: true, kind: 'none', value: null };
  }
  if (trimmed.length > MAX_IMAGE_LENGTH) {
    return { ok: false, error: 'Image size is too large. Please choose a smaller image.' };
  }
  if (/^\/api\/images\/[a-zA-Z0-9_-]{4,64}$/.test(trimmed)) {
    return { ok: true, kind: 'url', value: trimmed };
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return { ok: true, kind: 'dataUrl', value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { ok: true, kind: 'url', value: parsed.toString() };
    }
  } catch {
    // fall through
  }
  return { ok: false, error: 'Image must be a valid http(s) URL or uploaded image file.' };
}

function sanitizeOptionalText(value: unknown, maxLength: number): string | null {
  if (value === null || value === undefined || typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,64}$/.test(id);
}

export function createApp(): Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/admin/status', async (_req: Request, res: Response) => {
    try {
      const configured = await isAdminConfigured();
      res.json({ configured });
    } catch {
      res.status(500).json({ error: 'Failed to check admin status.' });
    }
  });

  app.post('/api/admin/claim', async (req: Request, res: Response) => {
    const { username, password } = (req.body ?? {}) as { username?: unknown; password?: unknown };
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password must be strings.' });
      return;
    }
    const result = await claimInitialAdmin(username, password);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, username: username.trim() });
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const { username, password } = (req.body ?? {}) as { username?: unknown; password?: unknown };
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password must be strings.' });
      return;
    }
    const result = await authenticateAdmin(username, password);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, username: username.trim() });
  });

  app.get('/api/admin/verify', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.json({ authenticated: false });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const verified = verifyAdminToken(token);
    res.json({ authenticated: verified.valid, username: verified.username ?? null });
  });

  // Immutable cached image serving endpoint so list payloads stay tiny
  app.get('/api/images/:imageId', async (req: Request, res: Response) => {
    const { imageId } = req.params;
    if (!isValidId(imageId)) {
      res.status(400).send('Invalid image identifier.');
      return;
    }
    try {
      const stored = await getStoredImage(imageId);
      if (!stored) {
        res.status(404).send('Image not found.');
        return;
      }
      const buffer = Buffer.from(stored.dataBase64, 'base64');
      res.setHeader('Content-Type', stored.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(buffer);
    } catch {
      res.status(500).send('Failed to load image.');
    }
  });

  // Tiny version endpoint cached briefly at CDN edge to absorb high traffic
  app.get('/api/leaks/version', async (_req: Request, res: Response) => {
    try {
      const index = await getLeakIndex();
      res.setHeader('Cache-Control', 'public, s-maxage=4, stale-while-revalidate=4');
      res.json({ version: index.version, total: index.items.length });
    } catch {
      res.status(500).json({ error: 'Failed to check archive version.' });
    }
  });

  // Real-time lightweight delta SSE stream
  app.get('/api/leaks/stream', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);

    try {
      const index = await getLeakIndex();
      res.write(`event: hello\ndata: ${JSON.stringify({ version: index.version })}\n\n`);
    } catch {
      // ignore initial write error
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  // Paginated leaks listing (lightweight summaries without base64 images)
  app.get('/api/leaks', async (req: Request, res: Response) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 12;
    try {
      const result = await getLeakPage(page, limit);
      res.setHeader('Cache-Control', 'public, s-maxage=4, stale-while-revalidate=6');
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to load leaks.' });
    }
  });

  app.get('/api/leaks/:id', async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid leak identifier.' });
      return;
    }
    try {
      const leak = await getLeakById(id);
      if (!leak) {
        res.status(404).json({ error: 'Leak not found.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({ leak });
    } catch {
      res.status(500).json({ error: 'Failed to load leak details.' });
    }
  });

  app.post('/api/leaks', requireAdminAuth, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      name?: unknown;
      description?: unknown;
      imageUrl?: unknown;
      scheduledTime?: unknown;
      eventType?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 160) {
      res.status(400).json({ error: 'Item name is required (max 160 characters).' });
      return;
    }

    const imageCheck = validateImageInput(body.imageUrl);
    if (!imageCheck.ok) {
      res.status(400).json({ error: imageCheck.error });
      return;
    }

    try {
      let storedImageUrl = imageCheck.value;
      if (imageCheck.kind === 'dataUrl' && imageCheck.value) {
        storedImageUrl = await saveImageDataUrl(imageCheck.value);
      }

      const now = new Date().toISOString();
      const newLeak: LeakItem = {
        id: crypto.randomBytes(6).toString('base64url'),
        name,
        description: sanitizeOptionalText(body.description, 4000),
        imageUrl: storedImageUrl,
        scheduledTime: sanitizeOptionalText(body.scheduledTime, 120),
        eventType: sanitizeOptionalText(body.eventType, 80),
        createdAt: now,
        updatedAt: now,
      };

      const { leak, summary, version } = await createLeakItem(newLeak);
      broadcastDelta({ action: 'created', leak: summary, version });
      res.status(201).json({ leak, summary, version });
    } catch {
      res.status(500).json({ error: 'Failed to create leak item.' });
    }
  });

  app.put('/api/leaks/:id', requireAdminAuth, async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid leak identifier.' });
      return;
    }

    const body = (req.body ?? {}) as {
      name?: unknown;
      description?: unknown;
      imageUrl?: unknown;
      scheduledTime?: unknown;
      eventType?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 160) {
      res.status(400).json({ error: 'Item name is required (max 160 characters).' });
      return;
    }

    const imageCheck = validateImageInput(body.imageUrl);
    if (!imageCheck.ok) {
      res.status(400).json({ error: imageCheck.error });
      return;
    }

    try {
      let imageIdToDelete: string | null = null;

      const updatedResult = await updateLeakItem(id, async (existing) => {
        let nextImageUrl = imageCheck.value;
        if (imageCheck.kind === 'dataUrl' && imageCheck.value) {
          nextImageUrl = await saveImageDataUrl(imageCheck.value);
        }

        const oldManagedId = extractManagedImageId(existing.imageUrl);
        const newManagedId = extractManagedImageId(nextImageUrl);
        if (oldManagedId && oldManagedId !== newManagedId) {
          imageIdToDelete = oldManagedId;
        }

        return {
          ...existing,
          name,
          description: sanitizeOptionalText(body.description, 4000),
          imageUrl: nextImageUrl,
          scheduledTime: sanitizeOptionalText(body.scheduledTime, 120),
          eventType: sanitizeOptionalText(body.eventType, 80),
          updatedAt: new Date().toISOString(),
        };
      });

      if (!updatedResult) {
        res.status(404).json({ error: 'Leak not found.' });
        return;
      }

      if (imageIdToDelete) {
        await deleteStoredImage(imageIdToDelete);
      }

      broadcastDelta({
        action: 'updated',
        leak: updatedResult.summary,
        version: updatedResult.version,
      });
      res.json({
        leak: updatedResult.leak,
        summary: updatedResult.summary,
        version: updatedResult.version,
      });
    } catch {
      res.status(500).json({ error: 'Failed to update leak item.' });
    }
  });

  app.delete('/api/leaks/:id', requireAdminAuth, async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Invalid leak identifier.' });
      return;
    }

    try {
      const { deleted, version, oldImageId } = await deleteLeakItem(id);
      if (!deleted) {
        res.status(404).json({ error: 'Leak not found.' });
        return;
      }

      if (oldImageId) {
        await deleteStoredImage(oldImageId);
      }

      broadcastDelta({ action: 'deleted', id, version });
      res.json({ ok: true, version });
    } catch {
      res.status(500).json({ error: 'Failed to delete leak item.' });
    }
  });

  return app;
}
