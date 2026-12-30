import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { getAccessRequirementsPath } from '@/utils/places/AccessRequirementPlaceToken'
import { RestrictableObjectType, Team } from '@sage-bionetworks/synapse-client'
import { render, screen } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import TeamActionsMenu, {
  DELETE_TEAM_TEXT,
  EDIT_TEAM_TEXT,
  INVITE_USER_TEXT,
  LEAVE_TEAM_TEXT,
  MANAGE_ACCESS_REQUIREMENTS_TEXT,
  TEAM_ACTIONS_TEXT,
  TeamActionsMenuProps,
  VIEW_ASSOCIATED_PROJECTS_TEXT,
} from './TeamActionsMenu'

const TEAM_ID = '9001'
const TEAM: Team = { id: TEAM_ID, name: 'Alpha Team' }
const ALL_ITEMS = [
  INVITE_USER_TEXT,
  EDIT_TEAM_TEXT,
  DELETE_TEAM_TEXT,
  LEAVE_TEAM_TEXT,
  MANAGE_ACCESS_REQUIREMENTS_TEXT,
  VIEW_ASSOCIATED_PROJECTS_TEXT,
]

function renderMenu(
  roles: Pick<TeamActionsMenuProps, 'isMember' | 'isAdmin' | 'isACT'>,
) {
  const callbacks = {
    onInvite: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onLeave: vi.fn(),
    onShowProjects: vi.fn(),
  }
  const router = createMemoryRouter(
    [
      {
        path: '/Team:9001',
        element: <TeamActionsMenu team={TEAM} {...roles} {...callbacks} />,
      },
      { path: '*', element: <p>Elsewhere</p> },
    ],
    { initialEntries: ['/Team:9001'] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return { callbacks, router, user: userEvent.setup() }
}

async function getVisibleItems(user: UserEvent) {
  await user.click(screen.getByRole('button', { name: TEAM_ACTIONS_TEXT }))
  return (await screen.findAllByRole('menuitem')).map(item => item.textContent)
}

describe('TeamActionsMenu', () => {
  it('renders nothing for a viewer who is not a member, manager or ACT', () => {
    renderMenu({ isMember: false, isAdmin: false, isACT: false })
    expect(
      screen.queryByRole('button', { name: TEAM_ACTIONS_TEXT }),
    ).not.toBeInTheDocument()
  })

  it('shows a member Leave and Associated Projects only', async () => {
    const { user } = renderMenu({
      isMember: true,
      isAdmin: false,
      isACT: false,
    })
    expect(await getVisibleItems(user)).toEqual([
      LEAVE_TEAM_TEXT,
      VIEW_ASSOCIATED_PROJECTS_TEXT,
    ])
  })

  it('shows a manager every team action', async () => {
    const { user } = renderMenu({ isMember: true, isAdmin: true, isACT: false })
    expect(await getVisibleItems(user)).toEqual([
      INVITE_USER_TEXT,
      EDIT_TEAM_TEXT,
      DELETE_TEAM_TEXT,
      LEAVE_TEAM_TEXT,
      VIEW_ASSOCIATED_PROJECTS_TEXT,
    ])
  })

  it('shows a non-member ACT member only the access requirements action', async () => {
    const { user, router } = renderMenu({
      isMember: false,
      isAdmin: false,
      isACT: true,
    })
    expect(await getVisibleItems(user)).toEqual([
      MANAGE_ACCESS_REQUIREMENTS_TEXT,
    ])
    await user.click(
      screen.getByRole('menuitem', { name: MANAGE_ACCESS_REQUIREMENTS_TEXT }),
    )
    expect(router.state.location.pathname).toBe(
      getAccessRequirementsPath({
        id: TEAM_ID,
        type: RestrictableObjectType.TEAM,
      }),
    )
  })

  it.each([
    [INVITE_USER_TEXT, 'onInvite'],
    [EDIT_TEAM_TEXT, 'onEdit'],
    [DELETE_TEAM_TEXT, 'onDelete'],
    [LEAVE_TEAM_TEXT, 'onLeave'],
    [VIEW_ASSOCIATED_PROJECTS_TEXT, 'onShowProjects'],
  ] as const)('"%s" calls %s', async (itemText, callbackName) => {
    const { user, callbacks } = renderMenu({
      isMember: true,
      isAdmin: true,
      isACT: true,
    })
    expect(await getVisibleItems(user)).toEqual(ALL_ITEMS)
    await user.click(screen.getByRole('menuitem', { name: itemText }))
    expect(callbacks[callbackName]).toHaveBeenCalledTimes(1)
  })
})
