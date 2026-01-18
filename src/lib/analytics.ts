/**
 * Analytics hooks (placeholders). Replace with a real provider when needed.
 * No external service; safe to call anywhere.
 */

export function trackPage(path: string, _props?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return
  // Placeholder: could send to GA, Plausible, or internal log
  // eslint-disable-next-line no-console
  if (process.env.NODE_ENV === 'development') console.debug('[analytics] page', path)
}

export function trackEvent(name: string, _props?: Record<string, unknown>): void {
  if (typeof window === 'undefined') return
  // Placeholder: could send to analytics provider
  // eslint-disable-next-line no-console
  if (process.env.NODE_ENV === 'development') console.debug('[analytics] event', name, _props)
}
