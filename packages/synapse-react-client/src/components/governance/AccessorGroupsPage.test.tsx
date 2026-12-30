import { CANCEL_BUTTON_TEXT } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { YOU_ARE_NOT_AUTHORIZED_MESSAGE } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { mockAccessorGroups } from '@/mocks/dataaccess/mockActReview'
import { resetMockGovernanceData } from '@/mocks/msw/handlers/governanceMockState'
import { server } from '@/mocks/msw/server'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_GROUP_HEADERS_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  AccessorGroupFilters,
  getActAccessApprovalsPath,
  parseActAccessApprovalsPlaceToken,
} from '@/utils/places/ActPlaceToken'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import {
  REVOKE_CONFIRM_TEXT,
  REVOKE_SUCCESS_TEXT,
  REVOKE_TEXT,
} from './AccessorGroupRow'
import AccessorGroupsPage from './AccessorGroupsPage'
import { LOAD_MORE_TEXT } from './governanceTexts'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const GROUPS_PATH = '/repo/v1/accessApproval/group'
const REVOKE_PATH = '/repo/v1/accessApproval/group/revoke'
// The shared mock serves two groups per page: two of this AR's, then one of another AR's
const MANAGED_AR_ID = mockAccessorGroups[0].accessRequirementId!
const FAILURE_REASON = 'The request could not be completed.'

type SentRequest = {
  method: string
  path: string
  search: URLSearchParams
  body: Promise<unknown>
}
let sentRequests: SentRequest[] = []

function recordRequest({ request }: { request: Request }) {
  const url = new URL(request.url)
  sentRequests.push({
    method: request.method,
    path: url.pathname,
    search: url.searchParams,
    body: request
      .clone()
      .text()
      .then((text): unknown => (text ? JSON.parse(text) : undefined)),
  })
}

function getSent(method: string, path: string) {
  return sentRequests.filter(r => r.method === method && r.path === path)
}

function getSentBodies(method: string, path: string) {
  return Promise.all(getSent(method, path).map(r => r.body))
}

/** Renders the page at its place, as the app does: a URL change passes the new filters to the mounted page */
function AccessApprovalsPlace() {
  const { token } = parsePlaceUrl(useLocation().pathname)!
  return (
    <AccessorGroupsPage filters={parseActAccessApprovalsPlaceToken(token)} />
  )
}

function renderPage(filters: AccessorGroupFilters) {
  const router = createMemoryRouter(
    [{ path: '*', element: <AccessApprovalsPlace /> }],
    { initialEntries: [getActAccessApprovalsPath(filters)] },
  )
  const { unmount } = render(<RouterProvider router={router} />, {
    wrapper: createWrapper(),
  })
  return { user: userEvent.setup(), router, unmount }
}

async function waitForRevokeButtons(count: number) {
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: REVOKE_TEXT })).toHaveLength(
      count,
    ),
  )
}

function serveFailure(
  method: 'get' | 'post' | 'put',
  path: string,
  status = 400,
) {
  server.use(
    http[method](`${REPO_ORIGIN}${path}`, () =>
      HttpResponse.json({ reason: FAILURE_REASON }, { status }),
    ),
  )
}

/** Fails every request for a page after the first */
function serveNextPageFailure() {
  server.use(
    http.post(`${REPO_ORIGIN}${GROUPS_PATH}`, async ({ request }) => {
      const { nextPageToken } = (await request.clone().json()) as {
        nextPageToken?: string
      }
      return nextPageToken
        ? HttpResponse.json({ reason: FAILURE_REASON }, { status: 500 })
        : undefined
    }),
  )
}

async function revokeFirstGroup(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole('button', { name: REVOKE_TEXT })[0])
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(REVOKE_CONFIRM_TEXT)).toBeVisible()
  await user.click(within(dialog).getByRole('button', { name: REVOKE_TEXT }))
  // Until the dialog has closed, the page behind it is hidden from queries
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
}

