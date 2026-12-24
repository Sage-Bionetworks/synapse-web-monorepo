import { mockAccessRequirementsByType } from '@/mocks/governance/mockAccessRequirementsByType'
import { server } from '@/mocks/msw/server'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { mockUserBundle } from '@/mocks/user/mock_user_profile'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { AccessRequirementSubject } from '@/utils/places/AccessRequirementPlaceToken'
import {
  AccessRequirement,
  RestrictableObjectType,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import AccessRequirementCard, {
  ACT_SERVICE_DESK_URL,
  AR_ID_LABEL,
  CLICK_WRAP_AR_ID_LABEL,
  UNSUPPORTED_AR_TYPE_TEXT,
} from './AccessRequirementCard'
import { ENTITIES_COVERED_TITLE } from './AccessRequirementSubjectsCovered'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`

type ConcreteType = AccessRequirement['concreteType']

// The types SynapseWebClient's card showed an error for
const UNSUPPORTED_TYPES: Partial<Record<ConcreteType, true>> = {
  'org.sagebionetworks.repo.model.PostMessageContentAccessRequirement': true,
}

const REJECT_TERMS_TEXT = 'I do not accept'

const CLICK_WRAP_TYPES: Partial<Record<ConcreteType, true>> = {
  'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement': true,
  'org.sagebionetworks.repo.model.SelfSignAccessRequirement': true,
}

const ALL_TYPES = Object.keys(mockAccessRequirementsByType) as ConcreteType[]
const SUPPORTED_TYPES = ALL_TYPES.filter(type => !UNSUPPORTED_TYPES[type])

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
    subject = SUBJECT,
  }: {
    signedIn?: boolean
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

describe('AccessRequirementCard', () => {
  describe.each(ALL_TYPES)('for a %s', concreteType => {
    const accessRequirement = mockAccessRequirementsByType[concreteType]
    const isSupported = !UNSUPPORTED_TYPES[concreteType]

    it('shows the ACT its ID and what it covers', async () => {
      serveCardHandlers({ isACT: true })
      renderCard(accessRequirement)
      if (!isSupported) {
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
    })

    it('hides the ACT controls from a user who is not in the ACT', async () => {
      serveCardHandlers({ isACT: false })
      renderCard(accessRequirement)
      if (!isSupported) {
        expect(
          await screen.findByText(`${UNSUPPORTED_AR_TYPE_TEXT}${concreteType}`),
        ).toBeInTheDocument()
        return
      }
      // The user part has loaded once its requirement status is known
      await waitFor(() =>
        expect(screen.queryAllByRole('progressbar')).toHaveLength(0),
      )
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
        screen.queryByText(
          new RegExp(`${AR_ID_LABEL}|${CLICK_WRAP_AR_ID_LABEL}`),
        ),
      ).not.toBeInTheDocument()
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
})
