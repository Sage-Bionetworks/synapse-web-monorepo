import { ReadyEntityPageTarget } from '@/components/entity/page/areas/EntityAreaProps'
import { TableArea } from '@/components/entity/page/entityPageAreas'
import {
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Query, QueryResultBundle } from '@sage-bionetworks/synapse-types'
import { act, render } from '@testing-library/react'
import { useReducer } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import {
  encodeTableQueryHash,
  getDefaultTableQuery,
  TABLE_QUERY_HASH_PREFIX,
} from './tableQueryHash'
import {
  TableEntityQueryState,
  useTableEntityQuery,
} from './useTableEntityQuery'

const TABLE_ID = MOCK_ENTITY_ACTIONS_ENTITY_ID
const OTHER_ID = 'syn8192999'
const TABLE_PATH = `/Synapse:${TABLE_ID}/tables/`
const DEFAULT_QUERY = getDefaultTableQuery(TABLE_ID)
const SORTED_QUERY: Query = {
  sql: `SELECT * FROM ${TABLE_ID}`,
  sort: [{ column: 'name', direction: 'DESC' }],
  limit: 25,
}

/** Results whose rows are from the table `tableId` */
function getResult(tableId = TABLE_ID): QueryResultBundle {
  return {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
    queryCount: 1,
    queryResult: {
      concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
      queryResults: {
        concreteType: 'org.sagebionetworks.repo.model.table.RowSet',
        tableId,
        etag: '',
        headers: [],
        rows: [],
      },
    },
  }
}
const RESULT = getResult()

function getTarget(
  entityType: EntityType = EntityType.table,
  versionNumber?: number,
): ReadyEntityPageTarget {
  return {
    status: 'ready',
    bundle: getMockEntityActionBundle(entityType),
    versionNumber,
    isCurrentVersion: versionNumber == null,
    project: { id: MOCK_ENTITY_ACTIONS_PROJECT_ID, name: 'Project' },
    area: 'tables',
  }
}

let state: TableEntityQueryState
function Harness({
  target,
  area,
}: {
  target: ReadyEntityPageTarget
  area: TableArea
}) {
  state = useTableEntityQuery(target, area)
  return null
}

