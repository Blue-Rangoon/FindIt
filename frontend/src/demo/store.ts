import { buildSeed, type DemoDB } from "./seed";

const STORAGE_KEY = "findit-demo-db-v1";

let cache: DemoDB | null = null;

export function loadDB(): DemoDB {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDB;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.reports)) {
        cache = parsed;
        return cache;
      }
    }
  } catch {
    /* corrupted storage — fall through to a fresh seed */
  }
  cache = buildSeed();
  saveDB(cache);
  return cache;
}

export function saveDB(db: DemoDB) {
  cache = db;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    /* storage full (large data-URL images) — keep in-memory copy */
  }
}

export function resetDB(): DemoDB {
  cache = buildSeed();
  saveDB(cache);
  return cache;
}

/** Monotonic demo id generator (demo only — live ids come from the backend). */
export function nextSeq(): number {
  const db = loadDB();
  db.seq += 1;
  saveDB(db);
  return db.seq;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function nowISO(): string {
  return new Date().toISOString();
}

/** Small artificial latency so loading states are visible in demo mode. */
export function delay(ms = 350): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
