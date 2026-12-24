import {
  Entity as Entity_OpenAPI,
  EntityType,
} from '@sage-bionetworks/synapse-client'
import {
  Dataset,
  DATASET_CONCRETE_TYPE_VALUE,
  ENTITY_VIEW_TYPE_MASK_FILE,
  ENTITY_VIEW_TYPE_MASK_FOLDER,
  ENTITY_VIEW_TYPE_MASK_RECORDSET,
  Entity,
  EntityView,
  FILE_ENTITY_CONCRETE_TYPE_VALUE,
  FileEntity,
  TABLE_ENTITY_CONCRETE_TYPE_VALUE,
  TableEntity,
} from '@sage-bionetworks/synapse-types'
import {
  convertToEntityType,
  entityTypeToFriendlyName,
  getVersionDisplay,
  hasDefiningSqlType,
  hasFilesInView,
  isContainerType,
  isEntityRefCollectionViewType,
  isFileBackedType,
  isFileView,
  isVersionableEntityType,
  normalizeSynPrefix,
} from './EntityTypeUtils'

const allEntityTypes: {
  type: EntityType
  concreteType: Entity_OpenAPI['concreteType']
  friendlyName: string
}[] = [
  {
    type: EntityType.project,
    concreteType: 'org.sagebionetworks.repo.model.Project',
    friendlyName: 'Project',
  },
  {
    type: EntityType.folder,
    concreteType: 'org.sagebionetworks.repo.model.Folder',
    friendlyName: 'Folder',
  },
  {
    type: EntityType.link,
    concreteType: 'org.sagebionetworks.repo.model.Link',
    friendlyName: 'Link',
  },
  {
    type: EntityType.dockerrepo,
    concreteType: 'org.sagebionetworks.repo.model.docker.DockerRepository',
    friendlyName: 'Docker Repository',
  },
  {
    type: EntityType.file,
    concreteType: 'org.sagebionetworks.repo.model.FileEntity',
    friendlyName: 'File',
  },
  {
    type: EntityType.table,
    concreteType: 'org.sagebionetworks.repo.model.table.TableEntity',
    friendlyName: 'Table',
  },
  {
    type: EntityType.submissionview,
    concreteType: 'org.sagebionetworks.repo.model.table.SubmissionView',
    friendlyName: 'Submission View',
  },
  {
    type: EntityType.entityview,
    concreteType: 'org.sagebionetworks.repo.model.table.EntityView',
    friendlyName: 'View',
  },
  {
    type: EntityType.dataset,
    concreteType: 'org.sagebionetworks.repo.model.table.Dataset',
    friendlyName: 'Dataset',
  },
  {
    type: EntityType.datasetcollection,
    concreteType: 'org.sagebionetworks.repo.model.table.DatasetCollection',
    friendlyName: 'Dataset Collection',
  },
  {
    type: EntityType.materializedview,
    concreteType: 'org.sagebionetworks.repo.model.table.MaterializedView',
    friendlyName: 'Materialized View',
  },
  {
    type: EntityType.virtualtable,
    concreteType: 'org.sagebionetworks.repo.model.table.VirtualTable',
    friendlyName: 'Virtual Table',
  },
  {
    type: EntityType.recordset,
    concreteType: 'org.sagebionetworks.repo.model.RecordSet',
    friendlyName: 'Record Set',
  },
  {
    type: EntityType.searchindex,
    concreteType: 'org.sagebionetworks.repo.model.search.table.SearchIndex',
    friendlyName: 'Search Index',
  },
]

/**
 * The purpose of these tests is more to ensure that we're handling all entity types as new ones are added.
 * A key assumption is that the EntityType enum is the "source of truth", so these tests will check that we handle all
 * the entity types in our test list.
 */
