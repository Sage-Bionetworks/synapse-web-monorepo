import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { server } from '@/mocks/msw/server'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { defaultQueryClientConfig } from '@/utils/context/FullContextProvider'
import {
  ColumnTypeEnum,
  QueryResultBundle,
} from '@sage-bionetworks/synapse-types'
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import {
  buildProgramsQueryBundleRequest,
  prefetchPrograms,
  Programs,
  ProgramsProps,
} from './Programs'

const ENTITY_ID = 'syn34267412'

const PROGRAMS_SQL = buildProgramsQueryBundleRequest(ENTITY_ID).query.sql

const programsProps: ProgramsProps = {
  entityId: ENTITY_ID,
  rgbIndex: 1,
  titleColumnName: 'Consortium',
  summaryColumnName: 'Short Description',
  linkColumnName: 'Website Link',
  imageFileHandleColumnName: 'Icon',
  linkConfig: {
    isMarkdown: false,
    baseURL: 'Explore/Consortia/DetailsPage',
    URLColumnName: 'Consortium',
    matchColumnName: 'Consortium',
  },
}

const headers = [
  { name: 'Consortium', columnType: ColumnTypeEnum.STRING, id: '1' },
  { name: 'Short Description', columnType: ColumnTypeEnum.STRING, id: '2' },
  { name: 'Website Link', columnType: ColumnTypeEnum.STRING, id: '3' },
  { name: 'Icon', columnType: ColumnTypeEnum.FILEHANDLEID, id: '4' },
]

const mockProgramsBundle: QueryResultBundle = {
  concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
  selectColumns: headers,
  queryResult: {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
    queryResults: {
      concreteType: 'org.sagebionetworks.repo.model.table.RowSet',
      tableId: ENTITY_ID,
      etag: 'test-etag',
      headers,
      rows: [
        {
          rowId: 1,
          values: [
            'Prefetched Consortium',
            'Consortium summary text',
            'https://example.org',
            '11111111',
          ],
        },
      ],
    },
  },
}

describe('prefetchPrograms', () => {
  beforeEach(() => {
    registerTableQueryResult({ sql: PROGRAMS_SQL }, mockProgramsBundle)
  })

  it('populates the cache so Programs renders content without a loading state on first paint', async () => {
    // Phase 1 — Prefetch (simulates server/loader)
    const prefetchQueryClient = new QueryClient(defaultQueryClientConfig)
    await prefetchPrograms(prefetchQueryClient, ENTITY_ID)
    const dehydratedState = dehydrate(prefetchQueryClient)

    // Phase 2 — Block network so any re-fetch would fail; content must come from cache
    server.resetHandlers()

    // Phase 3 — Render (simulates browser hydration with anonymous context matching SSG).
    // Must pass keyFactory: new KeyFactory(undefined) so the component generates the same
    // cache keys as the anonymous prefetch (MOCK_CONTEXT_VALUE's keyFactory uses a mock token).
    const { wrapperFn } = createWrapperAndQueryClient({
      accessToken: undefined,
      keyFactory: new KeyFactory(undefined),
    })
    render(
      <HydrationBoundary state={dehydratedState}>
        <Programs {...programsProps} />
      </HydrationBoundary>,
      { wrapper: wrapperFn },
    )

    // Phase 4 — Assert synchronously: HydrationBoundary fills the cache before the first render
    expect(screen.getByText('Prefetched Consortium')).toBeInTheDocument()
    expect(screen.getByText('Consortium summary text')).toBeInTheDocument()
  })
})
