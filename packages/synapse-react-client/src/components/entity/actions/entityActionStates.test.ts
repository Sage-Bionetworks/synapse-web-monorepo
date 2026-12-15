import { ENTITY_AREAS, EntityArea } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  EntityBundle,
  FileHandle,
  RestrictionInformationResponse,
  EntityView,
  RestrictionLevel,
  TableEntity,
} from '@sage-bionetworks/synapse-types'
import { describe, expect, it } from 'vitest'
import {
  ALLOW_ANONYMOUS_DOWNLOAD_TEXT,
  CREATE_DOI_FOR,
  CREATE_TABLE_VERSION_CURRENT_VERSION_ONLY_ERROR,
  DISALLOW_ANONYMOUS_DOWNLOAD_TEXT,
  DOWNLOAD_ACTION_REQUIRED_GUIDANCE,
  EDIT_FILE_METADATA_CURRENT_VERSION_ONLY_ERROR,
  EDIT_NAME_AND_DESCRIPTION,
  EDIT_PROVENANCE_CURRENT_VERSION_ONLY_ERROR,
  EntityActionStateName,
  EntityActionStatesFacts,
  EntityActionStatesInput,
  getDataFileHandle,
  getDownloadMenuConfiguration,
  getEntityActionStates,
  getEntityActionStatesInput,
  getEntityTypeDisplayName,
  getUploadActionName,
  getStaleVersionErrorMessage,
  isEntityWikiShown,
  LOG_IN_TO_DOWNLOAD_FILE,
  LOG_IN_TO_DOWNLOAD_FOLDER,
  NO_ACCESSIBLE_FILES_IN_FOLDER,
  NO_DOWNLOADABLE_ITEMS_IN_FOLDER,
  NO_PERMISSION_TO_DOWNLOAD,
  RENAME_DRAFT_DATASET_ONLY_ERROR,
  SNAPSHOT,
  STABLE_VERSION,
  UPDATE_DOI_FOR,
  UPLOAD_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR,
} from './entityActionStates'

/** How the menu names each entity type; an entity view's name also depends on its type mask */
const FRIENDLY_TYPE_NAMES: Record<EntityType, string> = {
  [EntityType.project]: 'Project',
  [EntityType.folder]: 'Folder',
  [EntityType.file]: 'File',
  [EntityType.table]: 'Table',
  [EntityType.link]: 'Link',
  [EntityType.entityview]: 'View',
  [EntityType.dockerrepo]: 'Docker Repository',
  [EntityType.submissionview]: 'Submission View',
  [EntityType.dataset]: 'Dataset',
  [EntityType.datasetcollection]: 'Dataset Collection',
  [EntityType.materializedview]: 'Materialized View',
  [EntityType.virtualtable]: 'Virtual Table',
  [EntityType.recordset]: 'Record Set',
  [EntityType.searchindex]: 'Search Index',
}

const ALL_ENTITY_TYPES = Object.values(EntityType)
const OPEN_DATA_TYPES: ReadonlySet<EntityType> = new Set([
  EntityType.file,
  EntityType.recordset,
  EntityType.table,
  EntityType.dockerrepo,
])
const TABLE_TYPES: ReadonlySet<EntityType> = new Set([
  EntityType.table,
  EntityType.entityview,
  EntityType.submissionview,
  EntityType.dataset,
  EntityType.datasetcollection,
  EntityType.materializedview,
  EntityType.virtualtable,
])
const FILES_TAB_DOWNLOAD_TYPES: ReadonlySet<EntityType> = new Set([
  EntityType.file,
  EntityType.recordset,
  EntityType.folder,
])

const FULL_PERMISSIONS: EntityActionStatesInput['permissions'] = {
  canView: true,
  canEdit: true,
  canCertifiedUserEdit: true,
  canDelete: true,
  canMove: true,
  canChangePermissions: true,
  canDownload: true,
  isEntityOpenData: false,
}

const NO_PERMISSIONS: EntityActionStatesInput['permissions'] = {
  canView: false,
  canEdit: false,
  canCertifiedUserEdit: false,
  canDelete: false,
  canMove: false,
  canChangePermissions: false,
  canDownload: false,
  isEntityOpenData: false,
}

function getInput(
  overrides: Partial<EntityActionStatesInput> = {},
): EntityActionStatesInput {
  return {
    entityType: EntityType.file,
    area: undefined,
    permissions: FULL_PERMISSIONS,
    isCurrentVersion: true,
    isLoggedIn: true,
    isACT: false,
    hasDoi: false,
    isSearchEnabled: false,
    restrictionLevel: RestrictionLevel.OPEN,
    hasUnmetAccessRequirement: false,
    isExternalFileHandle: false,
    hasChildren: true,
    challengeId: null,
    downloadListStats: { fileCount: 3 },
    actionsRequired: undefined,
    isGridEnabled: true,
    ...overrides,
  }
}

function getVisibleActions(
  overrides: Partial<EntityActionStatesInput>,
): EntityActionStateName[] {
  return Object.entries(getEntityActionStates(getInput(overrides)))
    .filter(([, state]) => state.visible)
    .map(([name]) => name as EntityActionStateName)
    .toSorted()
}

const COMMON_ENTITY_ACTIONS: EntityActionStateName[] = [
  'VIEW_SHARING_SETTINGS',
  'SHARE_THIS_PAGE',
  'DELETE_ENTITY',
  'CREATE_LINK',
  'CREATE_OR_UPDATE_DOI',
  'SHOW_ANNOTATIONS',
  'REPORT_VIOLATION',
]

