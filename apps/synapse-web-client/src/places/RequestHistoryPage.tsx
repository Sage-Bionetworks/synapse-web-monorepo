import { userAccessRequestHistoryRoutes } from 'synapse-react-client/components/dataaccess/UserAccessRequestHistory/UserAccessRequestHistoryPlace'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import HostedRoutes from './HostedRoutes'

// Where SynapseWebClient mounted the user's access request history
const REQUEST_HISTORY_PATH = getPlacePath('RequestHistory', 'default')

export default function RequestHistoryPage() {
  return (
    <HostedRoutes
      basename={REQUEST_HISTORY_PATH}
      routes={userAccessRequestHistoryRoutes}
    />
  )
}
