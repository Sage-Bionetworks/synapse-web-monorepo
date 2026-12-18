import { createReactRouterConfig } from '@sage-bionetworks/synapse-portal-framework/ssg/createReactRouterConfig'
import { preloadAllCroissantMetadata } from '@sage-bionetworks/synapse-portal-framework/utils/fetchCroissantMetadata'
import sitemapConfig from './src/config/sitemapConfig'
import { metadataConfig as projectMetadata } from './src/pages/ProjectDetailsPage.config'
import { metadataConfig as programMetadata } from './src/pages/ProgramDetailsPage.config'
import { metadataConfig as toolMetadata } from './src/pages/ToolDetailsPage.config'
import { metadataConfig as modelMetadata } from './src/pages/ModelDetailsPage.config'
import { metadataConfig as datasetMetadata } from './src/pages/DatasetDetailsPage.config'
import { metadataConfig as studyMetadata } from './src/pages/StudyDetailsPage/StudyDetailsPage.config'

export default createReactRouterConfig({
  sitemapConfig,
  metadataConfigs: [
    projectMetadata,
    programMetadata,
    toolMetadata,
    modelMetadata,
    datasetMetadata,
    studyMetadata,
  ],
  // Include JSON-LD for datasets.
  additionalPreloads: [preloadAllCroissantMetadata],
})
