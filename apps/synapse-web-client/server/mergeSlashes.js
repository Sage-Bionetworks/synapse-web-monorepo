// @ts-check
// Plain JavaScript with no imports or outer variables, so that the server loads it without a compile step and the
// client can run its source as an inline script before the app loads

/**
 * `pathname` with each run of `/` merged into one, as SynapseWebClient's Tomcat did
 * @param {string} pathname
 * @returns {string}
 */
export function mergePathSlashes(pathname) {
  return pathname.replaceAll(/\/{2,}/g, '/')
}
