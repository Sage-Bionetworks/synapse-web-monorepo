import type {
  ActionViewProps,
  EntityActionMenuLayout,
} from '@/components/entity/page/action_menu/EntityActionMenu'
import { entityTypeToFriendlyName } from '@/utils/functions/EntityTypeUtils'
import { SxProps, Theme } from '@mui/material'
import { SystemStyleObject } from '@mui/system'
import { EntityType } from '@sage-bionetworks/synapse-client'
import type { EntityArea } from '@/utils/places/SynapsePlaceToken'
import type { EntityActionName } from './entityActionNames'

// The leading space matches SynapseWebClient, which renders this text as-is
export const TOOLS_MENU_TEXT = ' Tools'
export const WIKI_TOOLS_MENU_TEXT = 'Tools'
export const NEW_MENU_TEXT = 'New...'
export const DOCKER_TOOLS_MENU_TEXT = 'Docker Repository Tools'

const ICON_COLOR = '#1C1B1F'

const entityMenuButtonSx: SystemStyleObject<Theme> = {
  borderColor: 'greyV2.400',
  color: 'greyV2.800',
  backgroundColor: 'rgba(255, 255, 255, 0.6)',
}
const entityMenuEndIconSx: SxProps = { color: ICON_COLOR }
const deleteTextSx: SxProps = { color: 'error.main', fontWeight: 700 }
const downloadMenuTextSx: SxProps = {
  color: 'greyV2.900',
  fontSize: '14px',
  fontWeight: 540,
  lineHeight: '20px',
  letterSpacing: '-0.07px',
}

type EntityActionViewProps = ActionViewProps & { action: EntityActionName }

function view(
  action: EntityActionName,
  props: Omit<ActionViewProps, 'action'> = {},
): EntityActionViewProps {
  return { action, ...props }
}

function outlined(action: EntityActionName): EntityActionViewProps {
  return view(action, { variant: 'outlined' })
}

const shareButton = (): EntityActionViewProps =>
  view('SHARE_THIS_PAGE', {
    icon: 'share',
    variant: 'text',
    iconSx: { color: ICON_COLOR },
  })
const deleteEntity = (): EntityActionViewProps =>
  view('DELETE_ENTITY', { textSx: deleteTextSx })
const downloadItem = (
  action: EntityActionName,
  icon?: ActionViewProps['icon'],
): EntityActionViewProps => view(action, { icon, textSx: downloadMenuTextSx })

const wikiGroup = () => [view('VIEW_WIKI_SOURCE'), view('EDIT_WIKI_PAGE')]
const doiAndLinkGroup = () => [
  view('CREATE_OR_UPDATE_DOI'),
  view('CREATE_LINK'),
]
const moveRenameDeleteGroup = () => [
  view('MOVE_ENTITY'),
  view('CHANGE_ENTITY_NAME'),
  deleteEntity(),
]
const trailingGroups = (): EntityActionViewProps[][] => [
  [view('REPORT_VIOLATION', { icon: 'flag', iconSx: { color: 'error.main' } })],
  [
    view('APPROVE_USER_ACCESS'),
    view('CHANGE_OPEN_DATA'),
    view('MANAGE_ACCESS_REQUIREMENTS'),
  ],
]
const containerDownloadGroups = () => [
  [
    downloadItem('ADD_TO_DOWNLOAD_CART'),
    downloadItem('SHOW_PROGRAMMATIC_OPTIONS'),
  ],
]

function baseLayout(): EntityActionMenuLayout {
  return {
    buttonActions: [],
    downloadMenuActions: [],
    primaryMenuActions: [],
    primaryMenuText: '',
    primaryMenuEndIcon: 'verticalEllipsis',
    primaryMenuEndIconSx: entityMenuEndIconSx,
    menuButtonSx: entityMenuButtonSx,
  }
}

