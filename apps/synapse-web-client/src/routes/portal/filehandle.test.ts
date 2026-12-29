// @vitest-environment node
import { http, HttpResponse } from 'msw'
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'
import { server } from 'synapse-react-client/mocks/msw/server'
import { STACK_MAP } from 'synapse-react-client/utils/functions/getEndpoint'
import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import {
  PREVIEW_RETRY_DELAY_MS,
  PREVIEW_UNAVAILABLE_PATH,
} from '../../server/fileHandleUrls.server'
import { GET_ALLOWED_METHODS } from '../../server/cors.server'
import { NO_CACHE_CONTROL } from '../../server/securityHeaders.server'
import { action, loader } from './filehandle'

const REPO = STACK_MAP.production.REPO
const SERVLET_URL = 'https://www.synapse.org/Portal/filehandle'
const PRESIGNED_URL =
  'https://s3.amazonaws.com/proddata.sagebase.org/file?X-Amz-Signature=abc'
const TOKEN = 'user-access-token'

function get(
  params: Record<string, string>,
  headers: HeadersInit = {},
  servletUrl = SERVLET_URL,
) {
  const request = new Request(
    `${servletUrl}?${new URLSearchParams(params).toString()}`,
    { headers },
  )
  return loader({
    request,
    params: {},
    context: {},
  } as unknown as LoaderFunctionArgs)
}

/** Answers a URL operation with the presigned URL, recording each request Synapse got */
function serveUrl(path: string, repo = REPO) {
  const requests: Request[] = []
  server.use(
    http.get(`${repo}${path}`, ({ request }) => {
      requests.push(request)
      return HttpResponse.text(PRESIGNED_URL)
    }),
  )
  return requests
}

function notFound(path: string) {
  return http.get(`${REPO}${path}`, () =>
    HttpResponse.json(
      { reason: 'The resource you are attempting to access cannot be found' },
      { status: 404 },
    ),
  )
}

function serveEntity(path: string, entity: object) {
  server.use(http.get(`${REPO}${path}`, () => HttpResponse.json(entity)))
}

const FILE_ENTITY = {
  concreteType: 'org.sagebionetworks.repo.model.FileEntity',
  id: 'syn123',
  dataFileHandleId: '456',
}

/** Where a response redirects to; null when it isn't a redirect */
function redirectLocation(response: Response) {
  return response.status === 302 ? response.headers.get('Location') : null
}

