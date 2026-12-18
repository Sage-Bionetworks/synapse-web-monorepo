import RedirectWithQuery from '@sage-bionetworks/synapse-portal-framework/components/RedirectWithQuery'
import { COHORT_DISCOVERY_INDIVIDUALS_PATH } from '@sage-bionetworks/synapse-portal-framework/shared-config/cohortDiscoveryRoutes'

export default function CohortDiscoveryIndividualsRedirect() {
  return <RedirectWithQuery to={COHORT_DISCOVERY_INDIVIDUALS_PATH} />
}