function getAreaLayout(area: EntityArea): EntityActionMenuLayout {
  const layout = baseLayout()
  switch (area) {
    case 'wiki':
      return {
        ...layout,
        primaryMenuText: WIKI_TOOLS_MENU_TEXT,
        buttonActions: [
          outlined('EDIT_WIKI_PAGE'),
          outlined('VIEW_WIKI_SOURCE'),
        ],
        primaryMenuActions: [
          [view('ADD_WIKI_SUBPAGE'), view('REORDER_WIKI_SUBPAGES')],
          [view('DELETE_WIKI_PAGE', { textSx: deleteTextSx })],
        ],
      }
    case 'files':
      return {
        ...layout,
        buttonActions: [outlined('UPLOAD_FILE'), outlined('CREATE_FOLDER')],
        downloadMenuVariant: 'contained',
        downloadMenuActions: containerDownloadGroups(),
      }
    case 'datasets':
      return {
        ...layout,
        primaryMenuText: NEW_MENU_TEXT,
        primaryMenuEndIcon: 'expandMore',
        primaryMenuEndIconSx: undefined,
        primaryMenuVariant: 'contained',
        primaryMenuActions: [
          [view('ADD_DATASET'), view('ADD_DATASET_COLLECTION')],
        ],
      }
    case 'tables':
      return {
        ...layout,
        primaryMenuText: NEW_MENU_TEXT,
        primaryMenuEndIcon: 'expandMore',
        primaryMenuVariant: 'contained',
        buttonActions: [outlined('UPLOAD_TABLE')],
        primaryMenuActions: [[view('ADD_TABLE')]],
      }
    case 'challenge':
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        primaryMenuActions: [
          [view('ADD_EVALUATION_QUEUE'), view('DELETE_CHALLENGE')],
        ],
      }
    case 'discussion':
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        primaryMenuActions: [[view('SHOW_DELETED_THREADS')]],
      }
    case 'docker':
      return {
        ...layout,
        primaryMenuText: DOCKER_TOOLS_MENU_TEXT,
        primaryMenuVariant: 'contained',
        primaryMenuActions: [[view('CREATE_EXTERNAL_DOCKER_REPO')]],
      }
    // The Metadata tab's menu has no actions
    case 'metadata':
      return layout
  }
}

