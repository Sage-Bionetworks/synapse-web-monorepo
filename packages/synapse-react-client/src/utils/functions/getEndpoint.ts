import {
  SYNAPSE_BACKEND_DEV_URL,
  SYNAPSE_BACKEND_PRODUCTION_URL,
  SYNAPSE_BACKEND_STAGING_URL,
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

export const KNOWN_SYNAPSE_ORG_URLS = [
  'www.synapse.org',
  'staging.synapse.org',
  'tst.synapse.org',
  'dev.synapse.org',
  '127.0.0.1',
]

const PREVIEW_HOST_PATTERN =
  /^(?:accounts-)?([a-z][a-z0-9]{2,15})\.previews\.dev\.synapse\.org$/

/**
 * Synapse previews serve the web client at `<id>.previews.dev.synapse.org` and the sign-in app at
 * `accounts-<id>.previews.dev.synapse.org`, each with the REST API on its own origin.
 * @returns the id of the preview the host name belongs to, or undefined if it is not a preview host
 */
export const getPreviewId = (hostname: string): string | undefined =>
  PREVIEW_HOST_PATTERN.exec(hostname.toLowerCase())?.[1]

export const getPreviewAccountsOrigin = (previewId: string): string =>
  `https://accounts-${previewId}.previews.dev.synapse.org`

export const getSynapsePortalEndpoint = (hostname: string): string => {
  const previewId = getPreviewId(hostname)
  if (previewId) {
    return `https://${previewId}.previews.dev.synapse.org/`
  }
  return KNOWN_SYNAPSE_ORG_URLS.includes(hostname.toLowerCase())
    ? '/'
    : 'https://www.synapse.org/'
}

export const getSynapseRepoEndpoint = (hostname: string): string =>
  getPreviewId(hostname)
    ? `https://${hostname.toLowerCase()}`
    : SYNAPSE_BACKEND_PRODUCTION_URL

function getHostname(): string {
  return typeof window === 'undefined' ? '' : window.location.hostname
}

export const PRODUCTION_ENDPOINT_CONFIG: EndpointObject = {
  // Computed lazily via getters so this object can be imported in Node.js (SSR/pre-render)
  // without crashing on the `window.location.hostname` access.
  get REPO() {
    return getSynapseRepoEndpoint(getHostname())
  },
  get PORTAL() {
    return getSynapsePortalEndpoint(getHostname())
  },
}

// Given an endpoint will return the specific stack object
export const getEndpoint = (endpoint: BackendDestinationEnum): string => {
  let endpoint_config = PRODUCTION_ENDPOINT_CONFIG
  if (typeof window !== 'undefined') {
    // @ts-expect-error if overriding endpoint config
    if (window.SRC_OVERRIDE_ENDPOINT_CONFIG) {
      // @ts-expect-error
      endpoint_config = window.SRC_OVERRIDE_ENDPOINT_CONFIG
    }
  }
  const { PORTAL, REPO } = endpoint_config
  if (!PORTAL || !REPO) {
    throw new Error('Error failed to specify endpoints, cannot make call')
  }
  if (endpoint === BackendDestinationEnum.PORTAL_ENDPOINT) {
    return PORTAL
  }
  return REPO
}

export type SynapseStack =
  | 'production'
  | 'staging'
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