const FILE_ACTIONS: EntityActionStateName[] = [
  ...COMMON_ENTITY_ACTIONS,
  'MOVE_ENTITY',
  'EDIT_FILE_METADATA',
  'SUBMIT_TO_CHALLENGE',
  'EDIT_PROVENANCE',
  'ADD_CONDITIONS_FOR_USE',
  'SHOW_VERSION_HISTORY',
  'DOWNLOAD_FILE',
  'ADD_TO_DOWNLOAD_CART',
  'SHOW_PROGRAMMATIC_OPTIONS',
]

const TABLE_ACTIONS: EntityActionStateName[] = [
  ...COMMON_ENTITY_ACTIONS,
  'MOVE_ENTITY',
  'CHANGE_ENTITY_NAME',
  'EDIT_PROVENANCE',
  'TOGGLE_FULL_TEXT_SEARCH',
  'SHOW_TABLE_SCHEMA',
]

const DATASET_ACTIONS: EntityActionStateName[] = [
  ...TABLE_ACTIONS,
  'EDIT_ENTITYREF_COLLECTION_ITEMS',
  'CREATE_TABLE_VERSION',
  'SHOW_VERSION_HISTORY',
]

const MATERIALIZED_VIEW_ACTIONS: EntityActionStateName[] = [
  ...TABLE_ACTIONS,
  'ADD_CONDITIONS_FOR_USE',
  'EDIT_DEFINING_SQL',
]

/** The actions an entity's own menu shows a logged-in, certified non-ACT user with every permission */
const ENTITY_MENU_ACTIONS: Record<EntityType, EntityActionStateName[]> = {
  [EntityType.project]: [
    'VIEW_SHARING_SETTINGS',
    'SHARE_THIS_PAGE',
    'DELETE_ENTITY',
    'CREATE_LINK',
    'CREATE_OR_UPDATE_DOI',
    'SHOW_ANNOTATIONS',
    'EDIT_PROJECT_METADATA',
    'CHANGE_STORAGE_LOCATION',
    'CREATE_CHALLENGE',
    'SHOW_PROJECT_STATS',
  ],
  [EntityType.folder]: [
    ...COMMON_ENTITY_ACTIONS,
    'MOVE_ENTITY',
    'CHANGE_ENTITY_NAME',
    'CHANGE_STORAGE_LOCATION',
    'UPLOAD_FILE',
    'CREATE_FOLDER',
    'ADD_CONDITIONS_FOR_USE',
    'ADD_TO_DOWNLOAD_CART',
    'SHOW_PROGRAMMATIC_OPTIONS',
  ],
  [EntityType.file]: [...FILE_ACTIONS, 'UPLOAD_NEW_FILE'],
  [EntityType.recordset]: [...FILE_ACTIONS, 'CREATE_NEW_GRID'],
  [EntityType.link]: [
    'VIEW_SHARING_SETTINGS',
    'SHARE_THIS_PAGE',
    'CHANGE_ENTITY_NAME',
    'MOVE_ENTITY',
    'DELETE_ENTITY',
    'CREATE_OR_UPDATE_DOI',
    'ADD_CONDITIONS_FOR_USE',
    'SHOW_ANNOTATIONS',
    'REPORT_VIOLATION',
  ],
  [EntityType.dockerrepo]: [
    ...COMMON_ENTITY_ACTIONS,
    'SUBMIT_TO_CHALLENGE',
    'EDIT_PROVENANCE',
    'ADD_CONDITIONS_FOR_USE',
    'ADD_DOCKER_COMMIT',
  ],
  [EntityType.table]: [
    ...TABLE_ACTIONS,
    'ADD_CONDITIONS_FOR_USE',
    'UPLOAD_TABLE_DATA',
    'EDIT_TABLE_DATA',
    'CREATE_TABLE_VERSION',
    'CREATE_NEW_GRID',
    'SHOW_VERSION_HISTORY',
  ],
  [EntityType.entityview]: [
    ...TABLE_ACTIONS,
    'UPLOAD_TABLE_DATA',
    'EDIT_TABLE_DATA',
    'SHOW_VIEW_SCOPE',
    'CREATE_TABLE_VERSION',
    'CREATE_NEW_GRID',
    'SHOW_VERSION_HISTORY',
  ],
  // Submission views have no versions
  [EntityType.submissionview]: [
    ...TABLE_ACTIONS,
    'ADD_CONDITIONS_FOR_USE',
    'SHOW_VIEW_SCOPE',
  ],
  [EntityType.dataset]: DATASET_ACTIONS,
  [EntityType.datasetcollection]: DATASET_ACTIONS,
  [EntityType.materializedview]: MATERIALIZED_VIEW_ACTIONS,
  [EntityType.virtualtable]: MATERIALIZED_VIEW_ACTIONS.filter(
    action => action !== 'TOGGLE_FULL_TEXT_SEARCH',
  ),
  [EntityType.searchindex]: [
    ...COMMON_ENTITY_ACTIONS,
    'MOVE_ENTITY',
    'CHANGE_ENTITY_NAME',
    'ADD_CONDITIONS_FOR_USE',
    'EDIT_DEFINING_SQL',
  ],
}

