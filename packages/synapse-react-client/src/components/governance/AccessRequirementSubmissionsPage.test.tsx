import { getDataAccessManagementSubmissionPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { getActMemberUserBundleHandler } from '@/mocks/msw/handlers/governanceHandlers'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import { server } from '@/mocks/msw/server'
import mockRejectionReasonsTableQueryResultBundle from '@/mocks/query/mockRejectionReasonsTableQueryResultBundle'
import { REJECT_SUBMISSION_CANNED_RESPONSES_TABLE } from '@/utils/SynapseConstants'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_3,
  MOCK_USER_ID_2,
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
  MOCK_USER_NAME_3,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_HEADERS, USER_GROUP_HEADERS } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH,
  AccessRequirementSubmissionsFilters,
  getActDataAccessSubmissionsPath,
  parseActDataAccessSubmissionsPlaceToken,
} from '@/utils/places/ActPlaceToken'
import {
  DataaccessSubmission,
  EntityType,
  ManagedACTAccessRequirement,
  RestrictableObjectType,
  SubmissionPage,
  SubmissionPageRequest,
  SubmissionState,
  TermsOfUseAccessRequirement,
} from '@sage-bionetworks/synapse-client'
import { TYPE_FILTER } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import AccessRequirementSubmissionsPage, {
  SUBMITTED_ON_TEXT,
} from './AccessRequirementSubmissionsPage'
import { SHOW_TEXT } from './AccessRequirementSubmissionRow'
import { AR_ID_LABEL } from './AccessRequirementCard'
import {
  ACCESSOR_FILTER_LABEL,
  ACT_DASHBOARD_LINK_TEXT,
  APPROVE_TEXT,
  getWrongTypeText,
  HIDE_AR_TEXT,
  INVALID_AR_ID_TEXT,
  LOAD_MORE_TEXT,
  REJECT_TEXT,
  SHOW_AR_TEXT,
  STATE_FILTER_LABEL,
  STATE_FILTER_PLACEHOLDER,
} from './governanceTexts'
import { CERTIFIED_REQUIRED_TEXT } from './ManagedAccessRequirementSummary'
import { EXPIRES_ON_IF_APPROVED_TEXT } from './ProjectedExpirationDate'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const AR_ID = String(mockManagedACTAccessRequirement.id)

const submittedSubmission: DataaccessSubmission = {
  id: '111',
  accessRequirementId: AR_ID,
  state: SubmissionState.SUBMITTED,
  submittedOn: '2026-01-02T00:00:00.000Z',
  submittedBy: String(MOCK_USER_ID),
  researchProjectSnapshot: { institution: 'Sage Bionetworks' },
}
const rejectedSubmission: DataaccessSubmission = {
  id: '222',
  accessRequirementId: AR_ID,
  state: SubmissionState.REJECTED,
  rejectedReason: 'Missing IRB',
  submittedOn: '2026-01-01T00:00:00.000Z',
  submittedBy: String(MOCK_USER_ID),
}

function mockAccessRequirementResponse(ar: object | null) {
  server.use(
    http.get(`${REPO}/repo/v1/accessRequirement/:id`, () =>
      ar
        ? HttpResponse.json(ar)
        : HttpResponse.json({ reason: 'Not found' }, { status: 404 }),
    ),
  )
}

/** Answers each submissions request with the next page and records the requests */
function mockSubmissionsResponses(pages: SubmissionPage[]) {
  const requests: SubmissionPageRequest[] = []
  server.use(
    http.post(
      `${REPO}/repo/v1/accessRequirement/:id/submissions`,
      async ({ request }) => {
        const body = (await request.json()) as SubmissionPageRequest
        requests.push(body)
        const pageIndex = body.nextPageToken ? Number(body.nextPageToken) : 0
        return HttpResponse.json(pages[pageIndex])
      },
    ),
  )
  return requests
}

