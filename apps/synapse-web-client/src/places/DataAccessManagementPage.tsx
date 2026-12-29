import { reviewerDashboardRoutes } from 'synapse-react-client/components/dataaccess/ReviewerDashboard'
import { DATA_ACCESS_MANAGEMENT_PATH } from 'synapse-react-client/components/dataaccess/ReviewerDashboardPaths'
import SWCHeader from 'synapse-react-client/components/layout/SWCHeader'
import HostedRoutes from './HostedRoutes'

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