/** The actions each of a project's area menus shows a logged-in, certified non-ACT user with every permission */
const PROJECT_AREA_MENU_ACTIONS: Record<EntityArea, EntityActionStateName[]> = {
  wiki: [],
  files: [
    'UPLOAD_FILE',
    'CREATE_FOLDER',
    'ADD_TO_DOWNLOAD_CART',
    'SHOW_PROGRAMMATIC_OPTIONS',
  ],
  datasets: ['ADD_DATASET', 'ADD_DATASET_COLLECTION'],
  tables: ['UPLOAD_TABLE', 'ADD_TABLE'],
  challenge: ['CREATE_CHALLENGE', 'ADD_EVALUATION_QUEUE'],
  discussion: [],
  docker: ['CREATE_EXTERNAL_DOCKER_REPO'],
  metadata: [],
}

/** Actions any user who can see the entity may be shown, whatever their permissions */
const ACTIONS_WITHOUT_PERMISSION: EntityActionStateName[] = [
  'VIEW_SHARING_SETTINGS',
  'SHARE_THIS_PAGE',
  'CREATE_LINK',
  'SUBMIT_TO_CHALLENGE',
  'SHOW_ANNOTATIONS',
  'REPORT_VIOLATION',
  'VIEW_DEFINING_SQL',
  'SHOW_TABLE_SCHEMA',
  'SHOW_VIEW_SCOPE',
  'SHOW_VERSION_HISTORY',
  'DOWNLOAD_FILE',
  'OPEN_EXTERNAL_FILE',
  'ADD_TO_DOWNLOAD_CART',
  'SHOW_PROGRAMMATIC_OPTIONS',
]

const NON_PROJECT_TYPES = ALL_ENTITY_TYPES.filter(
  type => type !== EntityType.project,
)

