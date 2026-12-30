import { server } from '@/mocks/msw/server'
import { registerTableQueryResult } from '@/mocks/msw/handlers/tableQueryService'
import mockRejectionReasonsTableQueryResultBundle from '@/mocks/query/mockRejectionReasonsTableQueryResultBundle'
import {
  MOCK_USER_ID_2,
  MOCK_USER_NAME_2,
  MOCK_USER_NAME_3,
  MOCK_USER_ID_3,
} from '@/mocks/user/mock_user_profile'
import { VERIFICATION_SUBMISSIONS_PAGE_SIZE } from '@/synapse-queries/verificationSubmission/useVerificationSubmission'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getActPath, parseActPlaceToken } from '@/utils/places/ActPlaceToken'
import { parsePlaceUrl } from '@/utils/places/PlaceUrl'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { getSignedTokenEndpoint } from '@/utils/places/SignedTokenPlaceToken'
import { REJECT_VALIDATION_CANNED_RESPONSES_TABLE } from '@/utils/SynapseConstants'
import {
  VerificationStateEnum,
  VerificationSubmission,
} from '@sage-bionetworks/synapse-client'
import { YOU_ARE_NOT_AUTHORIZED_MESSAGE } from '@/components/error/ErrorBanner'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import {
  ACT_NOTES_LABEL,
  APPROVE_PROFILE_VALIDATION_TITLE,
  SUBMISSION_STATE_UPDATED_TEXT,
} from './ProfileValidationApproveDialog'
import {
  HISTORY_COLUMNS,
  PRIVATE_PROFILE_INFORMATION_TITLE,
  PROFILE_VALIDATION_DIALOG_TITLES,
  PUBLIC_PROFILE_INFORMATION_TITLE,
  REJECTION_REASON_TITLE,
} from './ProfileValidationSubmissionDialog'
import ProfileValidationSubmissionsPage, {
  CLEAR_STATE_FILTER_LABEL,
  CLEAR_USER_FILTER_LABEL,
  PROFILE_VALIDATION_COLUMNS,
  PROFILE_VALIDATION_SUBMISSIONS_TITLE,
} from './ProfileValidationSubmissionsPage'
import {
  APPROVE_TEXT,
  REJECT_TEXT,
  STATE_FILTER_PLACEHOLDER,
  SUSPEND_TEXT,
} from './governanceTexts'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const FILE = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/file/v1`

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockedDisplayToast = vi.mocked(displayToast)

function makeSubmission(
  id: number,
  state: VerificationStateEnum,
  overrides: Partial<VerificationSubmission> = {},
): VerificationSubmission {
  return {
    id: String(id),
    createdBy: String(9000 + id),
    createdOn: '2024-01-02T03:04:05.000Z',
    firstName: `First${id}`,
    lastName: `Last${id}`,
    company: `Company${id}`,
    location: `Location${id}`,
    orcid: `https://orcid.org/0000-0000-0000-${id}`,
    emails: [`user${id}@example.com`],
    stateHistory: [
      {
        createdOn: '2024-01-02T03:04:05.000Z',
        createdBy: String(MOCK_USER_ID_2),
        state: VerificationStateEnum.SUBMITTED,
      },
      ...(state === VerificationStateEnum.SUBMITTED
        ? []
        : [
            {
              createdOn: '2024-02-03T04:05:06.000Z',
              createdBy: String(MOCK_USER_ID_3),
              state,
              reason: `Reason${id}`,
              notes: `Notes${id}`,
            },
          ]),
    ],
    attachments: [{ id: `${id}01`, fileName: `evidence${id}.pdf` }],
    ...overrides,
  }
}

const SUBMITTED = makeSubmission(1, VerificationStateEnum.SUBMITTED)
const APPROVED = makeSubmission(2, VerificationStateEnum.APPROVED)
const SUSPENDED = makeSubmission(3, VerificationStateEnum.SUSPENDED)

/** Requests to `GET /verificationSubmission`, by search params */
let listRequests: URLSearchParams[]
/** Requests to `POST /verificationSubmission/{id}/state` */
let stateRequests: { id: string; params: URLSearchParams; body: unknown }[]

