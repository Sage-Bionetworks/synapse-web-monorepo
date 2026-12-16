import {
  MOCK_TRACE_ID as TRACE_ID,
  MOCK_TRACEPARENT as TRACEPARENT,
  MOCK_XRAY_TRACE_URL_TEMPLATE,
} from '@/mocks/curation/mockCurationTask'
import { getTraceId, getTraceUrl, toXRayTraceId } from './traceContext'

const XRAY_TRACE_ID = '1-0af76519-16cd43dd8448eb211c80319c'

describe('traceContext', () => {
  it.each<[string, string | undefined, string | undefined]>([
    ['a valid traceparent', TRACEPARENT, TRACE_ID],
    ['no traceparent', undefined, undefined],
    [
      'a traceparent with a short trace ID',
      '00-0af76519-b7ad6b7169203331-01',
      undefined,
    ],
    ['a traceparent in upper case', TRACEPARENT.toUpperCase(), undefined],
    [
      'an all-zero trace ID',
      `00-${'0'.repeat(32)}-b7ad6b7169203331-01`,
      undefined,
    ],
  ])('gets the trace ID of %s', (_, traceparent, traceId) => {
    // call under test
    expect(getTraceId(traceparent)).toBe(traceId)
  })

  it("converts a trace ID to X-Ray's form", () => {
    // call under test
    expect(toXRayTraceId(TRACE_ID)).toBe(XRAY_TRACE_ID)
  })

  it.each<[string, string | undefined, string | undefined, string | undefined]>(
    [
      [
        'replaces every {traceId}',
        'https://traces.example.org/{traceId}?q={traceId}',
        TRACEPARENT,
        `https://traces.example.org/${TRACE_ID}?q=${TRACE_ID}`,
      ],
      [
        'replaces {xrayTraceId}',
        MOCK_XRAY_TRACE_URL_TEMPLATE,
        TRACEPARENT,
        `https://console.aws.amazon.com/cloudwatch/home#xray:traces/${XRAY_TRACE_ID}`,
      ],
      [
        'replaces both placeholders',
        'https://traces.example.org/{traceId}/{xrayTraceId}',
        TRACEPARENT,
        `https://traces.example.org/${TRACE_ID}/${XRAY_TRACE_ID}`,
      ],
      ['links nothing without a template', undefined, TRACEPARENT, undefined],
      [
        'links nothing without a valid traceparent',
        'https://traces.example.org/{traceId}',
        'not-a-traceparent',
        undefined,
      ],
      [
        'links nothing that is not https',
        'javascript:alert("{traceId}")',
        TRACEPARENT,
        undefined,
      ],
    ],
  )('%s', (_, template, traceparent, url) => {
    // call under test
    expect(getTraceUrl(template, traceparent)).toBe(url)
  })
})
