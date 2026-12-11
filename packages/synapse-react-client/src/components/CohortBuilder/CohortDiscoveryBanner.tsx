import { QueryBuilderHelpBanner } from '../QueryBuilder/QueryBuilderHelpBanner'

export const COHORT_DISCOVERY_TITLE = 'Cohort Discovery'

export const COHORT_DISCOVERY_DESCRIPTION =
  'Use Cohort Discovery to define your custom research cohort. Filter for human research participants based on demographic or clinical attributes, browse their associated data files, then refine your selection using specific dataset or file-level properties. Once you have identified the data you need, add the files to your download list or send results to an analysis platform.'

export const HOW_TO_USE_COHORT_DISCOVERY_TITLE = 'How to Use Cohort Discovery'

/**
 * Introduces Cohort Discovery, with a button that opens instructions for using its Query Builder.
 */
export function CohortDiscoveryBanner() {
  return (
    <QueryBuilderHelpBanner
      title={COHORT_DISCOVERY_TITLE}
      description={COHORT_DISCOVERY_DESCRIPTION}
      howToUseTitle={HOW_TO_USE_COHORT_DISCOVERY_TITLE}
    />
  )
}
