/** GWT's WebConstants.CACHE_CONTROL_VALUE_NO_CACHE: never stored by browsers or shared caches */
export const NO_CACHE_CONTROL = 'private, no-store, no-cache, must-revalidate'

/** Content type of every plain-text answer */
export const TEXT_PLAIN_CONTENT_TYPE = 'text/plain; charset=utf-8'

/** HSTS (max-age=31536000; includeSubDomains; preload), X-Frame-Options DENY, X-Content-Type-Options nosniff */
export function setSecurityHeaders(headers: Headers): void {
  headers.set(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains; preload',
  )
  headers.set('X-Frame-Options', 'DENY')
  headers.set('X-Content-Type-Options', 'nosniff')
}

/** Keeps the response out of every cache, HTTP/1.1 and HTTP/1.0 alike, as GWT's servlets did */
export function setNoCacheHeaders(headers: Headers): void {
  headers.set('Cache-Control', NO_CACHE_CONTROL)
  headers.set('Pragma', 'no-cache')
  headers.set('Expires', new Date(0).toUTCString())
}
