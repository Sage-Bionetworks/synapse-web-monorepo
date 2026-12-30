import { CANCEL_BUTTON_TEXT } from '@/components/ConfirmationDialog/ConfirmationDialog'
import DateTimePicker from '@/components/DateTimePicker/DateTimePicker'
import { YOU_ARE_NOT_AUTHORIZED_MESSAGE } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { mockAccessorGroups } from '@/mocks/dataaccess/mockActReview'
import { resetMockGovernanceData } from '@/mocks/msw/handlers/governanceMockState'
import { server } from '@/mocks/msw/server'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_ID_3,
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
  MOCK_USER_NAME_3,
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
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { http, HttpResponse } from 'msw'
import {
  createMemoryRouter,
  DataRouter,
  RouterProvider,
  useLocation,
} from 'react-router'
import { NOTIFICATIONS_TITLE } from './AccessApprovalNotificationsDialog'
import {
  ACCESS_REQUIREMENT_MENU_TEXT,
  ACCESSOR_GROUP_ACTIONS_LABEL,
  NOTIFICATIONS_MENU_TEXT,
  REVOKE_CONFIRM_TEXT,
  REVOKE_SUCCESS_TEXT,
  REVOKE_TEXT,
} from './AccessorGroupRow'
import AccessorGroupsPage, {
  ACCESSOR_GROUPS_CSV_FILE_NAME,
  CLEAR_EXPIRES_BEFORE_LABEL,
  DOWNLOAD_CSV_TEXT,
  EXPAND_SEARCH_TEXT,
  EXPORT_CSV_TEXT,
  SUBMITTER_FILTER_LABEL,
} from './AccessorGroupsPage'
import {
  ACCESSOR_GROUPS_CSV_FIELDS,
  getAccessorGroupExpiresOnText,
} from './getAccessorGroupsCsv'
import {
  ACCESSOR_FILTER_LABEL,
  HIDE_AR_TEXT,
  LOAD_MORE_TEXT,
  SHOW_AR_TEXT,
} from './governanceTexts'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
// The MUI picker can't be driven in jsdom; the page's contract is what it does with the accepted value
vi.mock('@/components/DateTimePicker/DateTimePicker', () => ({
  default: vi.fn(() => null),
}))
const mockDateTimePicker = vi.mocked(DateTimePicker)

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

function getLocation(router: DataRouter) {
  const { pathname, search } = router.state.location
  return pathname + search
}

async function waitForRevokeButtons(count: number) {
  await waitFor(() =>
    expect(screen.getAllByRole('button', { name: REVOKE_TEXT })).toHaveLength(
      count,
    ),
  )
}

function spyOnObjectUrls() {
  const blobs: Blob[] = []
  const createObjectURL = vi
    .spyOn(URL, 'createObjectURL')
    .mockImplementation(blob => {
      blobs.push(blob as Blob)
      return 'blob:accessors'
    })
  const revokeObjectURL = vi
    .spyOn(URL, 'revokeObjectURL')
    .mockImplementation(() => undefined)
  return { blobs, createObjectURL, revokeObjectURL }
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

async function exportCsv(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: EXPORT_CSV_TEXT }))
  return screen.findByRole('link', { name: DOWNLOAD_CSV_TEXT })
}

async function revokeFirstGroup(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getAllByRole('button', { name: REVOKE_TEXT })[0])
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(REVOKE_CONFIRM_TEXT)).toBeVisible()
  await user.click(within(dialog).getByRole('button', { name: REVOKE_TEXT }))
  // Until the dialog has closed, the page behind it is hidden from queries
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
}