describe('EntityTypeUtils tests', () => {
  it('Verify that our test list captures all entity types', () => {
    for (const type of Object.values(EntityType)) {
      expect(allEntityTypes.find(t => t.type === type)).toBeTruthy()
    }

    // Should be a 1:1 mapping of EntityType to concreteType, so the list lengths should be the same
    expect(Object.keys(EntityType)).toHaveLength(allEntityTypes.length)
  })

  it('entityTypeToFriendlyName handles all enumerated types', () => {
    for (const type of Object.values(EntityType)) {
      expect(entityTypeToFriendlyName(type as EntityType)).toEqual(
        allEntityTypes.find(t => t.type === type)!.friendlyName,
      )
    }
  })

  it('convertToEntityType handles all enumerated types', () => {
    for (const type of Object.values(EntityType)) {
      expect(convertToEntityType(type as EntityType)).toEqual(type)
    }
  })

  it('convertToEntityType handles concreteTypes', () => {
    for (const { concreteType, type } of allEntityTypes) {
      expect(convertToEntityType(concreteType)).toEqual(type)
    }
  })

  it('isContainerType handles all enumerated types', () => {
    for (const type of Object.values(EntityType)) {
      const expected = type === EntityType.project || type === EntityType.folder
      expect(isContainerType(type as EntityType)).toBe(expected)
    }
  })

  it('isVersionableEntityType handles all enumerated types', () => {
    // Note: not testing values here
    for (const type of Object.values(EntityType)) {
      expect(() => isVersionableEntityType(type as EntityType)).not.toThrow()
    }
  })

  describe('getVersionDisplay tests', () => {
    test('The current version of a file', () => {
      const file: Partial<FileEntity> = {
        concreteType: FILE_ENTITY_CONCRETE_TYPE_VALUE,
        isLatestVersion: true,
        versionNumber: 5,
      }

      expect(getVersionDisplay(file as Entity)).toEqual('5 (Current)')
    })

    test('A previous version of a file', () => {
      const file: Partial<FileEntity> = {
        concreteType: FILE_ENTITY_CONCRETE_TYPE_VALUE,
        isLatestVersion: false,
        versionNumber: 5,
      }

      expect(getVersionDisplay(file as Entity)).toEqual('5')
    })

    test('A previous version of a table', () => {
      const table: Partial<TableEntity> = {
        concreteType: TABLE_ENTITY_CONCRETE_TYPE_VALUE,
        isLatestVersion: false,
        versionNumber: 5,
      }

      expect(getVersionDisplay(table as Entity)).toEqual('5')
    })

    test('The current version of a non-dataset table', () => {
      const table: Partial<TableEntity> = {
        concreteType: TABLE_ENTITY_CONCRETE_TYPE_VALUE,
        isLatestVersion: true,
        versionNumber: 5,
      }

      expect(getVersionDisplay(table as Entity)).toEqual('Current')
    })

    test('A previous version of a dataset', () => {
      const dataset: Partial<Dataset> = {
        concreteType: DATASET_CONCRETE_TYPE_VALUE,
        isLatestVersion: true,
        versionNumber: 5,
      }

      expect(getVersionDisplay(dataset as Entity)).toEqual('Draft')
    })
  })

  describe('normalizeSynPrefix', () => {
    test.each([
      ['syn123', 'syn123'],
      ['syn123.4', 'syn123.4'],
      ['Syn123.4', 'syn123.4'],
      ['123', 'syn123'],
      ['123.4', 'syn123.4'],
    ])('normalizeSynPrefix - %s', (synId, expected) => {
      expect(normalizeSynPrefix(synId)).toBe(expected)
    })
  })

  describe('file-backed view masks', () => {
    const viewWithMask = (viewTypeMask: number) =>
      ({ viewTypeMask }) as EntityView

    test.each([
      [ENTITY_VIEW_TYPE_MASK_FILE, true, true],
      [ENTITY_VIEW_TYPE_MASK_RECORDSET, true, true],
      [
        ENTITY_VIEW_TYPE_MASK_FILE | ENTITY_VIEW_TYPE_MASK_RECORDSET,
        true,
        true,
      ],
      [
        ENTITY_VIEW_TYPE_MASK_RECORDSET | ENTITY_VIEW_TYPE_MASK_FOLDER,
        true,
        false,
      ],
      [ENTITY_VIEW_TYPE_MASK_FILE | ENTITY_VIEW_TYPE_MASK_FOLDER, true, false],
      [ENTITY_VIEW_TYPE_MASK_FOLDER, false, false],
      [0, false, false],
    ])(
      'mask %i: hasFilesInView=%s, isFileView=%s',
      (mask, expectedHasFiles, expectedIsFileView) => {
        expect(hasFilesInView(viewWithMask(mask))).toBe(expectedHasFiles)
        expect(isFileView(viewWithMask(mask))).toBe(expectedIsFileView)
      },
    )
  })
})

describe('model interface type checks', () => {
  // [isEntityRefCollectionViewType, hasDefiningSqlType, isFileBackedType]
  const expected: Record<EntityType, [boolean, boolean, boolean]> = {
    [EntityType.project]: [false, false, false],
    [EntityType.folder]: [false, false, false],
    [EntityType.link]: [false, false, false],
    [EntityType.dockerrepo]: [false, false, false],
    [EntityType.file]: [false, false, true],
    [EntityType.recordset]: [false, false, true],
    [EntityType.table]: [false, false, false],
    [EntityType.entityview]: [false, false, false],
    [EntityType.submissionview]: [false, false, false],
    [EntityType.dataset]: [true, false, false],
    [EntityType.datasetcollection]: [true, false, false],
    [EntityType.materializedview]: [false, true, false],
    [EntityType.virtualtable]: [false, true, false],
    [EntityType.searchindex]: [false, true, false],
  }
  it.each(Object.values(EntityType))('classifies %s', type => {
    expect([
      isEntityRefCollectionViewType(type),
      hasDefiningSqlType(type),
      isFileBackedType(type),
    ]).toEqual(expected[type])
  })
})
