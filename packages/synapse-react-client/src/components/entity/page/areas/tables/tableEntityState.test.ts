import { getMockEntityActionBundle } from '@/mocks/entity/mockEntityActionBundles'
import { isTableType } from '@/utils/functions/EntityTypeUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  ColumnModel,
  Entity,
  ENTITY_VIEW_TYPE_MASK_FILE,
  ENTITY_VIEW_TYPE_MASK_FOLDER,
  ENTITY_VIEW_TYPE_MASK_PROJECT,
  EntityBundle,
} from '@sage-bionetworks/synapse-types'
import {
  getTableEntityEmptyMessage,
  getTableEntityEmptyState,
  getTableTypeName,
} from './tableEntityState'

const COLUMN: ColumnModel = { id: '1', name: 'name', columnType: 'STRING' }
const TABLE_TYPES = Object.values(EntityType).filter(isTableType)

function tableBundle(
  entityType: EntityType,
  entity: Record<string, unknown>,
  columnModels: ColumnModel[] = [COLUMN],
): EntityBundle {
  const bundle = getMockEntityActionBundle(entityType)
  return {
    ...bundle,
    entity: { ...bundle.entity, ...entity } as Entity,
    tableBundle: { columnModels, maxRowsPerPage: 25 },
  }
}

/** What fills each table type's scope; undefined for types that have none */
const FILLED_SCOPE: Partial<Record<EntityType, Record<string, unknown>>> = {
  [EntityType.entityview]: { scopeIds: ['syn1'] },
  [EntityType.submissionview]: { scopeIds: ['9'] },
  [EntityType.dataset]: { items: [{ entityId: 'syn1', versionNumber: 1 }] },
  [EntityType.datasetcollection]: {
    items: [{ entityId: 'syn1', versionNumber: 1 }],
  },
}
const EMPTY_SCOPE: Partial<Record<EntityType, Record<string, unknown>>> = {
  [EntityType.entityview]: { scopeIds: [] },
  [EntityType.submissionview]: { scopeIds: [] },
  [EntityType.dataset]: { items: undefined },
  [EntityType.datasetcollection]: { items: [] },
}

describe('tableEntityState', () => {
  it.each(TABLE_TYPES)(
    'queries a %s with columns and a filled scope',
    entityType => {
      expect(
        getTableEntityEmptyState(
          tableBundle(entityType, FILLED_SCOPE[entityType] ?? {}),
        ),
      ).toBeUndefined()
      expect(
        getTableEntityEmptyState(
          tableBundle(entityType, FILLED_SCOPE[entityType] ?? {}, []),
        ),
      ).toBe('noColumns')
    },
  )

  it.each(Object.keys(EMPTY_SCOPE) as EntityType[])(
    'says a %s without scope or items has none, even without columns',
    entityType => {
      expect(
        getTableEntityEmptyState(
          tableBundle(entityType, EMPTY_SCOPE[entityType]!, []),
        ),
      ).toBe('noScope')
    },
  )

  it('names each kind of table as SynapseWebClient does', () => {
    const name = (entityType: EntityType, entity = {}) =>
      getTableTypeName(tableBundle(entityType, entity).entity)
    expect(name(EntityType.table)).toBe('Table')
    expect(name(EntityType.submissionview)).toBe('Submission View')
    expect(name(EntityType.materializedview)).toBe('Materialized View')
    expect(name(EntityType.virtualtable)).toBe('Virtual Table')
    expect(name(EntityType.dataset)).toBe('Dataset')
    expect(name(EntityType.datasetcollection)).toBe('Dataset Collection')
    expect(
      name(EntityType.entityview, { viewTypeMask: ENTITY_VIEW_TYPE_MASK_FILE }),
    ).toBe('File View')
    expect(
      name(EntityType.entityview, {
        viewTypeMask: ENTITY_VIEW_TYPE_MASK_PROJECT,
      }),
    ).toBe('Project View')
    expect(
      name(EntityType.entityview, {
        viewTypeMask: ENTITY_VIEW_TYPE_MASK_FILE | ENTITY_VIEW_TYPE_MASK_FOLDER,
      }),
    ).toBe('View')
  })

  it("tells editors how to fill what's missing", () => {
    expect(getTableEntityEmptyMessage('noColumns', 'Table', false, true)).toBe(
      'This Table does not have any columns. Edit the Schema to add columns to this Table.',
    )
    expect(getTableEntityEmptyMessage('noColumns', 'Table', false, false)).toBe(
      'This Table does not have any columns.',
    )
    expect(getTableEntityEmptyMessage('noScope', 'Dataset', true, true)).toBe(
      'This Dataset does not have any items. Select "Edit Dataset Items" from the Tools Menu to add items to this Dataset.',
    )
    expect(getTableEntityEmptyMessage('noScope', 'Dataset', true, false)).toBe(
      'This Dataset does not have any items.',
    )
    expect(
      getTableEntityEmptyMessage('noScope', 'File View', false, true),
    ).toBe(
      'This File View does not have a defined scope. Edit the scope to populate the File View.',
    )
    expect(
      getTableEntityEmptyMessage('noScope', 'File View', false, false),
    ).toBe('This File View does not have a defined scope.')
  })
})
