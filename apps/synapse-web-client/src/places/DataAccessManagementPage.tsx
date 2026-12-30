import { reviewerDashboardRoutes } from 'synapse-react-client/components/dataaccess/ReviewerDashboard'
import SWCHeader from 'synapse-react-client/components/layout/SWCHeader'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import HostedRoutes from './HostedRoutes'

// Where SynapseWebClient mounted the reviewer dashboard
const DATA_ACCESS_MANAGEMENT_PATH = getPlacePath(
  'DataAccessManagement',
  'default',
)

export default function DataAccessManagementPage() {
  return (
    <>
      <SWCHeader title="Data Access Management" />
      <HostedRoutes
        basename={DATA_ACCESS_MANAGEMENT_PATH}
        routes={reviewerDashboardRoutes}
      />
    </>
  )
}
