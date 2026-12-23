export const NOTEBOOK_ACCEPT_HEADER = 'text/html; charset=utf-8'

/** The error a notebook preview shows when nbconvert fails */
export function getNotebookRetrievalErrorMessage(statusText: string) {
  return `Unable to retrieve. Reason: ${statusText}`
}

/** The stack used when the repository endpoint is not a deployed `repo-<x>.<stack>.sagebase.org` host */
export const DEFAULT_NBCONVERT_STACK = 'dev'

// vite-config's `getNbConvertSource` allows the same origin in the Content Security Policies; this module's tests
// fail if the two derive different stacks
const DEPLOYED_REPO_HOST_PATTERN = /^repo-[^.]+\.([^.]+)\.sagebase\.org$/i

/**
 * The Synapse stack a repository endpoint belongs to: `prod` for `https://repo-prod.prod.sagebase.org`, or
 * {@link DEFAULT_NBCONVERT_STACK} for any other host (local and mock backends).
 */
export function getStackFromRepoEndpoint(repoEndpoint: string): string {
  let hostname: string
  try {
    hostname = new URL(repoEndpoint).hostname
  } catch {
    return DEFAULT_NBCONVERT_STACK
  }
  return (
    DEPLOYED_REPO_HOST_PATTERN.exec(hostname)?.[1] ?? DEFAULT_NBCONVERT_STACK
  )
}

/** The nbconvert service of a stack, which converts the notebook at a URL to HTML */
export function getNbConvertEndpoint(stack: string): string {
  return `https://api-${stack}.synapse.org/nbconvert`
}

/** The nbconvert request that converts the notebook at `presignedUrl`, on the stack of `repoEndpoint` */
export function getNbConvertUrl(
  repoEndpoint: string,
  presignedUrl: string,
): string {
  const endpoint = getNbConvertEndpoint(getStackFromRepoEndpoint(repoEndpoint))
  return `${endpoint}?file=${encodeURIComponent(presignedUrl)}`
}
