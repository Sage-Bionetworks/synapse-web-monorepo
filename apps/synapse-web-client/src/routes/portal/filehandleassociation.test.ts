// @vitest-environment node
import { http, HttpResponse } from 'msw'
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'
import { server } from 'synapse-react-client/mocks/msw/server'
import { STACK_MAP } from 'synapse-react-client/utils/functions/getEndpoint'
import { ACCESS_TOKEN_COOKIE_KEY } from 'synapse-react-client/utils/SynapseConstants'
import { GET_ALLOWED_METHODS } from '../../server/cors.server'
import { action, loader } from './filehandleassociation'

const REPO = STACK_MAP.production.REPO
const SERVLET_PATH = '/Portal/filehandleassociation'
const SERVLET_URL = `https://www.synapse.org${SERVLET_PATH}`
const PRESIGNED_URL =
  'https://s3.amazonaws.com/proddata.sagebase.org/file?X-Amz-Signature=abc'
const ALLOWED_ORIGIN = 'https://adknowledgeportal.synapse.org'
const TOKEN = 'user-access-token'
// Inside the VPC the server is reached over plain HTTP, e.g. the Fargate task metadata endpoint
const PLAIN_HTTP = 'http:'
const TASK_METADATA_URL = `${PLAIN_HTTP}//169.254.170.2/v2/metadata`
const STREAMED_PARAMS = {
  fileHandleId: '123',
  associatedObjectId: '9603055',
  associatedObjectType: 'DataAccessRequestAttachment',
}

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

/** Serves the associated file's URL, recording the request Synapse got */
function serveAssociatedFileUrl(url = PRESIGNED_URL, repo = REPO) {
  const requests: Request[] = []
  server.use(
    http.get(`${repo}/file/v1/file/:id`, ({ request }) => {
      requests.push(request)
      return HttpResponse.text(url)
    }),
  )
  return requests
}

function serveUpstreamFile(body: string, contentType?: string) {
  server.use(
    http.get(
      PRESIGNED_URL.split('?')[0],
      () =>
        // Bytes, so the body carries no default Content-Type
        new HttpResponse(new TextEncoder().encode(body), {
          headers: contentType ? { 'Content-Type': contentType } : {},
        }),
    ),
  )
}

