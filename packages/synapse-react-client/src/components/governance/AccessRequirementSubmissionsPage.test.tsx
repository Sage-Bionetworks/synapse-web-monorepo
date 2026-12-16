import { getDataAccessManagementSubmissionPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_HEADERS } from '@/utils/APIConstants'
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
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import AccessRequirementSubmissionsPage, {
  SUBMITTED_ON_TEXT,
} from './AccessRequirementSubmissionsPage'
import { SHOW_TEXT } from './AccessRequirementSubmissionRow'
import {
  ACT_DASHBOARD_LINK_TEXT,
  getWrongTypeText,
  INVALID_AR_ID_TEXT,
  LOAD_MORE_TEXT,
} from './governanceTexts'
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
  })

  it('shows when access would expire', async () => {
    mockSubmissionsResponses([{ results: [] }])
    renderPage({ accessRequirementId: AR_ID })

    expect(
      await screen.findByText(content =>
        content.startsWith(EXPIRES_ON_IF_APPROVED_TEXT),
      ),
    ).toBeVisible()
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
})
