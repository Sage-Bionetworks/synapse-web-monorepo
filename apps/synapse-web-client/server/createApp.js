// @ts-check
// Plain ESM JavaScript so server.js loads it in Node.js 22 without a compile step
import { createRequestHandler } from '@react-router/express'
import compression from 'compression'
import express from 'express'
import expressStaticGzip from 'express-static-gzip'
import path from 'node:path'
import { mergePathSlashes } from './mergeSlashes.js'

// The ALB keeps an idle connection to the task open for its idle timeout, 60 s, and reuses it for later requests. Node
// must keep it open longer, or it closes a socket the ALB is about to send on, and that request gets a 502.
export const KEEP_ALIVE_TIMEOUT_MS = 65_000
// Longer than the keep-alive timeout, so a request on a kept-alive socket isn't cut off waiting for its headers
export const HEADERS_TIMEOUT_MS = 66_000

/**
 * Keeps `server`'s idle connections open longer than the load balancer in front of it does.
 * @param {import('node:http').Server} server
 */
export function setLoadBalancerTimeouts(server) {
  server.keepAliveTimeout = KEEP_ALIVE_TIMEOUT_MS
  server.headersTimeout = HEADERS_TIMEOUT_MS
}

/**
 * The client IP Express resolves under `trust proxy`, or undefined when X-Forwarded-For has fewer hops than trusted
 * proxies: the request then didn't come through them, so every hop may be client-set
 * @param {import('express').Request} req
 * @param {number} trustedProxyCount
 */
function getClientAddress(req, trustedProxyCount) {
  const hopCount = (req.get('X-Forwarded-For') ?? '')
    .split(',')
    .filter(hop => hop.trim() !== '').length
  return hopCount >= trustedProxyCount ? req.ip : undefined
}

/**
 * `url` with each run of `/` in its path merged into one; the query is kept as it is
 * @param {string} url
 */
function mergeSlashes(url) {
  const queryStart = url.indexOf('?')
  const pathEnd = queryStart === -1 ? url.length : queryStart
  return mergePathSlashes(url.slice(0, pathEnd)) + url.slice(pathEnd)
}

/**
 * The Express app that serves the production build. Static files are served from `clientBuildDirectory`, with the
 * `.br` and `.gz` copies the build writes next to `/assets` files sent to browsers that accept them; everything else
 * goes to the React Router `build`. `trustedProxyCount` hops in front of the app may set the client address (passed to
 * routes as `context.clientAddress`) and the scheme (`X-Forwarded-Proto`) of the request URL; its host always comes
 * from `Host`. Runs of `/` in a request path are merged into one, as SynapseWebClient's Tomcat did, so a URL joined
 * from an endpoint ending in `/` and a path starting with one still finds its route.
 * @param {{ build: import('react-router').ServerBuild, clientBuildDirectory: string, trustedProxyCount: number }} options
 * @returns {import('express').Express}
 */
export function createApp({ build, clientBuildDirectory, trustedProxyCount }) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', trustedProxyCount)
  // Rewritten in place rather than redirected: a Location of `//host/...` would send the browser to another site. The
  // React Router adapter builds its request URL from `originalUrl`, so both are rewritten.
  app.use((req, _res, next) => {
    req.url = req.originalUrl = mergeSlashes(req.originalUrl)
    next()
  })
  // Under `trust proxy`, Express and the React Router adapter take the host from X-Forwarded-Host, which a
  // client can set; the request URL uses Host instead, which the load balancers pass through
  app.use((req, _res, next) => {
    delete req.headers['x-forwarded-host']
    next()
  })

  // Hashed build output, compressed once by the build rather than on every request. A missing asset is a 404 here
  // rather than an HTML page from the app.
  app.use(
    '/assets',
    expressStaticGzip(path.join(clientBuildDirectory, 'assets'), {
      enableBrotli: true,
      orderPreference: ['br', 'gzip'],
      index: false,
      serveStatic: { immutable: true, maxAge: '1y', fallthrough: false },
    }),
  )
  // Pages, /Portal/* responses and public/ files are compressed per response
  app.use(compression())
  // Unhashed files from public/ (favicon, images) can change between releases
  app.use(express.static(clientBuildDirectory, { maxAge: '1h', index: false }))

  // The adapter runs the build in the NODE_ENV mode (production unless NODE_ENV says otherwise)
  app.use(
    createRequestHandler({
      build,
      getLoadContext: req => ({
        clientAddress: getClientAddress(req, trustedProxyCount),
      }),
    }),
  )
  return app
}
