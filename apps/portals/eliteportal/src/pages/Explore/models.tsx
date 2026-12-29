import modelsQueryWrapperPlotNavProps from '@/config/synapseConfigs/models'
import QueryWrapperPlotNav from 'synapse-react-client/components/QueryWrapperPlotNav/index'
import { portalMetadata } from '@/config/portalMetadata'
import { createStaticMeta } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'

export const meta = createStaticMeta(
  { title: 'Explore Models' },
  portalMetadata,
)

function ExploreModels() {
  return <QueryWrapperPlotNav {...modelsQueryWrapperPlotNavProps} />
}

export default ExploreModels