function getEntityTypeLayout(entityType: EntityType): EntityActionMenuLayout {
  const layout = baseLayout()
  switch (entityType) {
    case EntityType.project:
      return {
        ...layout,
        primaryMenuText: entityTypeToFriendlyName(entityType) + TOOLS_MENU_TEXT,
        primaryMenuEndIcon: 'expandMore',
        primaryMenuEndIconSx: undefined,
        menuButtonSx: undefined,
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('EDIT_PROJECT_METADATA'),
            view('SHOW_ANNOTATIONS'),
            view('SHOW_PROJECT_STATS'),
            view('CHANGE_STORAGE_LOCATION'),
            view('CREATE_CHALLENGE'),
          ],
          [...doiAndLinkGroup(), view('SHARE_THIS_PAGE')],
          [deleteEntity()],
          ...trailingGroups(),
        ],
      }
    case EntityType.folder:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        downloadMenuVariant: 'contained',
        buttonActions: [
          shareButton(),
          outlined('CREATE_FOLDER'),
          outlined('UPLOAD_FILE'),
          outlined('SHOW_ANNOTATIONS'),
        ],
        downloadMenuActions: containerDownloadGroups(),
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('ADD_CONDITIONS_FOR_USE'),
            view('CHANGE_ENTITY_NAME'),
            view('EDIT_PROVENANCE'),
            view('CHANGE_STORAGE_LOCATION'),
          ],
          wikiGroup(),
          doiAndLinkGroup(),
          moveRenameDeleteGroup(),
          ...trailingGroups(),
        ],
      }
    case EntityType.file:
    case EntityType.recordset:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        downloadMenuVariant: 'contained',
        buttonActions: [
          shareButton(),
          outlined('UPLOAD_NEW_FILE'),
          outlined('SHOW_ANNOTATIONS'),
          outlined('CREATE_NEW_GRID'),
        ],
        downloadMenuActions: [
          [
            downloadItem('DOWNLOAD_FILE'),
            downloadItem('OPEN_EXTERNAL_FILE', 'openInNewWindow'),
            downloadItem('ADD_TO_DOWNLOAD_CART'),
            downloadItem('SHOW_PROGRAMMATIC_OPTIONS'),
          ],
        ],
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('ADD_CONDITIONS_FOR_USE'),
            view('SHOW_VERSION_HISTORY'),
            view('EDIT_FILE_METADATA'),
            view('EDIT_PROVENANCE'),
            view('SUBMIT_TO_CHALLENGE'),
          ],
          wikiGroup(),
          doiAndLinkGroup(),
          [view('MOVE_ENTITY'), deleteEntity()],
          ...trailingGroups(),
        ],
      }
    // Download actions for tables and views are in the query wrapper's own controls, not this menu
    case EntityType.table:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        buttonActions: tableButtons(),
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('ADD_CONDITIONS_FOR_USE'),
            view('EDIT_PROVENANCE'),
            view('UPLOAD_TABLE_DATA'),
            view('TOGGLE_FULL_TEXT_SEARCH'),
          ],
          [view('CREATE_TABLE_VERSION'), view('SHOW_VERSION_HISTORY')],
          wikiGroup(),
          doiAndLinkGroup(),
          moveRenameDeleteGroup(),
          ...trailingGroups(),
        ],
      }
    case EntityType.entityview:
    case EntityType.submissionview:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        buttonActions: tableButtons(),
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('EDIT_PROVENANCE'),
            view('UPLOAD_TABLE_DATA'),
            view('TOGGLE_FULL_TEXT_SEARCH'),
          ],
          [
            view('CREATE_TABLE_VERSION'),
            view('SHOW_VERSION_HISTORY'),
            view('SHOW_VIEW_SCOPE'),
          ],
          wikiGroup(),
          doiAndLinkGroup(),
          moveRenameDeleteGroup(),
          ...trailingGroups(),
        ],
      }
    case EntityType.dockerrepo:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        buttonActions: [shareButton(), outlined('SHOW_ANNOTATIONS')],
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('ADD_CONDITIONS_FOR_USE'),
            view('EDIT_PROVENANCE'),
            view('SUBMIT_TO_CHALLENGE'),
            view('ADD_DOCKER_COMMIT'),
          ],
          wikiGroup(),
          doiAndLinkGroup(),
          [deleteEntity()],
          ...trailingGroups(),
        ],
      }
    case EntityType.dataset:
    case EntityType.datasetcollection:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        buttonActions: [
          shareButton(),
          outlined('EDIT_ENTITYREF_COLLECTION_ITEMS'),
          outlined('CREATE_TABLE_VERSION'),
          outlined('SHOW_ANNOTATIONS'),
          outlined('SHOW_TABLE_SCHEMA'),
        ],
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('SHOW_VERSION_HISTORY'),
            view('EDIT_PROVENANCE'),
            view('TOGGLE_FULL_TEXT_SEARCH'),
          ],
          wikiGroup(),
          doiAndLinkGroup(),
          moveRenameDeleteGroup(),
          ...trailingGroups(),
        ],
      }
    case EntityType.materializedview:
    case EntityType.virtualtable:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        buttonActions: [
          shareButton(),
          outlined('EDIT_DEFINING_SQL'),
          outlined('VIEW_DEFINING_SQL'),
          outlined('SHOW_ANNOTATIONS'),
          outlined('SHOW_TABLE_SCHEMA'),
        ],
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('ADD_CONDITIONS_FOR_USE'),
            view('EDIT_PROVENANCE'),
            view('TOGGLE_FULL_TEXT_SEARCH'),
          ],
          wikiGroup(),
          doiAndLinkGroup(),
          moveRenameDeleteGroup(),
          ...trailingGroups(),
        ],
      }
    case EntityType.searchindex:
      return {
        ...layout,
        primaryMenuText: TOOLS_MENU_TEXT,
        buttonActions: [
          shareButton(),
          outlined('EDIT_DEFINING_SQL'),
          outlined('VIEW_DEFINING_SQL'),
          outlined('SHOW_ANNOTATIONS'),
        ],
        primaryMenuActions: [
          [
            view('VIEW_SHARING_SETTINGS'),
            view('ADD_CONDITIONS_FOR_USE'),
            view('EDIT_PROVENANCE'),
          ],
          doiAndLinkGroup(),
          moveRenameDeleteGroup(),
          ...trailingGroups(),
        ],
      }
    // Links have no entity page, so they have no actions
    case EntityType.link:
      return layout
  }
}

function tableButtons(): EntityActionViewProps[] {
  return [
    shareButton(),
    outlined('EDIT_TABLE_DATA'),
    outlined('SHOW_ANNOTATIONS'),
    outlined('SHOW_TABLE_SCHEMA'),
    outlined('CREATE_NEW_GRID'),
  ]
}

/**
 * The menu layout for an entity's page. A project shown in one of its areas (Wiki, Files, …) uses
 * that area's layout; any other entity, or a project's own menu, uses its entity type's layout.
 * Each call returns a new layout object.
 */
export function getEntityActionMenuLayout(
  entityType: EntityType,
  area?: EntityArea,
): EntityActionMenuLayout {
  if (entityType === EntityType.project && area != null) {
    return getAreaLayout(area)
  }
  return getEntityTypeLayout(entityType)
}
