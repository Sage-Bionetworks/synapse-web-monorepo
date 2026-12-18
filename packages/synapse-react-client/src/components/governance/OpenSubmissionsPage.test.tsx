import { mockManagedACTAccessRequirement } from '@/mocks/accessRequirement/mockAccessRequirements'
import { getActMemberUserBundleHandler } from '@/mocks/msw/handlers/governanceHandlers'
import { server } from '@/mocks/msw/server'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { OpenSubmissionPage } from '@sage-bionetworks/synapse-client'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { MemoryRouter } from 'react-router'
import { AR_ID_LABEL } from './AccessRequirementCard'
import { REVIEW_REQUESTS_TEXT } from './AccessRequirementCardActions'
import { getWrongTypeText, LOAD_MORE_TEXT } from './governanceTexts'
import OpenSubmissionsPage, {
  getRequestCountText,
  NO_OPEN_SUBMISSIONS_TEXT,
} from './OpenSubmissionsPage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const TOU_TYPE = 'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement'

const MANAGED_AR_ID = String(mockManagedACTAccessRequirement.id)
/** Served by `mockTermsOfUseAccessRequirementResponse` as a Terms of Use requirement, replacing its default mock */
const TOU_AR_ID = '3'

/** The default handlers serve the managed access requirement; this one serves a type the dashboard cannot show */
function mockTermsOfUseAccessRequirementResponse() {
  server.use(
    http.get(`${REPO}/repo/v1/accessRequirement/${TOU_AR_ID}`, () =>
      HttpResponse.json({ id: Number(TOU_AR_ID), concreteType: TOU_TYPE }),
    ),
  )
}

function mockOpenSubmissionsResponses(pages: OpenSubmissionPage[]) {
  server.use(
    http.get(
      `${REPO}/repo/v1/dataAccessSubmission/openSubmissions`,
      ({ request }) => {
        const token = new URL(request.url).searchParams.get('nextPageToken')
        return HttpResponse.json(pages[token ? Number(token) : 0])
      },
    ),
  )
}

/** Records the IDs of the access requirements the page fetches */
function recordAccessRequirementRequests() {
  const requestedIds: string[] = []
  const record = ({ request }: { request: Request }) => {
    const match = /\/repo\/v1\/accessRequirement\/(\d+)$/.exec(
      new URL(request.url).pathname,
    )
    if (request.method === 'GET' && match) {
      requestedIds.push(match[1])
    }
  }
  server.events.on('request:start', record)
  return {
    requestedIds,
    stop: () => server.events.removeListener('request:start', record),
  }
}

function renderPage() {
  render(
    <MemoryRouter>
      <OpenSubmissionsPage />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
  return userEvent.setup()
}

describe('OpenSubmissionsPage', () => {
  it('shows each access requirement with its number of requests', async () => {
    server.use(getActMemberUserBundleHandler(REPO))
    mockTermsOfUseAccessRequirementResponse()
    mockOpenSubmissionsResponses([
      {
        openSubmissionList: [
          {
            accessRequirementId: MANAGED_AR_ID,
            numberOfSubmittedSubmission: 4,
          },
          { accessRequirementId: TOU_AR_ID, numberOfSubmittedSubmission: 1 },
        ],
      },
    ])
    renderPage()

    expect(await screen.findByText(getRequestCountText(4))).toBeInTheDocument()
    act(() => mockAllIsIntersecting(true))
    expect(
      await screen.findByText(`${AR_ID_LABEL} ${MANAGED_AR_ID}`),
    ).toBeInTheDocument()
    // The dashboard's card leads to the requirement's submissions
    expect(
      screen.getByRole('link', { name: REVIEW_REQUESTS_TEXT }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(getWrongTypeText(TOU_TYPE)),
    ).toBeInTheDocument()
  })

  it('loads an access requirement only once its card is in view', async () => {
    server.use(getActMemberUserBundleHandler(REPO))
    mockOpenSubmissionsResponses([
      {
        openSubmissionList: [
          {
            accessRequirementId: MANAGED_AR_ID,
            numberOfSubmittedSubmission: 4,
          },
        ],
      },
    ])
    const { requestedIds, stop } = recordAccessRequirementRequests()
    try {
      const { wrapperFn, queryClient } = createWrapperAndQueryClient()
      render(
        <MemoryRouter>
          <OpenSubmissionsPage />
        </MemoryRouter>,
        { wrapper: wrapperFn },
      )
      await screen.findByText(getRequestCountText(4))
      // Every request the page starts before its card is in view has settled
      await waitFor(() => expect(queryClient.isFetching()).toBe(0))
      expect(requestedIds).toEqual([])

      act(() => mockAllIsIntersecting(true))
      expect(
        await screen.findByText(`${AR_ID_LABEL} ${MANAGED_AR_ID}`),
      ).toBeInTheDocument()
      expect(requestedIds).toContain(MANAGED_AR_ID)
    } finally {
      stop()
    }
  })

  it('says when there are no open submissions', async () => {
    mockOpenSubmissionsResponses([{ openSubmissionList: [] }])
    renderPage()
    expect(
      await screen.findByText(NO_OPEN_SUBMISSIONS_TEXT),
    ).toBeInTheDocument()
  })

  it('shows the server error', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/dataAccessSubmission/openSubmissions`, () =>
        HttpResponse.json({ reason: 'Forbidden for you' }, { status: 403 }),
      ),
    )
    renderPage()
    expect(await screen.findByText('Forbidden for you')).toBeInTheDocument()
  })

  it('shows why an access requirement could not be loaded', async () => {
    mockOpenSubmissionsResponses([
      {
        openSubmissionList: [
          { accessRequirementId: '404', numberOfSubmittedSubmission: 1 },
        ],
      },
    ])
    server.use(
      http.get(`${REPO}/repo/v1/accessRequirement/404`, () =>
        HttpResponse.json({ reason: 'No such requirement' }, { status: 404 }),
      ),
    )
    renderPage()
    await screen.findByText(getRequestCountText(1))
    act(() => mockAllIsIntersecting(true))
    expect(await screen.findByText('No such requirement')).toBeInTheDocument()
  })

  it('loads more open submissions', async () => {
    mockTermsOfUseAccessRequirementResponse()
    mockOpenSubmissionsResponses([
      {
        openSubmissionList: [
          {
            accessRequirementId: MANAGED_AR_ID,
            numberOfSubmittedSubmission: 4,
          },
        ],
        nextPageToken: '1',
      },
      {
        openSubmissionList: [
          { accessRequirementId: TOU_AR_ID, numberOfSubmittedSubmission: 2 },
        ],
      },
    ])
    const user = renderPage()

    await user.click(
      await screen.findByRole('button', { name: LOAD_MORE_TEXT }),
    )
    expect(await screen.findByText(getRequestCountText(2))).toBeInTheDocument()
    act(() => mockAllIsIntersecting(true))
    // The second page's requirement is a Terms of Use requirement, which the dashboard reports
    expect(
      await screen.findByText(getWrongTypeText(TOU_TYPE)),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: LOAD_MORE_TEXT }),
      ).not.toBeInTheDocument(),
    )
  })
})
