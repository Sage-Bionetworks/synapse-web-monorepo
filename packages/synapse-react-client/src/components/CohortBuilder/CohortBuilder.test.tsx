import {
  ADKP_MOCK_PROFILE,
  CohortBuilderMockProfile,
  ELITE_MOCK_PROFILE,
  withMaskedCounts,
} from '@/mocks/cohortBuilder/cohortBuilderMockProfiles'
import {
  CohortBuilderAccess,
  getCohortBuilderColumnModels,
} from '@/mocks/cohortBuilder/cohortBuilderMockQueryEngine'
import {
  CohortBuilderHandlersOptions,
  getCohortBuilderHandlers,
  getCohortBuilderSyntheticData,
  MOCK_COHORT_DATASET_FILE_COUNT,
} from '@/mocks/msw/handlers/cohortBuilderHandlers'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  ENTITY_DATATYPE,
  ENTITY_PERMISSIONS,
  USER_BUNDLE,
} from '@/utils/APIConstants'
import {
  BUNDLE_MASK_QUERY_RESULTS,
  DEFAULT_PAGE_SIZE,
} from '@/utils/SynapseConstants'
import { ErrorBoundaryName, logClientError } from '@/utils/functions/clientLog'
import {
  generateCompressedQueryURL,
  getQueryRequestFromLink,
} from '@/utils/functions/deepLinkingUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { YOU_ARE_NOT_AUTHORIZED_MESSAGE } from '@/components/error/ErrorBanner'
import {
  AddToDownloadListRequest,
  AggregateDataConfiguration,
  ChangeDataTypeRequest,
} from '@sage-bionetworks/synapse-client'
import {
  ColumnSingleValueFilterOperator,
  DownloadFromTableRequest,
  FILTER_GROUP_CONCRETE_TYPE_VALUE,
  QueryBundleRequest,
} from '@sage-bionetworks/synapse-types'
import {
  configure,
  getConfig,
  render,
  RenderOptions,
  screen,
  waitFor,
  within,
  type MatcherFunction,
} from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { toast } from 'react-hot-toast'
import {
  AGGREGATE_DATA_PREVIEW_TITLE,
  APPLY_PREVIEW_BUTTON_TEXT,
  STOP_PREVIEW_BUTTON_TEXT,
} from './AggregateDataPreviewControls'
import {
  APPLY_TO_SOURCE_TABLE_BUTTON_TEXT,
  getApplyToSourceTableSuccessMessage,
  getApplyToSourceTableTitle,
} from './ApplyAggregateDataConfigurationDialog'
import {
  COHORT_BUILDER_PART_MASK,
  COHORT_BUILDER_PREVIEW_NOTICE,
  COHORT_BUILDER_ZERO_COUNT_TEXT,
  CohortBuilder,
  CohortBuilderProps,
  DEFAULT_COHORT_BUILDER_AUDIT_NOTICE,
} from './CohortBuilder'
import {
  COHORT_FILES_TITLE,
  COHORT_FILES_ZERO_COUNT_TEXT,
  COHORT_TOO_LARGE_TEXT,
} from './CohortFilesPanel'
import { SynapseToastContainer } from '../ToastMessage/ToastMessage'
import { COHORT_COUNT_INDICATOR_PREFIX } from './CohortCount'
import { MAX_COHORT_PARTICIPANTS } from './cohortHandOff'
import {
  COHORT_DISCOVERY_DESCRIPTION,
  HOW_TO_USE_COHORT_DISCOVERY_TITLE,
} from './CohortDiscoveryBanner'
import { HOW_TO_USE_QUERY_BUILDER_CONFIRM_TEXT } from '../QueryBuilder/QueryBuilderHelpBanner'
import {
  SAMPLE_QUERY_PLACEHOLDER,
  SAMPLE_QUERY_TITLE,
} from './CohortSampleQuerySelector'

// The Download List confirmation estimates download time by downloading a test file.
vi.mock('@/utils/functions/testDownloadSpeed', () => ({
  testDownloadSpeed: vi.fn().mockResolvedValue(20),
}))

vi.mock('@/utils/functions/clientLog', async importOriginal => ({
  ...(await importOriginal<typeof import('@/utils/functions/clientLog')>()),
  logClientError: vi.fn(),
}))

const cohortFilesBoundaryReport = {
  'error.boundary': ErrorBoundaryName.COHORT_FILES,
}

const participantsTableId = ELITE_MOCK_PROFILE.participantsVirtualTableId
const allParticipantsCount = (2700).toLocaleString()
// An aggregate-only caller's counts are obscured. ELITE rounds them down to a multiple of 5, which keeps 2,700.
const approximateAllParticipantsCount = `≈ ${allParticipantsCount}`

/** Matches the participant count indicator, whose count and label are separate elements. */
function participantCount(count: string): MatcherFunction {
  return (_content, element) =>
    element?.tagName === 'P' &&
    element.textContent ===
      `${count} ${COHORT_COUNT_INDICATOR_PREFIX} participants`
}
const maskingEliteProfile = withMaskedCounts(ELITE_MOCK_PROFILE)

let sentRequests: QueryBundleRequest[]
const recordQueryRequest = async ({ request }: { request: Request }) => {
  if (
    request.method === 'POST' &&
    new URL(request.url).pathname.endsWith('/table/query/async/start')
  ) {
    sentRequests.push((await request.clone().json()) as QueryBundleRequest)
  }
}

function renderCohortBuilder(
  props: Partial<CohortBuilderProps> = {},
  access: CohortBuilderAccess = 'AGGREGATE_ONLY',
  isAuthenticated = true,
) {
  server.use(
    ...getCohortBuilderHandlers({ profile: ELITE_MOCK_PROFILE, access }),
  )
  return render(
    <CohortBuilder participantsTableId={participantsTableId} {...props} />,
    {
      wrapper: createWrapper(
        isAuthenticated
          ? {}
          : { isAuthenticated: false, accessToken: undefined },
      ),
    },
  )
}

/** Fills the aggregate data preview's required fields, previewing the default rounding to bins of 5. */
async function fillPreviewForm(user: UserEvent, suppressionThreshold: number) {
  await user.type(
    screen.getByRole('spinbutton', { name: /^Suppression threshold/ }),
    String(suppressionThreshold),
  )
  await user.type(screen.getByRole('spinbutton', { name: /^Round to/ }), '5')
}

