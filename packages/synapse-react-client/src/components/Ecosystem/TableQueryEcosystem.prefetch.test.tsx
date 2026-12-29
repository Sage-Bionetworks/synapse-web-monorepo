import { Markdown } from '@/components/Markdown/MarkdownSynapse'
import { ImageFileHandle } from '@/components/widgets/ImageFileHandle'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { server } from '@/mocks/msw/server'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { defaultQueryClientConfig } from '@/utils/context/FullContextProvider'
import { Query, QueryResultBundle } from '@sage-bionetworks/synapse-types'
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import TableQueryEcosystem, {
  prefetchTableQueryEcosystem,
} from './TableQueryEcosystem'

vi.mock('@/components/Markdown/MarkdownSynapse')
vi.mock('@/components/widgets/ImageFileHandle')

vi.mocked(Markdown).mockReturnValue(<span />)
vi.mocked(ImageFileHandle).mockReturnValue(<span />)

const query: Query = {
  sql: 'SELECT * FROM syn12345678',
}

const mockEcosystemBundle: QueryResultBundle = {
  concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
  maxRowsPerPage: 100,
  queryResult: {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
    queryResults: {
      tableId: 'syn12345678',
      etag: 'etag123',
      concreteType: 'org.sagebionetworks.repo.model.table.RowSet',
      headers: [
        { name: 'resourcecategory', columnType: 'STRING' },
        { name: 'resourcename', columnType: 'STRING' },
        { name: 'resourcedescription', columnType: 'STRING' },
        { name: 'resourceurl', columnType: 'STRING' },
        { name: 'resourceiconimage', columnType: 'STRING' },
      ],
      rows: [
        {
          values: [
            'Prefetched Category',
            'Prefetched Resource',
            'Resource description.',
            'https://example.org',
            '123',
          ],
        },
      ],
    },
  },
}

describe('prefetchTableQueryEcosystem', () => {
  beforeEach(() => {
    registerTableQueryResult(query, mockEcosystemBundle)
  })

  it('populates the cache so TableQueryEcosystem renders content without a loading state on first paint', async () => {
    // Phase 1 — Prefetch (simulates server/loader)
    const prefetchQueryClient = new QueryClient(defaultQueryClientConfig)
    await prefetchTableQueryEcosystem(prefetchQueryClient, query)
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
        <TableQueryEcosystem query={query} />
      </HydrationBoundary>,
      { wrapper: wrapperFn },
    )

    // Phase 4 — Assert synchronously: HydrationBoundary fills the cache before the first render
    expect(screen.getByText('Prefetched Category')).toBeInTheDocument()
    expect(screen.getByText('Prefetched Resource')).toBeInTheDocument()
  })
})
