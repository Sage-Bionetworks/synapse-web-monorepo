import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import { getTeamSearchPath } from 'synapse-react-client/utils/places/TeamSearchPlaceToken'
import { SYNAPSE_DESCRIPTION, SYNAPSE_TITLE } from '../../placeMetadata'
import type { PlaceMetadataLoader } from './PlaceMetadataLoader.server'
import { getSearchPath } from './searchMetadata.server'

// The first page of public projects, as SynapseWebClient linked it from the home page
const ALL_PROJECTS_QUERY = {
  queryTerm: [''],
  booleanQuery: [{ key: 'node_type', value: 'project' }],
  size: 50,
  start: 0,
}

/** The home page keeps the app's defaults; a crawler gets links to every team, the Data Catalog and every project. */
export const getHomeMetadata: PlaceMetadataLoader = (_token, { isBot }) =>
  isBot
    ? {
        title: SYNAPSE_TITLE,
        description: SYNAPSE_DESCRIPTION,
        summary: {
          heading: SYNAPSE_TITLE,
          text: SYNAPSE_DESCRIPTION,
          links: [
            {
              href: getTeamSearchPath(''),
              label: 'Teams',
            },
            { href: getPlacePath('DataCatalog', '0'), label: 'Data Catalog' },
            { href: getSearchPath(ALL_PROJECTS_QUERY), label: 'Projects' },
          ],
        },
      }
    : null
