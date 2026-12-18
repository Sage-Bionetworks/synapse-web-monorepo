// @vitest-environment node
import type {
  ActionFunctionArgs,
  AppLoadContext,
  LoaderFunctionArgs,
} from 'react-router'
import {
  CLIENT_LOG_ALLOWED_METHODS,
  CLIENT_LOG_PREFIX,
  MAX_LOG_BODY_BYTES,
} from '../../server/clientLog.server'
import { action, loader } from './log'

const LOG_URL = 'https://www.synapse.org/Portal/log'
const CLIENT_ADDRESS = '1.2.3.4'

function post(body: string, headers: Record<string, string> = {}) {
  return action({
    request: new Request(LOG_URL, {
      method: 'POST',
      body,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'mockUserAgent',
        ...headers,
      },
    }),
    context: { clientAddress: CLIENT_ADDRESS },
  } as unknown as ActionFunctionArgs<AppLoadContext>)
}

describe('/Portal/log', () => {
  it('writes the record to stdout as a client log line', async () => {
    const consoleLog = vi
      .spyOn(console, 'log')
      .mockImplementation(() => undefined)
    try {
      const response = await post(
        JSON.stringify({
          severityText: 'error',
          eventName: 'swc.uncaught_error',
        }),
      )

      expect(response.status).toBe(204)
      expect(consoleLog).toHaveBeenCalledTimes(1)
      const text = String(consoleLog.mock.calls[0][0])
      expect(text.startsWith(CLIENT_LOG_PREFIX)).toBe(true)
      expect(JSON.parse(text.slice(CLIENT_LOG_PREFIX.length))).toMatchObject({
        eventName: 'swc.uncaught_error',
        attributes: {
          'user_agent.original': 'mockUserAgent',
          'client.address': CLIENT_ADDRESS,
        },
      })
    } finally {
      consoleLog.mockRestore()
    }
  })

  it('rejects a record that is not accepted with 400', async () => {
    const response = await post('not json')

    expect(response.status).toBe(400)
  })

  it('rejects a body over 64 KiB with 413', async () => {
    const response = await post(
      JSON.stringify({
        eventName: 'swc.uncaught_error',
        body: 'x'.repeat(MAX_LOG_BODY_BYTES),
      }),
    )

    expect(response.status).toBe(413)
  })

  it('allows any origin without credentials', async () => {
    const response = await post('not json', {
      Origin: 'https://www.synapse.org',
    })

    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(response.headers.has('Access-Control-Allow-Credentials')).toBe(false)
  })

  it('answers a CORS preflight', () => {
    const response = loader({
      request: new Request(LOG_URL, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://adknowledgeportal.synapse.org',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      }),
    } as LoaderFunctionArgs)

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect(response.headers.get('Access-Control-Allow-Headers')).toBe(
      'Content-Type',
    )
  })

  it('answers GET with 405 and the allowed methods', () => {
    const response = loader({
      request: new Request(LOG_URL),
    } as LoaderFunctionArgs)

    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe(CLIENT_LOG_ALLOWED_METHODS)
  })
})
