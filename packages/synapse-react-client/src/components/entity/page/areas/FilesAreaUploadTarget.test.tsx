import { CERTIFICATION_REQUIRED_TITLE } from '@/components/entity/actions/CertificationRequiredDialog'
import type { EntityUploadHandle } from '@/components/EntityUpload/EntityUpload'
import type { EntityUploadModalProps } from '@/components/EntityUpload/EntityUploadModal'
import { FILE_DROP_ZONE_LABEL } from '@/components/FileDropOverlay/FileDropOverlay'
import {
  ALL_ENTITY_ACTION_PERMISSIONS,
  getMockEntityActionBundle,
  MOCK_ENTITY_ACTIONS_ENTITY_ID,
  MOCK_ENTITY_ACTIONS_PROJECT_ID,
} from '@/mocks/entity/mockEntityActionBundles'
import {
  createFileDragEventInit,
  createTextDragEventInit,
} from '@/testutils/FileDragTestUtils'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Ref, useEffect, useImperativeHandle, useMemo } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import FilesAreaUploadTarget, { DROP_FILES_TEXT } from './FilesAreaUploadTarget'

const ENTITY_ID = MOCK_ENTITY_ACTIONS_ENTITY_ID
const PROJECT_ID = MOCK_ENTITY_ACTIONS_PROJECT_ID
const CONTENT_TEXT = 'Tab content'
const UPLOAD_DIALOG_LABEL = 'Upload or Link to File'
const DROPPED_FILE = new File(['a,b'], 'dropped.csv', { type: 'text/csv' })

const { handleUploads, uploadDialog } = vi.hoisted(() => ({
  /** Called with the mount of the dialog the files went to, and the files */
  handleUploads: vi.fn<(mount: number, files: ArrayLike<File>) => void>(),
  /** Makes the upload dialog mounted last ready for files, as its uploader does once it has mounted */
  uploadDialog: { markReady: undefined as (() => void) | undefined },
}))

// The upload dialog uploads files from the browser; it has its own tests
vi.mock('@/components/EntityUpload/EntityUploadModal', () => {
  let mounts = 0
  function EntityUploadModal({
    ref,
    entityId,
    open,
    onClose,
    onUploadReady,
  }: EntityUploadModalProps & { ref?: Ref<EntityUploadHandle> }) {
    const mount = useMemo(() => ++mounts, [])
    useImperativeHandle(ref, () => ({
      handleUploads: (files: ArrayLike<File>) => handleUploads(mount, files),
    }))
    useEffect(() => {
      uploadDialog.markReady = onUploadReady
    }, [onUploadReady])
    return open ? (
      <dialog open aria-label={UPLOAD_DIALOG_LABEL}>
        <p>{`Upload dialog ${mount} for ${entityId}`}</p>
        <button onClick={onClose}>Finish</button>
      </dialog>
    ) : null
  }
  return { EntityUploadModal }
})

const fileBundle = getMockEntityActionBundle(EntityType.file)
const folderBundle = getMockEntityActionBundle(EntityType.folder)
const projectBundle = getMockEntityActionBundle(EntityType.project)

function withPermissions(
  bundle: EntityBundle,
  permissions: Partial<EntityBundle['permissions']>,
): EntityBundle {
  return {
    ...bundle,
    permissions: { ...ALL_ENTITY_ACTION_PERMISSIONS, ...permissions },
  }
}

function markUploadDialogReady() {
  act(() => uploadDialog.markReady?.())
}

/**
 * Renders the target around content with a button per host-owned action, named by the action
 * @param isUploadReady whether the upload dialog becomes ready for files at once
 */
function renderUploadTarget(bundle: EntityBundle, isUploadReady = true) {
  const onEntityUpdated = vi.fn()
  const router = createMemoryRouter([
    {
      path: '*',
      element: (
        <FilesAreaUploadTarget
          bundle={bundle}
          host={{ onEntityUpdated, getWikiPagePath: () => '/' }}
        >
          {hostActions => (
            <>
              <p>{CONTENT_TEXT}</p>
              {Object.entries(hostActions ?? {}).map(([name, action]) => (
                <button key={name} onClick={action.onClick}>
                  {name}
                </button>
              ))}
            </>
          )}
        </FilesAreaUploadTarget>
      ),
    },
  ])
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
  if (isUploadReady) {
    markUploadDialogReady()
  }
  return { onEntityUpdated }
}

const fileDrag = createFileDragEventInit
const getContent = () => screen.getByText(CONTENT_TEXT)
const queryDropZone = () =>
  screen.queryByRole('region', { name: FILE_DROP_ZONE_LABEL })
const queryUploadDialog = () =>
  screen.queryByRole('dialog', { name: UPLOAD_DIALOG_LABEL })

function dropFile() {
  fireEvent.dragEnter(getContent(), fileDrag([DROPPED_FILE]))
  fireEvent.drop(getContent(), fileDrag([DROPPED_FILE]))
}

/** The mount of the open upload dialog */
function getOpenDialogMount(): number {
  const text = screen.getByText(/Upload dialog/).textContent ?? ''
  return Number(/Upload dialog (\d+)/.exec(text)![1])
}