describe('AccessorGroupsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
    sentRequests = []
    resetMockGovernanceData()
    server.events.on('request:start', recordRequest)
  })
  afterEach(() => {
    server.events.removeListener('request:start', recordRequest)
  })

  it('asks for the groups the filters select and shows each one', async () => {
    const expiresBefore = Date.parse('2028-01-01T00:00:00.000Z')
    renderPage({
      accessRequirementId: MANAGED_AR_ID,
      submitterId: String(MOCK_USER_ID),
      accessorId: String(MOCK_USER_ID_2),
      expiresBefore,
    })

    await waitForRevokeButtons(1)
    expect(await getSentBodies('POST', GROUPS_PATH)).toEqual([
      {
        accessRequirementId: MANAGED_AR_ID,
        submitterId: String(MOCK_USER_ID),
        accessorId: String(MOCK_USER_ID_2),
        expireBefore: new Date(expiresBefore).toISOString(),
      },
    ])
    expect(
      await screen.findByText(`${MOCK_USER_NAME_2}@synapse.org`),
    ).toBeVisible()
  })

  it('shows each email from the request its badge makes', async () => {
    renderPage({ accessRequirementId: MANAGED_AR_ID })
    await waitForRevokeButtons(2)
    expect(
      (await screen.findAllByText(`${MOCK_USER_NAME_2}@synapse.org`))[0],
    ).toBeVisible()

    expect(
      getSent('GET', USER_GROUP_HEADERS_BATCH).every(
        r => r.search.get('ids')?.split(',').length === 1,
      ),
    ).toBe(true)
  })

  it('loads more groups', async () => {
    const { user } = renderPage({})
    await waitForRevokeButtons(2)

    await user.click(screen.getByRole('button', { name: LOAD_MORE_TEXT }))

    await waitForRevokeButtons(3)
    const bodies = (await getSentBodies('POST', GROUPS_PATH)) as {
      nextPageToken?: string
    }[]
    expect(bodies.map(body => body.nextPageToken)).toEqual([undefined, '2'])
    expect(
      screen.queryByRole('button', { name: LOAD_MORE_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('keeps the loaded groups and shows the error when more fail to load', async () => {
    serveNextPageFailure()
    const { user } = renderPage({})
    await waitForRevokeButtons(2)

    await user.click(screen.getByRole('button', { name: LOAD_MORE_TEXT }))

    expect(await screen.findByText(FAILURE_REASON)).toBeVisible()
    expect(screen.getAllByRole('button', { name: REVOKE_TEXT })).toHaveLength(2)
  })

  it('revokes a group after confirming, then reloads the groups', async () => {
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    await waitForRevokeButtons(2)

    await revokeFirstGroup(user)

    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(REVOKE_SUCCESS_TEXT, 'info'),
    )
    expect(await getSentBodies('PUT', REVOKE_PATH)).toEqual([
      {
        accessRequirementId: MANAGED_AR_ID,
        submitterId: mockAccessorGroups[0].submitterId,
      },
    ])
    await waitForRevokeButtons(1)
  })

  it('shows the server’s reason when a revoke fails', async () => {
    serveFailure('put', REVOKE_PATH)
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    await waitForRevokeButtons(2)

    await revokeFirstGroup(user)

    expect(await screen.findByText(FAILURE_REASON)).toBeVisible()
    expect(displayToast).not.toHaveBeenCalled()
    expect(screen.getAllByRole('button', { name: REVOKE_TEXT })).toHaveLength(2)
  })

  it('revokes nothing when the confirmation is cancelled', async () => {
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    await waitForRevokeButtons(2)

    await user.click(screen.getAllByRole('button', { name: REVOKE_TEXT })[0])
    await user.click(screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(await getSentBodies('PUT', REVOKE_PATH)).toHaveLength(0)
    expect(screen.getAllByRole('button', { name: REVOKE_TEXT })).toHaveLength(2)
  })

  it('shows only the server’s error when the user may not review access', async () => {
    serveFailure('post', GROUPS_PATH, 403)
    renderPage({ accessRequirementId: MANAGED_AR_ID })

    expect(
      await screen.findByText(YOU_ARE_NOT_AUTHORIZED_MESSAGE),
    ).toBeVisible()
    for (const name of [REVOKE_TEXT]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
