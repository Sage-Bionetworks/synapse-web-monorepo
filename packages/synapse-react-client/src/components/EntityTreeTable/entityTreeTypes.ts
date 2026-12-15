import { EntityType } from '@sage-bionetworks/synapse-client'

/** The child types a tree shows unless told otherwise: the contents of a project's Files tab */
export const DEFAULT_ENTITY_TREE_TYPES: readonly EntityType[] = [
  EntityType.folder,
  EntityType.file,
  EntityType.link,
  EntityType.recordset,
]
