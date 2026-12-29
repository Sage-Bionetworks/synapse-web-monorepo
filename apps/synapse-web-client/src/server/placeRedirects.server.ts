import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { getSynapsePlacePath } from 'synapse-react-client/utils/places/SynapsePlaceToken'
import { getErrorPlacePath } from './errorPlace.server'
import { createServerSynapseClient } from './synapseClient.server'
import { getSessionToken } from './requestContext.server'
import { getRequestSynapseStack } from './synapseStack.server'

// GWT's ProjectAliasServlet answers a single path segment of word characters
const PROJECT_ALIAS_PATH = /^\/(\w+)$/

async function getEntityIdByAlias(
  request: Request,
  alias: string,
  accessToken: string | undefined,
): Promise<string | undefined> {
  const { id } = await createServerSynapseClient(
    getRequestSynapseStack(request),
    accessToken,
  ).entityServicesClient.getRepoV1EntityAliasAlias(
    { alias },
    { signal: request.signal },
  )
  return id
}

async function getEntityIdByAliasForUser(
  request: Request,
  alias: string,
): Promise<string | undefined> {
  const accessToken = getSessionToken(request)
  try {
    return await getEntityIdByAlias(request, alias, accessToken)
  } catch (error) {
    // An expired or revoked session must not hide public projects
    if (
      accessToken &&
      error instanceof SynapseClientError &&
      error.status === 401
    ) {
      return getEntityIdByAlias(request, alias, undefined)
    }
    throw error
  }
}

/**
 * `/Synapse:<id>` for a single-segment `\w+` path naming a project alias, looked up with the user's session so
 * private projects resolve (anonymously when Synapse rejects the session). An `Error:` place when Synapse fails
 * otherwise, like GWT. Null for other paths and for aliases that name no project.
 */
export async function findProjectAliasRedirect(
  request: Request,
): Promise<string | null> {
  const alias = PROJECT_ALIAS_PATH.exec(new URL(request.url).pathname)?.[1]
  if (!alias) {
    return null
  }
  try {
    const id = await getEntityIdByAliasForUser(request, alias)
    return id ? getSynapsePlacePath({ entityId: id }) : null
  } catch (error) {
    if (error instanceof SynapseClientError) {
      return error.status === 404 ? null : getErrorPlacePath(error.reason)
    }
    throw error
  }
}