async function chooseUser(
  user: ReturnType<typeof userEvent.setup>,
  filterLabel: string,
  userName: string,
) {
  await user.type(screen.getByLabelText(filterLabel), userName)
  await user.click(
    await screen.findByRole('option', { name: new RegExp(userName) }),
  )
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

  it('shows each filter’s user in that filter', async () => {
    // No rows, so the only user badges are the filters'
    server.use(
      http.post(`${REPO_ORIGIN}${GROUPS_PATH}`, () =>
        HttpResponse.json({ results: [] }),
      ),
    )
    renderPage({
      submitterId: String(MOCK_USER_ID),
      accessorId: String(MOCK_USER_ID_2),
    })

    // UserSearchBox resolves the user's header, then its badge loads the profile
    const submitterFilter = screen.getByText(
      SUBMITTER_FILTER_LABEL,
    ).parentElement!
    const accessorFilter = screen.getByText(
      ACCESSOR_FILTER_LABEL,
    ).parentElement!
    expect(
      await within(submitterFilter).findByText(
        new RegExp(`@${MOCK_USER_NAME}\\b`),
        undefined,
        { timeout: 15000 },
      ),
    ).toBeVisible()
    expect(
      await within(accessorFilter).findByText(
        new RegExp(`@${MOCK_USER_NAME_2}\\b`),
        undefined,
        { timeout: 15000 },
      ),
    ).toBeVisible()
  })

  it.each([
    ['submitter', SUBMITTER_FILTER_LABEL, 'submitterId'],
    ['accessor', ACCESSOR_FILTER_LABEL, 'accessorId'],
  ] as const)(
    'writes the chosen %s to the URL',
    async (_name, label, filter) => {
      const { user, router } = renderPage({})

      await chooseUser(user, label, MOCK_USER_NAME_3)

      await waitFor(() =>
        expect(getLocation(router)).toBe(
          getActAccessApprovalsPath({ [filter]: String(MOCK_USER_ID_3) }),
        ),
      )
      expect(router.state.historyAction).toBe('REPLACE')
    },
  )

  it('writes the accepted expiration date to the URL in epoch milliseconds', () => {
    const { router } = renderPage({ submitterId: String(MOCK_USER_ID) })
    const expiresBefore = Date.parse('2029-05-06T07:08:00.000Z')

    act(() =>
      mockDateTimePicker.mock.lastCall![0].onAccept!(dayjs(expiresBefore), {
        validationError: null,
        source: 'view',
      }),
    )

    expect(getLocation(router)).toBe(
      getActAccessApprovalsPath({
        submitterId: String(MOCK_USER_ID),
        expiresBefore,
      }),
    )
    expect(router.state.historyAction).toBe('REPLACE')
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
    expect(screen.getByText(SUBMITTER_FILTER_LABEL)).toBeVisible()
    expect(screen.getByRole('button', { name: EXPORT_CSV_TEXT })).toBeVisible()
  })

  it('shows and hides the access requirement', async () => {
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    const arPath = `/repo/v1/accessRequirement/${MANAGED_AR_ID}`

    await user.click(screen.getByRole('button', { name: SHOW_AR_TEXT }))
    await waitFor(() => expect(getSent('GET', arPath)).toHaveLength(1))
    expect(screen.getByRole('button', { name: HIDE_AR_TEXT })).toBeVisible()

    await user.click(screen.getByRole('button', { name: HIDE_AR_TEXT }))
    expect(screen.getByRole('button', { name: SHOW_AR_TEXT })).toBeVisible()
  })

  it('expands the search to all access requirements in place', async () => {
    const { user, router } = renderPage({
      accessRequirementId: MANAGED_AR_ID,
      submitterId: String(MOCK_USER_ID),
    })

    await user.click(screen.getByRole('button', { name: EXPAND_SEARCH_TEXT }))

    expect(getLocation(router)).toBe(
      getActAccessApprovalsPath({ submitterId: String(MOCK_USER_ID) }),
    )
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('clears the expiration filter', async () => {
    const { user, router } = renderPage({
      expiresBefore: Date.parse('2028-01-01T00:00:00.000Z'),
    })

    await user.click(
      screen.getByRole('button', { name: CLEAR_EXPIRES_BEFORE_LABEL }),
    )

    expect(getLocation(router)).toBe(getActAccessApprovalsPath({}))
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('opens a group’s access requirement and notifications from its menu', async () => {
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    await waitForRevokeButtons(2)
    const [firstMenu] = screen.getAllByRole('button', {
      name: ACCESSOR_GROUP_ACTIONS_LABEL,
    })

    await user.click(firstMenu)
    await user.click(
      screen.getByRole('menuitem', { name: ACCESS_REQUIREMENT_MENU_TEXT }),
    )
    expect(
      await screen.findByRole('dialog', { name: ACCESS_REQUIREMENT_MENU_TEXT }),
    ).toBeVisible()
    await waitFor(() =>
      expect(
        getSent('GET', `/repo/v1/accessRequirement/${MANAGED_AR_ID}`),
      ).toHaveLength(1),
    )
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    await user.click(firstMenu)
    await user.click(
      screen.getByRole('menuitem', { name: NOTIFICATIONS_MENU_TEXT }),
    )
    expect(
      await screen.findByRole('dialog', { name: NOTIFICATIONS_TITLE }),
    ).toBeVisible()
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

  it('exports every group as CSV and revokes the file URL when it leaves', async () => {
    const { blobs, createObjectURL, revokeObjectURL } = spyOnObjectUrls()
    const { user, unmount } = renderPage({})
    await waitForRevokeButtons(2)

    const download = await exportCsv(user)

    expect(download).toHaveAttribute('href', 'blob:accessors')
    expect(download).toHaveAttribute('download', ACCESSOR_GROUPS_CSV_FILE_NAME)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    const [first, second, third] = mockAccessorGroups
    expect(await blobs[0].text()).toBe(
      [
        ACCESSOR_GROUPS_CSV_FIELDS.join(','),
        `${MOCK_USER_NAME}@synapse.org,${MOCK_USER_NAME}@synapse.org ${MOCK_USER_NAME_2}@synapse.org,${getAccessorGroupExpiresOnText(first.expiredOn)}`,
        `${MOCK_USER_NAME_2}@synapse.org,${MOCK_USER_NAME_2}@synapse.org,${getAccessorGroupExpiresOnText(second.expiredOn)}`,
        `${MOCK_USER_NAME_3}@synapse.org,${MOCK_USER_NAME_3}@synapse.org ${MOCK_USER_NAME}@synapse.org,${getAccessorGroupExpiresOnText(third.expiredOn)}`,
        '',
      ].join('\n'),
    )
    const exportBatch = getSent('GET', USER_GROUP_HEADERS_BATCH).find(
      r => (r.search.get('ids')?.split(',').length ?? 0) > 1,
    )
    expect(new Set(exportBatch?.search.get('ids')?.split(','))).toEqual(
      new Set([MOCK_USER_ID, MOCK_USER_ID_2, MOCK_USER_ID_3].map(String)),
    )

    expect(revokeObjectURL).not.toHaveBeenCalled()
    unmount()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:accessors')
  })

  it('drops the exported file once a group is revoked', async () => {
    const { revokeObjectURL } = spyOnObjectUrls()
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    await waitForRevokeButtons(2)
    await exportCsv(user)

    await revokeFirstGroup(user)

    expect(
      await screen.findByRole('button', { name: EXPORT_CSV_TEXT }),
    ).toBeVisible()
    expect(
      screen.queryByRole('link', { name: DOWNLOAD_CSV_TEXT }),
    ).not.toBeInTheDocument()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:accessors')
  })

  it('drops the exported file when a filter changes', async () => {
    const { revokeObjectURL } = spyOnObjectUrls()
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    await waitForRevokeButtons(2)
    await exportCsv(user)

    await user.click(screen.getByRole('button', { name: EXPAND_SEARCH_TEXT }))

    expect(screen.getByRole('button', { name: EXPORT_CSV_TEXT })).toBeVisible()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:accessors')
  })

  it('keeps the access requirement shown when a filter changes', async () => {
    const { user } = renderPage({ accessRequirementId: MANAGED_AR_ID })
    await user.click(screen.getByRole('button', { name: SHOW_AR_TEXT }))

    await chooseUser(user, SUBMITTER_FILTER_LABEL, MOCK_USER_NAME_3)

    // The mounted page now lists the new filters' groups
    await waitFor(async () =>
      expect(await getSentBodies('POST', GROUPS_PATH)).toContainEqual({
        accessRequirementId: MANAGED_AR_ID,
        submitterId: String(MOCK_USER_ID_3),
      }),
    )
    expect(screen.getByRole('button', { name: HIDE_AR_TEXT })).toBeVisible()
  })

  it('shows the server’s reason when the export fails', async () => {
    spyOnObjectUrls()
    const { user } = renderPage({})
    await waitForRevokeButtons(2)
    serveFailure('get', USER_GROUP_HEADERS_BATCH)

    await user.click(screen.getByRole('button', { name: EXPORT_CSV_TEXT }))

    expect(await screen.findByText(FAILURE_REASON)).toBeVisible()
    expect(
      screen.queryByRole('link', { name: DOWNLOAD_CSV_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('shows a failed export page once, with the loaded groups', async () => {
    serveNextPageFailure()
    const { user } = renderPage({})
    await waitForRevokeButtons(2)

    await user.click(screen.getByRole('button', { name: EXPORT_CSV_TEXT }))

    expect(await screen.findByText(FAILURE_REASON)).toBeVisible()
    expect(screen.getAllByText(FAILURE_REASON)).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: REVOKE_TEXT })).toHaveLength(2)
    expect(screen.getByRole('button', { name: EXPORT_CSV_TEXT })).toBeVisible()
    expect(
      screen.queryByRole('link', { name: DOWNLOAD_CSV_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('shows only the server’s error when the user may not review access', async () => {
    serveFailure('post', GROUPS_PATH, 403)
    renderPage({ accessRequirementId: MANAGED_AR_ID })

    expect(
      await screen.findByText(YOU_ARE_NOT_AUTHORIZED_MESSAGE),
    ).toBeVisible()
    for (const name of [SHOW_AR_TEXT, EXPORT_CSV_TEXT, REVOKE_TEXT]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
    expect(screen.queryByText(SUBMITTER_FILTER_LABEL)).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
