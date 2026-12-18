export class RequestBodyError extends Error {
  readonly status: 400 | 413

  constructor(status: 400 | 413, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'RequestBodyError'
    this.status = status
  }
}

/**
 * The request body as UTF-8 text. Throws a RequestBodyError: 413 when Content-Length or the streamed size is over
 * `maxBytes`; 400 when reading fails (e.g. the client disconnected).
 */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<string> {
  // Rejects without reading when the size is declared; chunked bodies have none and are measured as they stream
  if (Number(request.headers.get('Content-Length')) > maxBytes) {
    throw new RequestBodyError(413, 'Request body too large')
  }
  if (!request.body) {
    return ''
  }
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      // oxlint-disable-next-line no-await-in-loop -- a stream's chunks can only be read one after another
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      size += value.byteLength
      if (size > maxBytes) {
        void reader.cancel().catch(() => undefined)
        throw new RequestBodyError(413, 'Request body too large')
      }
      chunks.push(value)
    }
  } catch (error) {
    if (error instanceof RequestBodyError) {
      throw error
    }
    throw new RequestBodyError(400, 'Request body could not be read', {
      cause: error,
    })
  }
  const decoder = new TextDecoder()
  return (
    chunks.map(chunk => decoder.decode(chunk, { stream: true })).join('') +
    decoder.decode()
  )
}
