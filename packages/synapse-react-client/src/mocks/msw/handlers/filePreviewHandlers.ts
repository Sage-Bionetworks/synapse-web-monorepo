import { FILE_HANDLE_BATCH } from '@/utils/APIConstants'
import {
  BatchFileRequest,
  BatchFileResult,
} from '@sage-bionetworks/synapse-types'
import { http, HttpHandler, HttpResponse } from 'msw'

export type MockPreviewFile = {
  fileHandleId: string
  /** The URL the batch request returns for this file, which the GET handler answers with `body` */
  preSignedURL: string
  body: BodyInit
  contentType: string
}

const RANGE_HEADER_PATTERN = /^bytes=(\d+)-(\d*)$/

/**
 * Answers a GET of a string body, honouring a single `Range: bytes=<start>-[<end>]` like S3 and GCS do, including a
 * 416 for a range starting past the end, which is every range of an empty file
 */
function getContentResponse(request: Request, file: MockPreviewFile) {
  const range = RANGE_HEADER_PATTERN.exec(request.headers.get('Range') ?? '')
  if (range == null || typeof file.body !== 'string') {
    return new HttpResponse(file.body, {
      status: 200,
      headers: { 'Content-Type': file.contentType },
    })
  }
  const bytes = new TextEncoder().encode(file.body)
  const start = Number(range[1])
  if (start >= bytes.length) {
    return new HttpResponse(null, {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: { 'Content-Range': `bytes */${bytes.length}` },
    })
  }
  const end = Math.min(
    range[2] === '' ? bytes.length - 1 : Number(range[2]),
    bytes.length - 1,
  )
  return new HttpResponse(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': file.contentType,
      'Content-Range': `bytes ${start}-${end}/${bytes.length}`,
    },
  })
}

/**
 * Handlers that serve the content of the given files: the file handle batch request returns their presigned URLs, and
 * a GET of each presigned URL returns its body. Batch requests for other file handles fall through to the next handler.
 */
export function getFilePreviewHandlers(
  backendOrigin: string,
  files: MockPreviewFile[],
): HttpHandler[] {
  return [
    http.post(`${backendOrigin}${FILE_HANDLE_BATCH}`, async ({ request }) => {
      const requestBody = (await request.clone().json()) as BatchFileRequest
      const requestedFiles: BatchFileResult['requestedFiles'] = []
      requestBody.requestedFiles.forEach(fha => {
        const file = files.find(f => f.fileHandleId === fha.fileHandleId)
        if (file) {
          requestedFiles.push({
            fileHandleId: file.fileHandleId,
            preSignedURL: requestBody.includePreSignedURLs
              ? file.preSignedURL
              : undefined,
          })
        }
      })
      if (requestedFiles.length === 0) {
        return undefined
      }
      const response: BatchFileResult = { requestedFiles }
      return HttpResponse.json(response, { status: 201 })
    }),
    ...files.map(file =>
      http.get(file.preSignedURL, ({ request }) =>
        getContentResponse(request, file),
      ),
    ),
  ]
}
