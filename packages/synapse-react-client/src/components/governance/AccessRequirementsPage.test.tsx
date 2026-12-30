import {
  mockLockAccessRequirement,
  mockSelfSignAccessRequirement,
  mockToUAccessRequirement,
} from '@/mocks/accessRequirement/mockAccessRequirements'
import { getActMemberUserBundleHandler } from '@/mocks/msw/handlers/governanceHandlers'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { mockUserBundle, MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  AccessRequirementSubject,
  getAccessRequirementPath,
} from '@/utils/places/AccessRequirementPlaceToken'
import { INVALID_AR_ID_TEXT } from './governanceTexts'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { CLICK_WRAP_AR_ID_LABEL, AR_ID_LABEL } from './AccessRequirementCard'
import {
  ALL_CONDITIONS_FOR_TEXT,
  CREATE_AR_BUTTON_TEXT,
  NO_ACCESS_REQUIREMENTS_TEXT,
  sortUnmetBeforeMet,
} from './AccessRequirementsForAct'
import AccessRequirementsPage from './AccessRequirementsPage'

const BACKEND = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const REPO = `${BACKEND}/repo/v1`
const ENTITY_SUBJECT: AccessRequirementSubject = {
  id: 'syn12664802',
  type: RestrictableObjectType.ENTITY,
}
const TEAM_SUBJECT: AccessRequirementSubject = {
  id: String(MOCK_TEAM_ID),
  type: RestrictableObjectType.TEAM,
}
// Shown by the non-ACT AccessRequirementList
const USER_LIST_TEXT = 'What do I need to do?'
const SUBJECT_ARS = [
  mockToUAccessRequirement,
  mockSelfSignAccessRequirement,
  mockLockAccessRequirement,
]
const WIZARD_COMPLETE_TEXT = 'Complete wizard'
const WIZARD_CANCEL_TEXT = 'Cancel wizard'

vi.mock(
  import('@/components/CreateOrUpdateAccessRequirementWizard/CreateOrUpdateAccessRequirementWizard'),
  () => ({
    CreateOrUpdateAccessRequirementWizard: ({
      onComplete,
      onCancel,
    }: {
      onComplete: (id?: string) => void
      onCancel: () => void
    }) => (
      <div>
        <button onClick={() => onComplete('1000')}>
          {WIZARD_COMPLETE_TEXT}
        </button>
        <button onClick={onCancel}>{WIZARD_CANCEL_TEXT}</button>
      </div>
    ),
  }),
)

function serveSubjectAccessRequirements(
  accessRequirements: object[],
  metIds: string[] = [],
) {
  server.use(
    http.get(`${REPO}/entity/:id/accessRequirement`, () =>
      HttpResponse.json({
        results: accessRequirements,
        totalNumberOfResults: accessRequirements.length,
      }),
    ),
    http.post(`${REPO}/accessApproval/information`, async ({ request }) => {
      const { accessRequirementIds } = (await request.json()) as {
        accessRequirementIds: string[]
      }
      // Reversed so the page can't rely on the server keeping the request's order
      return HttpResponse.json({
        results: [...accessRequirementIds].reverse().map(id => ({
          accessRequirementId: id,
          userId: String(MOCK_USER_ID),
          hasAccessApproval: metIds.includes(id),
        })),
      })
    }),
  )
}

// The page shows the subject's list, so a refreshed list is fetched again
function recordSubjectListRequests() {
  const onRequest = vi.fn()
  server.events.on('request:start', ({ request }) => {
    if (
      request.method === 'GET' &&
      /\/entity\/[^/]+\/accessRequirement$/.test(new URL(request.url).pathname)
    ) {
      onRequest()
    }
  })
  return onRequest
}

afterEach(() => {
  server.events.removeAllListeners()
})

function renderPage(
  subject: AccessRequirementSubject | null,
  { signedIn = true }: { signedIn?: boolean } = {},
) {
  const router = createMemoryRouter(
    [{ path: '*', element: <AccessRequirementsPage subject={subject} /> }],
    { initialEntries: ['/AccessRequirements:token'] },
  )
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(
    signedIn ? {} : { accessToken: undefined, isAuthenticated: false },
  )
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { router, queryClient }
}

function getShownAccessRequirementIds() {
  const idLine = new RegExp(`^(${AR_ID_LABEL}|${CLICK_WRAP_AR_ID_LABEL}) \\d+$`)
  return screen
    .getAllByText(idLine)
    .map(line => (line.textContent ?? '').split(' ').at(-1))
}

describe('sortUnmetBeforeMet', () => {
  const [first, second, third] = SUBJECT_ARS.map(
    ar => ar as unknown as Parameters<typeof sortUnmetBeforeMet>[0][number],
  )

  it('puts met requirements after unmet ones, keeping their order', () => {
    expect(
      sortUnmetBeforeMet([first, second, third], {
        results: [
          { accessRequirementId: String(first.id), hasAccessApproval: true },
          { accessRequirementId: String(third.id), hasAccessApproval: false },
        ],
      }),
    ).toEqual([second, third, first])
  })

  it('treats every requirement as unmet without approval info', () => {
    expect(sortUnmetBeforeMet([first, second], undefined)).toEqual([
      first,
      second,
    ])
  })
})