describe('getEntityActionStates', () => {
  it.each(ALL_ENTITY_TYPES)(
    'shows the actions of a %s’s own menu',
    entityType => {
      expect(getVisibleActions({ entityType })).toEqual(
        ENTITY_MENU_ACTIONS[entityType].toSorted(),
      )
    },
  )

  it.each(ENTITY_AREAS)('shows the actions of a project’s %s menu', area => {
    expect(getVisibleActions({ entityType: EntityType.project, area })).toEqual(
      PROJECT_AREA_MENU_ACTIONS[area].toSorted(),
    )
  })

  it.each(NON_PROJECT_TYPES)(
    'ignores the area of a %s’s menu, which only projects have',
    entityType => {
      // A table embedded in a wiki is configured for the Tables area
      expect(getVisibleActions({ entityType, area: 'tables' })).toEqual(
        getVisibleActions({ entityType }),
      )
    },
  )

  describe.each(ALL_ENTITY_TYPES)('for a %s', entityType => {
    it('shows only permissionless actions to a user without permissions', () => {
      const visible = getVisibleActions({
        entityType,
        permissions: NO_PERMISSIONS,
      })
      for (const action of visible) {
        expect(ACTIONS_WITHOUT_PERMISSION).toContain(action)
      }
    })

    it('hides the ACT actions from users outside the ACT', () => {
      const visible = getVisibleActions({ entityType, isACT: false })
      expect(visible).not.toContain('APPROVE_USER_ACCESS')
      expect(visible).not.toContain('CHANGE_OPEN_DATA')
      expect(visible).not.toContain('MANAGE_ACCESS_REQUIREMENTS')
    })

    it('shows the ACT actions in its own menu to ACT members, who don’t add conditions for use', () => {
      const states = getEntityActionStates(
        getInput({ entityType, isACT: true }),
      )
      expect(states.APPROVE_USER_ACCESS.visible).toBe(true)
      expect(states.MANAGE_ACCESS_REQUIREMENTS.visible).toBe(true)
      expect(states.CHANGE_OPEN_DATA.visible).toBe(
        OPEN_DATA_TYPES.has(entityType),
      )
      expect(states.ADD_CONDITIONS_FOR_USE.visible).toBe(false)
    })

    it('hides actions that depend on whether the user is in the ACT until that is known', () => {
      const states = getEntityActionStates(
        getInput({ entityType, isACT: undefined }),
      )
      expect(states.APPROVE_USER_ACCESS.visible).toBe(false)
      expect(states.ADD_CONDITIONS_FOR_USE.visible).toBe(false)
    })

    it('hides actions that only apply to the current version when showing an older one', () => {
      const states = getEntityActionStates(
        getInput({ entityType, isCurrentVersion: false }),
      )
      expect(states.EDIT_DEFINING_SQL.visible).toBe(false)
      expect(states.VIEW_DEFINING_SQL.visible).toBe(false)
      expect(states.EDIT_ENTITYREF_COLLECTION_ITEMS.visible).toBe(false)
    })
  })

  it.each(ENTITY_AREAS)(
    'hides the ACT actions in a project’s %s menu',
    area => {
      const visible = getVisibleActions({
        entityType: EntityType.project,
        area,
        isACT: true,
      })
      expect(visible).not.toContain('APPROVE_USER_ACCESS')
      expect(visible).not.toContain('MANAGE_ACCESS_REQUIREMENTS')
    },
  )

  it('hides the ACT actions from a logged-out user', () => {
    expect(getVisibleActions({ isLoggedIn: false, isACT: true })).not.toContain(
      'APPROVE_USER_ACCESS',
    )
  })

  it('names the open-data action by whether the entity is open data', () => {
    expect(
      getEntityActionStates(getInput({ isACT: true })).CHANGE_OPEN_DATA.text,
    ).toBe(ALLOW_ANONYMOUS_DOWNLOAD_TEXT)
    expect(
      getEntityActionStates(
        getInput({
          isACT: true,
          permissions: { ...FULL_PERMISSIONS, isEntityOpenData: true },
        }),
      ).CHANGE_OPEN_DATA.text,
    ).toBe(DISALLOW_ANONYMOUS_DOWNLOAD_TEXT)
  })

  it.each([
    RestrictionLevel.RESTRICTED_BY_TERMS_OF_USE,
    RestrictionLevel.CONTROLLED_BY_ACT,
    undefined,
  ])(
    'only offers conditions for use on open data, not restriction level %s',
    restrictionLevel => {
      expect(getVisibleActions({ restrictionLevel })).not.toContain(
        'ADD_CONDITIONS_FOR_USE',
      )
    },
  )

  it('needs certification, not just edit permission, to edit defining SQL; others may view it', () => {
    const states = getEntityActionStates(
      getInput({
        entityType: EntityType.materializedview,
        permissions: { ...FULL_PERMISSIONS, canCertifiedUserEdit: false },
      }),
    )
    expect(states.EDIT_DEFINING_SQL.visible).toBe(false)
    expect(states.VIEW_DEFINING_SQL.visible).toBe(true)
    expect(states.CHANGE_ENTITY_NAME.visible).toBe(true)
  })

  it('hides certified-user actions from an uncertified editor', () => {
    const visible = getVisibleActions({
      entityType: EntityType.folder,
      permissions: { ...FULL_PERMISSIONS, canCertifiedUserEdit: false },
    })
    expect(visible).not.toContain('UPLOAD_FILE')
    expect(visible).not.toContain('CREATE_FOLDER')
    expect(visible).not.toContain('CHANGE_STORAGE_LOCATION')
    expect(visible).toContain('CHANGE_ENTITY_NAME')
  })

  it('names actions after the entity’s type', () => {
    const states = getEntityActionStates(
      getInput({ entityType: EntityType.folder }),
    )
    expect(states.VIEW_SHARING_SETTINGS.text).toBe('Folder Sharing Settings')
    expect(states.CHANGE_ENTITY_NAME.text).toBe('Rename Folder')
    expect(states.MOVE_ENTITY.text).toBe('Move Folder')
    expect(states.DELETE_ENTITY.text).toBe('Delete Folder')
    expect(states.CREATE_LINK.text).toBe('Save Link to Folder')
    expect(states.CHANGE_STORAGE_LOCATION.text).toBe(
      'Change Folder Storage Location',
    )
    expect(states.CREATE_OR_UPDATE_DOI.text).toBe(CREATE_DOI_FOR + 'Folder')

    const fileStates = getEntityActionStates(
      getInput({ entityType: EntityType.recordset, hasDoi: true }),
    )
    expect(fileStates.EDIT_FILE_METADATA.text).toBe('Edit Record Set Metadata')
    expect(fileStates.EDIT_PROVENANCE.text).toBe('Edit Record Set Provenance')
    expect(fileStates.SUBMIT_TO_CHALLENGE.text).toBe(
      'Submit Record Set to Challenge',
    )
    expect(fileStates.CREATE_OR_UPDATE_DOI.text).toBe(
      UPDATE_DOI_FOR + 'Record Set',
    )
  })

  it.each(Object.entries(FRIENDLY_TYPE_NAMES) as [EntityType, string][])(
    'names a %s “%s”',
    (entityType, name) => {
      expect(getEntityTypeDisplayName(entityType)).toBe(name)
    },
  )

  it.each([
    [0x01, 'File View'],
    [0x02, 'Project View'],
    [0x03, 'View'],
    [undefined, 'View'],
  ])('names an entity view with mask %s a %s', (viewTypeMask, name) => {
    expect(
      getEntityActionStates(
        getInput({ entityType: EntityType.entityview, viewTypeMask }),
      ).UPLOAD_TABLE_DATA.text,
    ).toBe(`Upload Data to ${name}`)
  })

  it.each(ALL_ENTITY_TYPES)(
    'labels renaming a %s by whether it has a description to edit too',
    entityType => {
      const { text } = getEntityActionStates(
        getInput({ entityType }),
      ).CHANGE_ENTITY_NAME
      const isTable = TABLE_TYPES.has(entityType)
      expect(text).toBe(
        isTable
          ? EDIT_NAME_AND_DESCRIPTION
          : `Rename ${getEntityTypeDisplayName(entityType)}`,
      )
    },
  )

  it('calls a dataset’s new version a stable version, and other tables’ a snapshot', () => {
    expect(
      getEntityActionStates(getInput({ entityType: EntityType.dataset }))
        .CREATE_TABLE_VERSION.text,
    ).toBe(STABLE_VERSION)
    expect(
      getEntityActionStates(
        getInput({ entityType: EntityType.datasetcollection }),
      ).CREATE_TABLE_VERSION.text,
    ).toBe(SNAPSHOT)
    expect(
      getEntityActionStates(getInput({ entityType: EntityType.table }))
        .CREATE_TABLE_VERSION.text,
    ).toBe(SNAPSHOT)
  })

  it('offers to toggle full text search the way it is not', () => {
    expect(
      getEntityActionStates(getInput({ entityType: EntityType.table }))
        .TOGGLE_FULL_TEXT_SEARCH.text,
    ).toBe('Enable Full Text Search')
    expect(
      getEntityActionStates(
        getInput({ entityType: EntityType.table, isSearchEnabled: true }),
      ).TOGGLE_FULL_TEXT_SEARCH.text,
    ).toBe('Disable Full Text Search')
  })

  it('hides working copies unless the grid feature is enabled', () => {
    expect(
      getVisibleActions({
        entityType: EntityType.recordset,
        isGridEnabled: false,
      }),
    ).not.toContain('CREATE_NEW_GRID')
  })

  describe('challenge', () => {
    it.each([undefined, 'challenge'] as const)(
      'offers to create a challenge in the %s menu of a project without one',
      area => {
        const states = getEntityActionStates(
          getInput({ entityType: EntityType.project, area, challengeId: null }),
        )
        expect(states.CREATE_CHALLENGE.visible).toBe(true)
        expect(states.DELETE_CHALLENGE.visible).toBe(false)
      },
    )

    it('hides challenge actions until it is known whether the project has a challenge', () => {
      const states = getEntityActionStates(
        getInput({
          entityType: EntityType.project,
          area: 'challenge',
          challengeId: undefined,
        }),
      )
      expect(states.CREATE_CHALLENGE.visible).toBe(false)
      expect(states.DELETE_CHALLENGE.visible).toBe(false)
    })

    it('offers to delete a project’s challenge only in its Challenge menu', () => {
      const challengeTab = getEntityActionStates(
        getInput({
          entityType: EntityType.project,
          area: 'challenge',
          challengeId: '7',
        }),
      )
      expect(challengeTab.CREATE_CHALLENGE.visible).toBe(false)
      expect(challengeTab.DELETE_CHALLENGE.visible).toBe(true)

      const projectMenu = getEntityActionStates(
        getInput({ entityType: EntityType.project, challengeId: '7' }),
      )
      expect(projectMenu.CREATE_CHALLENGE.visible).toBe(false)
      expect(projectMenu.DELETE_CHALLENGE.visible).toBe(false)
    })

    it('hides challenge actions from users who can’t edit the project', () => {
      const states = getEntityActionStates(
        getInput({
          entityType: EntityType.project,
          area: 'challenge',
          challengeId: '7',
          permissions: { ...FULL_PERMISSIONS, canEdit: false },
        }),
      )
      expect(states.DELETE_CHALLENGE.visible).toBe(false)
    })
  })

  describe('download actions', () => {
    it.each([EntityType.file, EntityType.recordset])(
      'offers to open an external %s’s link instead of downloading it',
      entityType => {
        const visible = getVisibleActions({
          entityType,
          isExternalFileHandle: true,
        })
        expect(visible).toContain('OPEN_EXTERNAL_FILE')
        expect(visible).not.toContain('DOWNLOAD_FILE')
        expect(visible).not.toContain('ADD_TO_DOWNLOAD_CART')
        expect(visible).not.toContain('SHOW_PROGRAMMATIC_OPTIONS')
      },
    )

    it('disables downloading a file with an unmet access requirement', () => {
      expect(
        getEntityActionStates(getInput({ hasUnmetAccessRequirement: true }))
          .DOWNLOAD_FILE.disabled,
      ).toBe(true)
      expect(getEntityActionStates(getInput()).DOWNLOAD_FILE.disabled).toBe(
        false,
      )
    })

    it.each([{ fileCount: 0 }, {}])(
      'disables adding a folder without accessible files (%o) to the download list',
      downloadListStats => {
        const { ADD_TO_DOWNLOAD_CART } = getEntityActionStates(
          getInput({ entityType: EntityType.folder, downloadListStats }),
        )
        expect(ADD_TO_DOWNLOAD_CART.disabled).toBe(true)
        expect(ADD_TO_DOWNLOAD_CART.tooltipText).toBe(
          NO_ACCESSIBLE_FILES_IN_FOLDER,
        )
      },
    )

    it.each([
      { downloadListStats: undefined },
      { downloadListStats: { fileCount: 0 }, isLoggedIn: false },
      { downloadListStats: { fileCount: 0 }, hasChildren: false },
    ])(
      'enables adding a folder to the download list when its files were not counted (%o)',
      overrides => {
        const { ADD_TO_DOWNLOAD_CART } = getEntityActionStates(
          getInput({ entityType: EntityType.folder, ...overrides }),
        )
        expect(ADD_TO_DOWNLOAD_CART.disabled).toBe(false)
        expect(ADD_TO_DOWNLOAD_CART.tooltipText).toBeUndefined()
      },
    )
  })
})

