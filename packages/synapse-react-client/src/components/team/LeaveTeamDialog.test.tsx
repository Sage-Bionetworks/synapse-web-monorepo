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
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import LeaveTeamDialog, {
  LEAVE_TEAM_CONFIRMATION_TEXT,
  LEAVE_TEAM_TITLE,
  TEAM_LEFT_TEXT,
} from './LeaveTeamDialog'

vi.mock('@/components/ToastMessage/ToastMessage')

const MEMBER_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/team/${mockTeamData.id}/member/${MOCK_USER_ID}`

const onClose = vi.fn()
const onLeave = vi.fn()

function renderDialog() {
  render(<LeaveTeamDialog team={mockTeamData} open onClose={onClose} />, {
    wrapper: createWrapper(),
  })
  return userEvent.setup()
}

describe('LeaveTeamDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('removes the signed-in user from the team', async () => {
    server.use(
      http.delete(MEMBER_URL, () => {
        onLeave()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const user = renderDialog()

    expect(
      screen.getByRole('heading', { name: LEAVE_TEAM_TITLE }),
    ).toBeInTheDocument()
    expect(screen.getByText(LEAVE_TEAM_CONFIRMATION_TEXT)).toBeInTheDocument()
    const ok = screen.getByRole('button', { name: 'OK' })
    await waitFor(() => expect(ok).toBeEnabled())
    await user.click(ok)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onLeave).toHaveBeenCalledTimes(1)
    expect(displayToast).toHaveBeenCalledWith(TEAM_LEFT_TEXT, 'success')
  })

  it('shows the error when leaving fails', async () => {
    server.use(
      http.delete(MEMBER_URL, () =>
        HttpResponse.json(
          { reason: 'The last team manager may not leave' },
          { status: 403 },
        ),
      ),
    )
    const user = renderDialog()

    const ok = screen.getByRole('button', { name: 'OK' })
    await waitFor(() => expect(ok).toBeEnabled())
    await user.click(ok)

    expect(
      await screen.findByText('The last team manager may not leave'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without leaving on Cancel', async () => {
    server.use(
      http.delete(MEMBER_URL, () => {
        onLeave()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const user = renderDialog()

    await user.click(screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }))

    expect(onClose).toHaveBeenCalled()
    expect(onLeave).not.toHaveBeenCalled()
  })
})
