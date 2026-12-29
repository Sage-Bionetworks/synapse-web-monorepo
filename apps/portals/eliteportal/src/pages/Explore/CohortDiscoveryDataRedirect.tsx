import RedirectWithQuery from '@sage-bionetworks/synapse-portal-framework/components/RedirectWithQuery'
import { COHORT_DISCOVERY_DATA_PATH } from '@sage-bionetworks/synapse-portal-framework/shared-config/cohortDiscoveryRoutes'

export default function CohortDiscoveryDataRedirect() {
  return <RedirectWithQuery to={COHORT_DISCOVERY_DATA_PATH} />
}
