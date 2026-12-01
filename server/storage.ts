import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AdminRecord, LeakIndex, LeakItem, LeakSummary, StoredImage } from './types.ts';

const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';

const KV_INDEX_KEY = 'sokaryt:index:v2';
const KV_ADMIN_KEY = 'sokaryt:admin:v2';
const KV_LEGACY_STATE_KEY = 'sokaryt:state:v1';
const kvLeakKey = (id: string) => `sokaryt:leak:${id}`;
const kvImageKey = (id: string) => `sokaryt:img:${id}`;

const EXCERPT_MAX_LEN = 220;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

let writeQueue: Promise<unknown> = Promise.resolve();

function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function useKV(): boolean {
  return Boolean(KV_URL && KV_TOKEN);
}

function getStorageBaseDir(): string {
  if (process.env.VERCEL) {
    return path.join('/tmp', 'sokaryt-store');
  }
  return path.resolve(process.cwd(), 'data');
}

function resolveSafePath(subDir: string, fileName: string): string {
  const baseDir = path.resolve(getStorageBaseDir(), subDir);
  const resolved = path.resolve(baseDir, fileName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Unsafe storage path rejected.');
  }
  return resolved;
}

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function atomicWriteJson(filePath: string, data: unknown): void {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonSafe<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return raw.trim() ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function kvGetJson<T>(key: string): Promise<T | null> {
  const res = await fetch(`${KV_URL.replace(/\/$/, '')}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${KV_TOKEN}` },
  });
  if (!res.ok) {
    throw new Error(`KV GET failed with status ${res.status}`);
  }
  const body = (await res.json()) as { result?: string | null };
  if (!body.result) return null;
  return JSON.parse(body.result) as T;
}

