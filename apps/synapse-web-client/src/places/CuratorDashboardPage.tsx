import { curatorDashboardRoutes } from 'synapse-react-client/features/curator/dashboard/curatorDashboardRoutes'
import { useDocumentMetadata } from 'synapse-react-client/utils/context/DocumentMetadataContext'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import HostedRoutes from './HostedRoutes'

export const CURATOR_DASHBOARD_TITLE = 'Curator Dashboard'

// Where SynapseWebClient mounted the dashboard
const CURATOR_DASHBOARD_PATH = getPlacePath('CuratorDashboard', '0')

export default function CuratorDashboardPage() {
  useDocumentMetadata({ title: CURATOR_DASHBOARD_TITLE })
  return (
    <HostedRoutes
      basename={CURATOR_DASHBOARD_PATH}
      routes={curatorDashboardRoutes}
    />
  )
}
