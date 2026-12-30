// @vitest-environment node
import { http, HttpResponse } from 'msw'
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { GET_ALLOWED_METHODS } from '../../server/cors.server'
import { NO_CACHE_CONTROL } from '../../server/securityHeaders.server'
import { action, loader } from './filehandle'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const SERVLET_URL = 'https://www.synapse.org/Portal/filehandle'
const PRESIGNED_URL =
  'https://s3.amazonaws.com/proddata.sagebase.org/file?X-Amz-Signature=abc'
const TOKEN = 'user-access-token'

function get(params: Record<string, string>, headers: HeadersInit = {}) {
  const request = new Request(
    `${SERVLET_URL}?${new URLSearchParams(params).toString()}`,
    { headers },
  )
  return loader({
    request,
    params: {},
    context: {},
  } as unknown as LoaderFunctionArgs)
}

/** Answers a URL operation with the presigned URL, recording each request Synapse got */
function serveUrl(path: string) {
  const requests: Request[] = []
  server.use(
    http.get(`${REPO}${path}`, ({ request }) => {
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

  it.each([
    [{ entityId: 'syn123', version: 'abc' }, 'version must be a number: abc'],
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

  it('redirects to the Error place with the message for a file that is missing', async () => {
    server.use(notFound('/repo/v1/entity/:id'))

    const response = await get({ entityId: 'syn123' })

    expect(redirectLocation(response)).toBe(
      '/Error:The+resource+you+are+attempting+to+access+cannot+be+found',
    )
  })
})
