import { randomBytes } from 'node:crypto'
import { PassThrough } from 'node:stream'
import { createReadableStreamFromReadable } from '@react-router/node'
import { isbot } from 'isbot'
import type { RenderToPipeableStreamOptions } from 'react-dom/server'
import { renderToPipeableStream } from 'react-dom/server'
import type { EntryContext } from 'react-router'
import { ServerRouter } from 'react-router'
import { getContentSecurityPolicyResponseHeaders } from 'vite-config/contentSecurityPolicyHeader'
import { getSynapseWebClientContentSecurityPolicy } from 'vite-config/synapseWebClientContentSecurityPolicy'
import { NonceProvider } from './nonce'
import { setSecurityHeaders } from './server/securityHeaders.server'
import {
  getRequestSynapseStack,
  memoizeByStack,
} from './server/synapseStack.server'
import {
  installSynapseStackEndpointResolver,
  synapseStackInstrumentation,
} from './server/synapseStackInstrumentation.server'

export const streamTimeout = 5_000

installSynapseStackEndpointResolver()
export const instrumentations = [synapseStackInstrumentation]

const getContentSecurityPolicy = memoizeByStack(stack =>
  getSynapseWebClientContentSecurityPolicy({
    repo: stack.REPO,
    portal: stack.PORTAL,
  }),
)

export default function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) {
  setSecurityHeaders(responseHeaders)

  // https://httpwg.org/specs/rfc9110.html#HEAD
  if (request.method === 'HEAD') {
    return new Response(null, {
      status: responseStatusCode,
      headers: responseHeaders,
    })
  }

  const nonce = randomBytes(16).toString('base64')
  // The development server sends no policy: Vite's HMR client needs inline scripts and a localhost WebSocket
  if (!import.meta.env.DEV) {
    for (const [name, value] of Object.entries(
      getContentSecurityPolicyResponseHeaders(
        getContentSecurityPolicy(getRequestSynapseStack(request)),
        nonce,
      ),
    )) {
      responseHeaders.set(name, value)
    }
  }

  const { promise, resolve, reject } = Promise.withResolvers<Response>()
  let shellRendered = false
  const userAgent = request.headers.get('user-agent')

  // Crawlers get the whole page at once rather than a stream
  const readyOption: keyof RenderToPipeableStreamOptions =
    (userAgent && isbot(userAgent)) || routerContext.isSpaMode
      ? 'onAllReady'
      : 'onShellReady'

  // Abort after the stream timeout, leaving time to flush the rejected boundaries
  const abortTimeout = setTimeout(() => abort(), streamTimeout + 1000)

  const { pipe, abort } = renderToPipeableStream(
    <NonceProvider value={nonce}>
      <ServerRouter context={routerContext} url={request.url} nonce={nonce} />
    </NonceProvider>,
    {
      nonce,
      [readyOption]() {
        shellRendered = true
        const body = new PassThrough({
          final(callback) {
            clearTimeout(abortTimeout)
            callback()
          },
        })
        responseHeaders.set('Content-Type', 'text/html')
        pipe(body)
        resolve(
          new Response(createReadableStreamFromReadable(body), {
            headers: responseHeaders,
            status: responseStatusCode,
          }),
        )
      },
      onShellError(error: unknown) {
        reject(error)
      },
      onError(error: unknown) {
        responseStatusCode = 500
        // Errors in the initial shell reject and are logged by React Router; log the ones streamed after it
        if (shellRendered) {
          console.error(error)
        }
      },
    },
  )

  return promise
}
