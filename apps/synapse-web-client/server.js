// @ts-check
// Plain ESM JavaScript so Node.js 22 runs it without a compile step or type-stripping flags
import path from 'node:path'
import { createApp, setLoadBalancerTimeouts } from './server/createApp.js'

const DEFAULT_PORT = 3000
// Synapse-Stack-Builder's path: network load balancer (TCP, adds no X-Forwarded-For) → ALB → task
const DEFAULT_TRUSTED_PROXY_COUNT = 1
// ECS sends SIGKILL 30 s after SIGTERM by default; finish in-flight requests before that
const SHUTDOWN_TIMEOUT_MS = 25_000

/**
 * @param {string | undefined} value
 * @param {number} fallback
 */
function parseNonNegativeInteger(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback
}

// A variable specifier, so the type-check doesn't load and check the build output
const serverBuildPath = './build/server/index.js'
// Loaded once at startup so a broken build fails the task before it takes traffic
const build = /** @type {import('react-router').ServerBuild} */ (
  await import(serverBuildPath)
)

const app = createApp({
  build,
  clientBuildDirectory: path.join(import.meta.dirname, 'build', 'client'),
  trustedProxyCount: parseNonNegativeInteger(
    process.env.TRUSTED_PROXY_COUNT,
    DEFAULT_TRUSTED_PROXY_COUNT,
  ),
})
const port = parseNonNegativeInteger(process.env.PORT, DEFAULT_PORT)

const server = app.listen(port, error => {
  if (error) {
    throw error
  }
  process.stdout.write(`synapse-web-client listening on port ${port}\n`)
})
setLoadBalancerTimeouts(server)

function shutDown() {
  // Stops accepting connections and drops idle keep-alive ones; in-flight responses finish
  server.close(error => process.exit(error ? 1 : 0))
  setTimeout(() => {
    server.closeAllConnections()
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS).unref()
}

process.once('SIGTERM', shutDown)
process.once('SIGINT', shutDown)
