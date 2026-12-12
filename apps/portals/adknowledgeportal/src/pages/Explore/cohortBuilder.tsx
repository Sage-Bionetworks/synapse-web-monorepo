import { cohortBuilderProps } from '@/config/synapseConfigs/cohortbuilder'
import { CohortBuilder } from 'synapse-react-client/components/CohortBuilder/CohortBuilder'

function ExploreCohortBuilder() {
  return <CohortBuilder {...cohortBuilderProps} />
}

export default ExploreCohortBuilder
