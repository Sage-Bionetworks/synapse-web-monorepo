import { computationalToolsSearch } from '@/config/synapseConfigs/computational_tools'
import SearchQueryWrapperPlotNav from 'synapse-react-client/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import { portalMetadata } from '@/config/portalMetadata'
import { createStaticMeta } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'

export const meta = createStaticMeta({ title: 'Explore Tools' }, portalMetadata)

function ExploreComputationalTools() {
  return (
    <SearchQueryWrapperPlotNav
      {...computationalToolsSearch}
      shouldDeepLink={true}
    />
  )
}
export default ExploreComputationalTools
