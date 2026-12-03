export const ADMIN_CACHE_TTL_MS = 60_000; // 1 minute

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const cacheStore = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

/**
 * Returns cached data if it exists and is younger than ttlMs, otherwise null.
 */
export function getCachedData<T>(
  key: string,
  ttlMs: number = ADMIN_CACHE_TTL_MS
): T | null {
  const entry = cacheStore.get(key);
  if (!entry) return null;

  if (Date.now() - entry.timestamp >= ttlMs) {
    cacheStore.delete(key);
    return null;
  }

  return entry.data as T;
}

/**
 * Stores data in the client-side cache with the current timestamp.
 */
export function setCachedData<T>(key: string, data: T): void {
  cacheStore.set(key, {
    data,
    timestamp: Date.now(),
  });
}

/**
 * Invalidates all cache entries matching a key prefix (or all entries if omitted).
 */
export function invalidateAdminCache(prefix?: string): void {
  if (!prefix) {
    cacheStore.clear();
    return;
  }

  for (const key of cacheStore.keys()) {
    if (key === prefix || key.startsWith(`${prefix}:`) || key.startsWith(`${prefix}?`)) {
      cacheStore.delete(key);
    }
  }
}

/**
 * Fetches data using a 1-minute in-memory cache.
 * Pass `force: true` (e.g. from a Refresh button) to bypass the cache.
 */
export async function fetchWithAdminCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { force?: boolean; ttlMs?: number }
): Promise<T> {
  const force = options?.force ?? false;
  const ttlMs = options?.ttlMs ?? ADMIN_CACHE_TTL_MS;

  if (!force) {
    const cached = getCachedData<T>(key, ttlMs);
    if (cached !== null) {
      return cached;
    }

    const existingPromise = inFlightRequests.get(key);
    if (existingPromise) {
      return existingPromise as Promise<T>;
    }
  }

  const request = fetcher()
    .then((result) => {
      setCachedData(key, result);
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, request);
  return request;
}
