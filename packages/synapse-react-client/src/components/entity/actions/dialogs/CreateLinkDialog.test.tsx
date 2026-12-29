import { EntityFinderModal } from '@/components/EntityFinder/EntityFinderModal'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { getCreateEntityHandler } from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { ENTITY } from '@/utils/APIConstants'
import { getLocationTracker } from '@/testutils/LocationTracker'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Entity,
  FILE_ENTITY_CONCRETE_TYPE_VALUE,
  LINK_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { act, render, waitFor } from '@testing-library/react'
import { http } from 'msw'
import { MemoryRouter } from 'react-router'
import { getLinkContainerPath } from '../entityActionPaths'
import CreateLinkDialog, {
  CREATE_LINK_BUTTON_TEXT,
  CREATE_LINK_HELP,
  ERROR_CANT_LINK_HERE,
  ERROR_NOT_AUTHORIZED,
  ERROR_NOT_FOUND,
  getCreateLinkPrompt,
  getCreateLinkTitle,
  LINK_SAVED_MESSAGE,
  VIEW_LINK_CONTAINER_BUTTON_TEXT,
} from './CreateLinkDialog'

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
const file: Entity = {
  id: 'syn1',
  name: 'data.csv',
  parentId: 'syn2',
  concreteType: FILE_ENTITY_CONCRETE_TYPE_VALUE,
}
const { getLocation, LocationTracker } = getLocationTracker()

function setUp(status = 201) {
  const createRequest = vi.fn()
  server.use(
    getCreateEntityHandler(REPO_ENDPOINT, {
      onRequest: createRequest,
      status,
      reason: 'Server says no',
    }),
  )
  const onClose = vi.fn()
  render(
    <MemoryRouter>
      <CreateLinkDialog
        open
        onClose={onClose}
        entity={file}
        entityTypeName="File"
      />
      <LocationTracker />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
  const getFinderProps = () => mockEntityFinderModal.mock.lastCall![0]
  return { getFinderProps, createRequest, onClose }
}

describe('CreateLinkDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('looks for a project or folder in any project', () => {
    const { getFinderProps } = setUp()
    const finderProps = getFinderProps()
    expect(finderProps).toEqual(
      expect.objectContaining({
        show: true,
        title: getCreateLinkTitle('File'),
        titleHelpPopoverProps: { markdownText: CREATE_LINK_HELP },
        promptCopy: getCreateLinkPrompt(file),
        confirmButtonCopy: CREATE_LINK_BUTTON_TEXT,
        confirmButtonProps: { loading: false },
      }),
    )
    expect(finderProps.configuration).toEqual(
      expect.objectContaining({
        initialScope: FinderScope.ALL_PROJECTS,
        initialContainer: null,
        selectableTypes: [EntityType.project, EntityType.folder],
        treeOnly: true,
      }),
    )
  })

  it('saves a link named like the entity in the chosen container', async () => {
    const { getFinderProps, createRequest, onClose } = setUp()
    act(() => getFinderProps().onConfirm([{ targetId: 'syn9' }]))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(createRequest).toHaveBeenCalledWith({
      concreteType: LINK_CONCRETE_TYPE_VALUE,
      parentId: 'syn9',
      name: file.name,
      linksTo: { targetId: file.id },
      linksToClassName: file.concreteType,
    })
    const [message, variant, toastOptions] = mockDisplayToast.mock.lastCall!
    expect(message).toBe(LINK_SAVED_MESSAGE)
    expect(variant).toBe('success')
    const primaryButtonConfig = toastOptions?.primaryButtonConfig as {
      text: string
      onClick: () => void
    }
    expect(primaryButtonConfig.text).toBe(VIEW_LINK_CONTAINER_BUTTON_TEXT)
    act(() => primaryButtonConfig.onClick())
    expect(getLocation().pathname).toBe(getLinkContainerPath('syn9'))
  })

  it.each([
    [400, ERROR_CANT_LINK_HERE],
    [401, ERROR_NOT_AUTHORIZED],
    [404, ERROR_NOT_FOUND],
    [500, 'Server says no'],
  ])(
    'keeps the finder open and explains a %s failure',
    async (status, message) => {
      const { getFinderProps, onClose } = setUp(status)
      act(() => getFinderProps().onConfirm([{ targetId: 'syn9' }]))

      await waitFor(() =>
        expect(mockDisplayToast).toHaveBeenCalledWith(message, 'danger'),
      )
      expect(onClose).not.toHaveBeenCalled()
    },
  )

  it('disables the confirm button while the link is saved', async () => {
    const { getFinderProps, onClose } = setUp()
    const { promise: saveReleased, resolve: releaseSave } =
      Promise.withResolvers<void>()
    server.use(
      // Returning nothing passes the request on to the create handler
      http.post(`${REPO_ENDPOINT}${ENTITY}`, async () => {
        await saveReleased
      }),
    )
    act(() => getFinderProps().onConfirm([{ targetId: 'syn9' }]))

    await waitFor(() =>
      expect(getFinderProps().confirmButtonProps).toEqual({ loading: true }),
    )

    releaseSave()
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})
