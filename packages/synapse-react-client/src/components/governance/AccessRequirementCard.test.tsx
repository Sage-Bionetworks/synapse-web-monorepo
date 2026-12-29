import { mockAccessRequirementsByType } from '@/mocks/governance/mockAccessRequirementsByType'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { mockUserBundle } from '@/mocks/user/mock_user_profile'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { QueryClient } from '@tanstack/react-query'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getDataAccessManagementSubmissionsPath } from '@/components/dataaccess/ReviewerDashboardPaths'
import {
  getActAccessApprovalsPath,
  getActDataAccessSubmissionsPath,
} from '@/utils/places/ActPlaceToken'
import { AccessRequirementSubject } from '@/utils/places/AccessRequirementPlaceToken'
import {
  AccessRequirement,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-client'
import {
  getDefaultNormalizer,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import AccessRequirementCard, {
  ACT_SERVICE_DESK_URL,
  AR_ID_LABEL,
  CLICK_WRAP_AR_ID_LABEL,
  getAccessRequirementCardActions,
  UNSUPPORTED_AR_TYPE_TEXT,
} from './AccessRequirementCard'
import {
  AccessRequirementCardAction,
  AR_ACTIONS_LABEL,
  EDIT_AR_TEXT,
  GENERATE_APPROVED_SUBMISSIONS_REPORT_TEXT,
  GENERATE_IDU_REPORT_TEXT,
  REVIEW_DATA_REQUESTORS_TEXT,
  REVIEW_REQUESTS_TEXT,
} from './AccessRequirementCardActions'
import {
  APPROVED_SUBMISSIONS_REPORT_TITLE,
  IDU_REPORT_TITLE,
} from './AccessRequirementIduReportDialog'
import { ENTITIES_COVERED_TITLE } from './AccessRequirementSubjectsCovered'
import {
  DELETE_AR_BUTTON_TEXT,
  DELETE_AR_CONFIRM_TEXT,
  DELETE_AR_FIRST_CONFIRM_TEXT,
  DELETE_AR_SUCCESS_TEXT,
} from './DeleteAccessRequirementButton'
import {
  MIGRATE_AR_BUTTON_TEXT,
  MIGRATE_AR_CONFIRM_TEXT,
  MIGRATE_AR_HAS_CONTACT_INFO_TEXT,
  MIGRATE_AR_SUCCESS_TEXT,
} from './MigrateAccessRequirementButton'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`

type ConcreteType = AccessRequirement['concreteType']

// What SynapseWebClient's card for each type offered the ACT, in order; null where it showed an error
const EXPECTED_ACT_ACTIONS: Record<ConcreteType, string[] | null> = {
  'org.sagebionetworks.repo.model.ManagedACTAccessRequirement': [
    REVIEW_REQUESTS_TEXT,
    REVIEW_DATA_REQUESTORS_TEXT,
    EDIT_AR_TEXT,
    GENERATE_IDU_REPORT_TEXT,
  ],
  'org.sagebionetworks.repo.model.JsonSchemaAccessRequirement': [
    REVIEW_REQUESTS_TEXT,
    REVIEW_DATA_REQUESTORS_TEXT,
    EDIT_AR_TEXT,
    GENERATE_APPROVED_SUBMISSIONS_REPORT_TEXT,
  ],
  'org.sagebionetworks.repo.model.ACTAccessRequirement': [
    MIGRATE_AR_BUTTON_TEXT,
    REVIEW_DATA_REQUESTORS_TEXT,
    EDIT_AR_TEXT,
  ],
  'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement': [
    REVIEW_DATA_REQUESTORS_TEXT,
    EDIT_AR_TEXT,
  ],
  'org.sagebionetworks.repo.model.SelfSignAccessRequirement': [
    REVIEW_DATA_REQUESTORS_TEXT,
    EDIT_AR_TEXT,
  ],
  'org.sagebionetworks.repo.model.LockAccessRequirement': [
    DELETE_AR_BUTTON_TEXT,
  ],
  'org.sagebionetworks.repo.model.PostMessageContentAccessRequirement': null,
}

// The same matrix as action IDs, in order
const EXPECTED_ACTION_IDS: Record<
  ConcreteType,
  AccessRequirementCardAction[] | null
> = {
  'org.sagebionetworks.repo.model.ManagedACTAccessRequirement': [
    'reviewRequests',
    'reviewDataRequestors',
    'edit',
    'iduReport',
  ],
  'org.sagebionetworks.repo.model.JsonSchemaAccessRequirement': [
    'reviewRequests',
    'reviewDataRequestors',
    'edit',
    'iduReport',
  ],
  'org.sagebionetworks.repo.model.ACTAccessRequirement': [
    'migrate',
    'reviewDataRequestors',
    'edit',
  ],
  'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement': [
    'reviewDataRequestors',
    'edit',
  ],
  'org.sagebionetworks.repo.model.SelfSignAccessRequirement': [
    'reviewDataRequestors',
    'edit',
  ],
  'org.sagebionetworks.repo.model.LockAccessRequirement': ['delete'],
  'org.sagebionetworks.repo.model.PostMessageContentAccessRequirement': null,
}

const REJECT_TERMS_TEXT = 'I do not accept'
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
      <div role="dialog" aria-label="Access requirement wizard">
        <button onClick={() => onComplete('1000')}>
          {WIZARD_COMPLETE_TEXT}
        </button>
        <button onClick={onCancel}>{WIZARD_CANCEL_TEXT}</button>
      </div>
    ),
  }),
)

const CLICK_WRAP_TYPES: Partial<Record<ConcreteType, true>> = {
  'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement': true,
  'org.sagebionetworks.repo.model.SelfSignAccessRequirement': true,
}

// A cached subject list the card's changes must mark stale
const SUBJECT_LIST_KEY =
  MOCK_CONTEXT_VALUE.keyFactory.getSubjectAccessRequirementsQueryKey({
    id: 'syn12664802',
    type: RestrictableObjectType.ENTITY,
  })

function isSubjectListInvalidated(queryClient: QueryClient) {
  return queryClient.getQueryState(SUBJECT_LIST_KEY)?.isInvalidated
}

const ALL_TYPES = Object.keys(EXPECTED_ACT_ACTIONS) as ConcreteType[]
const SUPPORTED_TYPES = ALL_TYPES.filter(
  type => EXPECTED_ACT_ACTIONS[type] !== null,
)

const MANAGED =
  mockAccessRequirementsByType[
    'org.sagebionetworks.repo.model.ManagedACTAccessRequirement'
  ]
const JSON_SCHEMA =
  mockAccessRequirementsByType[
    'org.sagebionetworks.repo.model.JsonSchemaAccessRequirement'
  ]
const LEGACY_ACT =
  mockAccessRequirementsByType[
    'org.sagebionetworks.repo.model.ACTAccessRequirement'
  ]
const LOCK =
  mockAccessRequirementsByType[
    'org.sagebionetworks.repo.model.LockAccessRequirement'
  ]
const SUBJECT = { id: 'syn12664802', type: RestrictableObjectType.ENTITY }

function serveCardHandlers({ isACT }: { isACT: boolean }) {
  server.use(
    http.get(`${REPO}/user/bundle`, () =>
      HttpResponse.json({ ...mockUserBundle, isACTMember: isACT }),
    ),
    // Every card's requirement is unmet, so the user part offers its request action
    http.get(`${REPO}/accessRequirement/:id/status`, ({ params }) =>
      HttpResponse.json({
        accessRequirementId: params.id,
        concreteType:
          'org.sagebionetworks.repo.model.dataaccess.BasicAccessRequirementStatus',
        isApproved: false,
      }),
    ),
  )
}

function renderCard(
  accessRequirement: AccessRequirement,
  {
    signedIn = true,
    hideReviewRequests,
    subject = SUBJECT,
  }: {
    signedIn?: boolean
    hideReviewRequests?: boolean
    subject?: AccessRequirementSubject
  } = {},
) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <AccessRequirementCard
            accessRequirement={accessRequirement}
            subject={subject}
            hideReviewRequests={hideReviewRequests}
          />
        ),
      },
    ],
    { initialEntries: ['/AccessRequirement:AR_ID=1'] },
  )
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(
    signedIn ? {} : { accessToken: undefined, isAuthenticated: false },
  )
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { queryClient }
}

async function getActionNames() {
  const actions = await screen.findByRole('group', { name: AR_ACTIONS_LABEL })
  return Array.from(actions.children, action => action.textContent ?? '')
}

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

describe('getAccessRequirementCardActions', () => {
  it.each(Object.keys(EXPECTED_ACTION_IDS) as ConcreteType[])(
    'gives a %s the ACT actions in order',
    concreteType => {
      expect(getAccessRequirementCardActions(concreteType)).toEqual(
        EXPECTED_ACTION_IDS[concreteType],
      )
    },
  )

  it('drops Review Requests when asked', () => {
    expect(
      getAccessRequirementCardActions(
        'org.sagebionetworks.repo.model.ManagedACTAccessRequirement',
        { hideReviewRequests: true },
      ),
    ).toEqual(['reviewDataRequestors', 'edit', 'iduReport'])
  })
})

describe('AccessRequirementCard', () => {
  describe.each(ALL_TYPES)('for a %s', concreteType => {
    const accessRequirement = mockAccessRequirementsByType[concreteType]
    const expectedActions = EXPECTED_ACT_ACTIONS[concreteType]

    it('shows the ACT its ID, what it covers and its actions in order', async () => {
      serveCardHandlers({ isACT: true })
      renderCard(accessRequirement)
      if (expectedActions === null) {
        expect(
          await screen.findByText(`${UNSUPPORTED_AR_TYPE_TEXT}${concreteType}`),
        ).toBeInTheDocument()
        return
      }
      const idLabel = CLICK_WRAP_TYPES[concreteType]
        ? CLICK_WRAP_AR_ID_LABEL
        : AR_ID_LABEL
      expect(
        await screen.findByText(`${idLabel} ${accessRequirement.id}`),
      ).toBeInTheDocument()
      expect(
        screen.getByRole('heading', { name: ENTITIES_COVERED_TITLE }),
      ).toBeInTheDocument()
      expect(await getActionNames()).toEqual(expectedActions)
    })

    it('hides the ACT controls from a user who is not in the ACT', async () => {
      serveCardHandlers({ isACT: false })
      renderCard(accessRequirement)
      if (expectedActions === null) {
        expect(
          await screen.findByText(`${UNSUPPORTED_AR_TYPE_TEXT}${concreteType}`),
        ).toBeInTheDocument()
        return
      }
      // The user part has loaded once its requirement status is known
      await waitFor(() =>
        expect(screen.queryAllByRole('progressbar')).toHaveLength(0),
      )
      expect(
        screen.queryByRole('group', { name: AR_ACTIONS_LABEL }),
      ).not.toBeInTheDocument()
      expect(screen.queryByText(ENTITIES_COVERED_TITLE)).not.toBeInTheDocument()
      expect(
        screen.queryByText(
          new RegExp(`${AR_ID_LABEL}|${CLICK_WRAP_AR_ID_LABEL}`),
        ),
      ).not.toBeInTheDocument()
      // The card is not a dismissable list, so it offers no way to reject the terms
      expect(
        screen.queryByRole('button', { name: REJECT_TERMS_TEXT }),
      ).not.toBeInTheDocument()
    })
  })

  it.each(SUPPORTED_TYPES)(
    'shows a signed-out user no ACT controls for a %s',
    async concreteType => {
      renderCard(mockAccessRequirementsByType[concreteType], {
        signedIn: false,
      })
      await waitFor(() =>
        expect(screen.queryAllByRole('progressbar')).toHaveLength(0),
      )
      expect(
        screen.queryByRole('group', { name: AR_ACTIONS_LABEL }),
      ).not.toBeInTheDocument()
    },
  )

  it('hides Review Requests when asked', async () => {
    serveCardHandlers({ isACT: true })
    renderCard(MANAGED, { hideReviewRequests: true })
    expect(await getActionNames()).toEqual([
      REVIEW_DATA_REQUESTORS_TEXT,
      EDIT_AR_TEXT,
      GENERATE_IDU_REPORT_TEXT,
    ])
  })

  it('links a managed requirement to its submissions and data requestors', async () => {
    serveCardHandlers({ isACT: true })
    renderCard(MANAGED)
    const accessRequirementId = String(MANAGED.id)
    expect(
      await screen.findByRole('link', { name: REVIEW_REQUESTS_TEXT }),
    ).toHaveAttribute(
      'href',
      getActDataAccessSubmissionsPath({ accessRequirementId }),
    )
    expect(
      screen.getByRole('link', { name: REVIEW_DATA_REQUESTORS_TEXT }),
    ).toHaveAttribute(
      'href',
      getActAccessApprovalsPath({ accessRequirementId }),
    )
  })

  it('links a JSON schema requirement to the Data Access Management submissions', async () => {
    serveCardHandlers({ isACT: true })
    renderCard(JSON_SCHEMA)
    expect(
      await screen.findByRole('link', { name: REVIEW_REQUESTS_TEXT }),
    ).toHaveAttribute(
      'href',
      getDataAccessManagementSubmissionsPath(String(JSON_SCHEMA.id)),
    )
  })

  it.each([
    [MANAGED, IDU_REPORT_TITLE, GENERATE_IDU_REPORT_TEXT],
    [
      JSON_SCHEMA,
      APPROVED_SUBMISSIONS_REPORT_TITLE,
      GENERATE_APPROVED_SUBMISSIONS_REPORT_TEXT,
    ],
  ])(
    'opens the report snapshot of requirement %#',
    async (accessRequirement, title, buttonText) => {
      serveCardHandlers({ isACT: true })
      server.use(
        http.post(`${REPO}/accessRequirement/:id/publicSubmissionInfo`, () =>
          HttpResponse.json({ results: [] }),
        ),
      )
      renderCard(accessRequirement)
      await userEvent.click(
        await screen.findByRole('button', { name: buttonText }),
      )
      const dialog = await screen.findByRole('dialog', { name: title })
      expect(
        within(dialog).getByText(
          `\${iduReport?accessRestrictionId=${accessRequirement.id}}`,
          { exact: false },
        ),
      ).toBeInTheDocument()
    },
  )

  it('links each team the requirement covers to its Team page', async () => {
    serveCardHandlers({ isACT: true })
    renderCard(LOCK)
    const team = await screen.findByRole('list', { name: 'Teams covered' })
    expect(within(team).getByRole('link')).toHaveAttribute(
      'href',
      `/Team:${MOCK_TEAM_ID}`,
    )
  })

  it('opens the ACT service desk to request a legacy ACT requirement', async () => {
    serveCardHandlers({ isACT: false })
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    renderCard(LEGACY_ACT)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Request access' }),
    )
    expect(open).toHaveBeenCalledWith(
      ACT_SERVICE_DESK_URL,
      '_blank',
      'noopener,noreferrer',
    )
    open.mockRestore()
  })

  it('offers no request for a legacy ACT requirement that takes none', async () => {
    serveCardHandlers({ isACT: false })
    renderCard({ ...LEGACY_ACT, openJiraIssue: false } as AccessRequirement)
    await waitFor(() =>
      expect(screen.queryAllByRole('progressbar')).toHaveLength(0),
    )
    expect(
      screen.queryByRole('button', { name: /request access/i }),
    ).not.toBeInTheDocument()
  })

  it("opens the request dialog for only this requirement, for the page's team", async () => {
    serveCardHandlers({ isACT: false })
    // The team has another requestable requirement, which the dialog must leave out
    server.use(
      http.get(`${REPO}/team/:id/accessRequirement`, () =>
        HttpResponse.json({ results: [MANAGED, JSON_SCHEMA] }),
      ),
    )
    renderCard(MANAGED, {
      subject: { id: String(MOCK_TEAM_ID), type: RestrictableObjectType.TEAM },
    })
    await userEvent.click(
      await screen.findByRole('button', { name: 'Request access' }),
    )
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Mock Team')).toBeInTheDocument()
    // Each listed requirement offers its request only once its status loads
    await waitFor(() =>
      expect(within(dialog).queryAllByRole('progressbar')).toHaveLength(0),
    )
    expect(
      within(dialog).getAllByRole('button', { name: 'Request access' }),
    ).toHaveLength(1)
  })

  describe('Edit', () => {
    it('refreshes the requirement lists once the wizard completes', async () => {
      serveCardHandlers({ isACT: true })
      const { queryClient } = renderCard(MANAGED)
      queryClient.setQueryData(SUBJECT_LIST_KEY, [MANAGED])
      await userEvent.click(
        await screen.findByRole('button', { name: EDIT_AR_TEXT }),
      )
      await userEvent.click(
        await screen.findByRole('button', { name: WIZARD_COMPLETE_TEXT }),
      )
      expect(
        screen.queryByRole('button', { name: WIZARD_COMPLETE_TEXT }),
      ).not.toBeInTheDocument()
      expect(isSubjectListInvalidated(queryClient)).toBe(true)
    })

    it('closes the wizard on cancel and refreshes the lists, as its first step may have saved', async () => {
      serveCardHandlers({ isACT: true })
      const { queryClient } = renderCard(MANAGED)
      queryClient.setQueryData(SUBJECT_LIST_KEY, [MANAGED])
      await userEvent.click(
        await screen.findByRole('button', { name: EDIT_AR_TEXT }),
      )
      await userEvent.click(
        await screen.findByRole('button', { name: WIZARD_CANCEL_TEXT }),
      )
      expect(
        screen.queryByRole('button', { name: WIZARD_CANCEL_TEXT }),
      ).not.toBeInTheDocument()
      expect(isSubjectListInvalidated(queryClient)).toBe(true)
    })
  })

  describe('Delete', () => {
    it('deletes a Lock requirement after two confirmations and refreshes the lists', async () => {
      serveCardHandlers({ isACT: true })
      const onDelete = vi.fn()
      server.use(
        http.delete(`${REPO}/accessRequirement/:id`, ({ params }) => {
          onDelete(params.id)
          return new HttpResponse(null, { status: 200 })
        }),
      )
      const { queryClient } = renderCard(LOCK)
      queryClient.setQueryData(SUBJECT_LIST_KEY, [LOCK])
      await userEvent.click(
        await screen.findByRole('button', { name: DELETE_AR_BUTTON_TEXT }),
      )
      const dialog = await screen.findByRole('dialog')
      expect(
        within(dialog).getByText(DELETE_AR_FIRST_CONFIRM_TEXT),
      ).toBeInTheDocument()
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete' }),
      )
      expect(
        within(dialog).getByText(DELETE_AR_CONFIRM_TEXT),
      ).toBeInTheDocument()
      expect(onDelete).not.toHaveBeenCalled()
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete' }),
      )
      await waitFor(() =>
        expect(onDelete).toHaveBeenCalledWith(String(LOCK.id)),
      )
      await waitFor(() =>
        expect(displayToast).toHaveBeenCalledWith(
          DELETE_AR_SUCCESS_TEXT,
          'success',
        ),
      )
      expect(isSubjectListInvalidated(queryClient)).toBe(true)
    })

    it('deletes nothing when the second confirmation is cancelled', async () => {
      serveCardHandlers({ isACT: true })
      const onDelete = vi.fn()
      server.use(
        http.delete(`${REPO}/accessRequirement/:id`, () => {
          onDelete()
          return new HttpResponse(null, { status: 200 })
        }),
      )
      renderCard(LOCK)
      await userEvent.click(
        await screen.findByRole('button', { name: DELETE_AR_BUTTON_TEXT }),
      )
      const dialog = await screen.findByRole('dialog')
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete' }),
      )
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      )
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
      expect(onDelete).not.toHaveBeenCalled()
    })

    it('shows why the delete failed and reports no success', async () => {
      serveCardHandlers({ isACT: true })
      const reason = 'You lack DELETE permission'
      server.use(
        http.delete(`${REPO}/accessRequirement/:id`, () =>
          HttpResponse.json({ reason }, { status: 403 }),
        ),
      )
      renderCard(LOCK)
      await userEvent.click(
        await screen.findByRole('button', { name: DELETE_AR_BUTTON_TEXT }),
      )
      const dialog = await screen.findByRole('dialog')
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete' }),
      )
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Delete' }),
      )
      expect(await within(dialog).findByText(reason)).toBeInTheDocument()
      expect(displayToast).not.toHaveBeenCalled()
    })
  })

  describe('Migrate', () => {
    function serveConversionHandler() {
      const onConvert = vi.fn()
      server.use(
        http.put(
          `${REPO}/accessRequirement/conversion`,
          async ({ request }) => {
            onConvert(await request.json())
            return HttpResponse.json(MANAGED)
          },
        ),
      )
      return onConvert
    }

    it('refuses to migrate a requirement that still has HTML instructions', async () => {
      serveCardHandlers({ isACT: true })
      const onConvert = serveConversionHandler()
      renderCard(LEGACY_ACT)
      await userEvent.click(
        await screen.findByRole('button', { name: MIGRATE_AR_BUTTON_TEXT }),
      )
      const dialog = await screen.findByRole('dialog')
      expect(
        within(dialog).getByText(MIGRATE_AR_HAS_CONTACT_INFO_TEXT, {
          normalizer: getDefaultNormalizer({ collapseWhitespace: false }),
        }),
      ).toBeInTheDocument()
      await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
      expect(onConvert).not.toHaveBeenCalled()
    })

    it('converts a requirement with no HTML instructions once confirmed', async () => {
      serveCardHandlers({ isACT: true })
      const onConvert = serveConversionHandler()
      const accessRequirement = {
        ...LEGACY_ACT,
        actContactInfo: '  ',
      } as AccessRequirement
      const { queryClient } = renderCard(accessRequirement)
      queryClient.setQueryData(SUBJECT_LIST_KEY, [accessRequirement])
      await userEvent.click(
        await screen.findByRole('button', { name: MIGRATE_AR_BUTTON_TEXT }),
      )
      const dialog = await screen.findByRole('dialog')
      expect(
        within(dialog).getByText(MIGRATE_AR_CONFIRM_TEXT),
      ).toBeInTheDocument()
      await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
      await waitFor(() =>
        expect(onConvert).toHaveBeenCalledWith({
          accessRequirementId: String(LEGACY_ACT.id),
          currentVersion: LEGACY_ACT.versionNumber,
          etag: LEGACY_ACT.etag,
        }),
      )
      await waitFor(() =>
        expect(displayToast).toHaveBeenCalledWith(
          MIGRATE_AR_SUCCESS_TEXT,
          'success',
        ),
      )
      expect(isSubjectListInvalidated(queryClient)).toBe(true)
    })

    it('shows why the migration failed and reports no success', async () => {
      serveCardHandlers({ isACT: true })
      const reason = 'The requirement was modified'
      server.use(
        http.put(`${REPO}/accessRequirement/conversion`, () =>
          HttpResponse.json({ reason }, { status: 409 }),
        ),
      )
      renderCard({ ...LEGACY_ACT, actContactInfo: '' } as AccessRequirement)
      await userEvent.click(
        await screen.findByRole('button', { name: MIGRATE_AR_BUTTON_TEXT }),
      )
      const dialog = await screen.findByRole('dialog')
      await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))
      expect(await within(dialog).findByText(reason)).toBeInTheDocument()
      expect(displayToast).not.toHaveBeenCalled()
    })
  })
})
