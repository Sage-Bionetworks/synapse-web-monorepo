// @vitest-environment node
import type { LoaderFunctionArgs } from 'react-router'
import { TEXT_PLAIN_CONTENT_TYPE } from '../server/securityHeaders.server'
import { INDEXED_HOST, loader } from './robots'

function getRobotsTxt(host: string) {
  return loader({
    request: new Request(`https://${host}/robots.txt`),
  } as LoaderFunctionArgs)
}

describe('robots.txt', () => {
  it('lets crawlers index the production site', async () => {
    const response = getRobotsTxt(INDEXED_HOST)

    expect(await response.text()).toBe('User-agent: *\nDisallow:\n')
    expect(response.headers.get('Content-Type')).toBe(TEXT_PLAIN_CONTENT_TYPE)
  })

  it.each(['staging.synapse.org', 'dev.synapse.org', 'localhost:3002'])(
    'keeps crawlers off %s',
    async host => {
      expect(await getRobotsTxt(host).text()).toBe(
        'User-agent: *\nDisallow: /\n',
      )
    },
  )
})
