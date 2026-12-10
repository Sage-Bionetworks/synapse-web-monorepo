import metadataPlotNavProps from '@/config/synapseConfigs/metadata'
import { Stack } from '@mui/material'
import { QueryBuilderHelpBanner } from 'synapse-react-client/components/QueryBuilder/QueryBuilderHelpBanner'
import QueryWrapperPlotNav from 'synapse-react-client/components/QueryWrapperPlotNav/QueryWrapperPlotNav'

const METADATA_QUERY_BUILDER_TITLE = 'Query Builder'

const METADATA_QUERY_BUILDER_DESCRIPTION =
  'Use the Query Builder to define your custom research query. Filter for your desired instrument and variable metadata based on attributes like Study Name, Measured Construct, Measure Type, Sub Scale, and more. Browse their associated metadata files, then refine your selection using specific dataset or file-level properties. Once you have identified the metadata you need, add the files to your export list to attach to your Data Access Request.'

const HOW_TO_USE_METADATA_QUERY_BUILDER_TITLE = 'How to Use Query Builder'

function ExploreMetadata() {
  return (
    <Stack sx={{ gap: 2 }}>
      <QueryBuilderHelpBanner
        title={METADATA_QUERY_BUILDER_TITLE}
        description={METADATA_QUERY_BUILDER_DESCRIPTION}
        howToUseTitle={HOW_TO_USE_METADATA_QUERY_BUILDER_TITLE}
      />
      <QueryWrapperPlotNav {...metadataPlotNavProps} />
    </Stack>
  )
}

export default ExploreMetadata
