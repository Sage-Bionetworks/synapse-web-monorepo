import { datasetQueryWrapperPlotNavProps } from '@/config/synapseConfigs/datasets'
import QueryWrapperPlotNav from 'synapse-react-client/components/QueryWrapperPlotNav/index'
import { portalMetadata } from '@/config/portalMetadata'
import { createStaticMeta } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'

export const meta = createStaticMeta(
  { title: 'Explore Datasets' },
  portalMetadata,
)

function ExploreDatasets() {
  return <QueryWrapperPlotNav {...datasetQueryWrapperPlotNavProps} />
}

export default ExploreDatasets
