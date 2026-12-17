// @ts-check
// Plain ESM JavaScript so server.js loads it in Node.js 22 without a compile step
import { createRequestHandler } from '@react-router/express'
import compression from 'compression'
import express from 'express'
import path from 'node:path'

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
 * The Express app that serves the production build. Static files are served from `clientBuildDirectory`;
 * everything else goes to the React Router `build`. `trustedProxyCount` hops in front of the app may set the
 * client address (passed to routes as `context.clientAddress`) and the scheme (`X-Forwarded-Proto`) of the
 * request URL; its host always comes from `Host`.
 * @param {{ build: import('react-router').ServerBuild, clientBuildDirectory: string, trustedProxyCount: number }} options
 * @returns {import('express').Express}
 */
export function createApp({ build, clientBuildDirectory, trustedProxyCount }) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', trustedProxyCount)
  // Under `trust proxy`, Express and the React Router adapter take the host from X-Forwarded-Host, which a
  // client can set; the request URL uses Host instead, which CloudFront forwards
  app.use((req, _res, next) => {
    delete req.headers['x-forwarded-host']
    next()
  })
  app.use(compression())

  // Hashed build output. CloudFront serves /assets/* from S3; this covers requests that reach the task.
  // A missing asset is a 404 here rather than an HTML page from the app.
  app.use(
    '/assets',
    express.static(path.join(clientBuildDirectory, 'assets'), {
      immutable: true,
      maxAge: '1y',
      fallthrough: false,
    }),
  )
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
