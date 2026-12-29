/**
 * Reads a BooleanResult service's answer out of whichever shape it arrives in. The generated client
 * types these endpoints as a bare `boolean` because that is what the OpenAPI spec declares, but
 * neither the declared type nor the runtime value can be trusted directly: the deployed service
 * answers with a `{ result }` wrapper, and the client falls back to handing back the raw response
 * text whenever the content type isn't JSON. Every shape is therefore compared explicitly -- a
 * truthiness check would read both the object `{ result: false }` and the string `"false"` as `true`.
 *
 * The spec is what is wrong here, not the endpoints: it declares a bare `boolean` for every
 * BooleanResult-returning service (`GET /dataAccessRequest/{requestId}/signature/precheck`,
 * `GET /entity/{id}/access` and `GET /evaluation/{evalId}/access` among them), so the generated
 * types misdescribe all of them. Tracked by PLFM-10007 -- delete this shim and read the generated
 * type directly once the spec is corrected.
 */
export function parseBooleanResult(response: unknown): boolean {
  const answer =
    typeof response === 'object' && response !== null && 'result' in response
      ? (response as { result: unknown }).result
      : response
  return answer === true || answer === 'true'
}
