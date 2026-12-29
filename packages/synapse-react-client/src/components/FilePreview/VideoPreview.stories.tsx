import { mockFileHandle } from '@/mocks/mock_file_handle'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { FileHandleAssociateType } from '@sage-bionetworks/synapse-types'
import { Meta, StoryObj } from '@storybook/react-vite'
import { http, HttpHandler, HttpResponse } from 'msw'
import VideoPreview from './VideoPreview'

const PRESIGNED_URL = 'https://mock-data.sagebase.org/talk.mp4'

const fileHandle = {
  ...mockFileHandle,
  fileName: 'talk.mp4',
  contentType: 'video/mp4',
}

const handlers: Record<string, HttpHandler[]> = {
  file: getFilePreviewHandlers(MOCK_REPO_ORIGIN, [
    {
      fileHandleId: fileHandle.id,
      preSignedURL: PRESIGNED_URL,
      // Not a playable video: the story shows the player at the preview size
      body: 'mock video',
      contentType: 'video/mp4',
    },
  ]),
}

const meta = {
  title: 'Synapse/FilePreview/VideoPreview',
  component: VideoPreview,
  parameters: { stack: 'mock', msw: { handlers } },
  args: {
    fileHandle,
    fileHandleAssociation: {
      associateObjectId: 'syn123',
      associateObjectType: FileHandleAssociateType.FileEntity,
      fileHandleId: fileHandle.id,
    },
  },
} satisfies Meta<typeof VideoPreview>
export default meta
type Story = StoryObj<typeof meta>

export const Video: Story = {}

export const NoAccess: Story = {
  parameters: {
    msw: {
      handlers: {
        file: [
          http.post(`${MOCK_REPO_ORIGIN}${FILE_HANDLE_BATCH}`, () =>
            HttpResponse.json(
              {
                requestedFiles: [
                  { fileHandleId: fileHandle.id, failureCode: 'UNAUTHORIZED' },
                ],
              },
              { status: 201 },
            ),
          ),
        ],
      },
    },
  },
}
