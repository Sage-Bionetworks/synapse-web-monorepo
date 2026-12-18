import { getGridSessionPath } from '@/components/entity/actions/entityActionPaths'
import { CREATING_WORKING_COPY_TITLE } from '@/components/entity/actions/WorkingCopyProgressDialog'
import * as EntityPageEntityHeaderModule from '@/components/entity/page/header/EntityPageEntityHeader'
import * as ProvenanceGraphModule from '@/components/ProvenanceGraph/ProvenanceGraph'
import * as QueryWrapperPlotNavModule from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import { QueryWrapperPlotNavProps } from '@/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import * as SearchQueryWrapperPlotNavModule from '@/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import * as DatasetItemsEditorModule from '@/components/SynapseTable/datasets/DatasetItemsEditor'
import * as TableColumnSchemaEditorModule from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditor'
import * as ToastMessageModule from '@/components/ToastMessage/ToastMessage'
import * as WikiPageModule from '@/components/Wiki/WikiPage/WikiPage'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import {
  dispatchEntry,
  generateAsyncJobHandlers,
} from '@/mocks/msw/handlers/asyncJobHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  ColumnModel,
  Entity,
  EntityBundle,
  Query,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { http } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { ReadyEntityPageTarget } from './EntityAreaProps'
import * as DatasetVersionAlertModule from './tables/DatasetVersionAlert'
import {
  DISCARD_SCHEMA_CHANGES_TITLE,
  SCHEMA_UPDATED_TITLE,
  SHOW_SCHEMA_TEXT,
  getSchemaUpdatedMessage,
} from './tables/useTableSchemaFeature'
import {
  EDIT_SCHEMA_BUTTON_TEXT,
  HIDE_SCHEMA_TEXT,
  TABLE_SCHEMA_COLUMN_HEADERS,
  TABLE_SCHEMA_TITLE,
} from './tables/TableSchemaPanel'
import { getViewScopeActionText } from './tables/useViewScopeFeature'
import * as ViewScopePanelModule from './tables/ViewScopePanel'
import {
  encodeTableQueryHash,
  getDefaultTableQuery,
} from './tables/tableQueryHash'
import TablesArea from './TablesArea'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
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
// The header's own menu, title, breadcrumbs and version history aren't under test: it shows the tab's host actions,
// then the tab's content
vi.spyOn(EntityPageEntityHeaderModule, 'default').mockImplementation(
  ({ hostActions, children }) => (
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
      {children}
    </div>
  ),
)
vi.spyOn(DatasetVersionAlertModule, 'default').mockImplementation(() => (
  <p>Dataset version alert</p>
))
vi.spyOn(DatasetItemsEditorModule, 'default').mockImplementation(props => (
  <section aria-label="Dataset items">
    <button onClick={() => props.onClose?.()}>Close items editor</button>
  </section>
))
vi.spyOn(ViewScopePanelModule, 'default').mockImplementation(() => (
  <section aria-label="Scope" />
))
vi.spyOn(ProvenanceGraphModule, 'default').mockImplementation(() => (
  <p>Provenance graph</p>
))
vi.spyOn(WikiPageModule, 'default').mockImplementation(() => (
  <p>Wiki of the table</p>
))
vi.spyOn(TableColumnSchemaEditorModule, 'default').mockImplementation(props =>
  props.open ? (
    <dialog open aria-label="Edit Columns">
      <button onClick={props.onColumnsUpdated}>Save columns</button>
      <button onClick={props.onCancel}>Cancel editing</button>
    </dialog>
  ) : null,
)
const displayToast = vi
  .spyOn(ToastMessageModule, 'displayToast')
  .mockImplementation(() => () => {})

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

  describe('composition', () => {
    const EMPTY_DATASET = getBundle(EntityType.dataset, {
      entity: { items: [] },
      rootWikiId: '5',
    })

    it("shows a dataset's version alert above its wiki", async () => {
      renderArea(EMPTY_DATASET)

      const alert = await screen.findByText('Dataset version alert')
      expect(
        alert.compareDocumentPosition(screen.getByText('Wiki of the table')),
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })

    it("opens an empty dataset's items editor for an editor, in place of saying it has no items", async () => {
      renderArea(EMPTY_DATASET)

      expect(
        await screen.findByRole('region', { name: 'Dataset items' }),
      ).toBeVisible()
      expect(
        screen.queryByText(/does not have any items/),
      ).not.toBeInTheDocument()
    })

    it('shows the panels in the order SynapseWebClient does: scope, schema, then the items editor', async () => {
      renderArea(EMPTY_DATASET)
      await userEvent.click(
        await screen.findByRole('button', { name: SHOW_SCHEMA_TEXT }),
      )
      expect(
        screen
          .getByRole('region', { name: TABLE_SCHEMA_TITLE })
          .compareDocumentPosition(
            screen.getByRole('region', { name: 'Dataset items' }),
          ),
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })

    it('shows the scope above the schema', async () => {
      renderArea(
        getBundle(EntityType.entityview, {
          entity: { scopeIds: ['syn1'], viewTypeMask: 1 },
        }),
      )
      await userEvent.click(
        await screen.findByRole('button', {
          name: getViewScopeActionText(false, 'File View'),
        }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: SHOW_SCHEMA_TEXT }),
      )

      expect(
        screen
          .getByRole('region', { name: 'Scope' })
          .compareDocumentPosition(
            screen.getByRole('region', { name: TABLE_SCHEMA_TITLE }),
          ),
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })

    it('hides the query, keeping it, while the items editor replaces it', async () => {
      renderArea(
        getBundle(EntityType.dataset, {
          entity: { items: [{ entityId: 'syn1', versionNumber: 1 }] },
        }),
      )
      const query = await screen.findByText(`Query SELECT * FROM ${TABLE_ID}`)
      expect(onQueryMounted).toHaveBeenCalledTimes(1)

      await userEvent.click(
        screen.getByRole('button', { name: 'EDIT_ENTITYREF_COLLECTION_ITEMS' }),
      )
      expect(query).not.toBeVisible()

      await userEvent.click(
        screen.getByRole('button', { name: 'Close items editor' }),
      )
      expect(query).toBeVisible()
      expect(onQueryMounted).toHaveBeenCalledTimes(1)
    })
  })

  describe('schema', () => {
    async function showSchema() {
      await userEvent.click(
        await screen.findByRole('button', { name: SHOW_SCHEMA_TEXT }),
      )
      return screen.getByRole('region', { name: TABLE_SCHEMA_TITLE })
    }

    it('shows and hides the columns of the table', async () => {
      renderArea()

      const schema = await showSchema()
      const headers = within(schema)
        .getAllByRole('columnheader')
        .map(header => header.textContent)
      expect(headers).toEqual([...TABLE_SCHEMA_COLUMN_HEADERS])
      expect(
        within(schema)
          .getAllByRole('cell')
          .map(cell => cell.textContent),
      ).toEqual([
        COLUMN.id,
        'species',
        'String',
        '50',
        '',
        '',
        'mouse, human',
        'Values',
        'Value Ascending',
      ])

      // The panel's close button and the menu's action, now Hide Schema, both hide it
      const hideButtons = screen.getAllByRole('button', {
        name: HIDE_SCHEMA_TEXT,
      })
      expect(hideButtons).toHaveLength(2)
      await userEvent.click(hideButtons[0])
      expect(
        screen.queryByRole('region', { name: TABLE_SCHEMA_TITLE }),
      ).not.toBeInTheDocument()
    })

    it('edits the schema, saying so when it is saved', async () => {
      renderArea()
      const schema = await showSchema()

      await userEvent.click(
        within(schema).getByRole('button', { name: EDIT_SCHEMA_BUTTON_TEXT }),
      )
      expect(isEditingStore.getSnapshot()).toBe(true)
      await userEvent.click(
        screen.getByRole('button', { name: 'Save columns' }),
      )

      expect(displayToast).toHaveBeenCalledWith(
        getSchemaUpdatedMessage('Table'),
        'info',
        { title: SCHEMA_UPDATED_TITLE },
      )
      expect(
        screen.queryByRole('dialog', { name: 'Edit Columns' }),
      ).not.toBeInTheDocument()
      expect(isEditingStore.getSnapshot()).toBe(false)
    })

    it('asks before discarding changes to the schema', async () => {
      renderArea()
      const schema = await showSchema()
      await userEvent.click(
        within(schema).getByRole('button', { name: EDIT_SCHEMA_BUTTON_TEXT }),
      )

      await userEvent.click(
        screen.getByRole('button', { name: 'Cancel editing' }),
      )
      const confirm = await screen.findByRole('dialog', {
        name: DISCARD_SCHEMA_CHANGES_TITLE,
      })
      await userEvent.click(within(confirm).getByRole('button', { name: 'OK' }))

      await waitFor(() =>
        expect(
          screen.queryByRole('dialog', { name: 'Edit Columns' }),
        ).not.toBeInTheDocument(),
      )
      expect(isEditingStore.getSnapshot()).toBe(false)
    })

    it.each([
      {
        case: 'a table defined by SQL',
        bundle: getBundle(EntityType.materializedview),
      },
      {
        case: 'a reader',
        bundle: getBundle(EntityType.table, { canEdit: false }),
      },
    ])("doesn't let $case edit the schema", async ({ bundle }) => {
      renderArea(bundle)
      await showSchema()

      expect(
        screen.queryByRole('button', { name: EDIT_SCHEMA_BUTTON_TEXT }),
      ).not.toBeInTheDocument()
    })
  })

  it('creates a working copy of the query on screen, then opens it', async () => {
    const sessionId = 'grid-session-8192'
    const { promise: jobStarted, resolve: startJob } =
      Promise.withResolvers<void>()
    const initialQueries: unknown[] = []
    server.use(
      // Holds the job's start until the progress dialog is checked, then lets the job handlers answer
      http.post(`${REPO_ORIGIN}/repo/v1/grid/session/async/start`, async () => {
        await jobStarted
      }),
      ...generateAsyncJobHandlers(
        dispatchEntry(
          'org.sagebionetworks.repo.model.grid.CreateGridRequest',
          request => {
            initialQueries.push(request.initialQuery)
            return {
              concreteType:
                'org.sagebionetworks.repo.model.grid.CreateGridResponse',
              gridSession: { sessionId },
            }
          },
        ),
        {
          asyncTypeServicePaths: {
            requestPath: '/repo/v1/grid/session/async/start',
            responsePath: token => `/repo/v1/grid/session/async/get/${token}`,
          },
          backendOrigin: REPO_ORIGIN,
        },
      ),
    )
    const router = renderArea()
    await screen.findByText(`Query SELECT * FROM ${TABLE_ID}`)
    await act(async () => {
      queryProps.onQueryChange!(JSON.stringify(SORTED_QUERY))
      await Promise.resolve()
    })

    await userEvent.click(
      screen.getByRole('button', { name: 'CREATE_NEW_GRID' }),
    )
    expect(
      await screen.findByRole('dialog', { name: CREATING_WORKING_COPY_TITLE }),
    ).toBeVisible()
    startJob()

    await waitFor(() =>
      expect(
        `${router.state.location.pathname}${router.state.location.search}`,
      ).toBe(getGridSessionPath(sessionId)),
    )
    expect(initialQueries).toEqual([SORTED_QUERY])
  })
})