describe('CohortBuilder', () => {
  beforeEach(() => {
    sentRequests = []
    vi.mocked(logClientError).mockClear()
    server.events.on('request:start', recordQueryRequest)
  })
  afterEach(() => {
    server.events.removeListener('request:start', recordQueryRequest)
  })

  it('shows the approximate participant count and the logging notice, and never requests participant rows', async () => {
    renderCohortBuilder()

    expect(
      await screen.findByText(
        participantCount(approximateAllParticipantsCount),
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(DEFAULT_COHORT_BUILDER_AUDIT_NOTICE),
    ).toBeInTheDocument()
    // Paginated and infinite row queries would send partMask 0 or include BUNDLE_MASK_QUERY_RESULTS.
    expect(sentRequests.map(request => request.partMask)).toContain(
      COHORT_BUILDER_PART_MASK,
    )
    expect(
      sentRequests.filter(
        request =>
          request.partMask === 0 ||
          (request.partMask & BUNDLE_MASK_QUERY_RESULTS) !== 0,
      ),
    ).toEqual([])
  })

  it('shows horizontal bar charts of the cohort, which cannot change the cohort', async () => {
    const user = userEvent.setup()
    renderCohortBuilder({ facetsToPlot: ['sex'] })

    const plot = await screen.findByRole('figure')
    expect(
      within(plot).queryByRole('button', { name: /^Filter by/ }),
    ).not.toBeInTheDocument()

    await user.click(
      await within(plot).findByRole('button', {
        name: 'Expand to large graph',
      }),
    )
    const dialog = await screen.findByRole('dialog')
    expect(
      await within(dialog).findByRole('combobox', { name: 'Chart Type' }),
    ).toHaveTextContent('Horizontal Bar Chart')
  })

  it('shows a loading indicator in place of the results while the cohort query runs', async () => {
    const user = userEvent.setup()
    let pendingQuery = Promise.withResolvers<void>()
    server.use(
      // Holds each query until the test releases it, then falls through to the mock handlers.
      http.post(/\/table\/query\/async\/start$/, () => pendingQuery.promise),
      ...getCohortBuilderHandlers({ profile: ELITE_MOCK_PROFILE }),
    )
    render(<CohortBuilder participantsTableId={participantsTableId} />, {
      wrapper: createWrapper(),
    })

    expect(await screen.findByRole('progressbar')).toBeInTheDocument()
    pendingQuery.resolve()
    await screen.findByText(participantCount(approximateAllParticipantsCount))
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

    pendingQuery = Promise.withResolvers<void>()
    await user.click(screen.getByRole('combobox', { name: 'Property' }))
    await user.click(await screen.findByRole('option', { name: 'Race' }))
    await user.click(
      await screen.findByRole('button', { name: 'Black or African American' }),
    )
    await user.click(screen.getByRole('button', { name: 'Update Results' }))

    expect(await screen.findByRole('progressbar')).toBeInTheDocument()
    expect(
      screen.getByText(participantCount(approximateAllParticipantsCount)),
    ).not.toBeVisible()
    expect(screen.getByRole('button', { name: 'Update Results' })).toBeVisible()
    pendingQuery.resolve()
    // 243 participants, rounded down.
    expect(await screen.findByText(participantCount('≈ 240'))).toBeVisible()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('shows a facet value count below the suppression threshold as below it', async () => {
    const user = userEvent.setup()
    server.use(...getCohortBuilderHandlers({ profile: maskingEliteProfile }))
    render(
      <CohortBuilder
        participantsTableId={participantsTableId}
        facetsToPlot={['race']}
      />,
      { wrapper: createWrapper() },
    )

    // The collapsed legend lists only the most frequent values, so expand it to see the rarest.
    await user.click(
      await within(await screen.findByRole('figure')).findByRole('button', {
        name: 'Expand to large graph',
      }),
    )
    const dialog = await screen.findByRole('dialog')
    // 7 participants: fewer than the suppression threshold of 20.
    const rareValue = await within(dialog).findByText(
      'American Indian or Alaska Native',
    )
    expect(within(rareValue.parentElement!).getByText('< 20')).toBeVisible()
  })

  it('replaces only the results with a below-threshold notice, and keeps the cohort editable', async () => {
    const user = userEvent.setup()
    // Masking, rather than excluding, keeps the rare value listed so it can be selected.
    server.use(...getCohortBuilderHandlers({ profile: maskingEliteProfile }))
    render(<CohortBuilder participantsTableId={participantsTableId} />, {
      wrapper: createWrapper(),
    })
    await screen.findByText(participantCount(approximateAllParticipantsCount))

    // 7 participants: fewer than the suppression threshold of 20.
    await user.click(screen.getByRole('combobox', { name: 'Property' }))
    await user.click(await screen.findByRole('option', { name: 'Race' }))
    const rarePill = await screen.findByRole('button', {
      name: 'American Indian or Alaska Native',
    })
    await user.click(rarePill)
    await user.click(screen.getByRole('button', { name: 'Update Results' }))

    expect(
      await screen.findByText('A minimum of 20 participants is required'),
    ).toBeInTheDocument()

    await user.click(rarePill)
    await user.click(screen.getByRole('button', { name: 'Update Results' }))

    expect(
      await screen.findByText(
        participantCount(approximateAllParticipantsCount),
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('A minimum of 20 participants is required'),
    ).not.toBeInTheDocument()
  })

  it('shows the zero-count state when no participants match', async () => {
    const emptyTableId = 'syn90000099'
    registerTableQueryResult(
      { sql: `SELECT * FROM ${emptyTableId}` },
      {
        concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
        queryCount: 0,
        selectColumns: [],
        columnModels: [],
        facets: [],
      },
    )
    render(<CohortBuilder participantsTableId={emptyTableId} />, {
      wrapper: createWrapper(),
    })

    expect(
      await screen.findByText(COHORT_BUILDER_ZERO_COUNT_TEXT),
    ).toBeInTheDocument()
  })

  it('asks a signed-out user to sign in, without querying', async () => {
    renderCohortBuilder({}, 'AGGREGATE_ONLY', false)

    expect(await screen.findByText('Sign In')).toBeInTheDocument()
    expect(screen.getByText(COHORT_DISCOVERY_DESCRIPTION)).toBeVisible()
    expect(screen.queryByText(DEFAULT_COHORT_BUILDER_AUDIT_NOTICE)).toBeNull()
    expect(sentRequests).toEqual([])
  })

  it('opens and closes the How to Use instructions from the Cohort Discovery banner', async () => {
    const user = userEvent.setup()
    renderCohortBuilder()

    expect(screen.getByText(COHORT_DISCOVERY_DESCRIPTION)).toBeVisible()
    await user.click(
      screen.getByRole('button', { name: HOW_TO_USE_COHORT_DISCOVERY_TITLE }),
    )
    const dialog = await screen.findByRole('dialog', {
      name: HOW_TO_USE_COHORT_DISCOVERY_TITLE,
    })
    expect(within(dialog).getByText('Condition groups')).toBeVisible()

    await user.click(
      within(dialog).getByRole('button', {
        name: HOW_TO_USE_QUERY_BUILDER_CONFIRM_TEXT,
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  describe('sample queries', () => {
    const sampleName = 'Methylation data, without dementia'
    const sampleQueries: CohortBuilderProps['sampleQueries'] = {
      [sampleName]: {
        combinator: 'AND',
        children: [
          {
            columnName: 'assay',
            op: 'is_any_of',
            values: ['methylationArray'],
          },
          {
            combinator: 'OR',
            not: true,
            children: [
              { columnName: 'hasDementia', op: 'is_any_of', values: ['true'] },
            ],
          },
        ],
      },
      'Living participants': {
        combinator: 'AND',
        children: [
          {
            columnName: 'mortalityStatus',
            op: 'is_any_of',
            values: ['Living'],
          },
        ],
      },
    }

    async function loadSampleQuery(user: UserEvent, name: string) {
      await user.click(
        await screen.findByRole('combobox', { name: /^Try a sample query/ }),
      )
      await user.click(await screen.findByRole('option', { name }))
    }

    it('is not shown when no sample queries are configured', async () => {
      renderCohortBuilder()
      await screen.findByText(participantCount(approximateAllParticipantsCount))

      expect(
        screen.queryByRole('region', { name: SAMPLE_QUERY_TITLE }),
      ).not.toBeInTheDocument()
    })

    it('loads a sample query into the Query Builder, which Update Results applies', async () => {
      const user = userEvent.setup()
      renderCohortBuilder({ sampleQueries })
      await screen.findByText(participantCount(approximateAllParticipantsCount))

      await loadSampleQuery(user, sampleName)

      expect(
        screen.getByRole('combobox', { name: /^Try a sample query/ }),
      ).toHaveTextContent(sampleName)
      expect(
        screen.getByRole('group', { name: 'Filter condition on assay' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('group', { name: 'Filter condition on hasDementia' }),
      ).toBeInTheDocument()
      // Loading only edits the Query Builder; the cohort changes when the user applies it.
      expect(
        sentRequests.filter(request => request.query.additionalFilters),
      ).toEqual([])

      await user.click(screen.getByRole('button', { name: 'Update Results' }))

      await waitFor(() =>
        expect(
          sentRequests.find(request => request.query.additionalFilters)?.query
            .additionalFilters,
        ).toEqual([
          expect.objectContaining({
            concreteType: FILTER_GROUP_CONCRETE_TYPE_VALUE,
            operator: 'AND',
            children: [
              // assay is a list column, so "is any of" uses HAS.
              expect.objectContaining({
                concreteType:
                  'org.sagebionetworks.repo.model.table.ColumnMultiValueFunctionQueryFilter',
                columnName: 'assay',
                function: 'HAS',
                values: ['methylationArray'],
              }),
              expect.objectContaining({
                concreteType: FILTER_GROUP_CONCRETE_TYPE_VALUE,
                operator: 'OR',
                not: true,
                children: [
                  expect.objectContaining({
                    columnName: 'hasDementia',
                    operator: 'IN',
                    values: ['true'],
                  }),
                ],
              }),
            ],
          }),
        ]),
      )
    })

    it('replaces the Query Builder tree, and can reload a sample after it is edited', async () => {
      const user = userEvent.setup()
      renderCohortBuilder({ sampleQueries })
      await screen.findByText(participantCount(approximateAllParticipantsCount))
      const selector = await screen.findByRole('combobox', {
        name: /^Try a sample query/,
      })
      expect(selector).toHaveTextContent(SAMPLE_QUERY_PLACEHOLDER)

      await loadSampleQuery(user, sampleName)
      await loadSampleQuery(user, 'Living participants')
      expect(
        screen.getAllByRole('group', { name: /^Filter condition/ }),
      ).toHaveLength(1)
      expect(
        screen.getByRole('group', {
          name: 'Filter condition on mortalityStatus',
        }),
      ).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Remove condition' }))
      expect(selector).toHaveTextContent(SAMPLE_QUERY_PLACEHOLDER)

      await loadSampleQuery(user, 'Living participants')
      expect(
        screen.getByRole('group', {
          name: 'Filter condition on mortalityStatus',
        }),
      ).toBeInTheDocument()
    })
  })

  describe('deep linking', { timeout: 30_000 }, () => {
    const conditions: CohortBuilderProps['sampleQueries'] = {
      'Methylation data, female': {
        combinator: 'AND',
        children: [
          {
            columnName: 'assay',
            op: 'is_any_of',
            values: ['methylationArray'],
          },
          { columnName: 'sex', op: 'is_any_of', values: ['Female'] },
        ],
      },
    }

    const { asyncUtilTimeout } = getConfig()
    beforeAll(() => configure({ asyncUtilTimeout: 5_000 }))
    afterAll(() => configure({ asyncUtilTimeout }))
    afterEach(() => {
      window.history.replaceState(null, '', '/')
    })

    it('saves the applied Query Builder conditions in the URL, and restores them into the Query Builder', async () => {
      const user = userEvent.setup()
      const { unmount } = renderCohortBuilder({
        sampleQueries: conditions,
        shouldDeepLink: true,
      })
      await screen.findByText(participantCount(approximateAllParticipantsCount))
      await user.click(
        await screen.findByRole('combobox', { name: /^Try a sample query/ }),
      )
      await user.click(
        await screen.findByRole('option', { name: 'Methylation data, female' }),
      )
      await user.click(screen.getByRole('button', { name: 'Update Results' }))

      let appliedFilters: QueryBundleRequest['query']['additionalFilters']
      await waitFor(() => {
        expect(window.location.search).toContain('qw0=')
        appliedFilters = sentRequests.find(
          request => request.query.additionalFilters,
        )?.query.additionalFilters
        expect(appliedFilters).toBeDefined()
      })
      const deepLink = window.location.pathname + window.location.search
      unmount()
      sentRequests = []
      window.history.replaceState(null, '', deepLink)

      renderCohortBuilder({ sampleQueries: conditions, shouldDeepLink: true })

      expect(
        await screen.findByRole('group', { name: 'Filter condition on assay' }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('group', { name: 'Filter condition on sex' }),
      ).toBeInTheDocument()
      await waitFor(() =>
        expect(
          sentRequests.find(request => request.query.additionalFilters)?.query
            .additionalFilters,
        ).toEqual(appliedFilters),
      )
    })

    describe('files panel', () => {
      const filesTableId = ELITE_MOCK_PROFILE.dataVirtualTableId
      const isFilesRowsRequest = (request: QueryBundleRequest) =>
        request.entityId === filesTableId &&
        (request.partMask & BUNDLE_MASK_QUERY_RESULTS) !== 0 &&
        request.query.cohorts !== undefined
      const cohortBuilder = (
        <CohortBuilder
          participantsTableId={participantsTableId}
          filesTableId={filesTableId}
          sampleQueries={{
            Female: {
              combinator: 'AND',
              children: [
                { columnName: 'sex', op: 'is_any_of', values: ['Female'] },
              ],
            },
          }}
          shouldDeepLink
        />
      )
      // The saved files query, read back onto a stand-in query: only its changes from the initial query are saved.
      const readSavedFilesQuery = () =>
        getQueryRequestFromLink(1, { sql: 'SELECT * FROM syn1' })
      // A cold restore waits on the participant query, then the files query; under a loaded test run that can take
      // longer than the default wait.
      const findSelectedPageTwo = () =>
        screen.findByRole('button', { name: 'page 2' }, { timeout: 15_000 })

      /**
       * Builds a cohort and goes to page 2 of its files, then unmounts and puts that page's URL back in the address bar.
       * Returns the saved files query.
       */
      async function saveFilesPageTwoLink(
        wrapper: NonNullable<RenderOptions['wrapper']>,
      ) {
        const user = userEvent.setup()
        const { unmount } = render(cohortBuilder, { wrapper })
        await user.click(
          await screen.findByRole('combobox', { name: /^Try a sample query/ }),
        )
        await user.click(await screen.findByRole('option', { name: 'Female' }))
        await user.click(screen.getByRole('button', { name: 'Update Results' }))
        await waitFor(() =>
          expect(sentRequests.some(isFilesRowsRequest)).toBe(true),
        )
        await user.click(
          await screen.findByRole('button', { name: 'Go to page 2' }),
        )
        await waitFor(() => expect(window.location.search).toContain('qw1='))
        const deepLink = window.location.pathname + window.location.search
        const savedFilesQuery = await readSavedFilesQuery()
        unmount()
        sentRequests = []
        window.history.replaceState(null, '', deepLink)
        return { savedFilesQuery }
      }

      beforeEach(() => {
        server.use(...getCohortBuilderHandlers({ profile: ELITE_MOCK_PROFILE }))
      })

      it('restores the saved page from the URL when the results of the initial query are cached', async () => {
        // One wrapper, so one query cache, for both renders, as when returning to the page in the same session.
        const wrapper = createWrapper()
        const { savedFilesQuery } = await saveFilesPageTwoLink(wrapper)

        render(cohortBuilder, { wrapper })

        expect(await findSelectedPageTwo()).toHaveAttribute(
          'aria-current',
          'page',
        )
        await waitFor(async () =>
          expect(await readSavedFilesQuery()).toEqual(savedFilesQuery),
        )
      })

      it('requests only the saved page when nothing is cached', async () => {
        // The link the Female cohort's files page 2 saves: the cohort's Query Builder conditions, and the files offset.
        const participantsQuery = {
          sql: `SELECT * FROM ${participantsTableId}`,
        }
        const filesQuery = { sql: `SELECT * FROM ${filesTableId}` }
        const participantsParam = await generateCompressedQueryURL(
          '',
          0,
          {
            ...participantsQuery,
            additionalFilters: [
              {
                concreteType: FILTER_GROUP_CONCRETE_TYPE_VALUE,
                operator: 'AND',
                children: [
                  {
                    concreteType:
                      'org.sagebionetworks.repo.model.table.ColumnSingleValueQueryFilter',
                    columnName: 'sex',
                    operator: ColumnSingleValueFilterOperator.IN,
                    values: ['Female'],
                  },
                ],
              },
            ],
          },
          participantsQuery,
        )
        const filesParam = await generateCompressedQueryURL(
          '',
          1,
          { ...filesQuery, offset: DEFAULT_PAGE_SIZE },
          filesQuery,
        )
        window.history.replaceState(
          null,
          '',
          `/${participantsParam}&${filesParam.slice(1)}`,
        )

        render(cohortBuilder, { wrapper: createWrapper() })

        expect(await findSelectedPageTwo()).toHaveAttribute(
          'aria-current',
          'page',
        )
        expect(
          sentRequests
            .filter(isFilesRowsRequest)
            .map(request => request.query.offset),
        ).toEqual([DEFAULT_PAGE_SIZE])
      })
    })
  })

  it('does not offer the aggregate-only preview to a user who neither administers the participant source table nor is an ACT member', async () => {
    server.use(
      ...getCohortBuilderHandlers({
        profile: ELITE_MOCK_PROFILE,
        access: 'FULL',
        isACTMember: false,
      }),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    render(
      <CohortBuilder
        participantsTableId={participantsTableId}
        participantsSourceTableId={ELITE_MOCK_PROFILE.participantsSourceTableId}
      />,
      { wrapper: wrapperFn },
    )

    await screen.findByText(participantCount(allParticipantsCount))
    // The preview stays hidden while its permission and user bundle queries load, so wait for them to settle.
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(
      screen.queryByRole('button', { name: AGGREGATE_DATA_PREVIEW_TITLE }),
    ).not.toBeInTheDocument()
    expect(sentRequests.filter(r => r.aggregateDataPreview)).toEqual([])
  })

  it('approves only the participant VirtualTable in the preview when there is no Files/Datasets VirtualTable', async () => {
    const user = userEvent.setup()
    server.use(
      ...getCohortBuilderHandlers({
        profile: ELITE_MOCK_PROFILE,
        access: 'FULL',
        isSourceAdministrator: true,
      }),
    )
    render(
      <CohortBuilder
        participantsTableId={participantsTableId}
        participantsSourceTableId={ELITE_MOCK_PROFILE.participantsSourceTableId}
      />,
      { wrapper: createWrapper() },
    )
    await screen.findByText(participantCount(allParticipantsCount))

    await user.click(
      await screen.findByRole('button', { name: AGGREGATE_DATA_PREVIEW_TITLE }),
    )
    await fillPreviewForm(user, ELITE_MOCK_PROFILE.suppressionThreshold)
    const requestsBeforePreview = sentRequests.length
    await user.click(
      screen.getByRole('button', { name: APPLY_PREVIEW_BUTTON_TEXT }),
    )

    await screen.findByText(COHORT_BUILDER_PREVIEW_NOTICE)
    await waitFor(() =>
      expect(sentRequests.length).toBeGreaterThan(requestsBeforePreview),
    )
    for (const request of sentRequests.slice(requestsBeforePreview)) {
      expect(request.aggregateDataPreview?.approvedVirtualTableIds).toEqual([
        participantsTableId,
      ])
    }
  })

  describe('applying the preview to the participant source table', () => {
    const sourceTableId = ELITE_MOCK_PROFILE.participantsSourceTableId
    let sentDataTypeRequests: ChangeDataTypeRequest[]
    let servedPaths: string[]
    const recordDataTypeRequest = async ({ request }: { request: Request }) => {
      if (
        request.method === 'PUT' &&
        new URL(request.url).pathname.endsWith(ENTITY_DATATYPE(sourceTableId))
      ) {
        sentDataTypeRequests.push(
          (await request.clone().json()) as ChangeDataTypeRequest,
        )
      }
    }
    const recordServedPath = ({ request }: { request: Request }) => {
      servedPaths.push(new URL(request.url).pathname)
    }
    beforeEach(() => {
      sentDataTypeRequests = []
      servedPaths = []
      server.events.on('request:start', recordDataTypeRequest)
      server.events.on('response:mocked', recordServedPath)
      // The toast container reads the reduced-motion preference, which jsdom lacks.
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
          matches: false,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      )
    })
    afterEach(() => {
      server.events.removeListener('request:start', recordDataTypeRequest)
      server.events.removeListener('response:mocked', recordServedPath)
      vi.unstubAllGlobals()
      // Toasts live in a module-level store, so one test's success toast would otherwise show in the next test.
      toast.remove()
    })

    function renderPreview(handlerOptions: CohortBuilderHandlersOptions) {
      server.use(
        ...getCohortBuilderHandlers({
          profile: ELITE_MOCK_PROFILE,
          ...handlerOptions,
        }),
      )
      render(
        <>
          <SynapseToastContainer />
          <CohortBuilder
            participantsTableId={participantsTableId}
            participantsSourceTableId={sourceTableId}
          />
        </>,
        { wrapper: createWrapper() },
      )
    }

    async function startPreview(user: UserEvent) {
      await user.click(
        await screen.findByRole('button', {
          name: AGGREGATE_DATA_PREVIEW_TITLE,
        }),
      )
      await fillPreviewForm(user, ELITE_MOCK_PROFILE.suppressionThreshold)
      await user.click(
        screen.getByRole('button', { name: APPLY_PREVIEW_BUTTON_TEXT }),
      )
      await screen.findByText(COHORT_BUILDER_PREVIEW_NOTICE)
    }

    it('lets an ACT member who can download the source table, but does not administer it, bind the previewed configuration once confirmed', async () => {
      const user = userEvent.setup()
      renderPreview({ access: 'FULL', isACTMember: true })
      await screen.findByText(participantCount(allParticipantsCount))

      await startPreview(user)
      // Only the previewed configuration is bound, not later edits to the form.
      await user.type(
        screen.getByRole('spinbutton', { name: /^Suppression threshold/ }),
        '0',
      )

      await user.click(
        screen.getByRole('button', { name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT }),
      )
      const cancelledDialog = await screen.findByRole('dialog', {
        name: getApplyToSourceTableTitle(sourceTableId),
      })
      await user.click(
        within(cancelledDialog).getByRole('button', { name: 'Cancel' }),
      )
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      expect(sentDataTypeRequests).toEqual([])

      await user.click(
        screen.getByRole('button', { name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT }),
      )
      const dialog = await screen.findByRole('dialog', {
        name: getApplyToSourceTableTitle(sourceTableId),
      })
      await user.click(
        within(dialog).getByRole('button', {
          name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT,
        }),
      )

      expect(
        await screen.findByText(
          getApplyToSourceTableSuccessMessage(sourceTableId),
        ),
      ).toBeInTheDocument()
      const expectedConfiguration: AggregateDataConfiguration = {
        sourceTableId,
        suppressionThreshold: ELITE_MOCK_PROFILE.suppressionThreshold,
        quasiIdentifierColumnNames: ['individualId'],
        countSuppressionStrategy: 'EXCLUDE_ROW',
        approvedVirtualTableIds: [participantsTableId],
        facetPostProcessingConfig: ELITE_MOCK_PROFILE.facetPostProcessingConfig,
      }
      expect(sentDataTypeRequests).toEqual([
        {
          dataType: 'AGGREGATE_DATA',
          aggregateDataConfiguration: expectedConfiguration,
        },
      ])
    })

    async function openApplyDialog(user: UserEvent) {
      renderPreview({ access: 'FULL', isACTMember: true })
      await screen.findByText(participantCount(allParticipantsCount))
      await startPreview(user)
      await user.click(
        screen.getByRole('button', { name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT }),
      )
      return screen.findByRole('dialog', {
        name: getApplyToSourceTableTitle(sourceTableId),
      })
    }

    const dataTypeUrl = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${ENTITY_DATATYPE(sourceTableId)}`

    it('keeps the dialog open with the server error when binding fails, and clears the error when reopened', async () => {
      const user = userEvent.setup()
      const dialog = await openApplyDialog(user)
      server.use(
        http.put(dataTypeUrl, () =>
          HttpResponse.json(
            {
              reason:
                "Must be a member of the 'Synapse Access and Compliance Team'",
            },
            { status: 403 },
          ),
        ),
      )

      await user.click(
        within(dialog).getByRole('button', {
          name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT,
        }),
      )

      expect(
        await within(dialog).findByText(YOU_ARE_NOT_AUTHORIZED_MESSAGE),
      ).toBeInTheDocument()
      expect(
        screen.queryByText(getApplyToSourceTableSuccessMessage(sourceTableId)),
      ).not.toBeInTheDocument()

      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      await user.click(
        screen.getByRole('button', { name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT }),
      )
      const reopenedDialog = await screen.findByRole('dialog', {
        name: getApplyToSourceTableTitle(sourceTableId),
      })
      expect(
        within(reopenedDialog).queryByText(YOU_ARE_NOT_AUTHORIZED_MESSAGE),
      ).not.toBeInTheDocument()
    })

    // Regression: closing the dialog mid-request used to hide the result of a bind the server still applied.
    it('cannot be closed while binding is in progress, and reports the result when the server answers', async () => {
      const user = userEvent.setup()
      const dialog = await openApplyDialog(user)
      const serverResponse = Promise.withResolvers<void>()
      server.use(
        http.put(dataTypeUrl, async () => {
          await serverResponse.promise
          return HttpResponse.json({
            objectId: sourceTableId,
            objectType: 'ENTITY',
            dataType: 'AGGREGATE_DATA',
          })
        }),
      )
      const confirmButton = within(dialog).getByRole('button', {
        name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT,
      })

      await user.click(confirmButton)
      await waitFor(() => expect(confirmButton).toBeDisabled())
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      ).toBeDisabled()
      await user.keyboard('{Escape}')
      expect(dialog).toBeInTheDocument()

      serverResponse.resolve()
      expect(
        await screen.findByText(
          getApplyToSourceTableSuccessMessage(sourceTableId),
        ),
      ).toBeInTheDocument()
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
    })

    it('does not let an administrator of the source table who is not an ACT member bind the preview', async () => {
      const user = userEvent.setup()
      renderPreview({
        access: 'FULL',
        isSourceAdministrator: true,
        isACTMember: false,
      })
      await screen.findByText(participantCount(allParticipantsCount))

      await startPreview(user)

      expect(
        screen.queryByRole('button', {
          name: APPLY_TO_SOURCE_TABLE_BUTTON_TEXT,
        }),
      ).not.toBeInTheDocument()
    })

    it('does not offer the preview to an ACT member with only aggregate-only access, whose previews the server ignores', async () => {
      renderPreview({ access: 'AGGREGATE_ONLY', isACTMember: true })

      await screen.findByText(participantCount(approximateAllParticipantsCount))
      await waitFor(() =>
        expect(servedPaths).toEqual(
          expect.arrayContaining([
            ENTITY_PERMISSIONS(sourceTableId),
            USER_BUNDLE,
          ]),
        ),
      )
      expect(
        screen.queryByRole('button', { name: AGGREGATE_DATA_PREVIEW_TITLE }),
      ).not.toBeInTheDocument()
    })
  })

  // Each test builds a cohort with the Query Builder, then each result waits on chained async query jobs (participants,
  // then files). When the whole suite is running, a single wait can exceed Testing Library's default and a whole test
  // can exceed the suite's per-test timeout.
  describe('Files/Datasets panel', { timeout: 30_000 }, () => {
    const { asyncUtilTimeout } = getConfig()
    beforeAll(() => configure({ asyncUtilTimeout: 5_000 }))
    afterAll(() => configure({ asyncUtilTimeout }))

    function renderWithFiles(
      handlerOptions: CohortBuilderHandlersOptions = {},
      props: Partial<CohortBuilderProps> = {},
    ) {
      const profile = handlerOptions.profile ?? ELITE_MOCK_PROFILE
      server.use(...getCohortBuilderHandlers(handlerOptions))
      render(
        <CohortBuilder
          participantsTableId={profile.participantsVirtualTableId}
          filesTableId={profile.dataVirtualTableId}
          {...props}
        />,
        { wrapper: createWrapper() },
      )
      return profile
    }

    async function buildCohort(property: string, values: string[]) {
      const user = userEvent.setup()
      await user.click(screen.getByRole('combobox', { name: 'Property' }))
      await user.click(await screen.findByRole('option', { name: property }))
      for (const value of values) {
        await user.click(await screen.findByRole('button', { name: value }))
      }
      await user.click(screen.getByRole('button', { name: 'Update Results' }))
    }

    function filesRequests(profile: CohortBuilderMockProfile) {
      return sentRequests.filter(
        request => request.entityId === profile.dataVirtualTableId,
      )
    }

    it('lets an administrator of the participant source table preview the participant and files queries the way an aggregate-only user sees them, keeping the cohort', async () => {
      const user = userEvent.setup()
      const profile = renderWithFiles(
        { access: 'FULL', isSourceAdministrator: true },
        {
          participantsSourceTableId:
            ELITE_MOCK_PROFILE.participantsSourceTableId,
        },
      )
      await screen.findByText(participantCount(allParticipantsCount))

      // 1,200 participants, but only 3 datasets: an approved user sees them, an aggregate-only user wouldn't.
      await buildCohort('Study', ['LLFS'])
      expect(
        await screen.findByText('3 files and datasets'),
      ).toBeInTheDocument()
      expect(sentRequests.filter(r => r.aggregateDataPreview)).toEqual([])

      await user.click(
        await screen.findByRole('button', {
          name: AGGREGATE_DATA_PREVIEW_TITLE,
        }),
      )
      const applyButton = screen.getByRole('button', {
        name: APPLY_PREVIEW_BUTTON_TEXT,
      })
      // The suppression threshold is required.
      expect(applyButton).toBeDisabled()
      await user.type(
        screen.getByRole('spinbutton', { name: /^Suppression threshold/ }),
        String(ELITE_MOCK_PROFILE.suppressionThreshold),
      )
      await user.click(
        screen.getByRole('combobox', { name: /^Facet post-processing/ }),
      )
      await user.click(screen.getByRole('option', { name: 'Rounding' }))
      // Rounding needs its bin width.
      expect(applyButton).toBeDisabled()
      await user.type(
        screen.getByRole('spinbutton', { name: /^Round to/ }),
        '5',
      )
      const requestsBeforePreview = sentRequests.length
      await user.click(applyButton)

      expect(
        await screen.findByText(
          'A minimum of 20 files and datasets is required',
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByText(COHORT_BUILDER_PREVIEW_NOTICE),
      ).toBeInTheDocument()
      const expectedPreview: AggregateDataConfiguration = {
        sourceTableId: ELITE_MOCK_PROFILE.participantsSourceTableId,
        suppressionThreshold: ELITE_MOCK_PROFILE.suppressionThreshold,
        quasiIdentifierColumnNames: ['individualId'],
        countSuppressionStrategy: 'EXCLUDE_ROW',
        approvedVirtualTableIds: [
          profile.participantsVirtualTableId,
          profile.dataVirtualTableId,
        ],
        facetPostProcessingConfig: ELITE_MOCK_PROFILE.facetPostProcessingConfig,
      }
      const previewRequests = sentRequests.slice(requestsBeforePreview)
      for (const request of previewRequests) {
        expect(request.aggregateDataPreview).toEqual(expectedPreview)
      }
      // The cohort survives the preview: the participant results and the files query still carry it.
      expect(
        previewRequests.filter(
          request =>
            request.entityId === participantsTableId &&
            request.partMask === COHORT_BUILDER_PART_MASK &&
            request.query.additionalFilters?.some(
              filter =>
                filter.concreteType === FILTER_GROUP_CONCRETE_TYPE_VALUE,
            ),
        ),
      ).not.toHaveLength(0)
      expect(filesRequests(profile).at(-1)?.query.cohorts).toHaveLength(1)

      const requestsBeforeStop = sentRequests.length
      await user.click(
        screen.getByRole('button', { name: STOP_PREVIEW_BUTTON_TEXT }),
      )
      expect(
        await screen.findByText('3 files and datasets'),
      ).toBeInTheDocument()
      expect(screen.queryByText(COHORT_BUILDER_PREVIEW_NOTICE)).toBeNull()
      // Results without the preview may come from the cache, so no request has to be sent.
      for (const request of sentRequests.slice(requestsBeforeStop)) {
        expect(request.aggregateDataPreview).toBeUndefined()
      }
    })

    it('previews with noise, sending its bin size and epsilon', async () => {
      const user = userEvent.setup()
      renderWithFiles(
        { access: 'FULL', isSourceAdministrator: true },
        {
          participantsSourceTableId:
            ELITE_MOCK_PROFILE.participantsSourceTableId,
        },
      )
      await screen.findByText(participantCount(allParticipantsCount))
      await user.click(
        await screen.findByRole('button', {
          name: AGGREGATE_DATA_PREVIEW_TITLE,
        }),
      )
      await user.type(
        screen.getByRole('spinbutton', { name: /^Suppression threshold/ }),
        String(ELITE_MOCK_PROFILE.suppressionThreshold),
      )
      await user.click(
        screen.getByRole('combobox', { name: /^Facet post-processing/ }),
      )
      // The server requires every previewed count to be obscured, so there is no option for exact counts.
      expect(
        screen.getAllByRole('option').map(option => option.textContent),
      ).toEqual(['Rounding', 'Noise'])
      await user.click(screen.getByRole('option', { name: 'Noise' }))
      const applyButton = screen.getByRole('button', {
        name: APPLY_PREVIEW_BUTTON_TEXT,
      })
      await user.type(
        screen.getByRole('spinbutton', { name: /^Epsilon/ }),
        '0.5',
      )
      // Noise also needs the width of the bins its counts are released from.
      expect(applyButton).toBeDisabled()
      await user.type(
        screen.getByRole('spinbutton', { name: /^Bin size/ }),
        '5',
      )
      const requestsBeforePreview = sentRequests.length
      await user.click(applyButton)

      expect(
        await screen.findByText(COHORT_BUILDER_PREVIEW_NOTICE),
      ).toBeInTheDocument()
      await waitFor(() =>
        expect(sentRequests.length).toBeGreaterThan(requestsBeforePreview),
      )
      for (const request of sentRequests.slice(requestsBeforePreview)) {
        expect(request.aggregateDataPreview?.facetPostProcessingConfig).toEqual(
          {
            algorithm: 'NOISE',
            parameters: {
              concreteType:
                'org.sagebionetworks.repo.model.FacetNoiseParameters',
              binSize: 5,
              epsilon: 0.5,
            },
          },
        )
      }
    })

    async function openPreviewAsSourceAdministrator() {
      const user = userEvent.setup()
      renderWithFiles(
        { access: 'FULL', isSourceAdministrator: true },
        {
          participantsSourceTableId:
            ELITE_MOCK_PROFILE.participantsSourceTableId,
        },
      )
      await screen.findByText(participantCount(allParticipantsCount))
      await user.click(
        await screen.findByRole('button', {
          name: AGGREGATE_DATA_PREVIEW_TITLE,
        }),
      )
      return user
    }

    it('brings the Query Builder back when a preview that withheld its values is stopped', async () => {
      const user = await openPreviewAsSourceAdministrator()
      // Above the source's 2,700 participants, so even the Query Builder's unfiltered value query is withheld.
      await fillPreviewForm(user, 5000)
      await user.click(
        screen.getByRole('button', { name: APPLY_PREVIEW_BUTTON_TEXT }),
      )
      await waitFor(() =>
        expect(
          screen.queryByRole('combobox', { name: 'Property' }),
        ).not.toBeInTheDocument(),
      )

      await user.click(
        screen.getByRole('button', { name: STOP_PREVIEW_BUTTON_TEXT }),
      )
      expect(
        await screen.findByRole('combobox', { name: 'Property' }),
      ).toBeInTheDocument()
    })

    it('sends quasi-identifier names trimmed, without blank ones', async () => {
      const user = await openPreviewAsSourceAdministrator()
      const quasiIdentifierInput = screen.getByRole('combobox', {
        name: 'Quasi-identifier columns',
      })
      await user.click(quasiIdentifierInput)
      // Removes the default individualId chip.
      await user.keyboard('{Backspace}')
      await user.type(quasiIdentifierInput, ' individualId {Enter}')
      await user.type(quasiIdentifierInput, '   {Enter}')
      await fillPreviewForm(user, ELITE_MOCK_PROFILE.suppressionThreshold)
      const requestsBeforePreview = sentRequests.length
      await user.click(
        screen.getByRole('button', { name: APPLY_PREVIEW_BUTTON_TEXT }),
      )

      await screen.findByText(COHORT_BUILDER_PREVIEW_NOTICE)
      await waitFor(() =>
        expect(sentRequests.length).toBeGreaterThan(requestsBeforePreview),
      )
      for (const request of sentRequests.slice(requestsBeforePreview)) {
        expect(
          request.aggregateDataPreview?.quasiIdentifierColumnNames,
        ).toEqual(['individualId'])
      }
    })

    it('lists every file and dataset, without a cohort, when no filters are applied', async () => {
      const profile = renderWithFiles()

      expect(
        await screen.findByText(
          `≈ ${(2070).toLocaleString()} files and datasets`,
        ),
      ).toBeInTheDocument()
      expect(filesRequests(profile)).not.toHaveLength(0)
      expect(
        filesRequests(profile).filter(
          request => request.query.cohorts || request.query.additionalFilters,
        ),
      ).toEqual([])
    })

    it('shows a loading indicator in the panel while the files query runs', async () => {
      const pendingFilesQuery = Promise.withResolvers<void>()
      renderWithFiles()
      // Registered after the mock handlers so it runs first. The files query is only sent once the participant count
      // has loaded, so it can't be sent before this.
      server.use(
        // Holds the files query until the test releases it, then falls through to the mock handlers.
        http.post(
          new RegExp(
            `/entity/${ELITE_MOCK_PROFILE.dataVirtualTableId}/table/query/async/start$`,
          ),
          () => pendingFilesQuery.promise,
        ),
      )
      await screen.findByText(participantCount(approximateAllParticipantsCount))

      const filesPanel = screen.getByRole('region', {
        name: COHORT_FILES_TITLE,
      })
      expect(await within(filesPanel).findByRole('progressbar')).toBeVisible()
      pendingFilesQuery.resolve()
      expect(
        await within(filesPanel).findByText(
          `≈ ${(2070).toLocaleString()} files and datasets`,
        ),
      ).toBeVisible()
      await within(filesPanel).findByRole('table')
      expect(
        within(filesPanel).queryByRole('progressbar'),
      ).not.toBeInTheDocument()
    })

    it("hands the participant cohort to the files query by reference, and lists the cohort's files and datasets", async () => {
      const profile = renderWithFiles()
      await screen.findByText(participantCount(approximateAllParticipantsCount))

      await buildCohort('Race', ['Black or African American'])

      expect(
        await screen.findByText('≈ 190 files and datasets'),
      ).toBeInTheDocument()
      const participantRequest = sentRequests.findLast(
        request =>
          request.entityId === profile.participantsVirtualTableId &&
          (request.query.additionalFilters?.length ?? 0) > 0,
      )!
      const filesRequest = filesRequests(profile).at(-1)!
      expect(filesRequest.query.cohorts).toEqual([
        {
          name: 'c1',
          query: {
            sql: `SELECT individualId FROM ${profile.participantsVirtualTableId}`,
            additionalFilters: participantRequest.query.additionalFilters,
          },
        },
      ])
      expect(filesRequest.query.additionalFilters).toEqual([
        {
          concreteType:
            'org.sagebionetworks.repo.model.table.ColumnCohortFilter',
          columnName: 'individualId',
          cohortName: 'c1',
          isDefiningCondition: true,
        },
      ])
    })

    it('shows a files-specific notice when a cohort matches fewer files and datasets than the threshold', async () => {
      renderWithFiles()
      await screen.findByText(participantCount(approximateAllParticipantsCount))

      // 1,200 participants, but only 3 datasets.
      await buildCohort('Study', ['LLFS'])

      expect(
        await screen.findByText(
          'A minimum of 20 files and datasets is required',
        ),
      ).toBeInTheDocument()
      expect(
        screen.getByText(participantCount(`≈ ${(1200).toLocaleString()}`)),
      ).toBeInTheDocument()
      expect(logClientError).not.toHaveBeenCalledWith(
        expect.anything(),
        cohortFilesBoundaryReport,
      )
    })

    it('shows the cohort-too-large state when the server rejects the cohort as too large', async () => {
      renderWithFiles({ maxCohortValues: 1000 })
      await screen.findByText(participantCount(approximateAllParticipantsCount))

      // 1,096 participants: more than this server's maximum of 1,000.
      await buildCohort('Sex', ['Male'])

      expect(await screen.findByText(COHORT_TOO_LARGE_TEXT)).toBeInTheDocument()
      expect(logClientError).not.toHaveBeenCalledWith(
        expect.anything(),
        cohortFilesBoundaryReport,
      )
    })

    it('shows an error banner and reports the error when the files query fails unexpectedly', async () => {
      renderWithFiles()
      // Registered after the mock handlers so it runs first.
      server.use(
        http.post(
          new RegExp(
            `/entity/${ELITE_MOCK_PROFILE.dataVirtualTableId}/table/query/async/start$`,
          ),
          () =>
            HttpResponse.json(
              { reason: 'Files query failed' },
              { status: 500 },
            ),
        ),
      )

      const filesPanel = await screen.findByRole('region', {
        name: COHORT_FILES_TITLE,
      })
      expect(
        await within(filesPanel).findByText('Files query failed'),
      ).toBeInTheDocument()
      await waitFor(() =>
        expect(logClientError).toHaveBeenCalledWith(
          expect.objectContaining({ status: 500 }),
          cohortFilesBoundaryReport,
        ),
      )
    })

    function getLargeProfile(
      participantCount: number,
    ): CohortBuilderMockProfile {
      return {
        ...ELITE_MOCK_PROFILE,
        participantsVirtualTableId: 'syn90000021',
        dataVirtualTableId: 'syn90000022',
        studies: [{ ...ELITE_MOCK_PROFILE.studies[0], participantCount }],
      }
    }

    it('does not send a cohort whose exact participant count is more than the server allows', async () => {
      const profile = renderWithFiles({
        profile: getLargeProfile(MAX_COHORT_PARTICIPANTS + 1),
        access: 'FULL',
      })
      const largeCount = participantCount(
        (MAX_COHORT_PARTICIPANTS + 1).toLocaleString(),
      )
      await screen.findByText(largeCount)

      // Every participant, as a cohort.
      await buildCohort('Sex', ['Female', 'Male', 'Unknown'])

      expect(await screen.findByText(COHORT_TOO_LARGE_TEXT)).toBeInTheDocument()
      expect(screen.getByText(largeCount)).toBeInTheDocument()
      expect(
        filesRequests(profile).filter(request => request.query.cohorts),
      ).toEqual([])
      expect(screen.queryByText(COHORT_FILES_ZERO_COUNT_TEXT)).toBeNull()
    })

    it('sends a cohort whose approximate participant count is over the maximum, and lets the server reject it', async () => {
      const profile = renderWithFiles({
        profile: getLargeProfile(MAX_COHORT_PARTICIPANTS + 5),
      })
      await screen.findByText(
        participantCount(`≈ ${(MAX_COHORT_PARTICIPANTS + 5).toLocaleString()}`),
      )

      // Every participant, as a cohort.
      await buildCohort('Sex', ['Female', 'Male', 'Unknown'])

      expect(await screen.findByText(COHORT_TOO_LARGE_TEXT)).toBeInTheDocument()
      expect(
        filesRequests(profile).filter(request => request.query.cohorts),
      ).not.toEqual([])
    })

    type DownloadListRequest = { path: string; body: unknown }
    function recordDownloadListRequests() {
      const downloadListRequests: DownloadListRequest[] = []
      const listener = async ({ request }: { request: Request }) => {
        const path = new URL(request.url).pathname
        if (request.method === 'POST' && path.includes('/download/list/add')) {
          downloadListRequests.push({
            path,
            body: await request.clone().json(),
          })
        }
      }
      server.events.on('request:start', listener)
      return {
        downloadListRequests,
        stop: () => server.events.removeListener('request:start', listener),
      }
    }

    it("adds the cohort's files to the Download List with the cohort query, at their current versions", async () => {
      const { downloadListRequests, stop } = recordDownloadListRequests()
      const user = userEvent.setup()
      const profile = renderWithFiles()
      await screen.findByText(participantCount(approximateAllParticipantsCount))
      await buildCohort('Race', ['Black or African American'])
      await screen.findByText('≈ 190 files and datasets')
      const filesQuery = filesRequests(profile).at(-1)!.query

      await user.click(screen.getByRole('button', { name: 'Download Options' }))
      const addMenuItem = await screen.findByRole('menuitem', {
        name: /Download List/,
      })
      expect(
        screen.queryByRole('menuitem', { name: 'Programmatic Options' }),
      ).not.toBeInTheDocument()
      await user.click(addMenuItem)
      // The confirmation offers Add once the Download List statistics job completes.
      await user.click(await screen.findByRole('button', { name: 'Add' }))

      await waitFor(() =>
        expect(
          downloadListRequests.filter(request =>
            request.path.endsWith('/download/list/add/async/start'),
          ),
        ).toHaveLength(1),
      )
      stop()
      const addRequest = downloadListRequests.find(request =>
        request.path.endsWith('/download/list/add/async/start'),
      )!.body as AddToDownloadListRequest
      const idColumn = getCohortBuilderColumnModels(
        getCohortBuilderSyntheticData(profile),
      ).dataReferences.find(column => column.name === 'id')!
      // A VirtualTable has no row versions, so the server would reject a request for specific versions.
      expect(addRequest).toMatchObject({
        useVersionNumber: false,
        query: {
          sql: filesQuery.sql,
          cohorts: filesQuery.cohorts,
          additionalFilters: filesQuery.additionalFilters,
          selectFileColumn: Number(idColumn.id),
        },
      })
    })

    it("exports the cohort's files and datasets as a CSV with the cohort definitions", async () => {
      const exportRequests: DownloadFromTableRequest[] = []
      const recordExportRequest = async ({ request }: { request: Request }) => {
        if (
          new URL(request.url).pathname.endsWith(
            '/table/download/csv/async/start',
          )
        ) {
          exportRequests.push(
            (await request.clone().json()) as DownloadFromTableRequest,
          )
        }
      }
      server.events.on('request:start', recordExportRequest)
      const user = userEvent.setup()
      const profile = renderWithFiles()
      await screen.findByText(participantCount(approximateAllParticipantsCount))
      await buildCohort('Race', ['Black or African American'])
      await screen.findByText('≈ 190 files and datasets')
      const filesQuery = filesRequests(profile).at(-1)!.query

      await user.click(screen.getByRole('button', { name: 'Download Options' }))
      await user.click(
        await screen.findByRole('menuitem', { name: 'Export Table' }),
      )
      const dialog = await screen.findByRole('dialog', {
        name: 'Download query results',
      })
      await user.click(within(dialog).getByRole('button', { name: 'Next' }))

      // The export only succeeds when the cohort its filter references is defined in the same request.
      expect(
        await within(dialog).findByRole('button', { name: 'Download' }),
      ).toBeInTheDocument()
      server.events.removeListener('request:start', recordExportRequest)
      expect(exportRequests).toHaveLength(1)
      expect(exportRequests[0]).toMatchObject({
        sql: filesQuery.sql,
        cohorts: filesQuery.cohorts,
        additionalFilters: filesQuery.additionalFilters,
      })
    })

    it('adds the selected files directly, and each selected dataset as the files it contains, without a confirmation', async () => {
      const { downloadListRequests, stop } = recordDownloadListRequests()
      const user = userEvent.setup()
      const profile = renderWithFiles()
      // jsdom has no matchMedia, which the toasts read for the reduced-motion preference.
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({
          matches: false,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      )
      onTestFinished(() => {
        vi.unstubAllGlobals()
      })
      render(<SynapseToastContainer />, { wrapper: createWrapper() })
      const { references } = getCohortBuilderSyntheticData(profile)
      await screen.findByText(participantCount(approximateAllParticipantsCount))
      await buildCohort('Race', ['Black or African American'])
      await screen.findByText('≈ 190 files and datasets')

      const table = await screen.findByRole('table')
      // Each row links to its file or dataset.
      const rows = (
        await within(table).findAllByRole('checkbox', { name: 'Select row' })
      ).map(checkbox => {
        const id = within(checkbox.closest('tr')!)
          .getAllByRole('link')
          .map(link => /syn\d+/.exec(link.getAttribute('href') ?? '')?.[0])
          .find(Boolean)!
        return { checkbox, id, type: references.get(id)?.referenceType }
      })
      const file = rows.find(row => row.type === 'FILE')!
      const dataset = rows.find(row => row.type === 'DATASET')!
      await user.click(file.checkbox)
      await user.click(dataset.checkbox)
      const addedToast = `${1 + MOCK_COHORT_DATASET_FILE_COUNT} files were added to your Download List.`
      // The file batch and the dataset query are sent together, in either order.
      const expectedRequests = [
        {
          path: '/repo/v1/download/list/add',
          body: { batchToAdd: [{ fileEntityId: file.id }] },
        },
        {
          path: '/repo/v1/download/list/add/async/start',
          body: {
            concreteType:
              'org.sagebionetworks.repo.model.download.AddToDownloadListRequest',
            query: { sql: `SELECT * FROM ${dataset.id}` },
          },
        },
      ]

      // From the row selection controls
      await user.click(
        screen.getByRole('button', { name: 'Add to Download List' }),
      )
      await waitFor(() => expect(downloadListRequests).toHaveLength(2))
      expect(await screen.findAllByText(addedToast)).toHaveLength(1)

      // From the Download Options menu
      await user.click(screen.getByRole('button', { name: 'Download Options' }))
      await user.click(
        await screen.findByRole('menuitem', { name: /Download List/ }),
      )
      await waitFor(() => expect(downloadListRequests).toHaveLength(4))
      stop()

      await waitFor(() =>
        expect(screen.getAllByText(addedToast)).toHaveLength(2),
      )
      for (const requests of [
        downloadListRequests.slice(0, 2),
        downloadListRequests.slice(2),
      ]) {
        expect(requests).toHaveLength(expectedRequests.length)
        expect(requests).toEqual(expect.arrayContaining(expectedRequests))
      }
      expect(screen.queryByRole('button', { name: 'Add' })).toBeNull()
    })

    describe('individualCount, a count the files VirtualTable computes', () => {
      /** The text of every individualCount cell in the files table, once its rows have loaded. */
      async function getIndividualCountCells(): Promise<string[]> {
        const filesPanel = await screen.findByRole('region', {
          name: COHORT_FILES_TITLE,
        })
        const table = await within(filesPanel).findByRole('table')
        await within(table).findAllByRole('checkbox', { name: 'Select row' })
        const columnIndex = within(table)
          .getAllByRole('columnheader')
          .findIndex(header => header.textContent === 'Individual Count')
        expect(columnIndex).toBeGreaterThan(-1)
        return within(table)
          .getAllByRole('row')
          .slice(1)
          .map(
            row =>
              within(row).getAllByRole('cell')[columnIndex].textContent ?? '',
          )
      }

      it('shows each rounded count as its bin', async () => {
        renderWithFiles()

        const cells = await getIndividualCountCells()
        expect(cells).not.toHaveLength(0)
        for (const cell of cells) {
          const [, binMin, binMax] = /^([\d,]+)–([\d,]+)$/.exec(cell) ?? []
          const roundTo = 5
          expect(Number(binMin.replaceAll(',', '')) % roundTo).toBe(0)
          expect(
            Number(binMax.replaceAll(',', '')) -
              Number(binMin.replaceAll(',', '')),
          ).toBe(roundTo - 1)
        }
      })

      it('shows a masked count as below the suppression threshold', async () => {
        renderWithFiles({ profile: maskingEliteProfile })

        const cells = await getIndividualCountCells()
        expect(cells).toContain(`< ${maskingEliteProfile.suppressionThreshold}`)
        for (const cell of cells.filter(cell => !cell.startsWith('<'))) {
          expect(cell).toMatch(/^[\d,]+–[\d,]+$/)
        }
      })

      it('shows each noised count as approximate', async () => {
        renderWithFiles({ profile: ADKP_MOCK_PROFILE })

        const cells = await getIndividualCountCells()
        expect(cells).not.toHaveLength(0)
        for (const cell of cells) {
          expect(cell).toMatch(/^≈ [\d,]+$/)
        }
      })

      it('shows the exact counts of a full-access read', async () => {
        renderWithFiles({ access: 'FULL' })

        const cells = await getIndividualCountCells()
        expect(cells).not.toHaveLength(0)
        for (const cell of cells) {
          expect(cell).toMatch(/^[\d,]+$/)
        }
        // Full access releases the counts below the suppression threshold too.
        expect(cells).toContain('1')
      })
    })
  })
})
