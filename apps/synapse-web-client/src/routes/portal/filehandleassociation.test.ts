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
import { action, loader } from './filehandleassociation'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const SERVLET_URL = 'https://www.synapse.org/Portal/filehandleassociation'
const PRESIGNED_URL =
  'https://s3.amazonaws.com/proddata.sagebase.org/file?X-Amz-Signature=abc'
const ALLOWED_ORIGIN = 'https://adknowledgeportal.synapse.org'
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

/** Serves the associated file's URL, recording the request Synapse got */
function serveAssociatedFileUrl(url = PRESIGNED_URL) {
  const requests: Request[] = []
  server.use(
    http.get(`${REPO}/file/v1/file/:id`, ({ request }) => {
      requests.push(request)
      return HttpResponse.text(url)
    }),
  )
  return requests
}

describe('/Portal/filehandleassociation', () => {
  it('redirects to the presigned URL of a file handle the user owns when no object is named', async () => {
    const requests: { request: Request; id: unknown }[] = []
    server.use(
      http.get(`${REPO}/file/v1/fileHandle/:id/url`, ({ request, params }) => {
        requests.push({ request, id: params.id })
        return HttpResponse.text(PRESIGNED_URL)
      }),
    )

    const response = await get(
      { fileHandleId: '123' },
      { Cookie: `${ACCESS_TOKEN_COOKIE_KEY}=${TOKEN}` },
    )

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe(PRESIGNED_URL)
    expect(response.headers.get('Cache-Control')).toBe('max-age=30')
    expect(requests).toHaveLength(1)
    expect(requests[0].id).toBe('123')
    expect(new URL(requests[0].request.url).searchParams.get('redirect')).toBe(
      'false',
    )
    expect(requests[0].request.headers.get('Authorization')).toBe(
      `Bearer ${TOKEN}`,
    )
  })

  it('redirects to the presigned URL of a file attached to an object, with the association Synapse checks', async () => {
    const requests = serveAssociatedFileUrl()

    const response = await get({
      fileHandleId: '123',
      associatedObjectId: 'syn456',
      associatedObjectType: 'FileEntity',
    })

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe(PRESIGNED_URL)
    expect(response.headers.get('Cache-Control')).toBe('max-age=30')
    const query = new URL(requests[0].url).searchParams
    expect(new URL(requests[0].url).pathname).toBe('/file/v1/file/123')
    expect(query.get('fileAssociateType')).toBe('FileEntity')
    expect(query.get('fileAssociateId')).toBe('syn456')
    expect(query.get('redirect')).toBe('false')
  })

  it('redirects to the Error place with the message Synapse gave', async () => {
    server.use(
      http.get(`${REPO}/file/v1/file/:id`, () =>
        HttpResponse.json(
          { reason: 'You lack READ access to the requested entity.' },
          { status: 403 },
        ),
      ),
    )

    const response = await get({
      fileHandleId: '123',
      associatedObjectId: 'syn456',
      associatedObjectType: 'FileEntity',
    })

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe(
      '/Error:You+lack+READ+access+to+the+requested+entity.',
    )
  })

  it.each([
    [{}, 'fileHandleId is required'],
    [
      {
        fileHandleId: '123',
        associatedObjectId: 'syn456',
        associatedObjectType: 'NotAType',
      },
      'Unknown associatedObjectType: NotAType',
    ],
  ])('answers 400 for %o', async (params, message) => {
    const response = await get(params)

    expect(response.status).toBe(400)
    expect(await response.text()).toBe(message)
  })

  it('answers a CORS preflight from an allowlisted portal with credentials', async () => {
    const request = new Request(SERVLET_URL, {
      method: 'OPTIONS',
      headers: {
        Origin: ALLOWED_ORIGIN,
        'Access-Control-Request-Method': 'GET',
      },
    })

    const response = await loader({
      request,
      params: {},
      context: {},
    } as unknown as LoaderFunctionArgs)

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      ALLOWED_ORIGIN,
    )
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBe(
      'true',
    )
  })

  it.each([
    [
      'OPTIONS without a preflight',
      () =>
        loader({
          request: new Request(SERVLET_URL, {
            method: 'OPTIONS',
            headers: { Origin: ALLOWED_ORIGIN },
          }),
          params: {},
          context: {},
        } as unknown as LoaderFunctionArgs),
    ],
    [
      'POST',
      () =>
        action({
          request: new Request(SERVLET_URL, {
            method: 'POST',
            headers: { Origin: ALLOWED_ORIGIN },
          }),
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
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        ALLOWED_ORIGIN,
      )
    },
  )
})