describe('AccessRequirementsPage', () => {
  it('reports an invalid subject', async () => {
    renderPage(null)
    expect(await screen.findByText(INVALID_AR_ID_TEXT)).toBeInTheDocument()
  })

  it.each([
    ['a signed-out user', { signedIn: false }],
    ['a user who is not in the ACT', { signedIn: true }],
  ])('shows %s the requirements to meet', async (_, options) => {
    renderPage(ENTITY_SUBJECT, options)
    expect(await screen.findByText(USER_LIST_TEXT)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: CREATE_AR_BUTTON_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('waits for the ACT check before choosing a view', async () => {
    const bundle = Promise.withResolvers<void>()
    serveSubjectAccessRequirements([])
    server.use(
      http.get(`${REPO}/user/bundle`, async () => {
        await bundle.promise
        return HttpResponse.json({ ...mockUserBundle, isACTMember: true })
      }),
    )
    renderPage(ENTITY_SUBJECT)
    expect(await screen.findByRole('progressbar')).toBeInTheDocument()
    expect(screen.queryByText(USER_LIST_TEXT)).not.toBeInTheDocument()
    bundle.resolve()
    expect(
      await screen.findByRole('button', { name: CREATE_AR_BUTTON_TEXT }),
    ).toBeInTheDocument()
    expect(screen.queryByText(USER_LIST_TEXT)).not.toBeInTheDocument()
  })

  describe('for the ACT', () => {
    beforeEach(() => {
      server.use(getActMemberUserBundleHandler(BACKEND))
    })

    it('lists the requirements the user has not met before those they have', async () => {
      serveSubjectAccessRequirements(SUBJECT_ARS, [
        String(mockToUAccessRequirement.id),
      ])
      renderPage(ENTITY_SUBJECT)
      expect(
        await screen.findByRole('button', { name: CREATE_AR_BUTTON_TEXT }),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('heading', {
          name: new RegExp(`^${ALL_CONDITIONS_FOR_TEXT}`),
        }),
      ).toBeInTheDocument()
      await waitFor(() =>
        expect(getShownAccessRequirementIds()).toHaveLength(3),
      )
      expect(getShownAccessRequirementIds()).toEqual([
        String(mockSelfSignAccessRequirement.id),
        String(mockLockAccessRequirement.id),
        String(mockToUAccessRequirement.id),
      ])
      expect(screen.queryByText(USER_LIST_TEXT)).not.toBeInTheDocument()
    })

    it('says when the subject has no requirements', async () => {
      serveSubjectAccessRequirements([])
      renderPage(ENTITY_SUBJECT)
      expect(
        await screen.findByText(NO_ACCESS_REQUIREMENTS_TEXT),
      ).toBeInTheDocument()
    })

    it("shows the error when the subject's requirements cannot be read", async () => {
      const reason = 'You lack READ access to the entity'
      server.use(
        http.get(`${REPO}/entity/:id/accessRequirement`, () =>
          HttpResponse.json({ reason }, { status: 403 }),
        ),
      )
      renderPage(ENTITY_SUBJECT)
      expect(await screen.findByText(reason)).toBeInTheDocument()
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    })

    it('shows the error when the approval info cannot be read', async () => {
      const reason = 'The approval info is unavailable'
      serveSubjectAccessRequirements(SUBJECT_ARS)
      server.use(
        http.post(`${REPO}/accessApproval/information`, () =>
          HttpResponse.json({ reason }, { status: 403 }),
        ),
      )
      renderPage(ENTITY_SUBJECT)
      expect(await screen.findByText(reason)).toBeInTheDocument()
      expect(
        screen.queryByText(new RegExp(AR_ID_LABEL)),
      ).not.toBeInTheDocument()
    })

    it("links a team subject's title to its Team page", async () => {
      renderPage(TEAM_SUBJECT)
      const heading = await screen.findByRole('heading', {
        name: new RegExp(`^${ALL_CONDITIONS_FOR_TEXT}`),
      })
      expect(within(heading).getByRole('link')).toHaveAttribute(
        'href',
        `/Team:${MOCK_TEAM_ID}`,
      )
    })

    it('opens a created requirement and refreshes the lists', async () => {
      serveSubjectAccessRequirements([])
      const onSubjectListRequest = recordSubjectListRequests()
      const { router } = renderPage(ENTITY_SUBJECT)
      await userEvent.click(
        await screen.findByRole('button', { name: CREATE_AR_BUTTON_TEXT }),
      )
      const requestsBefore = onSubjectListRequest.mock.calls.length
      await userEvent.click(
        await screen.findByRole('button', { name: WIZARD_COMPLETE_TEXT }),
      )
      await waitFor(() =>
        expect(router.state.location.pathname).toBe(
          getAccessRequirementPath('1000'),
        ),
      )
      await waitFor(() =>
        expect(onSubjectListRequest.mock.calls.length).toBeGreaterThan(
          requestsBefore,
        ),
      )
    })

    it('refreshes the list when the wizard is cancelled, as it may have saved', async () => {
      serveSubjectAccessRequirements([])
      const onSubjectListRequest = recordSubjectListRequests()
      const { router } = renderPage(ENTITY_SUBJECT)
      await userEvent.click(
        await screen.findByRole('button', { name: CREATE_AR_BUTTON_TEXT }),
      )
      const requestsBefore = onSubjectListRequest.mock.calls.length
      await userEvent.click(
        await screen.findByRole('button', { name: WIZARD_CANCEL_TEXT }),
      )
      expect(
        screen.queryByRole('button', { name: WIZARD_CANCEL_TEXT }),
      ).not.toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/AccessRequirements:token')
      await waitFor(() =>
        expect(onSubjectListRequest.mock.calls.length).toBeGreaterThan(
          requestsBefore,
        ),
      )
    })
  })
})
