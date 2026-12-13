// version-traceId-parentId-flags, https://www.w3.org/TR/trace-context/#traceparent-header
const TRACEPARENT = /^[0-9a-f]{2}-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$/
const INVALID_TRACE_ID = '0'.repeat(32)

/** The W3C trace ID, 32 hex digits, of a `traceparent`, or undefined when it isn't valid. */
export function getTraceId(traceparent: string | undefined) {
  const traceId = traceparent?.match(TRACEPARENT)?.[1]
  return traceId === INVALID_TRACE_ID ? undefined : traceId
}

/** A W3C trace ID in AWS X-Ray's form, `1-<first 8 hex>-<remaining 24 hex>`. */
export function toXRayTraceId(traceId: string) {
  return `1-${traceId.slice(0, 8)}-${traceId.slice(8)}`
}

/**
 * The https URL of a trace's view: `traceUrlTemplate` with each `{traceId}` replaced by the W3C
 * trace ID of `traceparent` and each `{xrayTraceId}` by the same ID in X-Ray's form. Undefined when
 * there is no template, the traceparent isn't valid, or the URL isn't https.
 */
export function getTraceUrl(
  traceUrlTemplate: string | undefined,
  traceparent: string | undefined,
) {
  const traceId = getTraceId(traceparent)
  if (!traceUrlTemplate || !traceId) {
    return undefined
  }
  const url = traceUrlTemplate
    .replaceAll('{traceId}', traceId)
    .replaceAll('{xrayTraceId}', toXRayTraceId(traceId))
  // The template is registry data rendered as a link, so only an https URL is linked.
  return url.startsWith('https://') ? url : undefined
}
