import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { MOCK_SUBMISSION_THREAD_ID } from '@/mocks/dataaccess/mockActReview'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getDataAccessManagementSubmissionPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import { AccessRequirementPlace } from '@/utils/places/AccessRequirementPlaceToken'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import AccessRequirementPage, {
  ACCESS_REQUIREMENT_TITLE,
} from './AccessRequirementPage'
import { INVALID_AR_ID_TEXT } from './governanceTexts'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const AR_ID = String(mockManagedACTAccessRequirement.id)
const AR_TITLE = `${ACCESS_REQUIREMENT_TITLE}: ${mockManagedACTAccessRequirement.name}`
// The mock submission that the mock thread belongs to
const THREAD_SUBMISSION_ID = '1'

function renderPage(
  place: AccessRequirementPlace,
  { signedIn = true }: { signedIn?: boolean } = {},
) {
  const router = createMemoryRouter(
    [{ path: '*', element: <AccessRequirementPage place={place} /> }],
    { initialEntries: ['/AccessRequirement:token'] },
  )
  render(<RouterProvider router={router} />, {
    wrapper: createWrapper(
      signedIn ? {} : { accessToken: undefined, isAuthenticated: false },
    ),
  })
  return router
}

function recordThreadRequests() {
  const onThreadRequest = vi.fn()
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes('/dataAccessSubmission/thread/')) {
      onThreadRequest()
    }
  })
  return onThreadRequest
}

function serveReviewerPermission(canReviewSubmissions: boolean) {
  server.use(
    http.get(`${REPO}/accessRequirement/:id/permissions`, () =>
      HttpResponse.json({ canReviewSubmissions }),
    ),
  )
}

afterEach(() => {
  server.events.removeAllListeners()
})

describe('AccessRequirementPage', () => {
  it.each<[string, AccessRequirementPlace]>([
    ['no AR_ID', {}],
    ['only a thread', { threadId: MOCK_SUBMISSION_THREAD_ID }],
  ])('reports an invalid ID for a place with %s', async (_, place) => {
    renderPage(place)
    expect(await screen.findByText(INVALID_AR_ID_TEXT)).toBeInTheDocument()
  })

  it('shows the requirement under its name', async () => {
    renderPage({ accessRequirementId: AR_ID })
    expect(
      await screen.findByRole('heading', { name: AR_TITLE }),
    ).toBeInTheDocument()
  })

  it("requests access for the requirement's first subject when the place names none", async () => {
    server.use(
      http.get(`${REPO}/accessRequirement/:id/status`, ({ params }) =>
        HttpResponse.json({
          accessRequirementId: params.id,
          concreteType:
            'org.sagebionetworks.repo.model.dataaccess.ManagedACTAccessRequirementStatus',
          isApproved: false,
        }),
      ),
    )
    renderPage({ accessRequirementId: AR_ID })
    await userEvent.click(
      await screen.findByRole('button', { name: /request access/i }),
    )
    const dialog = await screen.findByRole('dialog')
    const [firstSubject] = mockManagedACTAccessRequirement.subjectIds
    // The mock repo has no entity for the subject, so its ID stands in for its name
    expect(await within(dialog).findByText(firstSubject.id)).toBeInTheDocument()
  })

  it('shows the error when the requirement cannot be read', async () => {
    server.use(
      http.get(`${REPO}/accessRequirement/:id`, () =>
        HttpResponse.json({ reason: 'No such requirement' }, { status: 404 }),
      ),
    )
    renderPage({ accessRequirementId: '404404' })
    expect(await screen.findByText('No such requirement')).toBeInTheDocument()
  })

  it('shows the error when the reviewer check fails for a thread link', async () => {
    const reason = 'You are not allowed to read the permissions'
    server.use(
      http.get(`${REPO}/accessRequirement/:id/permissions`, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    renderPage({
      accessRequirementId: AR_ID,
      threadId: MOCK_SUBMISSION_THREAD_ID,
    })
    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('takes a reviewer from a thread link to the submission, replacing the history entry', async () => {
    serveReviewerPermission(true)
    const router = renderPage({
      accessRequirementId: AR_ID,
      threadId: MOCK_SUBMISSION_THREAD_ID,
    })
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getDataAccessManagementSubmissionPath(THREAD_SUBMISSION_ID),
      ),
    )
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('shows a non-reviewer the requirement from a thread link', async () => {
    serveReviewerPermission(false)
    const onThreadRequest = recordThreadRequests()
    const router = renderPage({
      accessRequirementId: AR_ID,
      threadId: MOCK_SUBMISSION_THREAD_ID,
    })
    expect(
      await screen.findByRole('heading', { name: AR_TITLE }),
    ).toBeInTheDocument()
    expect(onThreadRequest).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/AccessRequirement:token')
  })

  it('shows a signed-out user the requirement from a thread link', async () => {
    const onThreadRequest = recordThreadRequests()
    renderPage(
      { accessRequirementId: AR_ID, threadId: MOCK_SUBMISSION_THREAD_ID },
      { signedIn: false },
    )
    expect(
      await screen.findByRole('heading', { name: AR_TITLE }),
    ).toBeInTheDocument()
    expect(onThreadRequest).not.toHaveBeenCalled()
  })
})
