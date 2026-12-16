import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { MembershipRequest } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import TeamOpenRequests, {
  ACCEPT_REQUEST_TEXT,
  DENY_REQUEST_TEXT,
  PENDING_JOIN_REQUESTS_TITLE,
  REQUEST_ACCEPTED_TEXT,
  REQUEST_REMOVED_TEXT,
} from './TeamOpenRequests'

vi.mock('@/components/ToastMessage/ToastMessage')

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const failWith403 = () =>
  HttpResponse.json({ reason: 'Not allowed' }, { status: 403 })
const TEAM_ID = '9001'
const REQUESTER_ID = String(MOCK_USER_ID)
const OTHER_REQUESTER_ID = String(MOCK_USER_ID_2)

const onAddMember = vi.fn()
const onDeleteRequest = vi.fn()
let openRequests: MembershipRequest[]
const repoRequests: string[] = []

function recordRepoRequest({ request }: { request: Request }) {
  if (request.url.startsWith(REPO)) {
    const url = new URL(request.url)
    repoRequests.push(`${request.method} ${url.pathname}${url.search}`)
  }
}

function useRequestHandlers() {
  server.use(
    http.get(`${REPO}/team/:id/openRequest`, () =>
      HttpResponse.json({
        results: openRequests,
        totalNumberOfResults: openRequests.length,
      }),
    ),
    http.put(`${REPO}/team/:id/member/:principalId`, ({ params }) => {
      onAddMember(params.id, params.principalId)
      openRequests = openRequests.filter(
        request => request.userId !== params.principalId,
      )
      return new HttpResponse(null, { status: 200 })
    }),
    http.delete(`${REPO}/membershipRequest/:id`, ({ params }) => {
      onDeleteRequest(params.id)
      openRequests = openRequests.filter(request => request.id !== params.id)
      return new HttpResponse(null, { status: 200 })
    }),
  )
}

function renderRequests() {
  render(<TeamOpenRequests teamId={TEAM_ID} />, { wrapper: createWrapper() })
  return userEvent.setup()
}

async function getRow(message: string) {
  const messageElement = await screen.findByText(message)
  return messageElement.parentElement!
}

describe('TeamOpenRequests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    openRequests = [
      {
        id: '1',
        teamId: TEAM_ID,
        userId: REQUESTER_ID,
        message: 'Please let me in',
        createdOn: '2026-01-02T03:04:05.000Z',
      },
      {
        id: '2',
        teamId: TEAM_ID,
        userId: OTHER_REQUESTER_ID,
        message: 'Me too',
      },
    ]
    useRequestHandlers()
    repoRequests.length = 0
    server.events.on('request:start', recordRepoRequest)
  })

  afterEach(() => {
    server.events.removeListener('request:start', recordRepoRequest)
  })

  it('renders nothing when the team has no open requests', async () => {
    openRequests = []
    const { container } = render(<TeamOpenRequests teamId={TEAM_ID} />, {
      wrapper: createWrapper(),
    })
    await waitFor(() => expect(container).toBeEmptyDOMElement())
    expect(
      screen.queryByRole('heading', { name: PENDING_JOIN_REQUESTS_TITLE }),
    ).not.toBeInTheDocument()
  })

  it('lists each request with its message', async () => {
    renderRequests()
    await screen.findByRole('heading', { name: PENDING_JOIN_REQUESTS_TITLE })
    expect(await screen.findByText('Please let me in')).toBeInTheDocument()
    expect(screen.getByText('Me too')).toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: ACCEPT_REQUEST_TEXT }),
    ).toHaveLength(2)
  })

  it("loads every requester's profile in one request and links to it", async () => {
    renderRequests()
    const requester = await screen.findByRole('link', {
      name: `@${MOCK_USER_NAME}`,
    })
    expect(requester).toHaveAttribute(
      'href',
      getProfilePlacePath({ userId: REQUESTER_ID }),
    )
    await screen.findByRole('link', { name: `@${MOCK_USER_NAME_2}` })
    const repoPath = new URL(REPO).pathname
    expect(
      repoRequests.filter(request =>
        request.startsWith(`POST ${repoPath}/userProfile`),
      ),
    ).toHaveLength(1)
    expect(
      repoRequests.filter(
        request =>
          /userGroupHeaders|\/bundle|redirect=false/.test(request) ||
          /^GET .*\/userProfile\/\d+$/.test(request),
      ),
    ).toEqual([])
  })

  it('shows why the requesters could not be loaded', async () => {
    server.use(
      http.post(`${REPO}/userProfile`, () =>
        HttpResponse.json({ reason: 'Profiles unavailable' }, { status: 500 }),
      ),
    )
    renderRequests()
    expect(await screen.findByText('Profiles unavailable')).toBeInTheDocument()
    expect(screen.getByText('Please let me in')).toBeInTheDocument()
  })

  it('accepts a request by adding the user, then refreshes the list', async () => {
    const user = renderRequests()
    const row = await getRow('Please let me in')
    await user.click(
      within(row).getByRole('button', { name: ACCEPT_REQUEST_TEXT }),
    )
    await waitFor(() =>
      expect(onAddMember).toHaveBeenCalledWith(TEAM_ID, REQUESTER_ID),
    )
    expect(displayToast).toHaveBeenCalledWith(REQUEST_ACCEPTED_TEXT, 'success')
    await waitFor(() =>
      expect(screen.queryByText('Please let me in')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Me too')).toBeInTheDocument()
  })

  it('denies a request by deleting it, then refreshes the list', async () => {
    const user = renderRequests()
    const row = await getRow('Me too')
    await user.click(
      within(row).getByRole('button', { name: DENY_REQUEST_TEXT }),
    )
    await waitFor(() => expect(onDeleteRequest).toHaveBeenCalledWith('2'))
    expect(onAddMember).not.toHaveBeenCalled()
    expect(displayToast).toHaveBeenCalledWith(REQUEST_REMOVED_TEXT, 'success')
    await waitFor(() =>
      expect(screen.queryByText('Me too')).not.toBeInTheDocument(),
    )
  })

  it('removes the section once the last request is handled', async () => {
    openRequests = openRequests.slice(0, 1)
    const user = renderRequests()
    const row = await getRow('Please let me in')
    await user.click(
      within(row).getByRole('button', { name: DENY_REQUEST_TEXT }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: PENDING_JOIN_REQUESTS_TITLE }),
      ).not.toBeInTheDocument(),
    )
  })

  it.each([
    [
      ACCEPT_REQUEST_TEXT,
      http.put(`${REPO}/team/:id/member/:principalId`, failWith403),
    ],
    [
      DENY_REQUEST_TEXT,
      http.delete(`${REPO}/membershipRequest/:id`, failWith403),
    ],
  ])(
    'shows why "%s" failed and keeps the request',
    async (buttonText, failingHandler) => {
      server.use(failingHandler)
      const user = renderRequests()
      const row = await getRow('Please let me in')
      await user.click(within(row).getByRole('button', { name: buttonText }))
      await waitFor(() =>
        expect(displayToast).toHaveBeenCalledWith('Not allowed', 'danger'),
      )
      expect(screen.getByText('Please let me in')).toBeInTheDocument()
    },
  )
})
