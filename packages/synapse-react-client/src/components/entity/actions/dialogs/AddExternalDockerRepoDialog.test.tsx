import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { getCreateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AddExternalDockerRepoDialog, {
  ADD_EXTERNAL_REPO_TITLE,
  EXTERNAL_REPO_ADDED_MESSAGE,
  REPOSITORY_NAME_LABEL,
  REPOSITORY_NAME_REQUIRED_ERROR,
} from './AddExternalDockerRepoDialog'
import { SAVE_BUTTON_TEXT } from './dialogText'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = 'syn30'

function setUp() {
  const createRequest = vi.fn()
  server.use(
    getCreateEntityHandler(REPO_ENDPOINT, {
      id: 'syn31',
      onRequest: createRequest,
    }),
  )
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  render(
    <AddExternalDockerRepoDialog
      open
      onClose={onClose}
      projectId={PROJECT_ID}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  return { user: userEvent.setup(), createRequest, onClose, onEntityUpdated }
}

describe('AddExternalDockerRepoDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates the repository in the project', async () => {
    const { user, createRequest, onClose, onEntityUpdated } = setUp()
    screen.getByRole('heading', { name: ADD_EXTERNAL_REPO_TITLE })

    await user.type(
      screen.getByRole('textbox', { name: REPOSITORY_NAME_LABEL }),
      'docker.io/library/ubuntu',
    )
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await waitFor(() =>
      expect(onEntityUpdated).toHaveBeenCalledWith(PROJECT_ID),
    )
    expect(createRequest).toHaveBeenCalledWith({
      parentId: PROJECT_ID,
      repositoryName: 'docker.io/library/ubuntu',
      concreteType: DOCKER_REPOSITORY_CONCRETE_TYPE_VALUE,
    })
    expect(displayToast).toHaveBeenCalledWith(
      EXTERNAL_REPO_ADDED_MESSAGE,
      'info',
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('asks for a repository name when Save is clicked without one', async () => {
    const { user, createRequest } = setUp()
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await screen.findByText(REPOSITORY_NAME_REQUIRED_ERROR)
    expect(createRequest).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when creation fails', async () => {
    const { user, onClose } = setUp()
    server.use(
      getCreateEntityHandler(REPO_ENDPOINT, {
        status: 403,
        reason: 'Not allowed',
      }),
    )
    await user.type(
      screen.getByRole('textbox', { name: REPOSITORY_NAME_LABEL }),
      'docker.io/library/ubuntu',
    )
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await screen.findByText('Not allowed')
    expect(onClose).not.toHaveBeenCalled()
  })
})
