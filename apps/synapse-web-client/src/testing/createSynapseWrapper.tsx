import { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { MOCK_APPLICATION_SESSION_CONTEXT } from 'synapse-react-client/mocks/applicationSessionContext/MockApplicationSessionContext'
import { MOCK_CONTEXT_VALUE } from 'synapse-react-client/mocks/MockSynapseContext'
import FullContextProvider, {
  defaultQueryClientConfig,
} from 'synapse-react-client/utils/context/FullContextProvider'
import type { SynapseContextType } from 'synapse-react-client/utils/context/SynapseContext'

/**
 * A `render` wrapper that gives a test the synapse-react-client context the app provides, with its own query cache.
 * `synapseContext` overrides the mock signed-in context.
 */
export function createSynapseWrapper(
  synapseContext?: Partial<SynapseContextType>,
) {
  const queryClient = new QueryClient(defaultQueryClientConfig)
  return function SynapseWrapper({ children }: { children: ReactNode }) {
    return (
      <FullContextProvider
        synapseContext={{ ...MOCK_CONTEXT_VALUE, ...synapseContext }}
        queryClient={queryClient}
        applicationSessionContext={MOCK_APPLICATION_SESSION_CONTEXT}
      >
        {children}
      </FullContextProvider>
    )
  }
}
