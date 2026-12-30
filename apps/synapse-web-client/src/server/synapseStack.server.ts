import {
  type EndpointObject,
  STACK_MAP,
} from 'synapse-react-client/utils/functions/getEndpoint'

/** The environment variables that point every request at one Synapse stack, whatever its host */
export type SynapseStackEnv = {
  SYNAPSE_REPO_ENDPOINT?: string
  SYNAPSE_PORTAL_ENDPOINT?: string
}

/**
 * GWT's StackEndpoints: the stack of each synapse.org host other than production's. Stack-Builder promotes an
 * environment from staging to www by moving the load balancer, without a redeploy, so the stack must follow the host
 * of each request rather than the build or the deployment.
 */
export const SYNAPSE_STACK_BY_HOSTNAME: Readonly<
  Record<string, EndpointObject>
> = {
  'staging.synapse.org': STACK_MAP.staging,
  'tst.synapse.org': STACK_MAP.tst,
  'dev.synapse.org': STACK_MAP.development,
}

/**
 * The stack `SYNAPSE_REPO_ENDPOINT` and `SYNAPSE_PORTAL_ENDPOINT` name, like GWT's repository endpoint system
 * property; undefined when neither is set. The portal endpoint ends with a slash, because synapse-react-client appends
 * web client paths to it.
 *
 * @throws if only one of them is set, or either isn't a URL
 */
export function parseSynapseStackOverride(
  env: SynapseStackEnv,
): EndpointObject | undefined {
  const { SYNAPSE_REPO_ENDPOINT: REPO, SYNAPSE_PORTAL_ENDPOINT: PORTAL } = env
  // An empty variable counts as unset
  if (!REPO && !PORTAL) {
    return undefined
  }
  if (
    !REPO ||
    !PORTAL ||
    !URL.canParse(REPO) ||
    !URL.canParse(PORTAL) ||
    !PORTAL.endsWith('/')
  ) {
    throw new Error(
      'SYNAPSE_REPO_ENDPOINT and SYNAPSE_PORTAL_ENDPOINT override the Synapse stack together: set both, as URLs with the portal ending in "/", or neither',
    )
  }
  return { REPO, PORTAL }
}

/**
 * The stack a request for `hostname` calls: the `override` if there is one, otherwise the stack of that synapse.org
 * host, or production for any other host. Returns one of a fixed set of objects, so callers may key caches by it
 * ({@link memoizeByStack}).
 */
export function getSynapseStack(
  hostname: string,
  override: EndpointObject | undefined,
): EndpointObject {
  return (
    override ??
    (Object.hasOwn(SYNAPSE_STACK_BY_HOSTNAME, hostname)
      ? SYNAPSE_STACK_BY_HOSTNAME[hostname]
      : STACK_MAP.production)
  )
}

/** `create`, called once per stack. {@link getSynapseStack} gives one object per stack, so few values are kept. */
export function memoizeByStack<T>(
  create: (stack: EndpointObject) => T,
): (stack: EndpointObject) => T {
  const values = new Map<EndpointObject, T>()
  return stack => {
    if (!values.has(stack)) {
      values.set(stack, create(stack))
    }
    return values.get(stack)!
  }
}

let parsedOverride:
  | { env: SynapseStackEnv; stack: EndpointObject | undefined }
  | undefined

/**
 * The override in the environment now. It is parsed again only when a variable changes, so it stays one object for
 * {@link memoizeByStack}.
 */
function getSynapseStackOverride(): EndpointObject | undefined {
  const { SYNAPSE_REPO_ENDPOINT, SYNAPSE_PORTAL_ENDPOINT } = process.env
  if (
    !parsedOverride ||
    parsedOverride.env.SYNAPSE_REPO_ENDPOINT !== SYNAPSE_REPO_ENDPOINT ||
    parsedOverride.env.SYNAPSE_PORTAL_ENDPOINT !== SYNAPSE_PORTAL_ENDPOINT
  ) {
    const env = { SYNAPSE_REPO_ENDPOINT, SYNAPSE_PORTAL_ENDPOINT }
    parsedOverride = { env, stack: parseSynapseStackOverride(env) }
  }
  return parsedOverride.stack
}

// Read when the server loads, so a half-set override stops the server before it takes traffic
getSynapseStackOverride()

/**
 * The stack a request calls, from the host of its URL. The Express server builds that URL from `Host` alone (it drops
 * `X-Forwarded-Host`, which a client can set), so a client can only pick a stack it could reach by that name anyway.
 */
export function getRequestSynapseStack(request: {
  url: string
}): EndpointObject {
  return getSynapseStack(
    new URL(request.url).hostname,
    getSynapseStackOverride(),
  )
}
