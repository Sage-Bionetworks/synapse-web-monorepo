// @vitest-environment node
import { TEXT_PLAIN_CONTENT_TYPE } from '../server/securityHeaders.server'
import { loader } from './healthz'

describe('healthz loader', () => {
  it('answers 200 ok as uncached plain text', async () => {
    const response = loader()

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('ok')
    expect(response.headers.get('Content-Type')).toBe(TEXT_PLAIN_CONTENT_TYPE)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })
})
