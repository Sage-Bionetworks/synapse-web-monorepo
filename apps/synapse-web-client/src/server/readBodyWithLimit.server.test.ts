// @vitest-environment node
import { readBodyWithLimit, RequestBodyError } from './readBodyWithLimit.server'

const LOG_URL = 'https://www.synapse.org/Portal/log'

function streamedRequest(body: ReadableStream<Uint8Array>) {
  // Node requires `duplex` for a streamed body; the DOM RequestInit type doesn't have it yet
  const init: RequestInit & { duplex: 'half' } = {
    method: 'POST',
    body,
    duplex: 'half',
  }
  return new Request(LOG_URL, init)
}

function streamOf(chunks: Uint8Array[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk)
      }
      controller.close()
    },
  })
}

async function readError(promise: Promise<string>) {
  const error: unknown = await promise.catch((e: unknown) => e)
  expect(error).toBeInstanceOf(RequestBodyError)
  return (error as RequestBodyError).status
}

describe('readBodyWithLimit', () => {
  it('reads a body at the limit as UTF-8', async () => {
    // 'é' is two bytes, so the body is exactly 4 bytes
    const request = new Request(LOG_URL, { method: 'POST', body: 'aéb' })

    await expect(readBodyWithLimit(request, 4)).resolves.toBe('aéb')
  })

  it('decodes a character split across chunks', async () => {
    const bytes = new TextEncoder().encode('é')
    const request = streamedRequest(
      streamOf([bytes.slice(0, 1), bytes.slice(1)]),
    )

    await expect(readBodyWithLimit(request, 10)).resolves.toBe('é')
  })

  it('reads a missing body as empty', async () => {
    await expect(readBodyWithLimit(new Request(LOG_URL), 10)).resolves.toBe('')
  })

  it('rejects with 413 when Content-Length is over the limit, without reading', async () => {
    const request = new Request(LOG_URL, {
      method: 'POST',
      body: 'small',
      headers: { 'Content-Length': '11' },
    })

    expect(await readError(readBodyWithLimit(request, 10))).toBe(413)
    expect(request.bodyUsed).toBe(false)
  })

  it('rejects with 413 when a streamed body is over the limit', async () => {
    const encoder = new TextEncoder()
    const request = streamedRequest(
      streamOf([encoder.encode('12345'), encoder.encode('678')]),
    )

    expect(await readError(readBodyWithLimit(request, 7))).toBe(413)
  })

  it('rejects with 400 when the body cannot be read', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('disconnected'))
      },
    })
    const request = streamedRequest(body)

    expect(await readError(readBodyWithLimit(request, 10))).toBe(400)
  })
})
