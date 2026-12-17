import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import { data, type LoaderFunctionArgs, redirect } from 'react-router'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import { getErrorPlacePath } from '../server/errorPlace.server'
import { setNoCacheHeaders } from '../server/securityHeaders.server'
import { createServerSynapseClient } from '../server/synapseClient.server'
import { getRequestSynapseStack } from '../server/synapseStack.server'
import NotFoundPage from './NotFoundPage'

async function findAliasPlacePath(request: Request): Promise<string | null> {
  const alias = new URL(request.url).searchParams.get('alias')
  if (!alias) {
    return null
  }
  try {
    // User and team names are public, so no session is sent
    const { list } = await createServerSynapseClient(
      getRequestSynapseStack(request),
    ).userProfileServicesClient.postRepoV1UserGroupHeadersAliases(
      { aliasList: { list: [alias] } },
      { signal: request.signal },
    )
    const header = list?.[0]
    if (!header?.ownerId) {
      return null
    }
    return getPlacePath(
      header.isIndividual ? 'Profile' : 'Team',
      header.ownerId,
    )
  } catch (error) {
    if (error instanceof SynapseClientError) {
      return getErrorPlacePath(error.reason)
    }
    throw error
  }
}

/**
 * GET `/Portal/aliasredirector?alias=<name>`: redirects to the profile of the user or the page of the team with that
 * user name or team name, never cached; 404 when no user or team has it.
 */
export async function loader({ request }: LoaderFunctionArgs) {
  const path = await findAliasPlacePath(request)
  if (!path) {
    return data(null, { status: 404 })
  }
  const response = redirect(path)
  setNoCacheHeaders(response.headers)
  return response
}

/** Shown only for a name no user or team has */
export default function AliasRedirectorPage() {
  return <NotFoundPage />
}
