import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FileHandleAssociateType,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import ImagePreview, {
  FULL_SCREEN_DIALOG_LABEL,
  IMAGE_PREVIEW_ERROR,
  SHOW_FULL_SCREEN_LABEL,
} from './ImagePreview'

// URL.createObjectURL is shimmed in the test setup to always return this value
const MOCK_OBJECT_URL = 'blob:mockBlobUrlConfiguredInTestSetup'
const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PRESIGNED_URL = 'https://data.prod.sagebase.org/photo.png'

const imageFileHandle = {
  ...mockFileHandle,
  fileName: 'photo.png',
  contentType: 'image/png',
}
const fileHandleAssociation: FileHandleAssociation = {
  associateObjectId: 'syn123',
  associateObjectType: FileHandleAssociateType.FileEntity,
  fileHandleId: imageFileHandle.id,
}

function renderImagePreview() {
  return render(
    <ImagePreview
      fileHandle={imageFileHandle}
      fileHandleAssociation={fileHandleAssociation}
    />,
    { wrapper: createWrapper() },
  )
}

describe('ImagePreview', () => {
  beforeEach(() => {
    server.use(
      ...getFilePreviewHandlers(REPO_ENDPOINT, [
        {
          fileHandleId: imageFileHandle.id,
          preSignedURL: PRESIGNED_URL,
          body: new Uint8Array([137, 80, 78, 71]),
          contentType: 'image/png',
        },
      ]),
    )
  })

  it('shows the image from a local copy of the file', async () => {
    renderImagePreview()

    const expandButton = await screen.findByRole('button', {
      name: SHOW_FULL_SCREEN_LABEL,
    })
    expect(within(expandButton).getByRole('presentation')).toHaveAttribute(
      'src',
      MOCK_OBJECT_URL,
    )
  })

  it('shows the image full screen until Close is clicked', async () => {
    renderImagePreview()
    await userEvent.click(
      await screen.findByRole('button', { name: SHOW_FULL_SCREEN_LABEL }),
    )

    const dialog = await screen.findByRole('dialog', {
      name: FULL_SCREEN_DIALOG_LABEL,
    })
    expect(within(dialog).getByRole('presentation')).toHaveAttribute(
      'src',
      MOCK_OBJECT_URL,
    )

    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('leaves full screen when the full screen image is clicked', async () => {
    renderImagePreview()
    await userEvent.click(
      await screen.findByRole('button', { name: SHOW_FULL_SCREEN_LABEL }),
    )
    const dialog = await screen.findByRole('dialog', {
      name: FULL_SCREEN_DIALOG_LABEL,
    })

    await userEvent.click(within(dialog).getByRole('presentation'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('shows an error when the file cannot be retrieved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    server.use(
      http.post(`${REPO_ENDPOINT}${FILE_HANDLE_BATCH}`, () =>
        HttpResponse.json(
          { reason: 'You do not have READ permission' },
          { status: 403 },
        ),
      ),
    )
    renderImagePreview()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      IMAGE_PREVIEW_ERROR,
    )
  })

  it('shows an error when the browser cannot render the image', async () => {
    renderImagePreview()
    const expandButton = await screen.findByRole('button', {
      name: SHOW_FULL_SCREEN_LABEL,
    })

    fireEvent.error(within(expandButton).getByRole('presentation'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      IMAGE_PREVIEW_ERROR,
    )
  })
})
