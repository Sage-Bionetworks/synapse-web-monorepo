import type { DetailPageMetadataConfig } from '@sage-bionetworks/synapse-portal-framework/utils/fetchDetailPageMetadata'
import { modelsSql } from '../config/resources'

export const metadataConfig: DetailPageMetadataConfig = {
  sql: modelsSql,
  titleColumn: 'model_name',
  descriptionColumn: 'model_description',
  paramName: 'id',
}
