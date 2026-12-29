import type { QuerySearchQuery } from '@sage-bionetworks/synapse-client'
import { getSearchPageTitle } from 'synapse-react-client/components/SynapseSearchPageResults/searchPageTitle'
import { getTeamSearchPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import { getSearchPlaceToken } from 'synapse-react-client/utils/places/SearchPlaceToken'
import { parseTeamSearchPlaceToken } from 'synapse-react-client/utils/places/TeamSearchPlaceToken'
import { type PlaceSummaryLink, SYNAPSE_TITLE } from '../../placeMetadata'
import { withinBudget } from './crawlerBudget.server'
import type {
  PlaceMetadataContext,
  PlaceMetadataLoader,
} from './PlaceMetadataLoader.server'

// SynapseWebClient listed this many teams per page to crawlers
export const CRAWLER_TEAM_PAGE_SIZE = 50
/** The crawler's heading of a search page without terms */
export const SEARCH_RESULTS_HEADING = 'Search results'
/** The crawler's heading of a team search page without a team name */
export const TEAMS_HEADING = 'Teams'

/** The path of the search for a query, as SynapseWebClient linked it */
export function getSearchPath(query: QuerySearchQuery): string {
  return `${getPlacePath('SearchV2', 'default')}?${new URLSearchParams({ query: JSON.stringify(query) }).toString()}`
}

/** A `SearchV2:` URL's `query` parameter as a search query, or `undefined` when it isn't one */
function parseSearchQuery(
  queryParameter: string | null,
): QuerySearchQuery | undefined {
  try {
    const query: unknown = JSON.parse(queryParameter ?? '')
    return query &&
      typeof query === 'object' &&
      'queryTerm' in query &&
      Array.isArray(query.queryTerm)
      ? // The client sends only the search query's fields, and Synapse checks their values
        (query as QuerySearchQuery)
      : undefined
  } catch {
    return undefined
  }
}

/** A crawler's links to the search's results, then to the next page of them */
async function getSearchResultLinks(
  query: QuerySearchQuery,
  { synapse, crawlerSignal }: PlaceMetadataContext,
): Promise<PlaceSummaryLink[]> {
  const results = await synapse.searchServicesClient.postRepoV1Search(
    { querySearchQuery: query },
    { signal: crawlerSignal },
  )
  const hits = results.hits ?? []
  return [
    ...hits.flatMap(hit =>
      hit.id
        ? [{ href: getPlacePath('Synapse', hit.id), label: hit.name ?? hit.id }]
        : [],
    ),
    {
      href: getSearchPath({
        ...query,
        start: (results.start ?? 0) + hits.length,
      }),
      label: 'Next Page',
    },
  ]
}

/**
 * A `SearchV2:` page is titled as its view is, by the terms it searches for; without terms it keeps the app's
 * defaults. A crawler also gets links to the results.
 */
export const getSearchMetadata: PlaceMetadataLoader = async (
  _token,
  context,
) => {
  const query = parseSearchQuery(context.url.searchParams.get('query'))
  const title = getSearchPageTitle(query?.queryTerm)
  if (!context.isBot || !query) {
    return title ? { title } : null
  }
  return {
    title: title ?? SYNAPSE_TITLE,
    summary: {
      heading: title ?? SEARCH_RESULTS_HEADING,
      links: await withinBudget(
        context.crawlerSignal,
        () => getSearchResultLinks(query, context),
        [],
      ),
    },
  }
}

/**
 * A `TeamSearch:` page is titled as its view is, by the team name it searches for; without one it keeps the app's
 * defaults. A crawler also gets links to the teams found.
 */
export const getTeamSearchMetadata: PlaceMetadataLoader = async (
  token,
  { synapse, isBot, crawlerSignal },
) => {
  const { searchTerm, start } = parseTeamSearchPlaceToken(token)
  const title = getTeamSearchPageTitle(searchTerm)
  if (!isBot) {
    return title ? { title } : null
  }
  const links = await withinBudget(crawlerSignal, async () => {
    const teams =
      (
        await synapse.teamServicesClient.getRepoV1Teams(
          {
            fragment: searchTerm,
            limit: CRAWLER_TEAM_PAGE_SIZE,
            offset: start,
          },
          { signal: crawlerSignal },
        )
      ).results ?? []
    return [
      ...teams.flatMap(team =>
        team.id
          ? [
              {
                href: getPlacePath('Team', team.id),
                label: team.name ?? team.id,
              },
            ]
          : [],
      ),
      {
        href: getPlacePath(
          'TeamSearch',
          getSearchPlaceToken(searchTerm, start + teams.length),
        ),
        label: 'Next Page',
      },
    ]
  }, [])
  return {
    title: title ?? SYNAPSE_TITLE,
    summary: { heading: title ?? TEAMS_HEADING, links },
  }
}