async function kvSetJson(key: string, value: unknown): Promise<void> {
  const res = await fetch(`${KV_URL.replace(/\/$/, '')}/set/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KV_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(JSON.stringify(value)),
  });
  if (!res.ok) {
    throw new Error(`KV SET failed with status ${res.status}`);
  }
}

async function kvDeleteKey(key: string): Promise<void> {
  const res = await fetch(`${KV_URL.replace(/\/$/, '')}/del/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KV_TOKEN}` },
  });
  if (!res.ok) {
    throw new Error(`KV DEL failed with status ${res.status}`);
  }
}

export function toLeakSummary(item: LeakItem): LeakSummary {
  const desc = item.description;
  const hasFullDescription = Boolean(desc && desc.length > EXCERPT_MAX_LEN);
  const excerpt = desc
    ? desc.length > EXCERPT_MAX_LEN
      ? `${desc.slice(0, EXCERPT_MAX_LEN).trimEnd()}…`
      : desc
    : null;

  return {
    id: item.id,
    name: item.name,
    excerpt,
    hasFullDescription,
    imageUrl: item.imageUrl,
    scheduledTime: item.scheduledTime,
    eventType: item.eventType,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function extractManagedImageId(imageUrl: string | null): string | null {
  if (!imageUrl) return null;
  const match = imageUrl.match(/^\/api\/images\/([a-zA-Z0-9_-]{4,64})$/);
  return match ? match[1] : null;
}

export async function saveImageDataUrl(dataUrl: string): Promise<string> {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Invalid image data URL.');
  }
  const mimeType = match[1].toLowerCase() as StoredImage['mimeType'];
  const dataBase64 = match[2];
  const imageId = crypto.randomBytes(8).toString('base64url');
  const payload: StoredImage = { mimeType, dataBase64 };

  if (useKV()) {
    await kvSetJson(kvImageKey(imageId), payload);
  } else {
    const filePath = resolveSafePath('images', `${imageId}.json`);
    atomicWriteJson(filePath, payload);
  }

  return `/api/images/${imageId}`;
}

export async function getStoredImage(imageId: string): Promise<StoredImage | null> {
  if (!SAFE_ID_REGEX.test(imageId)) return null;
  if (useKV()) {
    return kvGetJson<StoredImage>(kvImageKey(imageId));
  }
  const filePath = resolveSafePath('images', `${imageId}.json`);
  return readJsonSafe<StoredImage>(filePath);
}

export async function deleteStoredImage(imageId: string): Promise<void> {
  if (!SAFE_ID_REGEX.test(imageId)) return;
  try {
    if (useKV()) {
      await kvDeleteKey(kvImageKey(imageId));
    } else {
      const filePath = resolveSafePath('images', `${imageId}.json`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  } catch {
    // Best-effort cleanup
  }
}

async function migrateLegacyIfNeeded(): Promise<{ index: LeakIndex; admin: AdminRecord | null }> {
  interface LegacyState {
    leaks?: LeakItem[];
    admin?: AdminRecord | null;
  }

  let legacy: LegacyState | null = null;
  if (useKV()) {
    legacy = await kvGetJson<LegacyState>(KV_LEGACY_STATE_KEY);
  } else {
    const legacyPath = path.resolve(getStorageBaseDir(), 'sokaryt-db.json');
    legacy = readJsonSafe<LegacyState>(legacyPath);
  }

  if (!legacy) {
    return { index: { version: 1, items: [] }, admin: null };
  }

  const migratedSummaries: LeakSummary[] = [];
  const legacyLeaks = Array.isArray(legacy.leaks) ? legacy.leaks : [];
  for (const item of legacyLeaks) {
    if (!item || !SAFE_ID_REGEX.test(item.id)) continue;
    let finalImageUrl = item.imageUrl ?? null;
    if (finalImageUrl && finalImageUrl.startsWith('data:image/')) {
      try {
        finalImageUrl = await saveImageDataUrl(finalImageUrl);
      } catch {
        finalImageUrl = null;
      }
    }
    const cleanItem: LeakItem = { ...item, imageUrl: finalImageUrl };
    if (useKV()) {
      await kvSetJson(kvLeakKey(cleanItem.id), cleanItem);
    } else {
      atomicWriteJson(resolveSafePath('leaks', `${cleanItem.id}.json`), cleanItem);
    }
    migratedSummaries.push(toLeakSummary(cleanItem));
  }

  const index: LeakIndex = {
    version: Math.max(1, migratedSummaries.length + 1),
    items: migratedSummaries,
  };

  if (useKV()) {
    await kvSetJson(KV_INDEX_KEY, index);
    if (legacy.admin) {
      await kvSetJson(KV_ADMIN_KEY, legacy.admin);
    }
  } else {
    atomicWriteJson(resolveSafePath('.', 'index-v2.json'), index);
    if (legacy.admin) {
      atomicWriteJson(resolveSafePath('.', 'admin-v2.json'), legacy.admin);
    }
  }

  return { index, admin: legacy.admin ?? null };
}

export async function getLeakIndex(): Promise<LeakIndex> {
  if (useKV()) {
    const existing = await kvGetJson<LeakIndex>(KV_INDEX_KEY);
    if (existing && Array.isArray(existing.items)) {
      return existing;
    }
    const migrated = await migrateLegacyIfNeeded();
    return migrated.index;
  }

  const indexPath = resolveSafePath('.', 'index-v2.json');
  const existing = readJsonSafe<LeakIndex>(indexPath);
  if (existing && Array.isArray(existing.items)) {
    return existing;
  }
  const migrated = await migrateLegacyIfNeeded();
  return migrated.index;
}

async function saveLeakIndex(index: LeakIndex): Promise<void> {
  if (useKV()) {
    await kvSetJson(KV_INDEX_KEY, index);
  } else {
    atomicWriteJson(resolveSafePath('.', 'index-v2.json'), index);
  }
}

export async function getLeakPage(page: number, limit: number): Promise<{
  leaks: LeakSummary[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  version: number;
}> {
  const index = await getLeakIndex();
  const safeLimit = Math.min(Math.max(limit, 1), 48);
  const safePage = Math.max(page, 1);
  const start = (safePage - 1) * safeLimit;
  const sliced = index.items.slice(start, start + safeLimit);
  return {
    leaks: sliced,
    total: index.items.length,
    page: safePage,
    limit: safeLimit,
    hasMore: start + sliced.length < index.items.length,
    version: index.version,
  };
}

export async function getLeakById(id: string): Promise<LeakItem | null> {
  if (!SAFE_ID_REGEX.test(id)) return null;
  if (useKV()) {
    const item = await kvGetJson<LeakItem>(kvLeakKey(id));
    if (item) return item;
    // Trigger migration check if index doesn't exist yet
    const idx = await getLeakIndex();
    if (idx.items.some((s) => s.id === id)) {
      return kvGetJson<LeakItem>(kvLeakKey(id));
    }
    return null;
  }

  const leakPath = resolveSafePath('leaks', `${id}.json`);
  const item = readJsonSafe<LeakItem>(leakPath);
  if (item) return item;
  const idx = await getLeakIndex();
  if (idx.items.some((s) => s.id === id)) {
    return readJsonSafe<LeakItem>(leakPath);
  }
  return null;
}

export async function createLeakItem(item: LeakItem): Promise<{ leak: LeakItem; summary: LeakSummary; version: number }> {
  return runSerialized(async () => {
    const index = await getLeakIndex();
    if (useKV()) {
      await kvSetJson(kvLeakKey(item.id), item);
    } else {
      atomicWriteJson(resolveSafePath('leaks', `${item.id}.json`), item);
    }

    const summary = toLeakSummary(item);
    index.items.unshift(summary);
    index.version = Date.now();
    await saveLeakIndex(index);

    return { leak: item, summary, version: index.version };
  });
}

export async function updateLeakItem(
  id: string,
  updater: (existing: LeakItem) => Promise<LeakItem>
): Promise<{ leak: LeakItem; summary: LeakSummary; version: number } | null> {
  if (!SAFE_ID_REGEX.test(id)) return null;
  return runSerialized(async () => {
    const existing = await getLeakById(id);
    if (!existing) return null;

    const updated = await updater(existing);
    if (useKV()) {
      await kvSetJson(kvLeakKey(id), updated);
    } else {
      atomicWriteJson(resolveSafePath('leaks', `${id}.json`), updated);
    }

    const index = await getLeakIndex();
    const summary = toLeakSummary(updated);
    const idxPos = index.items.findIndex((entry) => entry.id === id);
    if (idxPos !== -1) {
      index.items[idxPos] = summary;
    } else {
      index.items.unshift(summary);
    }
    index.version = Date.now();
    await saveLeakIndex(index);

    return { leak: updated, summary, version: index.version };
  });
}

export async function deleteLeakItem(id: string): Promise<{ deleted: boolean; version: number; oldImageId: string | null }> {
  if (!SAFE_ID_REGEX.test(id)) return { deleted: false, version: 0, oldImageId: null };
  return runSerialized(async () => {
    const existing = await getLeakById(id);
    const index = await getLeakIndex();
    const idxPos = index.items.findIndex((entry) => entry.id === id);

    if (!existing && idxPos === -1) {
      return { deleted: false, version: index.version, oldImageId: null };
    }

    const oldImageId = extractManagedImageId(existing?.imageUrl ?? index.items[idxPos]?.imageUrl ?? null);

    if (useKV()) {
      await kvDeleteKey(kvLeakKey(id));
    } else {
      const leakPath = resolveSafePath('leaks', `${id}.json`);
      if (fs.existsSync(leakPath)) {
        fs.unlinkSync(leakPath);
      }
    }

    if (idxPos !== -1) {
      index.items.splice(idxPos, 1);
    }
    index.version = Date.now();
    await saveLeakIndex(index);

    return { deleted: true, version: index.version, oldImageId };
  });
}

export async function getAdminRecord(): Promise<AdminRecord | null> {
  if (useKV()) {
    const record = await kvGetJson<AdminRecord>(KV_ADMIN_KEY);
    if (record) return record;
    const migrated = await migrateLegacyIfNeeded();
    return migrated.admin;
  }
  const adminPath = resolveSafePath('.', 'admin-v2.json');
  const record = readJsonSafe<AdminRecord>(adminPath);
  if (record) return record;
  const migrated = await migrateLegacyIfNeeded();
  return migrated.admin;
}

export async function claimAdminRecord(record: AdminRecord): Promise<boolean> {
  return runSerialized(async () => {
    const existing = await getAdminRecord();
    if (existing) {
      return false;
    }
    if (useKV()) {
      await kvSetJson(KV_ADMIN_KEY, record);
    } else {
      atomicWriteJson(resolveSafePath('.', 'admin-v2.json'), record);
    }
    return true;
  });
}
