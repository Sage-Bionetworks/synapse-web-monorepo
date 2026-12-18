import { getTeamPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import { getUserProfileLink } from './profileMetadata.server'
import type { PlaceMetadataLoader } from './PlaceMetadataLoader.server'
import { withinBudget } from './crawlerBudget.server'

// SynapseWebClient listed a team's first members to crawlers
export const CRAWLER_MEMBER_COUNT = 20

/**
 * A `Team:` place, whose token is the team's ID, titled as its view is and described by its description. A crawler
 * also gets links to the team's first members.
 */
export const getTeamMetadata: PlaceMetadataLoader = async (
  token,
  { synapse, signal, isBot, crawlerSignal },
) => {
  const [team, members] = await Promise.all([
    synapse.teamServicesClient.getRepoV1TeamId({ id: token }, { signal }),
    isBot
      ? withinBudget(
          crawlerSignal,
          async () =>
            (
              await synapse.teamServicesClient.getRepoV1TeamMembersId(
                { id: token, limit: CRAWLER_MEMBER_COUNT, offset: 0 },
                { signal: crawlerSignal },
              )
            ).results ?? [],
          [],
        )
      : [],
  ])
  const title = getTeamPageTitle(team.name ?? token)
  if (!isBot) {
    return { title, description: team.description }
  }
  return {
    title,
    description: team.description,
    summary: {
      heading: title,
      text: team.description,
      links: members.flatMap(({ member }) =>
        member ? [getUserProfileLink(member)] : [],
      ),
    },
  }
}