describe('getDownloadMenuConfiguration', () => {
  it('enables a file’s download menu for users who may download it', () => {
    expect(getDownloadMenuConfiguration(getInput())).toEqual({
      visible: true,
      disabled: false,
      showFileAccessRequestNotice: false,
    })
  })

  it('asks a logged-out user to log in to download a file', () => {
    expect(
      getDownloadMenuConfiguration(
        getInput({ isLoggedIn: false, permissions: NO_PERMISSIONS }),
      ),
    ).toEqual({
      visible: true,
      disabled: true,
      tooltipText: LOG_IN_TO_DOWNLOAD_FILE,
      showFileAccessRequestNotice: false,
    })
  })

  it('enables the menu of a file with an unmet access requirement, which can join the download list', () => {
    expect(
      getDownloadMenuConfiguration(
        getInput({
          permissions: NO_PERMISSIONS,
          hasUnmetAccessRequirement: true,
        }),
      ),
    ).toEqual({
      visible: true,
      disabled: false,
      showFileAccessRequestNotice: true,
    })
  })

  it('explains each kind of action the user must take to download a file, once', () => {
    const { disabled, tooltipText } = getDownloadMenuConfiguration(
      getInput({
        permissions: NO_PERMISSIONS,
        actionsRequired: [
          {
            concreteType:
              'org.sagebionetworks.repo.model.download.RequestDownload',
            benefactorId: 1,
          },
          {
            concreteType:
              'org.sagebionetworks.repo.model.download.RequestDownload',
            benefactorId: 2,
          },
          {
            concreteType: 'org.sagebionetworks.repo.model.download.EnableTwoFa',
          },
        ] as EntityActionStatesInput['actionsRequired'],
      }),
    )
    expect(disabled).toBe(true)
    expect(tooltipText).toBe(
      [
        NO_PERMISSION_TO_DOWNLOAD,
        DOWNLOAD_ACTION_REQUIRED_GUIDANCE[
          'org.sagebionetworks.repo.model.download.RequestDownload'
        ],
        DOWNLOAD_ACTION_REQUIRED_GUIDANCE[
          'org.sagebionetworks.repo.model.download.EnableTwoFa'
        ],
      ].join('\n\n'),
    )
  })

  it('says the user has no permission until the actions they must take are known', () => {
    expect(
      getDownloadMenuConfiguration(getInput({ permissions: NO_PERMISSIONS }))
        .tooltipText,
    ).toBe(NO_PERMISSION_TO_DOWNLOAD)
  })

  it.each([
    { entityType: EntityType.folder, area: undefined },
    { entityType: EntityType.project, area: 'files' as const },
  ])('configures the download menu of a $entityType', container => {
    expect(
      getDownloadMenuConfiguration(
        getInput({ ...container, hasChildren: false }),
      ),
    ).toEqual({
      visible: true,
      disabled: true,
      tooltipText: NO_DOWNLOADABLE_ITEMS_IN_FOLDER,
    })
    expect(
      getDownloadMenuConfiguration(
        getInput({ ...container, isLoggedIn: false }),
      ),
    ).toEqual({
      visible: true,
      disabled: true,
      tooltipText: LOG_IN_TO_DOWNLOAD_FOLDER,
    })
    expect(getDownloadMenuConfiguration(getInput(container))).toEqual({
      visible: true,
      disabled: false,
    })
  })

  it.each(ALL_ENTITY_TYPES.filter(type => !FILES_TAB_DOWNLOAD_TYPES.has(type)))(
    'leaves the download menu of a %s enabled',
    entityType => {
      expect(
        getDownloadMenuConfiguration(
          getInput({
            entityType,
            permissions: NO_PERMISSIONS,
            isLoggedIn: false,
            hasChildren: false,
          }),
        ),
      ).toEqual({ visible: true, disabled: false })
    },
  )
})

