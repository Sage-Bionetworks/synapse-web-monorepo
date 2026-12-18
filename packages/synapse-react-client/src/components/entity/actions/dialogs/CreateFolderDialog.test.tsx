import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { getCreateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { getLocationTracker } from '@/testutils/LocationTracker'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { FOLDER_CONCRETE_TYPE_VALUE } from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import CreateFolderDialog, {
  getFolderAddedMessage,
  VIEW_FOLDER_BUTTON_TEXT,
} from './CreateFolderDialog'
import { NAME_LABEL, NAME_REQUIRED_ERROR, SAVE_BUTTON_TEXT } from './dialogText'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PARENT_ID = 'syn10'
const NEW_FOLDER_ID = 'syn11'
const { getLocation, LocationTracker } = getLocationTracker()

function setUp() {
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  const createRequest = vi.fn()
  server.use(
    getCreateEntityHandler(REPO_ENDPOINT, {
      id: NEW_FOLDER_ID,
      onRequest: createRequest,
    }),
  )
  render(
    <MemoryRouter>
      <CreateFolderDialog
        open
        onClose={onClose}
        parentId={PARENT_ID}
        onEntityUpdated={onEntityUpdated}
      />
      <LocationTracker />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
  return {
    user: userEvent.setup(),
    onClose,
    onEntityUpdated,
    createRequest,
  }
}

describe('CreateFolderDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('asks for a name when Save is clicked without one', async () => {
    const { user, createRequest } = setUp()
    await user.type(screen.getByRole('textbox', { name: NAME_LABEL }), '  ')
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await screen.findByText(NAME_REQUIRED_ERROR)
    expect(createRequest).not.toHaveBeenCalled()
  })

  it('creates the folder, reports it and offers to view it', async () => {
    const { user, onClose, onEntityUpdated, createRequest } = setUp()
    await user.type(
      screen.getByRole('textbox', { name: NAME_LABEL }),
      'New one',
    )
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith(PARENT_ID))
    expect(createRequest).toHaveBeenCalledWith({
      name: 'New one',
      parentId: PARENT_ID,
      concreteType: FOLDER_CONCRETE_TYPE_VALUE,
    })
    expect(onClose).toHaveBeenCalled()
    expect(displayToast).toHaveBeenCalledWith(
      getFolderAddedMessage('New one'),
      'info',
      expect.anything(),
    )

    const toastOptions = vi.mocked(displayToast).mock.calls[0][2]!
    const primaryButton = toastOptions.primaryButtonConfig!
    expect(primaryButton.text).toBe(VIEW_FOLDER_BUTTON_TEXT)
    if ('onClick' in primaryButton) {
      act(() => primaryButton.onClick!({} as never))
    }
    expect(getLocation().pathname).toBe(
      getSynapsePlacePath({ entityId: NEW_FOLDER_ID }),
    )
  })

  it('shows the error when creation fails', async () => {
    const { user, onClose } = setUp()
    server.use(
      getCreateEntityHandler(REPO_ENDPOINT, {
        status: 409,
        reason: 'Name already exists',
      }),
    )
    await user.type(screen.getByRole('textbox', { name: NAME_LABEL }), 'Taken')
    await user.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

    await screen.findByText('Name already exists')
    expect(onClose).not.toHaveBeenCalled()
  })
})
