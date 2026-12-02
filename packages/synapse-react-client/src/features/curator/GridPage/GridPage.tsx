import SynapseGrid from '@/components/DataGrid/index'
import { ErrorBanner } from '@/components/index'
import GridPageTitle from '@/features/curator/GridPage/components/GridPageTitle'
import {
  GRID_PAGE_SESSION_ID_QUERY_PARAM,
  GRID_PAGE_AGENT_REGISTRATION_ID_QUERY_PARAM,
  GRID_PAGE_TASK_ID_QUERY_PARAM,
} from '@/utils/SynapseConstants'
import { useSearchParams } from 'react-router'

function GridPageInternal() {
  const [searchParams] = useSearchParams()

  const sessionId = decodeURIComponent(
    searchParams.get(GRID_PAGE_SESSION_ID_QUERY_PARAM) ?? '',
  )
  const rawTaskId = searchParams.get(GRID_PAGE_TASK_ID_QUERY_PARAM)
  const taskId = rawTaskId ? Number.parseInt(rawTaskId) : undefined
  const agentRegistrationId = searchParams.get(
    GRID_PAGE_AGENT_REGISTRATION_ID_QUERY_PARAM,
  )

  // If no session id, error
  if (!sessionId) {
    return <ErrorBanner error={'Missing sessionId'} />
  }

  return (
    <SynapseGrid
      header={<GridPageTitle sessionId={sessionId} taskId={taskId} />}
      contentClassName={'pageContent'}
      agentRegistrationId={agentRegistrationId ?? undefined}
      ref={handle => {
        if (handle) {
          handle.loadExistingSession(sessionId)
        }
      }}
    />
  )
}

/**
 * A page that displays the Curator grid for the session in the URL's search params. It reads them with react-router,
 * so it must be rendered inside the host app's router.
 */
export default function GridPage() {
  return <GridPageInternal />
}
