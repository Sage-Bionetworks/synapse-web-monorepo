import { QueryClient, type QueryClientConfig } from '@tanstack/react-query'
import { defaultQueryClientConfig } from 'synapse-react-client/utils/context/FullContextProvider'

// A server render's cache is discarded with its response. A finite gcTime would keep every query, and through them the
// render's client, in memory on a timer long after the response is sent.
const SERVER_QUERY_CLIENT_CONFIG = {
  defaultOptions: {
    queries: {
      ...defaultQueryClientConfig.defaultOptions.queries,
      gcTime: Infinity,
    },
  },
} satisfies QueryClientConfig

/** The query client for one render: per request on the server, once per page load in the browser. */
export function createAppQueryClient(isServer: boolean): QueryClient {
  return new QueryClient(
    isServer ? SERVER_QUERY_CLIENT_CONFIG : defaultQueryClientConfig,
  )
}