function renderQuery(
  path: string,
  target = getTarget(),
  area: TableArea = 'tables',
) {
  const router = createMemoryRouter(
    [{ path: '*', element: <Harness target={target} area={area} /> }],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

/** The query UI reports a query asked for; it reaches state after a microtask */
async function askForQuery(query: Query) {
  await act(async () => {
    state.onQueryChange(JSON.stringify(query))
    await Promise.resolve()
  })
}

function receiveResults(query: Query, result = RESULT) {
  act(() =>
    state.onQueryResultBundleChange(
      JSON.stringify(result),
      JSON.stringify(query),
    ),
  )
}

/** The query UI asks for a query, which then succeeds */
async function runQuery(query: Query, result = RESULT) {
  await askForQuery(query)
  receiveResults(query, result)
}

describe('useTableEntityQuery', () => {
  it('starts from the default query, or the one the hash names', () => {
    renderQuery(TABLE_PATH)
    expect(state.initQuery).toEqual(DEFAULT_QUERY)
    expect(state.currentQuery).toEqual(DEFAULT_QUERY)

    renderQuery(TABLE_PATH + encodeTableQueryHash(SORTED_QUERY))
    expect(state.initQuery).toEqual(SORTED_QUERY)
  })

  it('starts from the default query when the hash names none it can read', () => {
    renderQuery(`${TABLE_PATH}#query/not-a-query`)
    expect(state.initQuery).toEqual(DEFAULT_QUERY)
  })

  it('takes a query reported from inside the query UI’s reducer', async () => {
    const consoleError = vi.spyOn(console, 'error')
    let dispatch: () => void = () => {}
    function QueryUi() {
      // As QueryWrapper's reducer does, report the query while computing the next state, during this component's render
      const [, dispatchAction] = useReducer((count: number) => {
        state.onQueryChange(JSON.stringify(SORTED_QUERY))
        return count + 1
      }, 0)
      dispatch = dispatchAction as () => void
      return null
    }
    const router = createMemoryRouter(
      [
        {
          path: '*',
          element: (
            <>
              <Harness target={getTarget()} area="tables" />
              <QueryUi />
            </>
          ),
        },
      ],
      { initialEntries: [TABLE_PATH] },
    )
    render(<RouterProvider router={router} />)

    await act(async () => {
      dispatch()
      await Promise.resolve()
    })

    expect(state.currentQuery).toEqual(SORTED_QUERY)
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('is querying until the results of the query asked for arrive', async () => {
    renderQuery(TABLE_PATH)
    expect(state.isQuerying).toBe(true)
    expect(state.resultBundle).toBeUndefined()

    // QueryWrapper reports the default query without its default parameters
    receiveResults({ ...DEFAULT_QUERY, offset: undefined })
    expect(state.isQuerying).toBe(false)
    expect(state.resultBundle).toEqual(RESULT)

    await askForQuery(SORTED_QUERY)
    expect(state.isQuerying).toBe(true)
    expect(state.currentQuery).toEqual(SORTED_QUERY)
    // The last results stay until the next arrive
    expect(state.resultBundle).toEqual(RESULT)
  })

  it('files results under the query that produced them, not the last one asked for', async () => {
    renderQuery(TABLE_PATH)
    await askForQuery(SORTED_QUERY)

    receiveResults(DEFAULT_QUERY)
    expect(state.isQuerying).toBe(true)

    // The same results for the new query still end it
    receiveResults(SORTED_QUERY)
    expect(state.isQuerying).toBe(false)
  })

  it('adds a history entry naming each query that succeeds', async () => {
    const router = renderQuery(TABLE_PATH)

    await askForQuery(SORTED_QUERY)
    // Not before the query succeeds
    expect(router.state.location.hash).toBe('')

    receiveResults(SORTED_QUERY)
    expect(router.state.location.hash).toBe(encodeTableQueryHash(SORTED_QUERY))
    expect(router.state.location.pathname).toBe(TABLE_PATH)
    expect(router.state.historyAction).toBe('PUSH')
    // The query shown is the one written, so it isn't started over
    expect(state.restoreCount).toBe(0)
    expect(state.initQuery).toEqual(DEFAULT_QUERY)
  })

  it('adds no history entry for the query the hash already names', async () => {
    const hash = encodeTableQueryHash(SORTED_QUERY)
    const router = renderQuery(TABLE_PATH + hash)
    const { key } = router.state.location

    await runQuery(SORTED_QUERY)

    expect(router.state.location.key).toBe(key)
    expect(router.state.location.hash).toBe(hash)
  })

  it('adds a history entry with no hash when the query returns to the default', async () => {
    const router = renderQuery(TABLE_PATH + encodeTableQueryHash(SORTED_QUERY))

    await runQuery({ ...DEFAULT_QUERY, offset: undefined })

    // Reloading or sharing the URL shows the default query, not the one before it
    expect(router.state.location.hash).toBe('')
    expect(router.state.location.pathname).toBe(TABLE_PATH)
    expect(router.state.historyAction).toBe('PUSH')
    // The query shown is the one written, so it isn't started over
    expect(state.restoreCount).toBe(0)
  })

  it.each([
    [
      "SynapseWebClient's JSON",
      // GWT's JSONObject writes ", " between fields
      TABLE_QUERY_HASH_PREFIX +
        btoa(
          `{"sql":"${SORTED_QUERY.sql}", "sort":[{"column":"name", "direction":"DESC"}], "limit":25}`,
        ),
    ],
    [
      'an escaped token',
      encodeTableQueryHash({ ...SORTED_QUERY, limit: 10 }).replaceAll(
        '=',
        '%3D',
      ),
    ],
  ])('adds no history entry for the query a hash of %s names', (_, hash) => {
    const router = renderQuery(TABLE_PATH + hash)
    const { key } = router.state.location

    receiveResults(state.initQuery)

    expect(router.state.location.key).toBe(key)
    expect(router.state.location.hash).toBe(hash)
  })

  it('shows the query of the hash Back and Forward go to', async () => {
    const router = renderQuery(TABLE_PATH)
    await runQuery(SORTED_QUERY)

    await act(() => router.navigate(-1))
    expect(state.restoreCount).toBe(1)
    expect(state.initQuery).toEqual(DEFAULT_QUERY)
    expect(state.currentQuery).toEqual(DEFAULT_QUERY)
    expect(state.resultBundle).toBeUndefined()

    await act(() => router.navigate(1))
    expect(state.restoreCount).toBe(2)
    expect(state.initQuery).toEqual(SORTED_QUERY)
  })

  it('opens the entity or version a query names, keeping the query (SWC-4942)', async () => {
    const router = renderQuery(TABLE_PATH)
    const otherQuery = { sql: `SELECT * FROM ${OTHER_ID}` }

    await runQuery(otherQuery, getResult(OTHER_ID))

    expect(router.state.location.pathname).toBe(`/Synapse:${OTHER_ID}/tables/`)
    expect(router.state.location.hash).toBe(encodeTableQueryHash(otherQuery))
    expect(router.state.historyAction).toBe('PUSH')
  })

  it('opens the entity the results are from, whatever the SQL mentions first', async () => {
    const router = renderQuery(TABLE_PATH)

    await runQuery(
      { sql: `SELECT "from ${TABLE_ID}", a FROM ${OTHER_ID}` },
      getResult(OTHER_ID),
    )

    expect(router.state.location.pathname).toBe(`/Synapse:${OTHER_ID}/tables/`)
  })

  it("stays on a version's page for its default query, whose results name the version", async () => {
    const path = `/Synapse:${TABLE_ID}.2/tables/`
    const router = renderQuery(path, getTarget(EntityType.table, 2))
    const { key } = router.state.location

    // Synapse names the results' table as the query's FROM does
    await runQuery(
      getDefaultTableQuery(TABLE_ID, 2),
      getResult(`${TABLE_ID}.2`),
    )

    expect(router.state.location.key).toBe(key)
    expect(router.state.location.pathname).toBe(path)
    expect(router.state.location.hash).toBe('')
  })

  it('opens the current version when a query of an old version names it', async () => {
    const router = renderQuery(
      `/Synapse:${TABLE_ID}.2/tables/`,
      getTarget(EntityType.table, 2),
    )

    await runQuery(DEFAULT_QUERY)

    expect(router.state.location.pathname).toBe(TABLE_PATH)
  })

  it("opens a dataset's draft when a stable version's tab queries it without a version", async () => {
    const router = renderQuery(
      `/Synapse:${TABLE_ID}.3/datasets/`,
      getTarget(EntityType.dataset, 3),
      'datasets',
    )

    await runQuery(DEFAULT_QUERY)

    // Not the path without `.draft`, which opens the latest stable version again
    expect(router.state.location.pathname).toBe(
      `/Synapse:${TABLE_ID}.draft/datasets/`,
    )
  })
})
