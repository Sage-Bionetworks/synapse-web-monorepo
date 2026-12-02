import { http, server } from '@/mocks/msw/server'
import { Model } from 'json-joy/lib/json-crdt'
import { Patch } from 'json-joy/lib/json-crdt-patch'
import { encode } from 'json-joy/lib/json-crdt-patch/codec/compact'
import { HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { gridSchema } from '../DataGridTypes'
import {
  downloadPatches,
  PatchDownloadFailedError,
  PatchUnavailableError,
  PatchUrlEntry,
  PatchUrlExpiredError,
} from './downloadPatches'

const PATCH_URL_BASE = 'https://patches.example.com'

function buildPatches(count: number): Patch[] {
  const model = Model.create(gridSchema, 9876543)
  const patches = [model.api.flush()]
  for (let i = 1; i < count; i++) {
    model.api.vec(['columnNames']).set([[i, `col_${i}`]])
    patches.push(model.api.flush())
  }
  return patches
}

function entryFor(patch: Patch, index: number): PatchUrlEntry {
  const id = patch.getId()!
  return { id: [id.sid, id.time], url: `${PATCH_URL_BASE}/${index}` }
}

function servePatches(patches: Patch[]) {
  server.use(
    http.get(`${PATCH_URL_BASE}/:index`, ({ params }) =>
      HttpResponse.json(encode(patches[Number(params.index)])),
    ),
  )
}

const options = () => ({
  signal: new AbortController().signal,
  retryDelayMs: 1,
})

describe('downloadPatches', () => {
  it('returns the patches in list order when the downloads finish in reverse order', async () => {
    const patches = buildPatches(3)
    const releases = patches.map(() => Promise.withResolvers<void>())
    const finished: number[] = []
    server.use(
      http.get(`${PATCH_URL_BASE}/:index`, async ({ params }) => {
        const index = Number(params.index)
        await releases[index].promise
        finished.push(index)
        return HttpResponse.json(encode(patches[index]))
      }),
    )

    const download = downloadPatches(patches.map(entryFor), options())
    releases[2].resolve()
    await expect.poll(() => finished).toEqual([2])
    releases[1].resolve()
    await expect.poll(() => finished).toEqual([2, 1])
    releases[0].resolve()

    const downloaded = await download
    expect(finished).toEqual([2, 1, 0])
    expect(downloaded.map(patch => patch.getId())).toEqual(
      patches.map(patch => patch.getId()),
    )
  })

  it('runs at most the given number of downloads at once', async () => {
    const patches = buildPatches(5)
    let running = 0
    let mostRunning = 0
    server.use(
      http.get(`${PATCH_URL_BASE}/:index`, async ({ params }) => {
        running += 1
        mostRunning = Math.max(mostRunning, running)
        await new Promise(resolve => setTimeout(resolve, 5))
        running -= 1
        return HttpResponse.json(encode(patches[Number(params.index)]))
      }),
    )

    await downloadPatches(patches.map(entryFor), {
      ...options(),
      maxConcurrentDownloads: 2,
    })

    expect(mostRunning).toBe(2)
  })

  it.each([408, 429, 500, 502, 503, 504])(
    'retries a download that fails with HTTP %i',
    async status => {
      const [patch] = buildPatches(1)
      let attempts = 0
      server.use(
        http.get(`${PATCH_URL_BASE}/0`, () => {
          attempts += 1
          return attempts < 3
            ? new HttpResponse(null, { status })
            : HttpResponse.json(encode(patch))
        }),
      )

      const [downloaded] = await downloadPatches(
        [entryFor(patch, 0)],
        options(),
      )

      expect(attempts).toBe(3)
      expect(downloaded.getId()).toEqual(patch.getId())
    },
  )

  it('retries a download that fails with a network error', async () => {
    const [patch] = buildPatches(1)
    let attempts = 0
    server.use(
      http.get(`${PATCH_URL_BASE}/0`, () => {
        attempts += 1
        return attempts < 2
          ? HttpResponse.error()
          : HttpResponse.json(encode(patch))
      }),
    )

    await downloadPatches([entryFor(patch, 0)], options())

    expect(attempts).toBe(2)
  })

  it('gives up on a download that keeps failing', async () => {
    const [patch] = buildPatches(1)
    let attempts = 0
    server.use(
      http.get(`${PATCH_URL_BASE}/0`, () => {
        attempts += 1
        return new HttpResponse(null, { status: 503 })
      }),
    )

    await expect(
      downloadPatches([entryFor(patch, 0)], { ...options(), retries: 2 }),
    ).rejects.toBeInstanceOf(PatchDownloadFailedError)
    expect(attempts).toBe(3)
  })

  it('retries a download whose body fails partway', async () => {
    const [patch] = buildPatches(1)
    let attempts = 0
    server.use(
      http.get(`${PATCH_URL_BASE}/0`, () => {
        attempts += 1
        if (attempts > 1) {
          return HttpResponse.json(encode(patch))
        }
        const failingBody = new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('[[['))
            controller.error(new TypeError('connection reset'))
          },
        })
        return new HttpResponse(failingBody)
      }),
    )

    const [downloaded] = await downloadPatches([entryFor(patch, 0)], options())

    expect(attempts).toBe(2)
    expect(downloaded.getId()).toEqual(patch.getId())
  })

  it('reports a refused URL as expired, without retrying it', async () => {
    const [patch] = buildPatches(1)
    let attempts = 0
    server.use(
      http.get(`${PATCH_URL_BASE}/0`, () => {
        attempts += 1
        return new HttpResponse(null, { status: 403 })
      }),
    )

    await expect(
      downloadPatches([entryFor(patch, 0)], options()),
    ).rejects.toBeInstanceOf(PatchUrlExpiredError)
    expect(attempts).toBe(1)
  })

  it('reports a missing patch as unavailable, without retrying it', async () => {
    const [patch] = buildPatches(1)
    let attempts = 0
    server.use(
      http.get(`${PATCH_URL_BASE}/0`, () => {
        attempts += 1
        return new HttpResponse(null, { status: 404 })
      }),
    )

    await expect(
      downloadPatches([entryFor(patch, 0)], options()),
    ).rejects.toBeInstanceOf(PatchUnavailableError)
    expect(attempts).toBe(1)
  })

  it.each([
    ['is not JSON', () => HttpResponse.text('not json')],
    ['is not a patch', () => HttpResponse.json({ not: 'a patch' })],
  ])('reports a patch that %s as unavailable', async (_, respond) => {
    const [patch] = buildPatches(1)
    server.use(http.get(`${PATCH_URL_BASE}/0`, respond))

    await expect(
      downloadPatches([entryFor(patch, 0)], options()),
    ).rejects.toBeInstanceOf(PatchUnavailableError)
  })

  it('reports a patch whose ID differs from its entry as unavailable', async () => {
    const patches = buildPatches(2)
    servePatches(patches)
    const entry = { ...entryFor(patches[0], 0), id: entryFor(patches[1], 1).id }

    await expect(downloadPatches([entry], options())).rejects.toThrow(
      PatchUnavailableError,
    )
  })

  it('stops starting downloads once one fails', async () => {
    const patches = buildPatches(4)
    const requested: number[] = []
    server.use(
      http.get(`${PATCH_URL_BASE}/:index`, ({ params }) => {
        const index = Number(params.index)
        requested.push(index)
        return index === 0
          ? new HttpResponse(null, { status: 404 })
          : HttpResponse.json(encode(patches[index]))
      }),
    )

    await expect(
      downloadPatches(patches.map(entryFor), {
        ...options(),
        maxConcurrentDownloads: 1,
      }),
    ).rejects.toBeInstanceOf(PatchUnavailableError)
    expect(requested).toEqual([0])
  })

  it('downloads nothing when the signal is already aborted', async () => {
    const [patch] = buildPatches(1)
    let attempts = 0
    server.use(
      http.get(`${PATCH_URL_BASE}/0`, () => {
        attempts += 1
        return HttpResponse.json(encode(patch))
      }),
    )
    const reason = new Error('disconnected')

    await expect(
      downloadPatches([entryFor(patch, 0)], {
        signal: AbortSignal.abort(reason),
      }),
    ).rejects.toBe(reason)
    expect(attempts).toBe(0)
  })

  it('rejects with the abort reason when aborted during a download', async () => {
    const [patch] = buildPatches(1)
    const release = Promise.withResolvers<void>()
    server.use(
      http.get(`${PATCH_URL_BASE}/0`, async () => {
        await release.promise
        return HttpResponse.json(encode(patch))
      }),
    )
    const controller = new AbortController()
    const reason = new Error('disconnected')

    const download = downloadPatches([entryFor(patch, 0)], {
      signal: controller.signal,
    })
    controller.abort(reason)
    release.resolve()

    await expect(download).rejects.toBe(reason)
  })
})
