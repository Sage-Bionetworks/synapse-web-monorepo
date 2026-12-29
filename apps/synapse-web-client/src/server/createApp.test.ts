// @vitest-environment node
import { once } from 'node:events'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { createServer, get } from 'node:http'
import type { AddressInfo, Server } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import type { AppLoadContext, ServerBuild } from 'react-router'
import {
  createApp,
  HEADERS_TIMEOUT_MS,
  KEEP_ALIVE_TIMEOUT_MS,
  setLoadBalancerTimeouts,
} from '../../server/createApp.js'
import { getPublicOrigin } from './requestContext.server'

// Above compression's default 1 KiB threshold
const COMPRESSIBLE_TEXT = 'synapse '.repeat(512)
const PLAIN_HTTP = 'http:'
const ASSET_PATH = '/assets/app-abc123.js'
// Not the asset's content, so a response that decodes to it came from the build's precompressed copy
const PRECOMPRESSED_TEXT = 'precompressed '.repeat(256)
// Synapse-Stack-Builder's ALB idle timeout
const ALB_IDLE_TIMEOUT_MS = 60_000

// A catch-all resource route that echoes the public origin and the client address the app's routes see
const echoBuild = {
  entry: { module: { default: () => new Response(null, { status: 500 }) } },
  routes: {
    root: { id: 'root', path: '', module: {} },
    echo: {
      id: 'echo',
      parentId: 'root',
      path: '*',
      module: {
        loader: ({
          request,
          context,
        }: {
          request: Request
          context: AppLoadContext
        }) =>
          Response.json({
            publicOrigin: getPublicOrigin(request),
            clientAddress: context.clientAddress,
          }),
      },
    },
  },
  assets: { routes: {}, entry: { module: '', imports: [] }, url: '' },
  publicPath: '/',
  assetsBuildDirectory: '',
  basename: '/',
  future: {},
  ssr: true,
  isSpaMode: false,
  prerender: [],
  routeDiscovery: { mode: 'lazy', manifestPath: '/__manifest' },
} as unknown as ServerBuild

let clientBuildDirectory: string
let servers: Server[] = []

beforeAll(async () => {
  clientBuildDirectory = await mkdtemp(path.join(tmpdir(), 'swc-client-'))
  await mkdir(path.join(clientBuildDirectory, 'assets'))
  const assetFile = path.join(clientBuildDirectory, ASSET_PATH)
  await writeFile(assetFile, COMPRESSIBLE_TEXT)
  await writeFile(
    `${assetFile}.br`,
    brotliCompressSync(`${PRECOMPRESSED_TEXT} br`),
  )
  await writeFile(`${assetFile}.gz`, gzipSync(`${PRECOMPRESSED_TEXT} gzip`))
  await writeFile(path.join(clientBuildDirectory, 'big.txt'), COMPRESSIBLE_TEXT)
})

afterAll(async () => {
  await rm(clientBuildDirectory, { recursive: true, force: true })
})

afterEach(async () => {
  await Promise.all(servers.map(server => once(server.close(), 'close')))
  servers = []
})

async function startApp(trustedProxyCount: number): Promise<string> {
  const server = createApp({
    build: echoBuild,
    clientBuildDirectory,
    trustedProxyCount,
  }).listen(0, '127.0.0.1')
  servers.push(server)
  await once(server, 'listening')
  return `${PLAIN_HTTP}//127.0.0.1:${(server.address() as AddressInfo).port}`
}

type EchoedRequest = {
  publicOrigin: { host: string; protocol: string; origin: string }
  clientAddress?: string
}

// node:http rather than fetch, which doesn't let a request set Host
function echo(
  base: string,
  headers: Record<string, string>,
): Promise<EchoedRequest> {
  const { promise, resolve, reject } = Promise.withResolvers<EchoedRequest>()
  get(`${base}/echo`, { headers }, response => {
    let body = ''
    response.setEncoding('utf8')
    response.on('data', chunk => (body += chunk))
    response.on('end', () => resolve(JSON.parse(body) as EchoedRequest))
  }).on('error', reject)
  return promise
}

