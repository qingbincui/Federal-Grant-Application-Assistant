/**
 * In-memory cache for API responses. TTL 10 minutes, keyed by
 * query + filters + cursor for /api/search.
 */

const TTL_MS = 10 * 60 * 1000

type Entry<T> = { value: T; expires: number }

const map = new Map<string, Entry<unknown>>()

function key(parts: Record<string, unknown>): string {
  return JSON.stringify(parts)
}

export function get<T>(k: string): T | undefined {
  const ent = map.get(k) as Entry<T> | undefined
  if (!ent) return undefined
  if (Date.now() > ent.expires) {
    map.delete(k)
    return undefined
  }
  return ent.value
}

export function set<T>(k: string, value: T): void {
  map.set(k, { value, expires: Date.now() + TTL_MS })
}

export function cacheKeySearch(query: string, filters: object, cursor?: string): string {
  return key({ type: 'search', query, filters, cursor })
}