describe('getStaleVersionErrorMessage', () => {
  const current = { isCurrentVersion: true, isLatestVersion: true }
  const old = { isCurrentVersion: false, isLatestVersion: false }

  it.each(ALL_ENTITY_TYPES)(
    'lets every action go ahead on the current version of a %s',
    entityType => {
      for (const action of Object.keys(
        getEntityActionStates(getInput({ entityType })),
      )) {
        expect(
          getStaleVersionErrorMessage(action as EntityActionStateName, {
            entityType,
            ...current,
          }),
        ).toBeUndefined()
      }
    },
  )

  it('refuses to rename an older version', () => {
    expect(
      getStaleVersionErrorMessage('CHANGE_ENTITY_NAME', {
        entityType: EntityType.dataset,
        ...old,
      }),
    ).toBe(RENAME_DRAFT_DATASET_ONLY_ERROR)
    expect(
      getStaleVersionErrorMessage('CHANGE_ENTITY_NAME', {
        entityType: EntityType.table,
        ...old,
      }),
    ).toBe('Can only change the name of the most recent table version.')
    expect(
      getStaleVersionErrorMessage('CHANGE_ENTITY_NAME', {
        entityType: EntityType.folder,
        isCurrentVersion: false,
        isLatestVersion: undefined,
      }),
    ).toBeUndefined()
  })

  it.each([
    ['EDIT_FILE_METADATA', EDIT_FILE_METADATA_CURRENT_VERSION_ONLY_ERROR],
    ['EDIT_PROVENANCE', EDIT_PROVENANCE_CURRENT_VERSION_ONLY_ERROR],
    ['CREATE_TABLE_VERSION', CREATE_TABLE_VERSION_CURRENT_VERSION_ONLY_ERROR],
    ['UPLOAD_TABLE_DATA', UPLOAD_TABLE_DATA_CURRENT_VERSION_ONLY_ERROR],
  ] as const)('refuses to %s on an older version', (action, message) => {
    expect(
      getStaleVersionErrorMessage(action, {
        entityType: EntityType.file,
        ...old,
      }),
    ).toBe(message)
  })
})

describe('ADD_EVALUATION_QUEUE', () => {
  it.each([undefined, ...ENTITY_AREAS])(
    'is shown in a project’s %s menu only for the Challenge area, to editors',
    area => {
      const visible = (canEdit: boolean) =>
        getEntityActionStates(
          getInput({
            entityType: EntityType.project,
            area,
            permissions: { ...FULL_PERMISSIONS, canEdit },
          }),
        ).ADD_EVALUATION_QUEUE.visible
      expect(visible(true)).toBe(area === 'challenge')
      expect(visible(false)).toBe(false)
    },
  )
})

/** The actions each permission flag is needed for; losing the flag hides exactly these, where they were shown */
const PERMISSION_GATED: Record<
  keyof EntityActionStatesInput['permissions'],
  EntityActionStateName[]
