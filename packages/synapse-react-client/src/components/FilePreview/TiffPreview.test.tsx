import { encodeTiffDeclaringTooManyPixels } from '@/mocks/mockTiffImages'
import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FileHandleAssociateType,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import { encodeImage } from 'utif'
import { MAX_TIFF_PREVIEW_SIZE } from './previewLimits'
import { TIFF_TOO_MANY_PIXELS_MESSAGE } from './tiffImage'
import TiffPreview, {
  getTiffTooLargeMessage,
  IMAGE_FAILED_TO_LOAD,
} from './TiffPreview'

// jsdom cannot draw on a canvas, so the PNG encoding is replaced; decoding the TIFF is real
const MOCK_PNG = new Blob(['png'], { type: 'image/png' })
vi.mock(import('./tiffImage'), async importOriginal => ({
  ...(await importOriginal()),
  toPngBlob: () => Promise.resolve(MOCK_PNG),
}))

// The object URL vitest.setup's URL.createObjectURL shim returns for any blob
const MOCK_OBJECT_URL = 'blob:mockBlobUrlConfiguredInTestSetup'
const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PRESIGNED_URL = 'https://data.prod.sagebase.org/scan.tiff'

const tiffFileHandle = {
  ...mockFileHandle,
  fileName: 'scan.tiff',
  contentType: 'image/tiff',
  contentSize: 4096,
}
const fileHandleAssociation: FileHandleAssociation = {
  associateObjectId: 'syn123',
  associateObjectType: FileHandleAssociateType.FileEntity,
  fileHandleId: tiffFileHandle.id,
}

/** Serves the TIFF, returning the URLs of the file downloads requested */
function serveFile(body: BodyInit) {
  const downloads: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.url === PRESIGNED_URL) {
      downloads.push(request.url)
    }
  })
  server.use(
    ...getFilePreviewHandlers(REPO_ENDPOINT, [
      {
        fileHandleId: tiffFileHandle.id,
        preSignedURL: PRESIGNED_URL,
        body,
        contentType: 'image/tiff',
      },
    ]),
  )
  return downloads
}

function renderTiffPreview(fileHandle = tiffFileHandle) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  const result = render(
    <TiffPreview
      fileHandle={fileHandle}
      fileHandleAssociation={fileHandleAssociation}
    />,
    { wrapper: wrapperFn },
  )
  return { ...result, queryClient }
}

describe('TiffPreview', () => {
  afterEach(() => {
    server.events.removeAllListeners('request:start')
  })

  it('shows the first image of the TIFF at its size, as a PNG object URL released on unmount', async () => {
    serveFile(encodeImage(new Uint8Array(3 * 2 * 4).fill(255), 3, 2))
    const { unmount } = renderTiffPreview()

    const image = await screen.findByRole('presentation')
    expect(URL.createObjectURL).toHaveBeenCalledWith(MOCK_PNG)
    expect(image).toHaveAttribute('src', MOCK_OBJECT_URL)
    expect(image).toHaveAttribute('width', '3')
    expect(image).toHaveAttribute('height', '2')

    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(MOCK_OBJECT_URL)
  })

  it('shows an error when the file cannot be decoded', async () => {
    serveFile('not a tiff')
    renderTiffPreview()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      IMAGE_FAILED_TO_LOAD,
    )
  })

  it('shows an error for an image declaring more than the maximum number of pixels', async () => {
    serveFile(encodeTiffDeclaringTooManyPixels())
    renderTiffPreview()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      `${IMAGE_FAILED_TO_LOAD}${TIFF_TOO_MANY_PIXELS_MESSAGE}`,
    )
  })

  it.each([MAX_TIFF_PREVIEW_SIZE, MAX_TIFF_PREVIEW_SIZE + 1, undefined])(
    'shows the size error and downloads nothing for a TIFF of %s bytes',
    async contentSize => {
      const downloads = serveFile(encodeImage(new Uint8Array(4), 1, 1))
      const { queryClient } = renderTiffPreview({
        ...tiffFileHandle,
        contentSize: contentSize as number,
      })

      expect(await screen.findByRole('alert')).toHaveTextContent(
        getTiffTooLargeMessage(contentSize),
      )
      expect(queryClient.isFetching()).toBe(0)
      expect(downloads).toHaveLength(0)
    },
  )
})
