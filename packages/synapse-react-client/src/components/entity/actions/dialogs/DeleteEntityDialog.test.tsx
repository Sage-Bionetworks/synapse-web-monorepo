import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Entity,
  FOLDER_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import DeleteEntityDialog, {
  CONFIRM_DELETE_ENTITY_TITLE,
  DELETE_ENTITY_BUTTON_TEXT,
  DELETE_ENTITY_FAILED_PREFIX,
  getContainerDeleteExplanation,
  getEntityDeletedMessage,
} from './DeleteEntityDialog'

vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockDisplayToast = vi.mocked(displayToast)

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const folder: Entity = {
  id: 'syn1',
  name: 'My Folder',
  parentId: 'syn2',
  concreteType: FOLDER_CONCRETE_TYPE_VALUE,
}

function setUp(
  deleteStatus: number,
  entityType: EntityType = EntityType.folder,
  entityTypeName = 'Folder',
) {
  server.use(
    http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
      HttpResponse.json(folder),
    ),
    http.delete(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
      deleteStatus < 400
        ? new HttpResponse(null, { status: deleteStatus })
        : HttpResponse.json(
            { reason: 'Not allowed' },
            { status: deleteStatus },
          ),
    ),
  )
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  render(
    <DeleteEntityDialog
      open
      onClose={onClose}
      entityId={folder.id!}
      entityName={folder.name}
      entityType={entityType}
      entityTypeName={entityTypeName}
      onDeleted={onDeleted}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onDeleted }
}

describe('DeleteEntityDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('explains that a container is deleted with everything in it', async () => {
    setUp(204)
    const dialog = await screen.findByRole('dialog', {
      name: CONFIRM_DELETE_ENTITY_TITLE,
    })
    expect(dialog).toHaveTextContent(
      `Are you sure you want to delete Folder ${folder.name}?${getContainerDeleteExplanation('Folder')}`,
    )
  })

  it('only asks about the entity itself when it is not a container', async () => {
    setUp(204, EntityType.file, 'File')
    const dialog = await screen.findByRole('dialog', {
      name: CONFIRM_DELETE_ENTITY_TITLE,
    })
    expect(dialog).toHaveTextContent(
      `Are you sure you want to delete File ${folder.name}?`,
    )
    expect(dialog).not.toHaveTextContent(getContainerDeleteExplanation('File'))
  })

  it('deletes the entity once confirmed', async () => {
    const { onClose, onDeleted } = setUp(204)
    await userEvent.click(
      await screen.findByRole('button', { name: DELETE_ENTITY_BUTTON_TEXT }),
    )
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
    expect(onClose).toHaveBeenCalled()
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getEntityDeletedMessage('Folder'),
      'info',
    )
  })

  it('reports a failed deletion', async () => {
    const { onDeleted } = setUp(403)
    await userEvent.click(
      await screen.findByRole('button', { name: DELETE_ENTITY_BUTTON_TEXT }),
    )
    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        `${DELETE_ENTITY_FAILED_PREFIX}Not allowed`,
        'danger',
      ),
    )
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
