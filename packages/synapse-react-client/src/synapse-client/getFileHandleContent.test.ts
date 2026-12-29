import { mockFileHandle } from '@/mocks/mock_file_handle'
import { server } from '@/mocks/msw/server'
import { http, HttpResponse } from 'msw'
import { getFileHandleContent } from './SynapseClient'

const PRESIGNED_URL = 'https://mock-bucket.s3.amazonaws.com/file.txt'

describe('getFileHandleContent', () => {
  it('does not send a Content-Type header, which breaks GCS signed URLs (SWC-5014)', async () => {
    const receivedHeaders: Headers[] = []
    server.use(
      http.get(PRESIGNED_URL, ({ request }) => {
        receivedHeaders.push(request.headers)
        return HttpResponse.text('file contents')
      }),
    )

    const content = await getFileHandleContent(
      { ...mockFileHandle, contentType: 'text/plain', contentSize: 13 },
      PRESIGNED_URL,
    )

    expect(content).toBe('file contents')
    expect(receivedHeaders).toHaveLength(1)
    expect(receivedHeaders[0].has('Content-Type')).toBe(false)
  })
})
