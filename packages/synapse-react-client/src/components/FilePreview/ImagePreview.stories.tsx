import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { delay, http, HttpHandler, HttpResponse } from 'msw'
import ImagePreview from './ImagePreview'

const PRESIGNED_URL = 'https://mock-data.sagebase.org/photo.png'

const fileHandle = {
  ...mockFileHandle,
  fileName: 'photo.png',
  contentType: 'image/png',
}

/** A 640×360 PNG, drawn when the story requests it */
async function drawSamplePng(): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  const context = canvas.getContext('2d')!
  context.fillStyle = '#395979'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#ffffff'
  context.font = '32px sans-serif'
  context.textAlign = 'center'
  context.fillText('Image preview', canvas.width / 2, canvas.height / 2)
  const { promise, resolve, reject } = Promise.withResolvers<Blob>()
  canvas.toBlob(blob =>
    blob ? resolve(blob) : reject(new Error('Unable to draw the image')),
  )
  return promise
}

const handlers: Record<string, HttpHandler[]> = {
  file: [
    http.get(
      PRESIGNED_URL,
      async () =>
        new HttpResponse(await drawSamplePng(), {
          headers: { 'Content-Type': 'image/png' },
        }),
    ),
    ...getFilePreviewHandlers(MOCK_REPO_ORIGIN, [
      {
        fileHandleId: fileHandle.id,
        preSignedURL: PRESIGNED_URL,
        body: '',
        contentType: 'image/png',
      },
    ]),
  ],
}

const meta = {
  title: 'Synapse/FilePreview/ImagePreview',
  component: ImagePreview,
  parameters: { stack: 'mock', msw: { handlers } },
  args: {
    fileHandle,
    fileHandleAssociation: {
      associateObjectId: 'syn123',
      associateObjectType: FileHandleAssociateType.FileEntity,
      fileHandleId: fileHandle.id,
    },
  },
} satisfies Meta<typeof ImagePreview>
export default meta
type Story = StoryObj<typeof meta>

/** Click the image to show it full screen */
export const Image: Story = {}

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: {
        file: [
          http.post(`${MOCK_REPO_ORIGIN}${FILE_HANDLE_BATCH}`, async () => {
            await delay('infinite')
          }),
        ],
      },
    },
  },
}

export const LoadFailed: Story = {
  parameters: {
    msw: {
      handlers: {
        file: [
          http.post(`${MOCK_REPO_ORIGIN}${FILE_HANDLE_BATCH}`, () =>
            HttpResponse.json(
              { reason: 'You do not have READ permission' },
              { status: 403 },
            ),
          ),
        ],
      },
    },
  },
}
