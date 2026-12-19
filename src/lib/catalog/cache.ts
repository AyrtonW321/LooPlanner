/**
 * Tiny localStorage cache with TTL.
 * Used to avoid re-downloading the UW catalog (terms, subjects, courses) on
 * every session. Fails silently on quota/serialization errors so it can never
 * break a page — a miss just falls back to the network.
 */

const PREFIX = "uwcp:"

type Entry<T> = { t: number; v: T }

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null
  } catch {
    return null
  }
}

export function cacheGet<T>(
  key: string,
  maxAgeMs: number,
  storage: StorageLike | null = defaultStorage(),
): T | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(PREFIX + key)
    if (!raw) return null
    const entry = JSON.parse(raw) as Entry<T>
    if (Date.now() - entry.t > maxAgeMs) {
      storage.removeItem(PREFIX + key)
      return null
    }
    return entry.v
  } catch {
    return null
  }
}

/**
 * Pick the oldest cached `uwcp:` keys to evict when storage is full.
 * Always leaves at least one other entry intact when multiple entries exist
 * so a single large write never wipes the entire cache namespace.
 */
export function selectOldestCacheKeys(
  entries: { key: string; timestamp: number }[],
  excludeKey: string,
): string[] {
  const candidates = entries
    .filter((e) => e.key.startsWith(PREFIX) && e.key !== excludeKey)
    .sort((a, b) => a.timestamp - b.timestamp)
  if (candidates.length === 0) return []
  // Evict oldest quarter (at least 1, never all when > 1 candidate exists).
  const dropCount =
    candidates.length === 1
      ? 1
      : Math.min(candidates.length - 1, Math.max(1, Math.ceil(candidates.length / 4)))
  return candidates.slice(0, dropCount).map((e) => e.key)
}

function listNamespaceEntries(storage: StorageLike): { key: string; timestamp: number }[] {
  const entries: { key: string; timestamp: number }[] = []
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (!k?.startsWith(PREFIX)) continue
    let timestamp = -Infinity
    try {
      const raw = storage.getItem(k)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Entry<unknown>>
        if (typeof parsed.t === "number" && Number.isFinite(parsed.t)) timestamp = parsed.t
      }
    } catch {
      // Unparseable entries get -Infinity so they are evicted first.
    }
    entries.push({ key: k, timestamp })
  }
  return entries
}

export function cacheSet<T>(
  key: string,
  value: T,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return
  const fullKey = PREFIX + key
  const payload = JSON.stringify({ t: Date.now(), v: value })
  try {
    storage.setItem(fullKey, payload)
  } catch {
    // Quota exceeded: remove the oldest entries first and retry the write once.
    try {
      const toEvict = selectOldestCacheKeys(listNamespaceEntries(storage), fullKey)
      if (toEvict.length === 0) return
      for (const oldKey of toEvict) storage.removeItem(oldKey)
      storage.setItem(fullKey, payload)
    } catch {
      // Still doesn't fit or storage unavailable — give up quietly without wiping the rest.
    }
  }
}

export const DAY = 24 * 60 * 60 * 1000
export const WEEK = 7 * DAY