function serveSubmissions(submissions: VerificationSubmission[]) {
  server.use(
    http.get(`${REPO}/verificationSubmission`, ({ request }) => {
      const params = new URL(request.url).searchParams
      listRequests.push(params)
      const offset = Number(params.get('offset') ?? 0)
      const limit = Number(params.get('limit'))
      return HttpResponse.json({
        results: submissions.slice(offset, offset + limit),
        totalNumberOfResults: submissions.length,
      })
    }),
    http.post(
      `${REPO}/verificationSubmission/:id/state`,
      async ({ request, params }) => {
        stateRequests.push({
          id: String(params.id),
          params: new URL(request.url).searchParams,
          body: await request.json(),
        })
        return new HttpResponse(null, { status: 201 })
      },
    ),
  )
}

/** Renders the page at its place, as the app does: a URL change passes the new filters to the mounted page */
function ActPlace() {
  const { token } = parsePlaceUrl(useLocation().pathname)!
  return (
    <ProfileValidationSubmissionsPage filters={parseActPlaceToken(token)} />
  )
}

function renderPage(path = getActPath()) {
  const router = createMemoryRouter([{ path: '*', element: <ActPlace /> }], {
    initialEntries: [path],
  })
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { router, queryClient, user: userEvent.setup() }
}

async function findRow(submission: VerificationSubmission) {
  const link = await screen.findByRole('link', { name: submission.createdBy })
  return link.closest('tr')!
}

