/**
 * Delivers a Content Security Policy as HTTP response headers, for an app that renders its pages on a server. Unlike a
 * build-time `<meta>` policy (see `contentSecurityPolicyHtml.ts`), a header can allow the response's inline scripts by
 * a per-response nonce, set `frame-ancestors`, and have browsers send violation reports themselves.
 */
import {
  type ContentSecurityPolicyConfig,
  serializeContentSecurityPolicy,
} from './contentSecurityPolicy.js'

/** The name that the policy's `report-to` directive and the `Reporting-Endpoints` header share. */
export const CSP_REPORTING_GROUP = 'csp-endpoint'

/**
 * The headers for one HTML response whose inline scripts carry `nonce`, which must be unique to the response.
 *
 * - `Content-Security-Policy`: the policy, allowing `nonce`; no site may frame the page; violations are reported to the
 *   policy's report URL, by `report-to` where browsers support the Reporting API and `report-uri` elsewhere.
 * - `Reporting-Endpoints`: names the report URL for `report-to`.
 * - `Cache-Control`: no shared cache may store the response, since replaying it would reuse its nonce.
 */
export function getContentSecurityPolicyResponseHeaders(
  policy: ContentSecurityPolicyConfig,
  nonce: string,
): Record<string, string> {
  return {
    'Content-Security-Policy': [
      serializeContentSecurityPolicy(policy.allowedSources, [
        `'nonce-${nonce}'`,
      ]),
      "frame-ancestors 'none'",
      `report-to ${CSP_REPORTING_GROUP}`,
      `report-uri ${policy.reportUrl}`,
    ].join('; '),
    'Reporting-Endpoints': `${CSP_REPORTING_GROUP}="${policy.reportUrl}"`,
    'Cache-Control': 'private, no-store',
  }
}
