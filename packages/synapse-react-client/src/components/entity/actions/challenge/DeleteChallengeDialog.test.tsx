import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import DeleteChallengeDialog, {
  CHALLENGE_DELETED_MESSAGE,
  CONFIRM_DELETE_CHALLENGE_MESSAGE,
  CONFIRM_DELETE_CHALLENGE_TITLE,
  DELETE_CHALLENGE_BUTTON_TEXT,
} from './DeleteChallengeDialog'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const PROJECT_ID = 'syn50'
const CHALLENGE_ID = '77'
const DELETE_CHALLENGE_URL = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/challenge/:challengeId`

function renderDialog() {
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  render(
    <DeleteChallengeDialog
      open
      onClose={onClose}
      projectId={PROJECT_ID}
      challengeId={CHALLENGE_ID}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onEntityUpdated }
}

beforeEach(() => vi.clearAllMocks())

describe('DeleteChallengeDialog', () => {
  it('deletes the challenge once confirmed', async () => {
    const deletedChallengeId = vi.fn()
    server.use(
      http.delete(DELETE_CHALLENGE_URL, ({ params }) => {
        deletedChallengeId(params.challengeId)
        return new HttpResponse(null, { status: 200 })
      }),
    )
    const user = userEvent.setup()
    const { onClose, onEntityUpdated } = renderDialog()

    screen.getByRole('heading', { name: CONFIRM_DELETE_CHALLENGE_TITLE })
    screen.getByText(CONFIRM_DELETE_CHALLENGE_MESSAGE)
    await user.click(
      screen.getByRole('button', { name: DELETE_CHALLENGE_BUTTON_TEXT }),
    )

    await waitFor(() =>
      expect(onEntityUpdated).toHaveBeenCalledWith(PROJECT_ID),
    )
    expect(deletedChallengeId).toHaveBeenCalledWith(CHALLENGE_ID)
    expect(displayToast).toHaveBeenCalledWith(CHALLENGE_DELETED_MESSAGE, 'info')
    expect(onClose).toHaveBeenCalled()
  })

  it('does nothing when cancelled', async () => {
    const deletedChallengeId = vi.fn()
    server.use(
      http.delete(DELETE_CHALLENGE_URL, ({ params }) => {
        deletedChallengeId(params.challengeId)
        return new HttpResponse(null, { status: 200 })
      }),
    )
    const user = userEvent.setup()
    const { onClose, onEntityUpdated } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalled()
    expect(deletedChallengeId).not.toHaveBeenCalled()
    expect(onEntityUpdated).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when the challenge cannot be deleted', async () => {
    const reason = 'You lack DELETE access to the project'
    server.use(
      http.delete(DELETE_CHALLENGE_URL, () =>
        HttpResponse.json(
          {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason,
          },
          { status: 403 },
        ),
      ),
    )
    const user = userEvent.setup()
    const { onClose, onEntityUpdated } = renderDialog()

    await user.click(
      screen.getByRole('button', { name: DELETE_CHALLENGE_BUTTON_TEXT }),
    )

    await screen.findByText(reason)
    expect(onClose).not.toHaveBeenCalled()
    expect(onEntityUpdated).not.toHaveBeenCalled()
  })
})
