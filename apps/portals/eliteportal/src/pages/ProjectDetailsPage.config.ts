import type { DetailPageMetadataConfig } from '@sage-bionetworks/synapse-portal-framework/utils/fetchDetailPageMetadata'
import { projectsSql } from '../config/resources'

export const metadataConfig: DetailPageMetadataConfig = {
  sql: projectsSql,
  titleColumn: 'name',
  descriptionColumn: 'abstract',
  paramName: 'shortName',
}
