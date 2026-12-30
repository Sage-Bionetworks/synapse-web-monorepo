import { getTeamPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import type { PlaceMetadataLoader } from './PlaceMetadataLoader.server'

/**
 * A `Team:` place, whose token is the team's ID, titled as its view is and described by its description.
 */
export const getTeamMetadata: PlaceMetadataLoader = async (
  token,
  { synapse, signal },
) => {
  const team = await synapse.teamServicesClient.getRepoV1TeamId(
    { id: token },
    { signal },
  )
  return {
    title: getTeamPageTitle(team.name ?? token),
    description: team.description,
  }
}