> = {
  canView: ['SHOW_PROJECT_STATS'],
  canEdit: [
    'CHANGE_ENTITY_NAME',
    'EDIT_PROJECT_METADATA',
    'EDIT_FILE_METADATA',
    'CREATE_OR_UPDATE_DOI',
    'CREATE_CHALLENGE',
    'DELETE_CHALLENGE',
    'ADD_EVALUATION_QUEUE',
    'CREATE_TABLE_VERSION',
    'CREATE_NEW_GRID',
    'ADD_DOCKER_COMMIT',
  ],
  canCertifiedUserEdit: [
    'CHANGE_STORAGE_LOCATION',
    'UPLOAD_NEW_FILE',
    'UPLOAD_FILE',
    'CREATE_FOLDER',
    'EDIT_PROVENANCE',
    'EDIT_DEFINING_SQL',
    'TOGGLE_FULL_TEXT_SEARCH',
    'UPLOAD_TABLE_DATA',
    'EDIT_TABLE_DATA',
    'EDIT_ENTITYREF_COLLECTION_ITEMS',
    'UPLOAD_TABLE',
    'ADD_TABLE',
    'ADD_DATASET',
    'ADD_DATASET_COLLECTION',
    'CREATE_EXTERNAL_DOCKER_REPO',
  ],
  canDelete: ['DELETE_ENTITY'],
  canMove: ['MOVE_ENTITY'],
  canChangePermissions: ['ADD_CONDITIONS_FOR_USE'],
  canDownload: [],
  isEntityOpenData: [],
}

const MENUS: [EntityType, EntityArea | undefined][] = [
  ...ALL_ENTITY_TYPES.map(type => [type, undefined] as [EntityType, undefined]),
  ...ENTITY_AREAS.map(
    area => [EntityType.project, area] as [EntityType, EntityArea],
  ),
]

describe('permission flags', () => {
  describe.each(MENUS)('the %s menu (area %s)', (entityType, area) => {
    it.each(Object.keys(PERMISSION_GATED) as (keyof typeof PERMISSION_GATED)[])(
      'without %s hides exactly the actions that need it',
      flag => {
        // With and without a challenge, so both challenge actions are tried
        for (const challengeId of [null, '7']) {
          const shown = getVisibleActions({ entityType, area, challengeId })
          const without = getVisibleActions({
            entityType,
            area,
            challengeId,
            permissions: { ...FULL_PERMISSIONS, [flag]: false },
          })
          const hidden = shown.filter(action => !without.includes(action))
          expect(hidden).toEqual(
            shown.filter(action => PERMISSION_GATED[flag].includes(action)),
          )
        }
      },
    )
  })

  it('gates each listed action in some menu', () => {
    const everShown = new Set(
      MENUS.flatMap(([entityType, area]) => [
        ...getVisibleActions({ entityType, area, challengeId: null }),
        ...getVisibleActions({ entityType, area, challengeId: '7' }),
      ]),
    )
    for (const action of Object.values(PERMISSION_GATED).flat()) {
      expect(everShown).toContain(action)
    }
  })
})

const PERMISSIONS: EntityBundle['permissions'] = {
  ...FULL_PERMISSIONS,
  canAddChild: true,
  canCertifiedUserAddChild: true,
  isCertifiedUser: true,
  canChangeSettings: true,
  canUpload: true,
  canEnableInheritance: true,
  ownerPrincipalId: 1,
  canPublicRead: true,
  canModerate: true,
  isCertificationRequired: true,
  isUserDataContributor: false,
}

const EXTERNAL_FILE_HANDLE = {
  id: '11',
  concreteType: 'org.sagebionetworks.repo.model.file.ExternalFileHandle',
} as FileHandle

function getBundle(overrides: Partial<EntityBundle> = {}): EntityBundle {
  return {
    entity: {
      id: 'syn1',
      concreteType: 'org.sagebionetworks.repo.model.FileEntity',
      dataFileHandleId: '11',
    },
    entityType: EntityType.file,
    permissions: PERMISSIONS,
    fileHandles: [EXTERNAL_FILE_HANDLE],
    hasChildren: false,
    ...overrides,
  } as EntityBundle
}

function getFacts(
  overrides: Partial<EntityActionStatesFacts> = {},
): EntityActionStatesFacts {
  return {
    bundle: getBundle(),
    area: undefined,
    isCurrentVersion: true,
    isLoggedIn: true,
    userBundle: { isACTMember: false },
    isUserBundleError: false,
    challenge: undefined,
    challengeError: undefined,
    restrictionInformation: undefined,
    dataFileHandle: undefined,
    downloadListStats: undefined,
    actionsRequired: undefined,
    isGridEnabled: false,
    ...overrides,
  }
}

