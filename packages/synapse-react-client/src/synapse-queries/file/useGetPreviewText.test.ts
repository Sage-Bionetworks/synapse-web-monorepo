import {
  MAX_PREVIEW_TEXT_BYTES,
  MAX_PREVIEW_TEXT_LENGTH,
} from '@/components/FilePreview/previewLimits'
import { getFilePreviewHandlers } from '@/mocks/msw/handlers/filePreviewHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FileHandleAssociateType,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useGetPreviewText } from './useFiles'

const FILE_HANDLE_ID = '5550001'
const PRESIGNED_URL = 'https://mock-bucket.s3.amazonaws.com/preview.txt'
const fileHandleAssociation: FileHandleAssociation = {
  fileHandleId: FILE_HANDLE_ID,
  associateObjectId: 'syn123',
  associateObjectType: FileHandleAssociateType.FileEntity,
}

function serveFileContent(body: BodyInit) {
  server.use(
    ...getFilePreviewHandlers(
      getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
      [
        {
          fileHandleId: FILE_HANDLE_ID,
          preSignedURL: PRESIGNED_URL,
          body,
          contentType: 'text/plain',
        },
      ],
    ),
  )
}

function renderPreviewTextHook() {
  return renderHook(() => useGetPreviewText(fileHandleAssociation), {
    wrapper: createWrapper(),
  })
}

describe('useGetPreviewText', () => {
  it('returns no text for an empty file, whose ranged download storage answers with 416', async () => {
    serveFileContent('')
    const { result } = renderPreviewTextHook()
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toBe('')
  })

  it('requests only the bytes a preview can show, without a Content-Type header (SWC-5014)', async () => {
    const receivedHeaders: Headers[] = []
    server.events.on('request:start', ({ request }) => {
      if (request.url === PRESIGNED_URL) {
        receivedHeaders.push(request.headers)
      }
    })
    serveFileContent('text')
    const { result } = renderPreviewTextHook()
    await waitFor(() => expect(result.current.data).toBe('text'))
    server.events.removeAllListeners('request:start')

    expect(receivedHeaders).toHaveLength(1)
    expect(receivedHeaders[0].get('Range')).toBe(
      `bytes=0-${MAX_PREVIEW_TEXT_BYTES - 1}`,
    )
    expect(receivedHeaders[0].has('Content-Type')).toBe(false)
  })

  it('truncates the whole file when the server ignores the range', async () => {
    serveFileContent('unused')
    server.use(
      http.get(PRESIGNED_URL, () =>
        HttpResponse.text('b'.repeat(MAX_PREVIEW_TEXT_BYTES * 2)),
      ),
    )
    const { result } = renderPreviewTextHook()
    await waitFor(() =>
      expect(result.current.data).toBe(
        `${'b'.repeat(MAX_PREVIEW_TEXT_LENGTH)}...`,
      ),
    )
  })

  it('fails with the status text of a failed download', async () => {
    serveFileContent('unused')
    server.use(
      http.get(
        PRESIGNED_URL,
        () => new HttpResponse(null, { status: 403, statusText: 'Forbidden' }),
      ),
    )
    const { result } = renderPreviewTextHook()
    await waitFor(() => expect(result.current.error?.message).toBe('Forbidden'))
  })

  it('fails when Synapse returns no presigned URL', async () => {
    server.use(
      http.post(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/file/v1/fileHandle/batch`,
        () =>
          HttpResponse.json({
            requestedFiles: [
              { fileHandleId: FILE_HANDLE_ID, failureCode: 'UNAUTHORIZED' },
            ],
          }),
      ),
    )
    const { result } = renderPreviewTextHook()
    await waitFor(() =>
      expect(result.current.error?.message).toBe(
        'Could not download syn123: UNAUTHORIZED',
      ),
    )
  })
})