describe('/Portal/filehandle', () => {
  it('redirects to a raw file handle with the user session, never cached', async () => {
    const requests = serveUrl('/file/v1/fileHandle/:id/url')

    const response = await get(
      { rawFileHandleId: '789' },
      { Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=${TOKEN}` },
    )

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
    expect(response.headers.get('Cache-Control')).toBe(NO_CACHE_CONTROL)
    expect(response.headers.get('Pragma')).toBe('no-cache')
    expect(new URL(requests[0].url).pathname).toBe(
      '/file/v1/fileHandle/789/url',
    )
    expect(new URL(requests[0].url).searchParams.get('redirect')).toBe('false')
    expect(requests[0].headers.get('Authorization')).toBe(`Bearer ${TOKEN}`)
  })

  it("asks the request host's stack for the file", async () => {
    const requests = serveUrl(
      '/file/v1/fileHandle/:id/url',
      STACK_MAP.development.REPO,
    )

    const response = await get(
      { rawFileHandleId: '789' },
      {},
      'https://dev.synapse.org/Portal/filehandle',
    )

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
    expect(requests).toHaveLength(1)
  })

  it.each([
    ['ENTITY', 'entity'],
    ['EVALUATION', 'evaluation'],
    ['ACCESS_REQUIREMENT', 'access_requirement'],
  ])(
    'redirects to a version of a wiki attachment of an %s',
    async (ownerType, pathSegment) => {
      const requests = serveUrl(
        `/repo/v1/${pathSegment}/:ownerId/wiki2/:wikiId/attachment`,
      )

      const response = await get({
        ownerId: '123',
        ownerType,
        wikiId: '9',
        fileName: 'figure 1.png',
        wikiVersion: '2',
        preview: 'false',
      })

      expect(redirectLocation(response)).toBe(PRESIGNED_URL)
      const url = new URL(requests[0].url)
      expect(url.pathname).toBe(
        `/repo/v1/${pathSegment}/123/wiki2/9/attachment`,
      )
      expect(url.searchParams.get('fileName')).toBe('figure 1.png')
      expect(url.searchParams.get('wikiVersion')).toBe('2')
    },
  )

  it("redirects to the preview of the root wiki's attachment when no wikiId is given", async () => {
    server.use(
      http.get(`${REPO}/repo/v1/entity/:ownerId/wikikey`, () =>
        HttpResponse.json({ wikiPageId: '77', ownerObjectId: 'syn123' }),
      ),
    )
    const requests = serveUrl(
      '/repo/v1/entity/:ownerId/wiki2/:wikiId/attachmentpreview',
    )

    const response = await get({
      ownerId: 'syn123',
      ownerType: 'ENTITY',
      fileName: 'figure.png',
      preview: 'true',
    })

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
    expect(new URL(requests[0].url).pathname).toBe(
      '/repo/v1/entity/syn123/wiki2/77/attachmentpreview',
    )
  })

  it('answers 400 for a wiki owner without attachments', async () => {
    const response = await get({
      ownerId: '1',
      ownerType: 'TEAM',
      wikiId: '2',
      fileName: 'a.png',
    })

    expect(response.status).toBe(400)
    expect(await response.text()).toBe('Unsupported wiki owner type: TEAM')
  })

  it.each([
    [{ entityId: 'syn123', version: 'abc' }, 'version must be a number: abc'],
    [
      { ownerId: '1', ownerType: 'ENTITY', wikiId: '2' },
      'fileName is required for a wiki attachment',
    ],
  ])('answers 400 for %o', async (params, message) => {
    const response = await get(params)

    expect(response.status).toBe(400)
    expect(await response.text()).toBe(message)
  })

  it.each([
    [
      'OPTIONS without a preflight',
      () =>
        loader({
          request: new Request(SERVLET_URL, { method: 'OPTIONS' }),
          params: {},
          context: {},
        } as unknown as LoaderFunctionArgs),
    ],
    [
      'POST',
      () =>
        action({
          request: new Request(SERVLET_URL, { method: 'POST' }),
          params: {},
          context: {},
        } as unknown as ActionFunctionArgs),
    ],
  ])(
    'answers %s with 405, the allowed methods and CORS headers',
    async (_, send) => {
      const response = await send()

      expect(response.status).toBe(405)
      expect(response.headers.get('Allow')).toBe(GET_ALLOWED_METHODS)
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
    },
  )

  it.each([
    ['false', 'file'],
    ['true', 'filepreview'],
  ])(
    'redirects to a table cell file (preview=%s)',
    async (preview, operation) => {
      const requests = serveUrl(
        `/repo/v1/entity/:id/table/column/:columnId/row/:rowId/version/:version/${operation}`,
      )

      const response = await get({
        entityId: 'syn123',
        columnId: '45',
        rowId: '6',
        rowVersionNumber: '7',
        preview,
      })

      expect(redirectLocation(response)).toBe(PRESIGNED_URL)
      expect(new URL(requests[0].url).pathname).toBe(
        `/repo/v1/entity/syn123/table/column/45/row/6/version/7/${operation}`,
      )
    },
  )

  it('answers 400 when only some table cell fields are given', async () => {
    const response = await get({ entityId: 'syn123', columnId: '45' })

    expect(response.status).toBe(400)
    expect(await response.text()).toBe(
      'All table fields must be defined, if any are defined: columnId, rowId, rowVersionNumber',
    )
  })

  it("redirects to the current version of a file entity through the entity's file handle", async () => {
    serveEntity('/repo/v1/entity/syn123', FILE_ENTITY)
    const requests = serveUrl('/file/v1/file/:id')

    const response = await get({ entityId: 'syn123' })

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
    const url = new URL(requests[0].url)
    expect(url.pathname).toBe('/file/v1/file/456')
    expect(url.searchParams.get('fileAssociateType')).toBe('FileEntity')
    expect(url.searchParams.get('fileAssociateId')).toBe('syn123')
  })

  it('redirects to a version of a file entity', async () => {
    serveEntity('/repo/v1/entity/syn123/version/3', {
      ...FILE_ENTITY,
      dataFileHandleId: '333',
    })
    const requests = serveUrl('/file/v1/file/:id')

    const response = await get({ entityId: 'syn123', version: '3' })

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
    expect(new URL(requests[0].url).pathname).toBe('/file/v1/file/333')
  })

  it.each([
    [
      { entityId: 'syn123', preview: 'true' },
      '/repo/v1/entity/syn123/filepreview',
    ],
    [
      { entityId: 'syn123', version: '3', preview: 'true' },
      '/repo/v1/entity/syn123/version/3/filepreview',
    ],
  ])('redirects to the file entity preview for %o', async (params, path) => {
    const requests = serveUrl(path)

    const response = await get(params)

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
    expect(requests).toHaveLength(1)
  })

  it('answers 400 for an entity that is not a file', async () => {
    serveEntity('/repo/v1/entity/syn123', {
      concreteType: 'org.sagebionetworks.repo.model.Folder',
      id: 'syn123',
    })

    const response = await get({ entityId: 'syn123' })

    expect(response.status).toBe(400)
    expect(await response.text()).toBe('syn123 is not a file')
  })

  it('redirects to a team icon', async () => {
    const requests = serveUrl('/repo/v1/team/:id/icon')

    const response = await get({ teamId: '3333' })

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
    expect(new URL(requests[0].url).pathname).toBe('/repo/v1/team/3333/icon')
  })

  it('never redirects to a URL the caller gives', async () => {
    const response = await get({ redirect: 'https://evil.example/phish' })

    expect(response.status).toBe(404)
    expect(response.headers.get('Location')).toBeNull()
  })

  it('redirects to the file the other parameters name, ignoring a caller-given URL', async () => {
    serveUrl('/repo/v1/team/:id/icon')

    const response = await get({
      teamId: '3333',
      redirect: 'https://evil.example/phish',
    })

    expect(redirectLocation(response)).toBe(PRESIGNED_URL)
  })

  describe('a preview that is missing at first', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    /** Lets the request run, on the real event loop, until the route waits on the fake clock */
    async function untilRetryIsScheduled() {
      for (let turn = 0; vi.getTimerCount() === 0; turn++) {
        if (turn > 1000) {
          throw new Error('The route never scheduled a retry')
        }
        // oxlint-disable-next-line no-await-in-loop -- each turn must finish before the timer count is read again
        await new Promise(resolve => setImmediate(resolve))
      }
    }

    it('is asked for again after the retry delay', async () => {
      let calls = 0
      server.use(
        http.get(`${REPO}/repo/v1/entity/:id/filepreview`, () => {
          calls++
          return calls === 1
            ? HttpResponse.json(
                { reason: 'Preview not found' },
                { status: 404 },
              )
            : HttpResponse.text(PRESIGNED_URL)
        }),
      )

      const pending = get({ entityId: 'syn123', preview: 'true' })
      await untilRetryIsScheduled()
      await vi.advanceTimersByTimeAsync(PREVIEW_RETRY_DELAY_MS - 1)
      expect(calls).toBe(1)
      await vi.advanceTimersByTimeAsync(1)
      const response = await pending

      expect(redirectLocation(response)).toBe(PRESIGNED_URL)
      expect(calls).toBe(2)
    })

    it('redirects to the blank image when it is still missing after the retry', async () => {
      server.use(notFound('/repo/v1/entity/:id/filepreview'))

      const pending = get({ entityId: 'syn123', preview: 'true' })
      await untilRetryIsScheduled()
      await vi.advanceTimersByTimeAsync(PREVIEW_RETRY_DELAY_MS)
      const response = await pending

      expect(redirectLocation(response)).toBe(PREVIEW_UNAVAILABLE_PATH)
    })

    it('stops waiting when the viewer leaves during the retry delay', async () => {
      let calls = 0
      server.use(
        http.get(`${REPO}/repo/v1/entity/:id/filepreview`, () => {
          calls++
          return HttpResponse.json(
            { reason: 'Preview not found' },
            { status: 404 },
          )
        }),
      )
      const viewer = new AbortController()

      const pending = loader({
        request: new Request(`${SERVLET_URL}?entityId=syn123&preview=true`, {
          signal: viewer.signal,
        }),
        params: {},
        context: {},
      } as unknown as LoaderFunctionArgs)
      await untilRetryIsScheduled()
      viewer.abort()

      await expect(pending).rejects.toBeDefined()
      expect(vi.getTimerCount()).toBe(0)
      expect(calls).toBe(1)
    })
  })

  it('redirects to the Error place with the message for a file that is missing', async () => {
    server.use(notFound('/repo/v1/entity/:id'))

    const response = await get({ entityId: 'syn123' })

    expect(redirectLocation(response)).toBe(
      '/Error:The+resource+you+are+attempting+to+access+cannot+be+found',
    )
  })
})
