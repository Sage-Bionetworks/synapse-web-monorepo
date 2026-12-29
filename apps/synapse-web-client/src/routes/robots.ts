import type { LoaderFunctionArgs } from 'react-router'
import { getPublicOrigin } from '../server/requestContext.server'
import { TEXT_PLAIN_CONTENT_TYPE } from '../server/securityHeaders.server'

/** The only host search engines should index; the others serve development and staging stacks */
export const INDEXED_HOST = 'www.synapse.org'

/** Lets crawlers index the production site, and keeps them off every other host. */
export function loader({ request }: LoaderFunctionArgs) {
  const isIndexed = getPublicOrigin(request).host.toLowerCase() === INDEXED_HOST
  // An empty Disallow allows everything
  const disallow = isIndexed ? 'Disallow:' : 'Disallow: /'
  return new Response(`User-agent: *\n${disallow}\n`, {
    headers: { 'Content-Type': TEXT_PLAIN_CONTENT_TYPE },
  })
}