describe('getEntityActionStatesInput', () => {
  it('is undefined until the bundle loads', () => {
    expect(
      getEntityActionStatesInput(getFacts({ bundle: undefined })),
    ).toBeUndefined()
  })

  it.each([
    ['an anonymous user', { isLoggedIn: false, userBundle: undefined }, false],
    [
      'a signed-in user whose bundle is loading',
      { userBundle: undefined },
      undefined,
    ],
    [
      'a signed-in user whose bundle failed to load',
      { userBundle: undefined, isUserBundleError: true },
      false,
    ],
    ['an ACT member', { userBundle: { isACTMember: true } }, true],
    ['a user outside the ACT', { userBundle: { isACTMember: false } }, false],
  ] as const)('knows whether %s is in the ACT', (_label, facts, isACT) => {
    expect(getEntityActionStatesInput(getFacts(facts))?.isACT).toBe(isACT)
  })

  it.each([
    ['found', { challenge: { id: '7' } }, '7'],
    ['missing (404)', { challengeError: { status: 404 } }, null],
    ['failing otherwise', { challengeError: { status: 403 } }, undefined],
    ['still loading', {}, undefined],
  ] as const)(
    'reads the challenge ID when the challenge is %s',
    (_label, facts, challengeId) => {
      expect(getEntityActionStatesInput(getFacts(facts))?.challengeId).toBe(
        challengeId,
      )
    },
  )

  it('reads the DOI, full text search, external file and children from the bundle', () => {
    const table = getBundle({
      entity: {
        id: 'syn2',
        concreteType: 'org.sagebionetworks.repo.model.table.TableEntity',
        isSearchEnabled: true,
      } as Partial<TableEntity> as EntityBundle['entity'],
      entityType: EntityType.table,
      doiAssociation: { objectId: 'syn2' } as EntityBundle['doiAssociation'],
      hasChildren: true,
    })
    expect(
      getEntityActionStatesInput(getFacts({ bundle: table })),
    ).toMatchObject({
      entityType: EntityType.table,
      hasDoi: true,
      isSearchEnabled: true,
      isExternalFileHandle: false,
      hasChildren: true,
    })

    const file = getFacts({ dataFileHandle: EXTERNAL_FILE_HANDLE })
    expect(getEntityActionStatesInput(file)).toMatchObject({
      hasDoi: false,
      isSearchEnabled: false,
      isExternalFileHandle: true,
      hasChildren: false,
    })
  })

  it('reads the restriction level and unmet requirement, unknown until the information loads', () => {
    expect(getEntityActionStatesInput(getFacts())).toMatchObject({
      restrictionLevel: undefined,
      hasUnmetAccessRequirement: false,
    })
    const restrictionInformation = {
      restrictionLevel: RestrictionLevel.CONTROLLED_BY_ACT,
      hasUnmetAccessRequirement: true,
    } as RestrictionInformationResponse
    expect(
      getEntityActionStatesInput(getFacts({ restrictionInformation })),
    ).toMatchObject({
      restrictionLevel: RestrictionLevel.CONTROLLED_BY_ACT,
      hasUnmetAccessRequirement: true,
    })
  })

  it('reads a view’s type mask', () => {
    const view = getBundle({
      entity: {
        id: 'syn3',
        concreteType: 'org.sagebionetworks.repo.model.table.EntityView',
        viewTypeMask: 0x02,
      } as Partial<EntityView> as EntityBundle['entity'],
      entityType: EntityType.entityview,
    })
    expect(
      getEntityActionStatesInput(getFacts({ bundle: view }))?.viewTypeMask,
    ).toBe(0x02)
  })
})

describe('getDataFileHandle', () => {
  it('finds a file’s data file handle, and none for other entities', () => {
    expect(getDataFileHandle(getBundle())).toBe(EXTERNAL_FILE_HANDLE)
    expect(
      getDataFileHandle(
        getBundle({
          entity: {
            id: 'syn4',
            concreteType: 'org.sagebionetworks.repo.model.Folder',
          } as EntityBundle['entity'],
          entityType: EntityType.folder,
        }),
      ),
    ).toBeUndefined()
    expect(getDataFileHandle(undefined)).toBeUndefined()
  })
})

describe('isEntityWikiShown', () => {
  it('shows a project’s wiki actions only in its Wiki area', () => {
    for (const area of [undefined, ...ENTITY_AREAS]) {
      expect(isEntityWikiShown(EntityType.project, area)).toBe(area === 'wiki')
    }
  })

  it('never shows a link’s own wiki actions', () => {
    expect(isEntityWikiShown(EntityType.link, undefined)).toBe(false)
  })

  it.each(
    ALL_ENTITY_TYPES.filter(
      type => type !== EntityType.project && type !== EntityType.link,
    ),
  )('shows the wiki actions of a %s', entityType => {
    expect(isEntityWikiShown(entityType, undefined)).toBe(true)
  })
})

describe('getUploadActionName', () => {
  const UPLOAD_ACTIONS: ReadonlySet<EntityActionStateName> = new Set([
    'UPLOAD_NEW_FILE',
    'UPLOAD_FILE',
  ])
  const TABS = ALL_ENTITY_TYPES.flatMap(entityType =>
    [undefined, ...ENTITY_AREAS].map(
      area => [entityType, area] as [EntityType, EntityArea | undefined],
    ),
  )

  it.each(TABS)(
    'names the upload action the menu shows for a %s (area %s)',
    (entityType, area) => {
      for (const canCertifiedUserEdit of [true, false]) {
        const shownUploadActions = getVisibleActions({
          entityType,
          area,
          permissions: { ...FULL_PERMISSIONS, canCertifiedUserEdit },
        }).filter(action => UPLOAD_ACTIONS.has(action))
        const uploadActionName = getUploadActionName(
          entityType,
          area,
          canCertifiedUserEdit,
        )

        expect(shownUploadActions).toEqual(
          uploadActionName ? [uploadActionName] : [],
        )
      }
    },
  )

  it("uploads a new version of a file, or files into a folder or a project's Files tab", () => {
    expect(getUploadActionName(EntityType.file, 'files', true)).toBe(
      'UPLOAD_NEW_FILE',
    )
    expect(getUploadActionName(EntityType.folder, 'files', true)).toBe(
      'UPLOAD_FILE',
    )
    expect(getUploadActionName(EntityType.project, 'files', true)).toBe(
      'UPLOAD_FILE',
    )
    expect(
      getUploadActionName(EntityType.project, 'tables', true),
    ).toBeUndefined()
    expect(getUploadActionName(EntityType.file, 'files', false)).toBeUndefined()
  })
})
