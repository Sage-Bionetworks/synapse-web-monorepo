// @vitest-environment node
import {
  ALLOWED_EVENT_NAMES,
  type ClientInfo,
  readClientLogRecord,
} from './clientLog.server'

const CLIENT: ClientInfo = {
  userAgent: 'mockUserAgent',
  clientAddress: '1.2.3.4',
}
const RECEIVED_AT = new Date('2026-01-02T03:04:05.678Z')

function read(record: unknown) {
  return readClientLogRecord(JSON.stringify(record), CLIENT, RECEIVED_AT)
}

describe('readClientLogRecord', () => {
  it('reads the record as an OpenTelemetry line observed when received', () => {
    expect(
      read({
        severityText: 'error',
        eventName: 'swc.uncaught_error',
        body: { buildId: 'abc' },
      }),
    ).toEqual({
      status: 204,
      logLines: [
        {
          observedTimestamp: '2026-01-02T03:04:05.678Z',
          severityText: 'ERROR',
          severityNumber: 17,
          eventName: 'swc.uncaught_error',
          body: { buildId: 'abc' },
          attributes: {
            'user_agent.original': 'mockUserAgent',
            'client.address': '1.2.3.4',
            'client.timestamp': undefined,
          },
          resource: {
            'service.name': 'synapse-web-client',
            'service.version': __SYNAPSE_WEB_CLIENT_VERSION__,
          },
        },
      ],
    })
  })

  it('overrides client-sent server attributes', () => {
    const { logLines } = read({
      eventName: 'swc.uncaught_error',
      timestamp: '2000-01-01T00:00:00Z',
      attributes: {
        'user_agent.original': 'fromClient',
        'client.address': 'fromClient',
        'client.timestamp': 'fromClient',
        'custom.attribute': 'kept',
      },
    })

    expect(logLines[0].attributes).toEqual({
      'user_agent.original': 'mockUserAgent',
      'client.address': '1.2.3.4',
      // The client's timestamp is kept only as an attribute
      'client.timestamp': '2000-01-01T00:00:00Z',
      'custom.attribute': 'kept',
    })
    expect(logLines[0]).not.toHaveProperty('timestamp')
  })

  it('leaves out an unknown severity', () => {
    const { status, logLines } = read({
      severityText: 'LOUD',
      eventName: 'swc.uncaught_error',
    })

    expect(status).toBe(204)
    expect(logLines[0]).not.toHaveProperty('severityText')
    expect(logLines[0]).not.toHaveProperty('severityNumber')
  })

  it.each([...ALLOWED_EVENT_NAMES])('accepts %s', eventName => {
    const { status, logLines } = read({ severityText: 'ERROR', eventName })

    expect(status).toBe(204)
    expect(logLines).toHaveLength(1)
  })

  it.each([
    ['invalid JSON', 'not json'],
    ['a JSON array', '[{"eventName":"swc.uncaught_error"}]'],
    [
      'an unknown event name',
      '{"severityText":"ERROR","eventName":"swc.made_up"}',
    ],
    ['a missing event name', '{"severityText":"ERROR","body":"no event name"}'],
  ])('rejects %s with 400 and no line', (_, text) => {
    expect(readClientLogRecord(text, CLIENT, RECEIVED_AT)).toEqual({
      status: 400,
      logLines: [],
    })
  })
})