describe('createApp', () => {
  it('answers a missing asset with 404, not the app', async () => {
    const response = await fetch(`${await startApp(0)}/assets/missing.js`)

    expect(response.status).toBe(404)
  })

  it('ignores forwarded headers from a hop it does not trust', async () => {
    const base = await startApp(0)

    const { publicOrigin, clientAddress } = await echo(base, {
      'X-Forwarded-Proto': 'https',
      'X-Forwarded-For': '6.6.6.6',
    })

    expect(publicOrigin.protocol).toBe(PLAIN_HTTP)
    expect(clientAddress).toBe('127.0.0.1')
  })

  it('takes the scheme from a trusted hop', async () => {
    const base = await startApp(1)

    const { publicOrigin } = await echo(base, {
      'X-Forwarded-Proto': 'https',
      'X-Forwarded-For': '1.2.3.4',
    })

    expect(publicOrigin.protocol).toBe('https:')
  })

  it.each([
    ['exactly as many hops as trusted proxies', '1.2.3.4, 130.176.0.1'],
    [
      'more hops than trusted proxies, ignoring client-set ones',
      '6.6.6.6, 1.2.3.4, 130.176.0.1',
    ],
  ])(
    'takes the client address from the outermost trusted proxy with %s',
    async (_, forwardedFor) => {
      const base = await startApp(2)

      const { clientAddress } = await echo(base, {
        'X-Forwarded-For': forwardedFor,
      })

      expect(clientAddress).toBe('1.2.3.4')
    },
  )

  it('has no client address when X-Forwarded-For has fewer hops than trusted proxies', async () => {
    const base = await startApp(2)

    expect(
      (await echo(base, { 'X-Forwarded-For': '1.2.3.4' })).clientAddress,
    ).toBeUndefined()
    expect((await echo(base, {})).clientAddress).toBeUndefined()
  })

  it('takes the host from Host even when X-Forwarded-Host comes from a trusted hop', async () => {
    const base = await startApp(1)

    const { publicOrigin } = await echo(base, {
      Host: 'www.synapse.org',
      'X-Forwarded-Host': 'attacker.example:8443',
    })

    expect(publicOrigin.host).toBe('www.synapse.org')
  })

  it('compresses responses for clients that accept gzip', async () => {
    const response = await fetch(`${await startApp(0)}/big.txt`, {
      headers: { 'Accept-Encoding': 'gzip' },
    })

    expect(response.headers.get('Content-Encoding')).toBe('gzip')
    expect(await response.text()).toBe(COMPRESSIBLE_TEXT)
  })

  it.each([
    ['br, gzip', 'br'],
    ['gzip', 'gzip'],
  ])(
    'sends the build-time copy of an asset for Accept-Encoding: %s, cached for a year',
    async (acceptEncoding, encoding) => {
      const response = await fetch(`${await startApp(0)}${ASSET_PATH}`, {
        headers: { 'Accept-Encoding': acceptEncoding },
      })

      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Encoding')).toBe(encoding)
      expect(response.headers.get('Vary')).toContain('Accept-Encoding')
      expect(response.headers.get('Content-Type')).toContain('text/javascript')
      expect(response.headers.get('Cache-Control')).toBe(
        'public, max-age=31536000, immutable',
      )
      expect(await response.text()).toBe(`${PRECOMPRESSED_TEXT} ${encoding}`)
    },
  )

  it('sends an asset as it is to a client that accepts no encoding', async () => {
    const response = await fetch(`${await startApp(0)}${ASSET_PATH}`, {
      headers: { 'Accept-Encoding': 'identity' },
    })

    expect(response.headers.get('Content-Encoding')).toBeNull()
    expect(await response.text()).toBe(COMPRESSIBLE_TEXT)
  })
})

describe('setLoadBalancerTimeouts', () => {
  it("keeps idle connections open longer than the ALB's idle timeout, and waits longer still for headers", () => {
    const server = createServer()

    setLoadBalancerTimeouts(server)

    expect(server.keepAliveTimeout).toBe(KEEP_ALIVE_TIMEOUT_MS)
    expect(server.keepAliveTimeout).toBeGreaterThan(ALB_IDLE_TIMEOUT_MS)
    expect(server.headersTimeout).toBe(HEADERS_TIMEOUT_MS)
    expect(server.headersTimeout).toBeGreaterThan(server.keepAliveTimeout)
  })
})
