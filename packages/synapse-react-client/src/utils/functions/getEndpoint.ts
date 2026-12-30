import {
  SYNAPSE_BACKEND_DEV_URL,
  SYNAPSE_BACKEND_PRODUCTION_URL,
  SYNAPSE_BACKEND_STAGING_URL,
  SYNAPSE_BACKEND_TST_URL,
} from '../SynapseConstants'

export enum BackendDestinationEnum {
  REPO_ENDPOINT,
  PORTAL_ENDPOINT,
}

// Encodes the portal and repo service destinations
export type EndpointObject = {
  REPO: string
  PORTAL: string
}

declare global {
  /** The Synapse stack an app calls, if not production. Set by the app before any synapse-react-client code runs. */
  var SRC_OVERRIDE_ENDPOINT_CONFIG: EndpointObject | undefined
}

export const KNOWN_SYNAPSE_ORG_URLS = [
  'www.synapse.org',
  'staging.synapse.org',
  'tst.synapse.org',
  'dev.synapse.org',
  '127.0.0.1',
]

export const getSynapsePortalEndpoint = (hostname: string): string => {
  return KNOWN_SYNAPSE_ORG_URLS.includes(hostname.toLowerCase())
    ? '/'
    : 'https://www.synapse.org/'
}
function getDefaultSynapsePortal(): string {
  if (typeof window === 'undefined') return getSynapsePortalEndpoint('')
  return getSynapsePortalEndpoint(window.location.hostname)
}

export const PRODUCTION_ENDPOINT_CONFIG: EndpointObject = {
  REPO: SYNAPSE_BACKEND_PRODUCTION_URL,
  // Computed lazily via a getter so this object can be imported in Node.js (SSR/pre-render)
  // without crashing on the `window.location.hostname` access.
  get PORTAL() {
    return getDefaultSynapsePortal()
  },
}

let resolveEndpointConfig: (() => EndpointObject | undefined) | undefined

/**
 * Has {@link getEndpoint} ask `resolve` for the stack before it reads `SRC_OVERRIDE_ENDPOINT_CONFIG`, for a server that
 * serves several stacks at once and so can't name one in a global: `resolve` answers with the stack of the request
 * being handled, or undefined to fall back to the global. Pass undefined to remove the resolver.
 */
export function setEndpointConfigResolver(
  resolve: (() => EndpointObject | undefined) | undefined,
): void {
  resolveEndpointConfig = resolve
}

// Given an endpoint will return the specific stack object: the resolver's, else the app's override, else production
export const getEndpoint = (endpoint: BackendDestinationEnum): string => {
  const endpoint_config =
    resolveEndpointConfig?.() ??
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG ??
    PRODUCTION_ENDPOINT_CONFIG
  const { PORTAL, REPO } = endpoint_config
  if (!PORTAL || !REPO) {
    throw new Error('Error failed to specify endpoints, cannot make call')
  }
  if (endpoint === BackendDestinationEnum.PORTAL_ENDPOINT) {
    return PORTAL
  }
  return REPO
}

/**
 * The portal endpoint as an absolute URL, for links that leave the page, such as the ones Synapse puts in emails. The
 * portal endpoint is the current origin's root (`/`) on synapse.org hosts.
 */
export function getAbsolutePortalEndpoint(): string {
  return new URL(
    getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
    globalThis.location?.origin,
  ).href
}

export type SynapseStack =
  | 'production'
  | 'staging'
  | 'tst'
  | 'development'
  | 'mock'
  | 'local'

export const MOCK_REPO_ORIGIN =
  'https://mock-repo.sagebase.org' satisfies string
export const MOCK_PORTAL_ORIGIN =
  'https://mock-portal.sagebase.org/' satisfies string

export const STACK_MAP: Record<SynapseStack, EndpointObject> = {
  production: {
    REPO: SYNAPSE_BACKEND_PRODUCTION_URL,
    PORTAL: 'https://www.synapse.org/',
  },
  staging: {
    REPO: SYNAPSE_BACKEND_STAGING_URL,
    PORTAL: 'https://staging.synapse.org/',
  },
  tst: {
    REPO: SYNAPSE_BACKEND_TST_URL,
    PORTAL: 'https://tst.synapse.org/',
  },
  development: {
    REPO: SYNAPSE_BACKEND_DEV_URL,
    PORTAL: 'https://dev.synapse.org/',
  },
  mock: {
    REPO: MOCK_REPO_ORIGIN,
    PORTAL: MOCK_PORTAL_ORIGIN,
  },
  local: {
    REPO: 'http://localhost:8080/services-repository-develop-SNAPSHOT',
    PORTAL: 'http://localhost:8888/',
  },
}