/** Records each submission state change the page sends */
function recordSubmissionStateChanges() {
  const stateChanges: unknown[] = []
  server.use(
    http.put(
      `${REPO}/repo/v1/dataAccessSubmission/:id`,
      async ({ request }) => {
        const change = (await request.json()) as { newState: string }
        stateChanges.push(change)
        return HttpResponse.json({
          ...submittedSubmission,
          state: change.newState,
        })
      },
    ),
  )
  return stateChanges
}

/** Renders the page with the filters of the current place, as the app's place wrapper does */
function PlacePage() {
  const { pathname } = useLocation()
  return (
    <AccessRequirementSubmissionsPage
      filters={parseActDataAccessSubmissionsPlaceToken(
        pathname.slice(pathname.indexOf(':') + 1),
      )}
    />
  )
}

function renderPage(filters: AccessRequirementSubmissionsFilters) {
  const router = createMemoryRouter([{ path: '*', element: <PlacePage /> }], {
    initialEntries: [getActDataAccessSubmissionsPath(filters)],
  })
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return { user: userEvent.setup(), router }
}

describe('AccessRequirementSubmissionsPage', () => {
  beforeAll(() => {
    registerTableQueryResult(
      { sql: `SELECT * FROM ${REJECT_SUBMISSION_CANNED_RESPONSES_TABLE}` },
      mockRejectionReasonsTableQueryResultBundle,
    )
  })

  it('shows the invalid ID text without an AR_ID', () => {
    renderPage({})
    expect(screen.getByText(INVALID_AR_ID_TEXT)).toBeInTheDocument()
  })

  it('shows the invalid ID text when the access requirement cannot be read', async () => {
    mockAccessRequirementResponse(null)
    renderPage({ accessRequirementId: AR_ID })
    expect(await screen.findByText(INVALID_AR_ID_TEXT)).toBeInTheDocument()
  })

  it('reports an access requirement that is not managed', async () => {
    const touAr: TermsOfUseAccessRequirement = {
      id: Number(AR_ID),
      concreteType:
        'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement',
    }
    mockAccessRequirementResponse(touAr)
    renderPage({ accessRequirementId: AR_ID })
    expect(
      await screen.findByText(getWrongTypeText(touAr.concreteType)),
    ).toBeInTheDocument()
  })

  it('shows the server error when the reviewer may not list submissions', async () => {
    server.use(
      http.post(`${REPO}/repo/v1/accessRequirement/:id/submissions`, () =>
        HttpResponse.json(
          { reason: 'Only ACT may review submissions' },
          { status: 403 },
        ),
      ),
    )
    renderPage({ accessRequirementId: AR_ID })
    expect(
      await screen.findByText('Only ACT may review submissions'),
    ).toBeInTheDocument()
    // None of the review controls can be used without access to the submissions
    expect(
      screen.queryByRole('button', { name: SHOW_AR_TEXT }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('combobox', { name: STATE_FILTER_LABEL }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('requests submissions with the URL filters, newest first, and lists them', async () => {
    const requests = mockSubmissionsResponses([
      { results: [submittedSubmission, rejectedSubmission] },
    ])
    renderPage({
      accessRequirementId: AR_ID,
      accessorId: String(MOCK_USER_ID),
      state: SubmissionState.SUBMITTED,
    })

    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(3))
    expect(requests[0]).toEqual({
      accessRequirementId: AR_ID,
      accessorId: String(MOCK_USER_ID),
      filterBy: SubmissionState.SUBMITTED,
      orderBy: 'CREATED_ON',
      isAscending: false,
    })
    expect(screen.getByText('Sage Bionetworks')).toBeInTheDocument()
    expect(screen.getByText('Missing IRB')).toBeInTheDocument()
    // Only a submitted request can be approved or rejected
    expect(screen.getAllByRole('button', { name: APPROVE_TEXT })).toHaveLength(
      1,
    )
    expect(screen.getAllByRole('button', { name: REJECT_TEXT })).toHaveLength(1)
  })

  it('opens each submission’s reviewer page in the app', async () => {
    mockSubmissionsResponses([{ results: [submittedSubmission] }])
    const { user, router } = renderPage({ accessRequirementId: AR_ID })

    await user.click(await screen.findByRole('link', { name: SHOW_TEXT }))
    expect(router.state.location.pathname).toBe(
      getDataAccessManagementSubmissionPath(submittedSubmission.id!),
    )
  })

  it('opens the ACT data access dashboard in the app', async () => {
    mockSubmissionsResponses([{ results: [] }])
    const { user, router } = renderPage({ accessRequirementId: AR_ID })

    await user.click(
      screen.getByRole('link', { name: ACT_DASHBOARD_LINK_TEXT }),
    )
    expect(router.state.location.pathname).toBe(
      ACT_DATA_ACCESS_SUBMISSION_DASHBOARD_PATH,
    )
  })

  it('toggles the Submitted On order', async () => {
    const requests = mockSubmissionsResponses([
      { results: [submittedSubmission] },
    ])
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(
      await screen.findByRole('button', { name: SUBMITTED_ON_TEXT }),
    )
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({ isAscending: true }),
    )
  })

  it('replaces the URL when the state filter changes', async () => {
    mockSubmissionsResponses([{ results: [] }])
    const { user, router } = renderPage({ accessRequirementId: AR_ID })

    await user.click(
      await screen.findByRole('combobox', { name: STATE_FILTER_LABEL }),
    )
    await user.click(
      screen.getByRole('option', { name: SubmissionState.APPROVED }),
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getActDataAccessSubmissionsPath({
          accessRequirementId: AR_ID,
          state: SubmissionState.APPROVED,
        }),
      ),
    )
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('removes the state and accessor filters from the URL when they are cleared', async () => {
    mockSubmissionsResponses([{ results: [] }])
    const { user, router } = renderPage({
      accessRequirementId: AR_ID,
      state: SubmissionState.APPROVED,
      accessorId: String(MOCK_USER_ID),
    })

    await user.click(
      await screen.findByRole('combobox', { name: STATE_FILTER_LABEL }),
    )
    await user.click(
      screen.getByRole('option', { name: STATE_FILTER_PLACEHOLDER }),
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getActDataAccessSubmissionsPath({
          accessRequirementId: AR_ID,
          accessorId: String(MOCK_USER_ID),
        }),
      ),
    )
    expect(router.state.historyAction).toBe('REPLACE')

    await screen.findByText(new RegExp(`@${MOCK_USER_NAME}`))
    // MUI shows the Autocomplete's clear button only on hover, so it has no accessible role until then
    await user.click(screen.getByTitle('Clear'))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getActDataAccessSubmissionsPath({ accessRequirementId: AR_ID }),
      ),
    )
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('approves a submission and refreshes the list', async () => {
    const requests = mockSubmissionsResponses([
      { results: [submittedSubmission] },
    ])
    const stateChanges = recordSubmissionStateChanges()
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(await screen.findByRole('button', { name: APPROVE_TEXT }))
    await waitFor(() => expect(requests).toHaveLength(2))
    expect(stateChanges).toEqual([
      expect.objectContaining({
        submissionId: submittedSubmission.id,
        newState: SubmissionState.APPROVED,
      }),
    ])
  })

  it('rejects a submission with a message and refreshes the list', async () => {
    const requests = mockSubmissionsResponses([
      { results: [submittedSubmission] },
    ])
    const stateChanges = recordSubmissionStateChanges()
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(await screen.findByRole('button', { name: REJECT_TEXT }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Reject Request?')).toBeInTheDocument()
    await user.click(
      within(dialog).getByRole('button', { name: 'Generate Email' }),
    )
    await user.click(
      await within(dialog).findByRole('button', {
        name: 'Reject and Notify Requester',
      }),
    )

    await waitFor(() => expect(requests).toHaveLength(2))
    expect(stateChanges).toEqual([
      expect.objectContaining({
        submissionId: submittedSubmission.id,
        newState: SubmissionState.REJECTED,
      }),
    ])
  })

  it('shows and hides the access requirement and its conditions', async () => {
    server.use(getActMemberUserBundleHandler(REPO))
    mockSubmissionsResponses([{ results: [] }])
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(await screen.findByRole('button', { name: SHOW_AR_TEXT }))
    expect(
      await screen.findByText(`${AR_ID_LABEL} ${AR_ID}`),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: CERTIFIED_REQUIRED_TEXT }),
    ).toBeChecked()

    await user.click(screen.getByRole('button', { name: HIDE_AR_TEXT }))
    expect(
      screen.queryByRole('checkbox', { name: CERTIFIED_REQUIRED_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('loads more submissions', async () => {
    mockSubmissionsResponses([
      { results: [submittedSubmission], nextPageToken: '1' },
      { results: [rejectedSubmission] },
    ])
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(
      await screen.findByRole('button', { name: LOAD_MORE_TEXT }),
    )
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(3))
    expect(
      screen.queryByRole('button', { name: LOAD_MORE_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('keeps the loaded submissions when loading more fails', async () => {
    let submissionsRequestCount = 0
    server.use(
      http.post(`${REPO}/repo/v1/accessRequirement/:id/submissions`, () => {
        submissionsRequestCount += 1
        return submissionsRequestCount === 1
          ? HttpResponse.json({
              results: [submittedSubmission],
              nextPageToken: '1',
            })
          : HttpResponse.json({ reason: 'Network trouble' }, { status: 500 })
      }),
    )
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(
      await screen.findByRole('button', { name: LOAD_MORE_TEXT }),
    )
    expect(await screen.findByText('Network trouble')).toBeVisible()
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(
      screen.getByRole('combobox', { name: STATE_FILTER_LABEL }),
    ).toBeVisible()
  })

  it('shows when access would expire without showing the access requirement', async () => {
    mockSubmissionsResponses([{ results: [] }])
    renderPage({ accessRequirementId: AR_ID })

    expect(
      await screen.findByText(content =>
        content.startsWith(EXPIRES_ON_IF_APPROVED_TEXT),
      ),
    ).toBeVisible()
    expect(
      screen.queryByRole('checkbox', { name: CERTIFIED_REQUIRED_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('fetches the headers of every covered entity in one request', async () => {
    const coveringAr: ManagedACTAccessRequirement = {
      ...mockManagedACTAccessRequirement,
      subjectIds: [
        { id: 'syn1', type: RestrictableObjectType.ENTITY },
        { id: 'syn2', type: RestrictableObjectType.ENTITY },
      ],
    }
    mockAccessRequirementResponse(coveringAr)
    mockSubmissionsResponses([{ results: [] }])
    const headerRequests: unknown[] = []
    server.use(
      http.post(`${REPO}${ENTITY_HEADERS}`, async ({ request }) => {
        headerRequests.push(await request.json())
        return HttpResponse.json({
          totalNumberOfResults: 2,
          results: ['syn1', 'syn2'].map(id => ({
            id,
            name: `File ${id}`,
            type: EntityType.file,
          })),
        })
      }),
    )
    renderPage({ accessRequirementId: AR_ID })

    expect(await screen.findByText('File syn1')).toBeVisible()
    expect(screen.getByText('File syn2')).toBeVisible()
    expect(headerRequests).toEqual([
      { references: [{ targetId: 'syn1' }, { targetId: 'syn2' }] },
    ])
  })

  it('shows a covered entity whose header is not returned as its ID', async () => {
    const coveringAr: ManagedACTAccessRequirement = {
      ...mockManagedACTAccessRequirement,
      subjectIds: [
        { id: 'syn1', type: RestrictableObjectType.ENTITY },
        { id: 'syn2', type: RestrictableObjectType.ENTITY },
      ],
    }
    mockAccessRequirementResponse(coveringAr)
    mockSubmissionsResponses([{ results: [] }])
    server.use(
      http.post(`${REPO}${ENTITY_HEADERS}`, () =>
        HttpResponse.json({
          totalNumberOfResults: 1,
          results: [{ id: 'syn1', name: 'File syn1', type: EntityType.file }],
        }),
      ),
    )
    renderPage({ accessRequirementId: AR_ID })

    expect(await screen.findByText('File syn1')).toBeVisible()
    expect(screen.getByText('syn2')).toBeVisible()
  })

  it('loads the canned rejection reasons only once Reject is clicked', async () => {
    mockSubmissionsResponses([{ results: [submittedSubmission] }])
    const tableQueries: string[] = []
    const recordTableQuery = ({ request }: { request: Request }) => {
      if (request.url.includes('/table/query/async/start')) {
        tableQueries.push(request.url)
      }
    }
    server.events.on('request:start', recordTableQuery)
    try {
      const { user } = renderPage({ accessRequirementId: AR_ID })
      await screen.findByRole('button', { name: REJECT_TEXT })
      await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2))
      expect(tableQueries).toEqual([])

      await user.click(screen.getByRole('button', { name: REJECT_TEXT }))
      await waitFor(() => expect(tableQueries).not.toEqual([]))
    } finally {
      server.events.removeListener('request:start', recordTableQuery)
    }
  })

  it('keeps the sort order and the access requirement shown when a filter changes', async () => {
    server.use(getActMemberUserBundleHandler(REPO))
    const requests = mockSubmissionsResponses([
      { results: [submittedSubmission] },
    ])
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(await screen.findByRole('button', { name: SHOW_AR_TEXT }))
    await user.click(screen.getByRole('button', { name: SUBMITTED_ON_TEXT }))
    await user.click(screen.getByRole('combobox', { name: STATE_FILTER_LABEL }))
    await user.click(
      screen.getByRole('option', { name: SubmissionState.APPROVED }),
    )

    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({
        filterBy: SubmissionState.APPROVED,
        isAscending: true,
      }),
    )
    expect(screen.getByRole('button', { name: HIDE_AR_TEXT })).toBeVisible()
  })

  it('filters by a user only, writing the accessor to the URL', async () => {
    mockSubmissionsResponses([{ results: [] }])
    const searchTypeFilters: (string | null)[] = []
    server.use(
      http.get(`${REPO}${USER_GROUP_HEADERS}`, ({ request }) => {
        searchTypeFilters.push(
          new URL(request.url).searchParams.get('typeFilter'),
        )
        return HttpResponse.json({
          prefix: MOCK_USER_NAME_3,
          children: [
            {
              ownerId: String(MOCK_USER_ID_3),
              userName: MOCK_USER_NAME_3,
              isIndividual: true,
            },
          ],
        })
      }),
    )
    const { user, router } = renderPage({ accessRequirementId: AR_ID })

    await user.type(
      await screen.findByLabelText(ACCESSOR_FILTER_LABEL),
      MOCK_USER_NAME_3,
    )
    await user.click(
      await screen.findByRole('option', {
        name: new RegExp(MOCK_USER_NAME_3),
      }),
    )

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getActDataAccessSubmissionsPath({
          accessRequirementId: AR_ID,
          accessorId: String(MOCK_USER_ID_3),
        }),
      ),
    )
    expect(router.state.historyAction).toBe('REPLACE')
    expect(searchTypeFilters).not.toEqual([])
    expect(new Set(searchTypeFilters)).toEqual(
      new Set([TYPE_FILTER.USERS_ONLY]),
    )
  })

  it('shows the accessor the URL filters by', async () => {
    mockSubmissionsResponses([{ results: [] }])
    renderPage({
      accessRequirementId: AR_ID,
      accessorId: String(MOCK_USER_ID_2),
    })
    expect(
      await screen.findByText(new RegExp(`@${MOCK_USER_NAME_2}`)),
    ).toBeVisible()
  })

  it('shows why an approval failed', async () => {
    mockSubmissionsResponses([{ results: [submittedSubmission] }])
    server.use(
      http.put(`${REPO}/repo/v1/dataAccessSubmission/:id`, () =>
        HttpResponse.json(
          { reason: 'Submission was modified' },
          { status: 409 },
        ),
      ),
    )
    const { user } = renderPage({ accessRequirementId: AR_ID })

    await user.click(await screen.findByRole('button', { name: APPROVE_TEXT }))
    expect(
      await screen.findByText('Submission was modified'),
    ).toBeInTheDocument()
  })
})
