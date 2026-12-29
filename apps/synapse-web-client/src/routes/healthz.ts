import { TEXT_PLAIN_CONTENT_TYPE } from '../server/securityHeaders.server'

/**
 * Liveness check for the container HEALTHCHECK and the ALB target group: the process is up and
 * React Router answers. It calls nothing else, so a Synapse outage doesn't take every task out of service.
 */
export function loader() {
  return new Response('ok', {
    headers: {
      'Content-Type': TEXT_PLAIN_CONTENT_TYPE,
      'Cache-Control': 'no-store',
    },
  })
}
