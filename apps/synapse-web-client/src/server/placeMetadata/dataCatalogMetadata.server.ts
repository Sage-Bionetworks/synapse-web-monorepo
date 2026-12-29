import { queryTableRows } from 'synapse-react-client/utils/functions/queryTableRows'
import type { PlaceSummaryLink } from '../../placeMetadata'
import {
  DATA_CATALOG_DESCRIPTION,
  DATA_CATALOG_TITLE,
} from '../../places/dataCatalogPageMetadata'
import { withinBudget } from './crawlerBudget.server'
import type { PlaceMetadataLoader } from './PlaceMetadataLoader.server'

// SynapseWebClient's crawler query of the catalog (WebConstants)
export const DATA_CATALOG_TABLE_ID = 'syn61609402'
const DATA_CATALOG_CRAWLER_SQL = `SELECT name, description, link FROM ${DATA_CATALOG_TABLE_ID} WHERE includedInDataCatalog = 'true'`
export const MAX_CATALOG_ROWS = 1000

/**
 * The Data Catalog, titled and described as its page is. A crawler also gets each catalogued dataset: a link where the
 * catalog has one, else its name and description.
 */
export const getDataCatalogMetadata: PlaceMetadataLoader = async (
  _token,
  { synapse, isBot, crawlerSignal },
) => {
  const metadata = {
    title: DATA_CATALOG_TITLE,
    description: DATA_CATALOG_DESCRIPTION,
  }
  if (!isBot) {
    return metadata
  }
  const { rows } = await withinBudget(
    crawlerSignal,
    () =>
      queryTableRows(synapse, DATA_CATALOG_TABLE_ID, DATA_CATALOG_CRAWLER_SQL, {
        limit: MAX_CATALOG_ROWS,
        signal: crawlerSignal,
      }),
    { columnNames: [], rows: [] },
  )
  const links: PlaceSummaryLink[] = []
  const details: string[] = []
  for (const [name, description, link] of rows) {
    if (!name) {
      continue
    }
    if (link) {
      links.push({
        href: link,
        label: name,
        description: description ?? undefined,
      })
    } else {
      details.push(description ? `${name}: ${description}` : name)
    }
  }
  return {
    ...metadata,
    summary: {
      heading: metadata.title,
      text: metadata.description,
      details,
      links,
    },
  }
}
