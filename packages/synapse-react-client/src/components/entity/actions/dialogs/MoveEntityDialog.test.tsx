import { EntityFinderModal } from '@/components/EntityFinder/EntityFinderModal'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { getUpdateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Entity,
  FILE_ENTITY_CONCRETE_TYPE_VALUE,
  TABLE_ENTITY_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { act, render, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import MoveEntityDialog, {
  getEntityMovedMessage,
  getMoveEntityHelp,
  getMoveEntityPrompt,
  getMoveEntityTitle,
  MOVE_BUTTON_TEXT,
} from './MoveEntityDialog'

vi.mock(import('@/components/EntityFinder/EntityFinderModal'), () => ({
  EntityFinderModal: vi.fn(() => null),
}))
vi.mock(
  import('@/components/ToastMessage/ToastMessage'),
  async importOriginal => ({
    ...(await importOriginal()),
    displayToast: vi.fn(),
  }),
)
const mockEntityFinderModal = vi.mocked(EntityFinderModal)
const mockDisplayToast = vi.mocked(displayToast)

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const OLD_PARENT_ID = 'syn2'
const NEW_PARENT_ID = 'syn9'
/** The version shown on the page, older than the current one */
const shownVersion: Entity = {
  id: 'syn1',
  name: 'data.csv',
  parentId: OLD_PARENT_ID,
  concreteType: FILE_ENTITY_CONCRETE_TYPE_VALUE,
}
const currentVersion: Entity = {
  ...shownVersion,
  name: 'data-v2.csv',
  etag: 'current-etag',
}

function setUp(entity: Entity, entityType: EntityType) {
  const updateRequest = vi.fn()
  server.use(
    http.get(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
      HttpResponse.json(currentVersion),
    ),
    getUpdateEntityHandler(REPO_ENDPOINT, updateRequest),
  )
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  render(
    <MoveEntityDialog
      open
      onClose={onClose}
      entity={entity}
      entityType={entityType}
      entityTypeName="File"
      projectId="syn3"
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: wrapperFn },
  )
  const getFinderProps = () => mockEntityFinderModal.mock.lastCall![0]
  return {
    getFinderProps,
    updateRequest,
    onClose,
    onEntityUpdated,
    queryClient,
  }
}

describe('MoveEntityDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('looks for a project or folder in the current project, from the parent', () => {
    const { getFinderProps } = setUp(shownVersion, EntityType.file)
    const finderProps = getFinderProps()
    expect(finderProps).toEqual(
      expect.objectContaining({
        show: true,
        title: getMoveEntityTitle('File'),
        titleHelpPopoverProps: { markdownText: getMoveEntityHelp('File') },
        promptCopy: getMoveEntityPrompt(shownVersion),
        confirmButtonCopy: MOVE_BUTTON_TEXT,
        confirmButtonProps: { loading: false },
      }),
    )
    expect(finderProps.configuration).toEqual(
      expect.objectContaining({
        initialScope: FinderScope.CURRENT_PROJECT,
        projectId: 'syn3',
        initialContainer: OLD_PARENT_ID,
        selectableTypes: [EntityType.project, EntityType.folder],
        treeOnly: true,
      }),
    )
  })

  it('only moves a table to another project', () => {
    const table: Entity = {
      ...shownVersion,
      concreteType: TABLE_ENTITY_CONCRETE_TYPE_VALUE,
    }
    const { getFinderProps } = setUp(table, EntityType.table)
    expect(getFinderProps().configuration).toEqual(
      expect.objectContaining({
        initialScope: FinderScope.ALL_PROJECTS,
        initialContainer: null,
        selectableTypes: [EntityType.project],
        visibleTypesInTree: [EntityType.project],
      }),
    )
  })

  it('moves the current version, changing only its parent, and refreshes both parents', async () => {
    const {
      getFinderProps,
      updateRequest,
      onClose,
      onEntityUpdated,
      queryClient,
    } = setUp(shownVersion, EntityType.file)
    const { keyFactory } = MOCK_CONTEXT_VALUE
    const oldParentKey = keyFactory.getEntityQueryKey(OLD_PARENT_ID)
    const newParentKey = keyFactory.getEntityQueryKey(NEW_PARENT_ID)
    queryClient.setQueryData(oldParentKey, {})
    queryClient.setQueryData(newParentKey, {})

    act(() => getFinderProps().onConfirm([{ targetId: NEW_PARENT_ID }]))

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith('syn1'))
    expect(updateRequest).toHaveBeenCalledWith({
      ...currentVersion,
      parentId: NEW_PARENT_ID,
    })
    expect(queryClient.getQueryState(oldParentKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(newParentKey)?.isInvalidated).toBe(true)
    expect(onClose).toHaveBeenCalled()
    expect(mockDisplayToast).toHaveBeenCalledWith(
      getEntityMovedMessage('syn1'),
      'success',
    )
  })

  it('disables the confirm button while the move runs', async () => {
    const { getFinderProps } = setUp(shownVersion, EntityType.file)
    server.use(
      http.get(
        `${REPO_ENDPOINT}${ENTITY_ID(':id')}`,
        () => new Promise<never>(() => {}),
      ),
    )
    act(() => getFinderProps().onConfirm([{ targetId: NEW_PARENT_ID }]))

    await waitFor(() =>
      expect(getFinderProps().confirmButtonProps).toEqual({ loading: true }),
    )
  })

  it('keeps the finder open when the move fails', async () => {
    const { getFinderProps, onClose } = setUp(shownVersion, EntityType.file)
    server.use(
      http.put(`${REPO_ENDPOINT}${ENTITY_ID(':id')}`, () =>
        HttpResponse.json({ reason: 'Cannot move here' }, { status: 403 }),
      ),
    )
    act(() => getFinderProps().onConfirm([{ targetId: NEW_PARENT_ID }]))

    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        'Cannot move here',
        'danger',
      ),
    )
    expect(onClose).not.toHaveBeenCalled()
  })
})
