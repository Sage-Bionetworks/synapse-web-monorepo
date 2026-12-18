import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import {
  MOCK_USER_ID,
  MOCK_USER_PROFILE_IMAGE_URL,
  mockUserProfileData,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { TeamMember } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import TeamMemberCard, {
  getRemoveMemberPrompt,
  MAKE_TEAM_MANAGER_TEXT,
  MAKE_TEAM_MEMBER_TEXT,
  MEMBER_REMOVED_TEXT,
  MEMBER_UPDATED_TEXT,
  REMOVE_MEMBER_TEXT,
  REMOVE_MEMBER_TITLE,
} from './TeamMemberCard'

vi.mock('@/components/ToastMessage/ToastMessage')

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const TEAM_ID = '9001'
const PRINCIPAL_ID = String(MOCK_USER_ID)
const USER_PROFILE = {
  ...mockUserProfileData,
  clientPreSignedURL: MOCK_USER_PROFILE_IMAGE_URL,
}

function getTeamMember(isAdmin: boolean): TeamMember {
  return {
    teamId: TEAM_ID,
    isAdmin,
    member: {
      ownerId: PRINCIPAL_ID,
      firstName: mockUserProfileData.firstName,
      lastName: mockUserProfileData.lastName,
      userName: mockUserProfileData.userName,
      isIndividual: true,
    },
  }
}

const onSetPermission = vi.fn()
const onRemove = vi.fn()
const profileRequests: string[] = []

function recordProfileRequest({ request }: { request: Request }) {
  if (request.url.startsWith(`${REPO}/userProfile`)) {
    profileRequests.push(`${request.method} ${request.url}`)
  }
}

function useMemberHandlers() {
  server.use(
    http.put(
      `${REPO}/team/:id/member/:principalId/permission`,
      ({ params, request }) => {
        onSetPermission(
          params.id,
          params.principalId,
          new URL(request.url).searchParams.get('isAdmin'),
        )
        return new HttpResponse(null, { status: 200 })
      },
    ),
    http.delete(`${REPO}/team/:id/member/:principalId`, ({ params }) => {
      onRemove(params.id, params.principalId)
      return new HttpResponse(null, { status: 200 })
    }),
  )
}

function useFailingMemberHandlers(reason: string) {
  server.use(
    http.put(`${REPO}/team/:id/member/:principalId/permission`, () =>
      HttpResponse.json({ reason }, { status: 403 }),
    ),
    http.delete(`${REPO}/team/:id/member/:principalId`, () =>
      HttpResponse.json({ reason }, { status: 403 }),
    ),
  )
}

function renderCard(
  isAdmin: boolean,
  isViewerAdmin: boolean,
  { isSignedIn = true } = {},
) {
  render(
    <TeamMemberCard
      teamId={TEAM_ID}
      teamMember={getTeamMember(isAdmin)}
      userProfile={USER_PROFILE}
      isViewerAdmin={isViewerAdmin}
    />,
    {
      wrapper: createWrapper(isSignedIn ? {} : { isAuthenticated: false }),
    },
  )
  return userEvent.setup()
}

async function openMenu(user: UserEvent) {
  await user.click(await screen.findByRole('menu'))
}

describe('TeamMemberCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    profileRequests.length = 0
    server.events.on('request:start', recordProfileRequest)
    useMemberHandlers()
  })

  afterEach(() => {
    server.events.removeListener('request:start', recordProfileRequest)
  })

  it('shows the given profile and picture without fetching them', async () => {
    renderCard(false, true)
    await screen.findByText(mockUserProfileData.firstName, { exact: false })
    await screen.findByRole('img')
    expect(profileRequests).toEqual([])
  })

  it('shows no menu to a viewer who is not a team manager', async () => {
    renderCard(false, false)
    await screen.findByText(mockUserProfileData.firstName, { exact: false })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it("shows the member's Synapse email to a signed-in viewer", async () => {
    renderCard(false, false)
    expect(
      await screen.findByText(`${mockUserProfileData.userName}@synapse.org`),
    ).toBeInTheDocument()
  })

  it("hides the member's Synapse email from an anonymous viewer", async () => {
    renderCard(false, false, { isSignedIn: false })
    await screen.findByText(mockUserProfileData.firstName, { exact: false })
    expect(
      screen.queryByText(`${mockUserProfileData.userName}@synapse.org`),
    ).not.toBeInTheDocument()
  })

  it('links the member to their relative profile', async () => {
    renderCard(false, false)
    const link = await screen.findByRole('link', {
      name: new RegExp(mockUserProfileData.firstName),
    })
    expect(link).toHaveAttribute(
      'href',
      getProfilePlacePath({ userId: PRINCIPAL_ID }),
    )
  })

  it('makes a member a team manager', async () => {
    const user = renderCard(false, true)
    await openMenu(user)
    expect(
      screen.queryByRole('menuitem', { name: MAKE_TEAM_MEMBER_TEXT }),
    ).not.toBeInTheDocument()
    await user.click(
      screen.getByRole('menuitem', { name: MAKE_TEAM_MANAGER_TEXT }),
    )
    await waitFor(() =>
      expect(onSetPermission).toHaveBeenCalledWith(
        TEAM_ID,
        PRINCIPAL_ID,
        'true',
      ),
    )
    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(MEMBER_UPDATED_TEXT, 'success'),
    )
  })

  it('makes a team manager a member', async () => {
    const user = renderCard(true, true)
    await openMenu(user)
    await user.click(
      screen.getByRole('menuitem', { name: MAKE_TEAM_MEMBER_TEXT }),
    )
    await waitFor(() =>
      expect(onSetPermission).toHaveBeenCalledWith(
        TEAM_ID,
        PRINCIPAL_ID,
        'false',
      ),
    )
  })

  it('removes the member only after confirming', async () => {
    const user = renderCard(false, true)
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: REMOVE_MEMBER_TEXT }))
    const dialog = await screen.findByRole('dialog', {
      name: REMOVE_MEMBER_TITLE,
    })
    expect(dialog).toHaveTextContent(
      getRemoveMemberPrompt(
        `${mockUserProfileData.firstName} ${mockUserProfileData.lastName}`,
      ),
      // toHaveTextContent reads the name's non-breaking space as a space
      { normalizeWhitespace: false },
    )
    expect(onRemove).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: REMOVE_MEMBER_TEXT }))
    await waitFor(() =>
      expect(onRemove).toHaveBeenCalledWith(TEAM_ID, PRINCIPAL_ID),
    )
    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith(MEMBER_REMOVED_TEXT, 'success'),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: REMOVE_MEMBER_TITLE }),
      ).not.toBeInTheDocument(),
    )
  })

  it('does not remove the member when the confirmation is cancelled', async () => {
    const user = renderCard(false, true)
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: REMOVE_MEMBER_TEXT }))
    await user.click(await screen.findByRole('button', { name: 'Cancel' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: REMOVE_MEMBER_TITLE }),
      ).not.toBeInTheDocument(),
    )
    expect(onRemove).not.toHaveBeenCalled()
  })

  it('shows why changing a member failed', async () => {
    useFailingMemberHandlers('Not allowed')
    const user = renderCard(false, true)
    await openMenu(user)
    await user.click(
      screen.getByRole('menuitem', { name: MAKE_TEAM_MANAGER_TEXT }),
    )
    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith('Not allowed', 'danger'),
    )
    expect(displayToast).not.toHaveBeenCalledWith(
      MEMBER_UPDATED_TEXT,
      'success',
    )
  })

  it('shows why removing a member failed and keeps the confirmation open', async () => {
    useFailingMemberHandlers('Not allowed')
    const user = renderCard(false, true)
    await openMenu(user)
    await user.click(screen.getByRole('menuitem', { name: REMOVE_MEMBER_TEXT }))
    await user.click(
      await screen.findByRole('button', { name: REMOVE_MEMBER_TEXT }),
    )
    await waitFor(() =>
      expect(displayToast).toHaveBeenCalledWith('Not allowed', 'danger'),
    )
    expect(
      screen.getByRole('dialog', { name: REMOVE_MEMBER_TITLE }),
    ).toBeInTheDocument()
  })
})
