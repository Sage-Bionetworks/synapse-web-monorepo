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
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { PREVIEW_VIDEO_HEIGHT, PREVIEW_VIDEO_WIDTH } from './previewLimits'
import VideoPreview from './VideoPreview'

const REPO_ENDPOINT = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PRESIGNED_URL = 'https://data.prod.sagebase.org/talk.mp4'

const videoFileHandle = {
  ...mockFileHandle,
  fileName: 'talk.mp4',
  contentType: 'video/mp4',
}
const fileHandleAssociation: FileHandleAssociation = {
  associateObjectId: 'syn123',
  associateObjectType: FileHandleAssociateType.FileEntity,
  fileHandleId: videoFileHandle.id,
}

function renderVideoPreview() {
  return render(
    <VideoPreview
      fileHandle={videoFileHandle}
      fileHandleAssociation={fileHandleAssociation}
    />,
    { wrapper: createWrapper() },
  )
}

describe('VideoPreview', () => {
  it('plays the video from its presigned URL at the preview size', async () => {
    server.use(
      ...getFilePreviewHandlers(REPO_ENDPOINT, [
        {
          fileHandleId: videoFileHandle.id,
          preSignedURL: PRESIGNED_URL,
          body: 'video bytes',
          contentType: 'video/mp4',
        },
      ]),
    )
    const { container } = renderVideoPreview()

    const video = await waitFor(() => {
      const element = container.querySelector('video')
      expect(element).not.toBeNull()
      return element!
    })
    expect(video).toHaveAttribute('width', String(PREVIEW_VIDEO_WIDTH))
    expect(video).toHaveAttribute('height', String(PREVIEW_VIDEO_HEIGHT))
    expect(video.querySelector('source')).toHaveAttribute('src', PRESIGNED_URL)
  })

  it('shows an error when no URL is returned for the file', async () => {
    server.use(
      http.post(`${REPO_ENDPOINT}${FILE_HANDLE_BATCH}`, () =>
        HttpResponse.json(
          {
            requestedFiles: [
              {
                fileHandleId: videoFileHandle.id,
                failureCode: 'UNAUTHORIZED',
              },
            ],
          },
          { status: 201 },
        ),
      ),
    )
    renderVideoPreview()

    expect(await screen.findByRole('alert')).toHaveTextContent('UNAUTHORIZED')
  })
})
