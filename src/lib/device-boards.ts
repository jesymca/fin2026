import type { BoardTheme } from './types';

export interface DeviceBoardEntry {
  slug: string;
  title: string;
  theme: BoardTheme;
  createdAt: number;
}

const STORAGE_KEY = 'fin2026_device_boards';
const MAX_SAVED_BOARDS = 10;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

export function extractSlugFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  let pathPart = trimmed;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      pathPart = new URL(trimmed).pathname;
    } else if (
      !trimmed.startsWith('/') &&
      trimmed.includes('.') &&
      trimmed.includes('/')
    ) {
      pathPart = new URL(`https://${trimmed}`).pathname;
    }
  } catch {
    pathPart = trimmed;
  }

  const cleaned = pathPart.replace(/^\/+/, '');
  const segments = cleaned.split(/[/?#]/).filter(Boolean);
  if (segments.length === 0) return '';
  if (segments[0].toLowerCase() === 'm' && segments[1]) {
    return segments[1].trim().toLowerCase();
  }
  return segments[0].trim().toLowerCase();
}

function isValidEntry(value: unknown): value is DeviceBoardEntry {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.slug === 'string' &&
    candidate.slug.trim().length >= 3 &&
    typeof candidate.title === 'string' &&
    typeof candidate.theme === 'string' &&
    typeof candidate.createdAt === 'number' &&
    Number.isFinite(candidate.createdAt)
  );
}

export function subscribeDeviceBoards(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(callback);
    };
  }

  function handleStorage(event: StorageEvent) {
    if (event.key === null || event.key === STORAGE_KEY) {
      callback();
    }
  }

  window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', handleStorage);
  };
}

export function getDeviceBoardsRawSnapshot(): string {
  if (typeof window === 'undefined') {
    return '[]';
  }
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '[]';
  } catch {
    return '[]';
  }
}

export function parseDeviceBoardsSnapshot(raw: string): DeviceBoardEntry[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidEntry)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_SAVED_BOARDS);
  } catch {
    return [];
  }
}

export function getDeviceBoards(): DeviceBoardEntry[] {
  return parseDeviceBoardsSnapshot(getDeviceBoardsRawSnapshot());
}

export function saveDeviceBoard(entry: DeviceBoardEntry): DeviceBoardEntry[] {
  if (typeof window === 'undefined') {
    return [];
  }

  const cleanSlug = entry.slug.trim().toLowerCase();
  if (!cleanSlug) {
    return getDeviceBoards();
  }

  const normalized: DeviceBoardEntry = {
    slug: cleanSlug,
    title: entry.title.trim() || 'Mi mural',
    theme: entry.theme,
    createdAt: Number.isFinite(entry.createdAt) ? entry.createdAt : Date.now(),
  };

  const current = getDeviceBoards().filter((item) => item.slug !== cleanSlug);
  const next = [normalized, ...current].slice(0, MAX_SAVED_BOARDS);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    notifyListeners();
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }

  return next;
}