describe('ProfileValidationSubmissionsPage', () => {
  beforeEach(() => {
    listRequests = []
    stateRequests = []
    mockedDisplayToast.mockClear()
  })

  it('lists the submissions with the GWT columns', async () => {
    serveSubmissions([SUBMITTED, SUSPENDED])
    renderPage()

    expect(
      screen.getByRole('heading', {
        name: PROFILE_VALIDATION_SUBMISSIONS_TITLE,
      }),
    ).toBeVisible()
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(3))
    expect(
      screen.getAllByRole('columnheader').map(header => header.textContent),
    ).toEqual(PROFILE_VALIDATION_COLUMNS.map(column => column.name))

    const submittedRow = within(await findRow(SUBMITTED))
    expect(submittedRow.getByText('SUBMITTED')).toBeInTheDocument()
    expect(
      submittedRow.getByRole('link', { name: SUBMITTED.createdBy }),
    ).toHaveAttribute(
      'href',
      getProfilePlacePath({ userId: SUBMITTED.createdBy! }),
    )
    expect(submittedRow.getByText('First1')).toBeInTheDocument()
    expect(submittedRow.getByText('Company1')).toBeInTheDocument()
    expect(
      submittedRow.getByRole('link', { name: SUBMITTED.orcid }),
    ).toHaveAttribute('href', SUBMITTED.orcid)
    expect(submittedRow.getByText('user1@example.com')).toBeInTheDocument()
    expect(
      submittedRow.getByRole('button', { name: 'evidence1.pdf' }),
    ).toBeInTheDocument()
    expect(
      submittedRow.getByRole('button', { name: APPROVE_TEXT }),
    ).toBeVisible()
    expect(
      submittedRow.getByRole('button', { name: REJECT_TEXT }),
    ).toBeVisible()
    expect(
      submittedRow.queryByRole('button', { name: SUSPEND_TEXT }),
    ).toBeNull()
    expect(
      submittedRow.getByRole('button', { name: 'More Info' }),
    ).toBeVisible()

    // A suspended submission shows its reason and has no review actions
    const suspendedRow = within(screen.getAllByRole('row')[2])
    expect(suspendedRow.getByText('Reason3')).toBeInTheDocument()
    expect(
      suspendedRow.queryByRole('button', { name: APPROVE_TEXT }),
    ).toBeNull()
    expect(suspendedRow.queryByRole('button', { name: REJECT_TEXT })).toBeNull()
    expect(
      suspendedRow.queryByRole('button', { name: SUSPEND_TEXT }),
    ).toBeNull()
    expect(
      suspendedRow.getByRole('button', { name: 'More Info' }),
    ).toBeVisible()
  })

  it('requests the filters from the URL and shows the selected user', async () => {
    serveSubmissions([SUBMITTED])
    renderPage(
      getActPath({
        state: VerificationStateEnum.SUBMITTED,
        submitterId: String(MOCK_USER_ID_2),
      }),
    )

    await findRow(SUBMITTED)
    expect(listRequests[0].get('currentVerificationState')).toBe('SUBMITTED')
    expect(listRequests[0].get('verifiedUserId')).toBe(String(MOCK_USER_ID_2))
    expect(listRequests[0].get('limit')).toBe(
      String(VERIFICATION_SUBMISSIONS_PAGE_SIZE),
    )
    const userFilter = screen
      .getByRole('heading', { name: 'User Filter' })
      .closest('section')!
    expect(
      await within(userFilter).findByText(`@${MOCK_USER_NAME_2}`),
    ).toBeVisible()
    const stateFilter = screen
      .getByRole('heading', { name: 'State Filter' })
      .closest('section')!
    expect(within(stateFilter).getByText('SUBMITTED')).toBeVisible()
  })

  it('writes the state filter to the URL, replacing the history entry', async () => {
    serveSubmissions([SUBMITTED])
    const { router, user } = renderPage()
    await findRow(SUBMITTED)

    await user.click(
      screen.getByRole('button', { name: STATE_FILTER_PLACEHOLDER }),
    )
    await user.click(screen.getByRole('menuitem', { name: 'APPROVED' }))

    expect(router.state.location.pathname).toBe(
      getActPath({ state: VerificationStateEnum.APPROVED }),
    )
    expect(router.state.historyAction).toBe('REPLACE')
    await waitFor(() =>
      expect(listRequests.at(-1)?.get('currentVerificationState')).toBe(
        'APPROVED',
      ),
    )

    await user.click(
      screen.getByRole('button', { name: CLEAR_STATE_FILTER_LABEL }),
    )
    expect(router.state.location.pathname).toBe(getActPath())
  })

  it('writes the user filter to the URL', async () => {
    serveSubmissions([SUBMITTED])
    const { router, user } = renderPage(
      getActPath({ state: VerificationStateEnum.SUBMITTED }),
    )
    await findRow(SUBMITTED)

    await user.type(screen.getByRole('combobox'), MOCK_USER_NAME_3)
    await user.click(
      await screen.findByRole('option', {
        name: new RegExp(MOCK_USER_NAME_3),
      }),
    )

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getActPath({
          state: VerificationStateEnum.SUBMITTED,
          submitterId: String(MOCK_USER_ID_3),
        }),
      ),
    )
    expect(router.state.historyAction).toBe('REPLACE')

    await user.click(
      await screen.findByRole('button', { name: CLEAR_USER_FILTER_LABEL }),
    )
    expect(router.state.location.pathname).toBe(
      getActPath({ state: VerificationStateEnum.SUBMITTED }),
    )
  })

  it('approves a submission with notes, then reloads the list', async () => {
    serveSubmissions([SUBMITTED])
    const { user } = renderPage()
    const row = within(await findRow(SUBMITTED))

    await user.click(row.getByRole('button', { name: APPROVE_TEXT }))
    const dialog = await screen.findByRole('dialog', {
      name: APPROVE_PROFILE_VALIDATION_TITLE,
    })
    await user.type(
      within(dialog).getByRole('textbox', { name: ACT_NOTES_LABEL }),
      'Looks good',
    )
    await user.click(within(dialog).getByRole('button', { name: 'OK' }))

    await waitFor(() => expect(stateRequests).toHaveLength(1))
    expect(stateRequests[0].id).toBe(SUBMITTED.id)
    expect(stateRequests[0].body).toEqual({
      state: 'APPROVED',
      notes: 'Looks good',
    })
    expect(stateRequests[0].params.get('notificationUnsubscribeEndpoint')).toBe(
      getSignedTokenEndpoint(),
    )
    await waitFor(() => expect(listRequests).toHaveLength(2))
    expect(mockedDisplayToast).toHaveBeenCalledWith(
      SUBMISSION_STATE_UPDATED_TEXT,
      'success',
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it("shows the server's approve error, and clears it and the notes when the dialog is reopened", async () => {
    const reason = 'You are not an ACT member'
    serveSubmissions([SUBMITTED])
    server.use(
      http.post(`${REPO}/verificationSubmission/:id/state`, () =>
        HttpResponse.json({ reason }, { status: 403 }),
      ),
    )
    const { user } = renderPage()
    const row = within(await findRow(SUBMITTED))

    await user.click(row.getByRole('button', { name: APPROVE_TEXT }))
    const dialog = within(
      await screen.findByRole('dialog', {
        name: APPROVE_PROFILE_VALIDATION_TITLE,
      }),
    )
    await user.type(
      dialog.getByRole('textbox', { name: ACT_NOTES_LABEL }),
      'Looks good',
    )
    await user.click(dialog.getByRole('button', { name: 'OK' }))
    expect(await dialog.findByText(reason)).toBeInTheDocument()
    expect(mockedDisplayToast).not.toHaveBeenCalled()

    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(row.getByRole('button', { name: APPROVE_TEXT }))
    const reopened = within(
      await screen.findByRole('dialog', {
        name: APPROVE_PROFILE_VALIDATION_TITLE,
      }),
    )
    expect(reopened.queryByText(reason)).toBeNull()
    expect(
      reopened.getByRole('textbox', { name: ACT_NOTES_LABEL }),
    ).toHaveValue('')
  })

  it.each([
    {
      submission: SUBMITTED,
      action: REJECT_TEXT,
      newState: 'REJECTED',
    },
    {
      submission: APPROVED,
      action: SUSPEND_TEXT,
      newState: 'SUSPENDED',
    },
  ])(
    '$action sends $newState with the drafted reason, then reloads the list',
    async ({ submission, action, newState }) => {
      registerTableQueryResult(
        { sql: `SELECT * FROM ${REJECT_VALIDATION_CANNED_RESPONSES_TABLE}` },
        mockRejectionReasonsTableQueryResultBundle,
      )
      serveSubmissions([submission])
      const { user } = renderPage()
      const row = within(await findRow(submission))

      await user.click(row.getByRole('button', { name: action }))
      const dialog = await screen.findByRole('dialog')
      await user.click(
        await within(dialog).findByRole('button', { name: 'Generate Email' }),
      )
      await user.click(
        within(dialog).getByRole('button', {
          name: 'Reject and Notify Requester',
        }),
      )

      await waitFor(() => expect(stateRequests).toHaveLength(1))
      expect(stateRequests[0].id).toBe(submission.id)
      expect(stateRequests[0].body).toMatchObject({ state: newState })
      await waitFor(() => expect(listRequests).toHaveLength(2))
    },
  )

  it('shows a submission in More Info, with its history and files', async () => {
    serveSubmissions([SUBMITTED, SUSPENDED])
    let fileRequest: URLSearchParams | undefined
    server.use(
      http.get(`${FILE}/file/:id`, ({ request }) => {
        fileRequest = new URL(request.url).searchParams
        return HttpResponse.json('https://example.com/evidence1.pdf')
      }),
    )
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
    const { user } = renderPage()

    await user.click(
      within(await findRow(SUBMITTED)).getByRole('button', {
        name: 'More Info',
      }),
    )
    const dialog = within(
      await screen.findByRole('dialog', {
        name: PROFILE_VALIDATION_DIALOG_TITLES.SUBMITTED,
      }),
    )
    expect(dialog.getByText(PUBLIC_PROFILE_INFORMATION_TITLE)).toBeVisible()
    expect(dialog.getByText('First1')).toBeVisible()
    expect(dialog.getByText('Last1')).toBeVisible()
    expect(dialog.getByText('Company1')).toBeVisible()
    expect(dialog.getByText('Location1')).toBeVisible()
    expect(dialog.getByRole('link', { name: SUBMITTED.orcid })).toBeVisible()
    expect(dialog.getByText(PRIVATE_PROFILE_INFORMATION_TITLE)).toBeVisible()
    expect(dialog.getByText('user1@example.com')).toBeVisible()
    expect(dialog.queryByText(REJECTION_REASON_TITLE)).toBeNull()
    expect(
      dialog.getAllByRole('columnheader').map(header => header.textContent),
    ).toEqual([...HISTORY_COLUMNS])
    expect(dialog.getAllByRole('row')).toHaveLength(2)
    expect(dialog.getByRole('button', { name: APPROVE_TEXT })).toBeVisible()
    expect(dialog.getByRole('button', { name: REJECT_TEXT })).toBeVisible()

    await user.click(dialog.getByRole('button', { name: 'evidence1.pdf' }))
    await waitFor(() =>
      expect(openSpy).toHaveBeenCalledWith(
        'https://example.com/evidence1.pdf',
        '_blank',
      ),
    )
    expect(fileRequest?.get('fileAssociateType')).toBe('VerificationSubmission')
    expect(fileRequest?.get('fileAssociateId')).toBe(SUBMITTED.id)

    await user.click(dialog.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.click(
      within(screen.getAllByRole('row')[2]).getByRole('button', {
        name: 'More Info',
      }),
    )
    const suspendedDialog = within(
      await screen.findByRole('dialog', {
        name: PROFILE_VALIDATION_DIALOG_TITLES.SUSPENDED,
      }),
    )
    expect(suspendedDialog.getByText(REJECTION_REASON_TITLE)).toBeVisible()
    expect(suspendedDialog.getAllByText('Reason3')).toHaveLength(2)
    expect(suspendedDialog.getByText('Notes3')).toBeVisible()
    expect(suspendedDialog.getAllByRole('row')).toHaveLength(3)
    expect(
      suspendedDialog.queryByRole('button', { name: APPROVE_TEXT }),
    ).toBeNull()
    expect(
      suspendedDialog.queryByRole('button', { name: SUSPEND_TEXT }),
    ).toBeNull()
    expect(
      suspendedDialog.queryByRole('button', { name: 'evidence3.pdf' }),
    ).toBeNull()
    openSpy.mockRestore()
  })

  it('shows Suspend, and no uploaded files, in the More Info dialog of an approved submission', async () => {
    serveSubmissions([APPROVED])
    const { user } = renderPage()

    await user.click(
      within(await findRow(APPROVED)).getByRole('button', {
        name: 'More Info',
      }),
    )
    const dialog = within(
      await screen.findByRole('dialog', {
        name: PROFILE_VALIDATION_DIALOG_TITLES.APPROVED,
      }),
    )
    expect(dialog.getByRole('button', { name: SUSPEND_TEXT })).toBeVisible()
    expect(dialog.queryByRole('button', { name: APPROVE_TEXT })).toBeNull()
    expect(dialog.queryByRole('button', { name: REJECT_TEXT })).toBeNull()
    expect(dialog.queryByRole('button', { name: 'evidence2.pdf' })).toBeNull()
  })

  it('loads the next page when the end is in view and stops after a short page', async () => {
    const submissions = Array.from(
      { length: VERIFICATION_SUBMISSIONS_PAGE_SIZE + 5 },
      (_, i) =>
        makeSubmission(100 + i, VerificationStateEnum.APPROVED, {
          createdBy: String(5000 + i),
        }),
    )
    serveSubmissions(submissions)
    const { queryClient } = renderPage()

    await waitFor(() =>
      expect(screen.getAllByRole('row')).toHaveLength(
        VERIFICATION_SUBMISSIONS_PAGE_SIZE + 1,
      ),
    )

    mockAllIsIntersecting(true)
    await waitFor(() =>
      expect(screen.getAllByRole('row')).toHaveLength(submissions.length + 1),
    )
    expect(listRequests[1].get('offset')).toBe(
      String(VERIFICATION_SUBMISSIONS_PAGE_SIZE),
    )

    // The second page was short: the end coming into view again must not request a third
    mockAllIsIntersecting(false)
    mockAllIsIntersecting(true)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(listRequests).toHaveLength(2)
  })

  it('keeps the loaded submissions and shows the error when the next page fails', async () => {
    const submissions = Array.from(
      { length: VERIFICATION_SUBMISSIONS_PAGE_SIZE },
      (_, i) =>
        makeSubmission(100 + i, VerificationStateEnum.APPROVED, {
          createdBy: String(5000 + i),
        }),
    )
    const nextPageReason = 'The next page failed'
    server.use(
      http.get(`${REPO}/verificationSubmission`, ({ request }) => {
        const params = new URL(request.url).searchParams
        if (Number(params.get('offset') ?? 0) === 0) {
          return HttpResponse.json({
            results: submissions,
            totalNumberOfResults: submissions.length + 1,
          })
        }
        return HttpResponse.json({ reason: nextPageReason }, { status: 500 })
      }),
    )
    renderPage()
    await waitFor(() =>
      expect(screen.getAllByRole('row')).toHaveLength(
        VERIFICATION_SUBMISSIONS_PAGE_SIZE + 1,
      ),
    )

    mockAllIsIntersecting(true)

    expect(await screen.findByText(nextPageReason)).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(
      VERIFICATION_SUBMISSIONS_PAGE_SIZE + 1,
    )
  })

  it("shows the server's error, such as a non-ACT user's 403", async () => {
    server.use(
      http.get(`${REPO}/verificationSubmission`, () =>
        HttpResponse.json(
          { reason: 'Only ACT members may list submissions' },
          { status: 403 },
        ),
      ),
    )
    renderPage()

    expect(
      await screen.findByText(YOU_ARE_NOT_AUTHORIZED_MESSAGE),
    ).toBeVisible()
    expect(
      screen.getByText('Only ACT members may list submissions'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