describe('FilesAreaUploadTarget', () => {
  beforeEach(() => {
    uploadDialog.markReady = undefined
  })

  it('uploads files dropped on a file to a new version of it', () => {
    renderUploadTarget(fileBundle)

    fireEvent.dragEnter(getContent(), fileDrag([DROPPED_FILE]))
    expect(queryDropZone()).toHaveTextContent(DROP_FILES_TEXT)
    fireEvent.drop(getContent(), fileDrag([DROPPED_FILE]))

    expect(queryUploadDialog()).toHaveTextContent(`for ${ENTITY_ID}`)
    expect(handleUploads).toHaveBeenCalledExactlyOnceWith(
      getOpenDialogMount(),
      [DROPPED_FILE],
    )
    expect(queryDropZone()).not.toBeInTheDocument()
  })

  it("gives the menu a file's new version upload, in a dialog that starts empty after it closes and reloads the file", async () => {
    const { onEntityUpdated } = renderUploadTarget(fileBundle)

    expect(
      screen.queryByRole('button', { name: 'UPLOAD_FILE' }),
    ).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'UPLOAD_NEW_FILE' }),
    )
    expect(queryUploadDialog()).toHaveTextContent(`for ${ENTITY_ID}`)
    const firstDialog = getOpenDialogMount()
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))

    expect(queryUploadDialog()).not.toBeInTheDocument()
    expect(onEntityUpdated).toHaveBeenCalledExactlyOnceWith(ENTITY_ID)
    await userEvent.click(
      screen.getByRole('button', { name: 'UPLOAD_NEW_FILE' }),
    )
    expect(getOpenDialogMount()).not.toBe(firstDialog)
  })

  it.each([
    ['folder', folderBundle, ENTITY_ID],
    ['project', projectBundle, PROJECT_ID],
  ])(
    'uploads files to a %s from the menu, or dropped on it',
    async (_type, bundle, entityId) => {
      renderUploadTarget(bundle)

      dropFile()
      expect(queryUploadDialog()).toHaveTextContent(`for ${entityId}`)
      expect(handleUploads).toHaveBeenCalledExactlyOnceWith(
        getOpenDialogMount(),
        [DROPPED_FILE],
      )
      await userEvent.click(screen.getByRole('button', { name: 'Finish' }))

      markUploadDialogReady()
      await userEvent.click(screen.getByRole('button', { name: 'UPLOAD_FILE' }))
      expect(queryUploadDialog()).toHaveTextContent(`for ${entityId}`)
    },
  )

  it('accepts dropped files only once the upload dialog is ready', () => {
    renderUploadTarget(projectBundle, false)

    fireEvent.dragEnter(getContent(), fileDrag([DROPPED_FILE]))
    expect(queryDropZone()).not.toBeInTheDocument()
    fireEvent.drop(getContent(), fileDrag([DROPPED_FILE]))
    expect(handleUploads).not.toHaveBeenCalled()
    expect(queryUploadDialog()).not.toBeInTheDocument()

    markUploadDialogReady()
    dropFile()

    expect(handleUploads).toHaveBeenCalledExactlyOnceWith(
      getOpenDialogMount(),
      [DROPPED_FILE],
    )
  })

  it('uploads files dropped after the dialog closed to the new dialog, once it is ready', async () => {
    renderUploadTarget(projectBundle)
    await userEvent.click(screen.getByRole('button', { name: 'UPLOAD_FILE' }))
    const closedDialog = getOpenDialogMount()
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }))

    dropFile()
    expect(handleUploads).not.toHaveBeenCalled()

    markUploadDialogReady()
    dropFile()

    const newDialog = getOpenDialogMount()
    expect(newDialog).not.toBe(closedDialog)
    expect(handleUploads).toHaveBeenCalledExactlyOnceWith(newDialog, [
      DROPPED_FILE,
    ])
  })

  it('asks an uncertified user to become certified before uploading dropped files', async () => {
    renderUploadTarget(
      withPermissions(projectBundle, { isCertifiedUser: false }),
    )

    dropFile()

    expect(
      await screen.findByRole('dialog', { name: CERTIFICATION_REQUIRED_TITLE }),
    ).toBeVisible()
    expect(handleUploads).not.toHaveBeenCalled()
    expect(queryUploadDialog()).not.toBeInTheDocument()
  })

  it('asks an uncertified user to become certified before uploading from the menu', async () => {
    renderUploadTarget(
      withPermissions(projectBundle, { isCertifiedUser: false }),
    )

    await userEvent.click(screen.getByRole('button', { name: 'UPLOAD_FILE' }))

    expect(
      await screen.findByRole('dialog', { name: CERTIFICATION_REQUIRED_TITLE }),
    ).toBeVisible()
    expect(queryUploadDialog()).not.toBeInTheDocument()
  })

  it('accepts no files from a user who may not upload', () => {
    renderUploadTarget(
      withPermissions(projectBundle, { canCertifiedUserEdit: false }),
    )

    fireEvent.dragEnter(getContent(), fileDrag([DROPPED_FILE]))

    expect(queryDropZone()).not.toBeInTheDocument()
    // The browser's own handling of the drop is left alone
    expect(fireEvent.dragOver(getContent(), fileDrag([DROPPED_FILE]))).toBe(
      true,
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('ignores text dragged over it', () => {
    renderUploadTarget(projectBundle)

    fireEvent.dragEnter(getContent(), createTextDragEventInit())

    expect(queryDropZone()).not.toBeInTheDocument()
  })
})