/** Counts the requests the server makes to the URL */
function countRequestsTo(url: string) {
  const requests: Request[] = []
  server.use(
    http.get(url, ({ request }) => {
      requests.push(request)
      return HttpResponse.text('internal')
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

  it.each(['UserProfileAttachment', 'TeamAttachment'])(
    'streams a %s with a one-year cache',
    async associatedObjectType => {
      serveAssociatedFileUrl()
      serveUpstreamFile('png bytes', 'image/png')

      const response = await get({
        fileHandleId: '123',
        associatedObjectId: '789',
        associatedObjectType,
      })

      expect(response.status).toBe(200)
      expect(await response.text()).toBe('png bytes')
      expect(response.headers.get('Cache-Control')).toBe('max-age=31536000')
      expect(response.headers.get('Content-Type')).toBe('image/png')
    },
  )

  it.each([
    ['application/pdf', 'inline'],
    ['image/jpeg', 'inline'],
    ['text/html; charset=utf-8', 'attachment'],
    ['image/svg+xml', 'attachment'],
    [undefined, 'attachment'],
  ])(
    'streams a data access request attachment of type %s as %s, never stored or sniffed',
    async (contentType, disposition) => {
      serveAssociatedFileUrl()
      serveUpstreamFile('attachment bytes', contentType)

      const response = await get({
        fileHandleId: '123',
        associatedObjectId: '9603055',
        associatedObjectType: 'DataAccessRequestAttachment',
      })

      expect(response.status).toBe(200)
      expect(await response.text()).toBe('attachment bytes')
      expect(response.headers.get('Content-Type')).toBe(contentType ?? null)
      expect(response.headers.get('Content-Disposition')).toBe(disposition)
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
      expect(response.headers.get('Cache-Control')).toBe('no-store')
    },
  )

  it('answers 502 when the file store refuses a streamed file', async () => {
    serveAssociatedFileUrl()
    server.use(
      http.get(
        PRESIGNED_URL.split('?')[0],
        () => new HttpResponse('<Error>AccessDenied</Error>', { status: 403 }),
      ),
    )

    const response = await get({
      fileHandleId: '123',
      associatedObjectId: '9603055',
      associatedObjectType: 'DataAccessRequestAttachment',
    })

    expect(response.status).toBe(502)
    expect(await response.text()).toBe('')
  })

  it.each([
    ['an internal host', TASK_METADATA_URL],
    [
      'a file store host over plain HTTP',
      `${PLAIN_HTTP}//s3.amazonaws.com/b/f`,
    ],
    ['a lookalike host', 'https://s3.amazonaws.com.evil.example/f'],
    [
      'an internal load balancer',
      'https://internal-x-123.us-east-1.elb.amazonaws.com/f',
    ],
    [
      'an API gateway',
      'https://abc123.execute-api.us-east-1.amazonaws.com/prod/f',
    ],
    ["another stack's file download host", 'https://data.dev.sagebase.org/f'],
  ])('redirects to a URL on %s instead of fetching it', async (_, url) => {
    serveAssociatedFileUrl(url)
    const fetched = countRequestsTo(url)

    const response = await get(STREAMED_PARAMS)

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe(url)
    expect(fetched).toEqual([])
  })

  it.each([
    [
      "the stack's file download host",
      'https://data.prod.sagebase.org/123/file.png?Signature=abc',
    ],
    [
      'a regional virtual-hosted S3 bucket',
      'https://bucket.s3.us-west-2.amazonaws.com/file?X-Amz-Signature=abc',
    ],
    [
      'an accelerated S3 bucket',
      'https://bucket.s3-accelerate.dualstack.amazonaws.com/file',
    ],
    [
      'Google Cloud Storage',
      'https://storage.googleapis.com/bucket/file?sig=1',
    ],
  ])('streams a file from %s', async (_, url) => {
    serveAssociatedFileUrl(url)
    const fetched = countRequestsTo(url.split('?')[0])

    const response = await get(STREAMED_PARAMS)

    expect(response.status).toBe(200)
    expect(fetched).toHaveLength(1)
  })

  it("streams from the request stack's file download host", async () => {
    const url = 'https://data.dev.sagebase.org/123/file.png?Signature=abc'
    serveAssociatedFileUrl(url, STACK_MAP.development.REPO)
    const fetched = countRequestsTo(url.split('?')[0])

    const response = await get(
      STREAMED_PARAMS,
      {},
      `https://dev.synapse.org${SERVLET_PATH}`,
    )

    expect(response.status).toBe(200)
    expect(fetched).toHaveLength(1)
  })

  it('answers 502 without following a redirect from the file store', async () => {
    serveAssociatedFileUrl()
    server.use(
      http.get(
        PRESIGNED_URL.split('?')[0],
        () =>
          new HttpResponse(null, {
            status: 302,
            headers: { Location: TASK_METADATA_URL },
          }),
      ),
    )
    const fetched = countRequestsTo(TASK_METADATA_URL)

    const response = await get(STREAMED_PARAMS)

    expect(response.status).toBe(502)
    expect(fetched).toEqual([])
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

  it('lets an allowlisted portal fetch an attachment with credentials', async () => {
    serveAssociatedFileUrl()
    serveUpstreamFile('pdf bytes', 'application/pdf')

    const response = await get(
      {
        fileHandleId: '123',
        associatedObjectId: '9603055',
        associatedObjectType: 'DataAccessRequestAttachment',
      },
      { Origin: ALLOWED_ORIGIN },
    )

    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      ALLOWED_ORIGIN,
    )
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBe(
      'true',
    )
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
