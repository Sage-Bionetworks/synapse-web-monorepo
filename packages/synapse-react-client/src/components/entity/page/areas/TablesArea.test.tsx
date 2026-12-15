import * as EntityPageEntityHeaderModule from '@/components/entity/page/header/EntityPageEntityHeader'
import * as ProvenanceGraphModule from '@/components/ProvenanceGraph/ProvenanceGraph'
import * as QueryWrapperPlotNavModule from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import { QueryWrapperPlotNavProps } from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import * as SearchQueryWrapperPlotNavModule from '@/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import * as WikiPageModule from '@/components/Wiki/WikiPage/WikiPage'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  ColumnModel,
  Entity,
  EntityBundle,
  Query,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { ReadyEntityPageTarget } from './EntityAreaProps'
import {
  encodeTableQueryHash,
  getDefaultTableQuery,
} from './tables/tableQueryHash'
import TablesArea from './TablesArea'

const TABLE_ID = MOCK_ENTITY_ACTIONS_ENTITY_ID
const TABLE_PATH = `/Synapse:${TABLE_ID}/tables/`
const COLUMN: ColumnModel = {
  id: '81921',
  name: 'species',
  columnType: 'STRING',
  maximumSize: 50,
  enumValues: ['mouse', 'human'],
  facetType: 'enumeration',
  facetSortConfig: { property: 'VALUE', direction: 'ASC' },
}
const SORTED_QUERY: Query = {
  sql: `SELECT * FROM ${TABLE_ID}`,
  sort: [{ column: 'species', direction: 'DESC' }],
  limit: 25,
}

function getBundle(
  entityType: EntityType,
  options: {
    entity?: Record<string, unknown>
    columnModels?: ColumnModel[]
    canEdit?: boolean
    rootWikiId?: string
  } = {},
): EntityBundle {
  const {
    entity,
    columnModels = [COLUMN],
    canEdit = true,
    rootWikiId,
  } = options
  const bundle = getMockEntityActionBundle(entityType)
  return {
    ...bundle,
    entity: { ...bundle.entity, ...entity } as Entity,
    permissions: { ...bundle.permissions, canCertifiedUserEdit: canEdit },
    tableBundle: { columnModels, maxRowsPerPage: 25 },
    rootWikiId,
  }
}

function getTarget(bundle: EntityBundle): ReadyEntityPageTarget {
  return {
    status: 'ready',
    bundle,
    isCurrentVersion: true,
    project: { id: MOCK_ENTITY_ACTIONS_PROJECT_ID, name: 'Project' },
    area: 'tables',
  }
}

const isEditingStore = createIsEditingStore()

function renderArea(
  bundle: EntityBundle = getBundle(EntityType.table),
  path = TABLE_PATH,
) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <TablesArea target={getTarget(bundle)} area="tables" />,
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />, {
    wrapper: createWrapper(undefined, isEditingStore),
  })
  return router
}

let queryProps: QueryWrapperPlotNavProps
const onQueryMounted = vi.fn()
vi.spyOn(QueryWrapperPlotNavModule, 'default').mockImplementation(props => {
  queryProps = props
  useEffect(() => {
    onQueryMounted()
  }, [])
  return <p>{`Query ${props.query?.sql}`}</p>
})
vi.spyOn(SearchQueryWrapperPlotNavModule, 'default').mockImplementation(
  props => <p>{`Search of ${props.searchIndexId}`}</p>,
)
// The header's own menu, title, breadcrumbs and version history aren't under test: it shows the tab's host actions
vi.spyOn(EntityPageEntityHeaderModule, 'default').mockImplementation(
  ({ hostActions }) => (
    <div>
      {Object.entries(hostActions ?? {}).map(
        ([name, config]) =>
          config.visible !== false && (
            <button
              key={name}
              disabled={config.disabled}
              onClick={e => config.onClick?.(e)}
            >
              {config.text ?? name}
            </button>
          ),
      )}
    </div>
  ),
)
vi.spyOn(ProvenanceGraphModule, 'default').mockImplementation(() => (
  <p>Provenance graph</p>
))
vi.spyOn(WikiPageModule, 'default').mockImplementation(() => (
  <p>Wiki of the table</p>
))
describe('TablesArea', () => {
  afterEach(() => {
    isEditingStore.setIsEditing(false)
  })

  it('queries the table shown with entity etags, below its wiki and above its provenance', async () => {
    renderArea(getBundle(EntityType.table, { rootWikiId: '5' }))

    const query = await screen.findByText(`Query SELECT * FROM ${TABLE_ID}`)
    expect(queryProps.query).toEqual(getDefaultTableQuery(TABLE_ID))
    const wiki = screen.getByText('Wiki of the table')
    expect(wiki.compareDocumentPosition(query)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(
      query.compareDocumentPosition(screen.getByText('Provenance graph')),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('starts the query over from the query of the hash Back goes to', async () => {
    const router = renderArea(
      undefined,
      TABLE_PATH + encodeTableQueryHash(SORTED_QUERY),
    )
    await screen.findByText(`Query SELECT * FROM ${TABLE_ID}`)
    expect(queryProps.query).toEqual(SORTED_QUERY)
    expect(onQueryMounted).toHaveBeenCalledTimes(1)

    const facetedQuery = { ...SORTED_QUERY, offset: 25 }
    await act(async () => {
      queryProps.onQueryChange!(JSON.stringify(facetedQuery))
      await Promise.resolve()
    })
    act(() =>
      queryProps.onQueryResultBundleChange!(
        JSON.stringify({
          concreteType:
            'org.sagebionetworks.repo.model.table.QueryResultBundle',
        }),
        JSON.stringify(facetedQuery),
      ),
    )
    expect(router.state.location.hash).toBe(encodeTableQueryHash(facetedQuery))
    // Writing the query shown doesn't start it over
    expect(onQueryMounted).toHaveBeenCalledTimes(1)

    await act(() => router.navigate(-1))
    expect(onQueryMounted).toHaveBeenCalledTimes(2)
    expect(queryProps.query).toEqual(SORTED_QUERY)
  })

  it('searches a search index, without its wiki', async () => {
    renderArea(getBundle(EntityType.searchindex, { rootWikiId: '5' }))

    expect(await screen.findByText(`Search of ${TABLE_ID}`)).toBeVisible()
    expect(screen.getByText('Provenance graph')).toBeVisible()
    expect(screen.queryByText('Wiki of the table')).not.toBeInTheDocument()
    expect(QueryWrapperPlotNavModule.default).not.toHaveBeenCalled()
  })

  it.each([
    {
      case: 'a table without columns',
      bundle: getBundle(EntityType.table, { columnModels: [] }),
      message:
        'This Table does not have any columns. Edit the Schema to add columns to this Table.',
    },
    {
      case: 'a file view without scope',
      bundle: getBundle(EntityType.entityview, {
        entity: { scopeIds: [], viewTypeMask: 1 },
      }),
      message:
        'This File View does not have a defined scope. Edit the scope to populate the File View.',
    },
    {
      case: 'a dataset without items, to a reader',
      bundle: getBundle(EntityType.dataset, {
        entity: { items: [] },
        canEdit: false,
      }),
      message: 'This Dataset does not have any items.',
    },
  ])(
    'says why $case has nothing to query instead of querying it',
    async ({ bundle, message }) => {
      renderArea(bundle)

      expect(await screen.findByText(message)).toBeVisible()
      expect(QueryWrapperPlotNavModule.default).not.toHaveBeenCalled()
    },
  )
})
