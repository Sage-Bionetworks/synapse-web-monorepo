import type { DetailPageMetadataConfig } from '@sage-bionetworks/synapse-portal-framework/utils/fetchDetailPageMetadata'
import { programsSql } from '../config/resources'

export const metadataConfig: DetailPageMetadataConfig = {
  sql: programsSql,
  titleColumn: 'fullName',
  descriptionColumn: 'longDescription',
  paramName: 'program',
}
