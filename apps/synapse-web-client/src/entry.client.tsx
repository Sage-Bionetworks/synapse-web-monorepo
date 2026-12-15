import { startTransition, StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { HydratedRouter } from 'react-router/dom'
import { logRouterError } from 'synapse-react-client/utils/functions/clientLog'

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter onError={logRouterError} />
    </StrictMode>,
  )
})
