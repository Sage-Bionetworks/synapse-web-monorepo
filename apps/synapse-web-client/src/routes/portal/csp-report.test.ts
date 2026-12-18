// @vitest-environment node
import type {
  ActionFunctionArgs,
  AppLoadContext,
  LoaderFunctionArgs,
} from 'react-router'
import {
  CLIENT_LOG_ALLOWED_METHODS,
  CLIENT_LOG_PREFIX,
} from '../../server/clientLog.server'
import { MAX_CSP_REPORT_BODY_BYTES } from '../../server/cspReport.server'
import { action, loader } from './csp-report'

const CSP_REPORT_URL = 'https://www.synapse.org/Portal/csp-report'
const CLIENT_ADDRESS = '1.2.3.4'

function violation(blockedURL: string) {
  return { type: 'csp-violation', age: 0, body: { blockedURL } }
}

function post(contentType: string | null, body: string) {
  return action({
    request: new Request(CSP_REPORT_URL, {
      method: 'POST',
      body,
      headers: {
        ...(contentType !== null && { 'Content-Type': contentType }),
        'User-Agent': 'mockUserAgent',
      },
    }),
    context: { clientAddress: CLIENT_ADDRESS },
  } as unknown as ActionFunctionArgs<AppLoadContext>)
}

describe('/Portal/csp-report', () => {
  it('writes each violation to stdout as a client log line', async () => {
    const consoleLog = vi
      .spyOn(console, 'log')
      .mockImplementation(() => undefined)
    try {
      const response = await post(
        'application/reports+json',
        JSON.stringify([violation('a'), violation('b')]),
      )

      expect(response.status).toBe(204)
      const lines = consoleLog.mock.calls.map(([line]) => String(line))
      expect(lines).toHaveLength(2)
      expect(lines.every(line => line.startsWith(CLIENT_LOG_PREFIX))).toBe(true)
      expect(
        JSON.parse(lines[1].slice(CLIENT_LOG_PREFIX.length)),
      ).toMatchObject({
        eventName: 'csp.violation',
        body: { blockedURL: 'b' },
        attributes: {
          'user_agent.original': 'mockUserAgent',
          'client.address': CLIENT_ADDRESS,
        },
      })
    } finally {
      consoleLog.mockRestore()
    }
  })

  it('rejects an unsupported content type with 400', async () => {
    const response = await post('application/json', '[]')

    expect(response.status).toBe(400)
  })

  it('rejects a body over 256 KiB with 413', async () => {
    const response = await post(
      'application/reports+json',
      JSON.stringify([violation('x'.repeat(MAX_CSP_REPORT_BODY_BYTES))]),
    )

    expect(response.status).toBe(413)
  })

  it('answers with CORS headers for any origin', async () => {
    const response = await post('application/reports+json', '[]')

    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })

  it('answers a CORS preflight', () => {
    const response = loader({
      request: new Request(CSP_REPORT_URL, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://nf.synapse.org',
          'Access-Control-Request-Method': 'POST',
        },
      }),
    } as LoaderFunctionArgs)

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain(
      'POST',
    )
  })

  it('answers GET with 405 and the allowed methods', () => {
    const response = loader({
      request: new Request(CSP_REPORT_URL),
    } as LoaderFunctionArgs)

    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe(CLIENT_LOG_ALLOWED_METHODS)
  })
})
