import { CANCEL_BUTTON_TEXT } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getProfilePlacePath } from '@/utils/places/ProfilePlaceToken'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import DeleteTeamDialog, {
  DELETE_TEAM_CONFIRMATION_TEXT,
  DELETE_TEAM_TITLE,
  TEAM_DELETED_TEXT,
} from './DeleteTeamDialog'

vi.mock('@/components/ToastMessage/ToastMessage')

const TEAM_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/team/${mockTeamData.id}`
const TEAM_PATH = `/Team:${mockTeamData.id}`

const onClose = vi.fn()
const onDelete = vi.fn()

function renderDialog() {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <DeleteTeamDialog team={mockTeamData} open onClose={onClose} />
        ),
      },
    ],
    { initialEntries: [TEAM_PATH] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  return { user: userEvent.setup(), router }
}

describe('DeleteTeamDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('deletes the team and goes to the signed-in user’s teams', async () => {
    server.use(
      http.delete(TEAM_URL, () => {
        onDelete()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user, router } = renderDialog()

    expect(
      screen.getByRole('heading', { name: DELETE_TEAM_TITLE }),
    ).toBeInTheDocument()
    expect(screen.getByText(DELETE_TEAM_CONFIRMATION_TEXT)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        getProfilePlacePath({ userId: String(MOCK_USER_ID), area: 'teams' }),
      ),
    )
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(displayToast).toHaveBeenCalledWith(TEAM_DELETED_TEXT, 'success')
    expect(onClose).toHaveBeenCalled()
  })

  it('shows the error and stays on the team when deleting fails', async () => {
    server.use(
      http.delete(TEAM_URL, () =>
        HttpResponse.json(
          { reason: 'Only a team admin may delete the team' },
          { status: 403 },
        ),
      ),
    )
    const { user, router } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(
      await screen.findByText('Only a team admin may delete the team'),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(TEAM_PATH)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without deleting on Cancel', async () => {
    server.use(
      http.delete(TEAM_URL, () => {
        onDelete()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderDialog()

    await user.click(screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }))

    expect(onClose).toHaveBeenCalled()
    expect(onDelete).not.toHaveBeenCalled()
  })
})
