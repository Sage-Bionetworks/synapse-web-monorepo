import type { DetailPageMetadataConfig } from '@sage-bionetworks/synapse-portal-framework/utils/fetchDetailPageMetadata'
import { computationalSql } from '../config/resources'

export const metadataConfig: DetailPageMetadataConfig = {
  sql: computationalSql,
  titleColumn: 'name',
  descriptionColumn: 'summary',
  paramName: 'name',
}
