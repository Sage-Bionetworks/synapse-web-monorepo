import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { HttpHandler } from 'msw'
import { encodeImage } from 'utif'
import { MAX_TIFF_PREVIEW_SIZE } from './previewLimits'
import TiffPreview from './TiffPreview'

const PRESIGNED_URL = 'https://mock-data.sagebase.org/scan.tiff'
const WIDTH = 320
const HEIGHT = 180

/** A horizontal gradient from blue to purple */
function getGradientPixels() {
  const rgba = new Uint8Array(WIDTH * HEIGHT * 4)
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const offset = (y * WIDTH + x) * 4
      const share = x / (WIDTH - 1)
      rgba.set([57 + share * 14, 89 - share * 38, 121 + share * 4, 255], offset)
    }
  }
  return rgba
}

const fileHandle = {
  ...mockFileHandle,
  fileName: 'scan.tiff',
  contentType: 'image/tiff',
  contentSize: 1024,
}

function getHandlers(body: BodyInit): Record<string, HttpHandler[]> {
  return {
    file: getFilePreviewHandlers(MOCK_REPO_ORIGIN, [
      {
        fileHandleId: fileHandle.id,
        preSignedURL: PRESIGNED_URL,
        body,
        contentType: 'image/tiff',
      },
    ]),
  }
}

const meta = {
  title: 'Synapse/FilePreview/TiffPreview',
  component: TiffPreview,
  parameters: {
    stack: 'mock',
    msw: {
      handlers: getHandlers(encodeImage(getGradientPixels(), WIDTH, HEIGHT)),
    },
  },
  args: {
    fileHandle,
    fileHandleAssociation: {
      associateObjectId: 'syn123',
      associateObjectType: FileHandleAssociateType.FileEntity,
      fileHandleId: fileHandle.id,
    },
  },
} satisfies Meta<typeof TiffPreview>
export default meta
type Story = StoryObj<typeof meta>

export const Tiff: Story = {}

export const TooLarge: Story = {
  args: {
    fileHandle: { ...fileHandle, contentSize: MAX_TIFF_PREVIEW_SIZE + 1 },
  },
}

export const NotATiff: Story = {
  parameters: { msw: { handlers: getHandlers('This file is not a TIFF') } },
}
