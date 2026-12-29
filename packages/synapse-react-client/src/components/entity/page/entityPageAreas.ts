import { BreadcrumbItem } from '@/components/Breadcrumbs/Breadcrumbs'
import { DEFAULT_ENTITY_TREE_TYPES } from '@/components/EntityTreeTable/entityTreeTypes'
import {
  convertToEntityType,
  isEntityRefCollectionViewType,
  isTableType,
} from '@/utils/functions/EntityTypeUtils'
import {
  ENTITY_AREAS,
  EntityArea,
  getSynapsePlacePath,
} from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityHeader } from '@sage-bionetworks/synapse-types'

/** An element of an entity's path, as `EntityBundle.path.path` holds it. */
export type EntityPathHeader = Pick<EntityHeader, 'id' | 'name' | 'type'>

/** The title of each tab, also used in the page title. */
export const ENTITY_AREA_TITLES: Record<EntityArea, string> = {
  wiki: 'Wiki',
  files: 'Files',
  datasets: 'Datasets',
  tables: 'Tables',
  challenge: 'Challenge',
  discussion: 'Discussion',
  docker: 'Docker',
  metadata: 'Tasks and Actions',
}

/** What each tab shows and how it names the entities it shows. */
export type EntityAreaFacts = {
  /**
   * Set for a tab that lists the project's children and shows one of them: a non-editor sees the tab only when the
   * project has a child of these types.
   */
  childTypes?: readonly EntityType[]
  /** The types the tab's list shows, when they differ from `childTypes`. */
  listTypes?: readonly EntityType[]
  /** A non-project entity shown in the tab names the tab in its path, where the tab can keep its query. */
  namesAreaInEntityPath: boolean
  /** In the breadcrumbs of an entity shown in the tab, the project crumb reads as the tab and links to it. */
  renamesProjectCrumb: boolean
}

/** The tab that shows an entity that is not a project. */
export function getEntityArea(entityType: EntityType): EntityArea {
  if (isEntityRefCollectionViewType(entityType)) {
    return 'datasets'
  }
  if (isTableType(entityType) || entityType === EntityType.searchindex) {
    return 'tables'
  }
  if (entityType === EntityType.dockerrepo) {
    return 'docker'
  }
  return 'files'
}

function getTypesShownIn(area: EntityArea): readonly EntityType[] {
  return Object.values(EntityType).filter(
    type => type !== EntityType.project && getEntityArea(type) === area,
  )
}

/** The facts of every tab, in one table so that a new area must state each of them. */
export const ENTITY_AREA_FACTS = {
  wiki: { namesAreaInEntityPath: true, renamesProjectCrumb: false },
  files: {
    // Only files and folders show the tab to a non-editor, though its list also shows links and record sets
    childTypes: [EntityType.file, EntityType.folder],
    listTypes: DEFAULT_ENTITY_TREE_TYPES,
    namesAreaInEntityPath: false,
    renamesProjectCrumb: true,
  },
  datasets: {
    childTypes: getTypesShownIn('datasets'),
    namesAreaInEntityPath: true,
    renamesProjectCrumb: true,
  },
  tables: {
    childTypes: getTypesShownIn('tables'),
    namesAreaInEntityPath: true,
    renamesProjectCrumb: true,
  },
  challenge: { namesAreaInEntityPath: true, renamesProjectCrumb: false },
  discussion: { namesAreaInEntityPath: true, renamesProjectCrumb: false },
  docker: {
    childTypes: getTypesShownIn('docker'),
    namesAreaInEntityPath: false,
    renamesProjectCrumb: false,
  },
  metadata: { namesAreaInEntityPath: true, renamesProjectCrumb: false },
} as const satisfies Record<EntityArea, EntityAreaFacts>

/** The tabs that list the project's children of their types and show one of them. */
export type ProjectListArea = {
  [A in EntityArea]: (typeof ENTITY_AREA_FACTS)[A] extends {
    childTypes: readonly EntityType[]
  }
    ? A
    : never
}[EntityArea]

export function isProjectListArea(area: EntityArea): area is ProjectListArea {
  return 'childTypes' in ENTITY_AREA_FACTS[area]
}

/** The tabs that query a table, view or dataset */
export type TableArea = Extract<EntityArea, 'tables' | 'datasets'>

export function isTableArea(area: EntityArea): area is TableArea {
  return area === 'tables' || area === 'datasets'
}

/** The child types a project-level list tab shows. */
export function getProjectListTypes(
  area: ProjectListArea,
): readonly EntityType[] {
  const facts: EntityAreaFacts = ENTITY_AREA_FACTS[area]
  return facts.listTypes ?? ENTITY_AREA_FACTS[area].childTypes
}

/** The path of a child that a project-level list tab shows. */
export function getProjectListChildPath(
  entityId: string,
  area: ProjectListArea,
): string {
  return getSynapsePlacePath({
    entityId,
    area: ENTITY_AREA_FACTS[area].namesAreaInEntityPath ? area : undefined,
  })
}

/** The checks that decide which tabs of a project a user sees. */
export type EntityAreaVisibilityInput = {
  canEdit: boolean
  isSignedIn: boolean
  targetEntityType: EntityType
  hasRootWiki: boolean
  areasWithChildren: ReadonlySet<ProjectListArea>
  isChallengeManager: boolean
  hasCurationTasks: boolean
}

/** Whether the Files tab shows for this target whatever the project holds, since it is where the target is shown (SWC-7233). */
export function isFilesAreaTarget(entityType: EntityType): boolean {
  return entityType === EntityType.file || entityType === EntityType.folder
}

function isEntityAreaVisible(
  area: EntityArea,
  input: EntityAreaVisibilityInput,
): boolean {
  switch (area) {
    case 'wiki':
      return input.canEdit || input.hasRootWiki
    case 'files':
      return (
        input.canEdit ||
        isFilesAreaTarget(input.targetEntityType) ||
        input.areasWithChildren.has(area)
      )
    case 'datasets':
    case 'tables':
    case 'docker':
      return input.canEdit || input.areasWithChildren.has(area)
    case 'challenge':
      return input.isChallengeManager
    case 'discussion':
      return true
    case 'metadata':
      return input.isSignedIn && input.hasCurationTasks
  }
}

/**
 * The tabs of a project a user sees, in tab order. Discussion is always shown. Editors see every list tab; other users
 * see one only when the project has a child of its types. Challenge shows to challenge managers, and Tasks and Actions
 * to signed-in users when the project has curation tasks.
 */
export function getVisibleEntityAreas(
  input: EntityAreaVisibilityInput,
): ReadonlySet<EntityArea> {
  return new Set(ENTITY_AREAS.filter(area => isEntityAreaVisible(area, input)))
}

/** The areas that decide a project's default tab: those ahead of the always-visible Discussion tab. */
export const AREAS_DECIDING_DEFAULT_PROJECT_AREA = [
  'wiki',
  'files',
  'datasets',
  'tables',
] as const satisfies readonly EntityArea[]

// The tab a project page opens on when its place names none.
const DEFAULT_PROJECT_AREA_ORDER: readonly EntityArea[] = [
  ...AREAS_DECIDING_DEFAULT_PROJECT_AREA,
  'discussion',
  'challenge',
  'docker',
]

// SWC-5808: the tab to show instead of a hidden one. Discussion is always visible, so it is the last resort.
const FALLBACK_AREA_ORDER: readonly EntityArea[] = [
  'wiki',
  'files',
  'datasets',
  'tables',
  'challenge',
  'docker',
  'metadata',
  'discussion',
]

/** The tab a project page opens on when no tab is named: the first visible of its usual tabs, otherwise the wiki. */
export function getDefaultProjectArea(
  visible: ReadonlySet<EntityArea>,
): EntityArea {
  return DEFAULT_PROJECT_AREA_ORDER.find(area => visible.has(area)) ?? 'wiki'
}

/** The tab to show when the selected one is hidden (SWC-5808). */
export function getFallbackArea(visible: ReadonlySet<EntityArea>): EntityArea {
  return FALLBACK_AREA_ORDER.find(area => visible.has(area)) ?? 'discussion'
}

/** Which tabs a user sees, and which of the checks deciding it are still running. */
export type EntityAreaVisibility = {
  visibleAreas: ReadonlySet<EntityArea>
  /** True until every visibility check has settled; `visibleAreas` is incomplete until then. */
  isLoading: boolean
  /** True until the checks that can decide the project's default tab have settled. */
  isDefaultAreaLoading: boolean
}

export type EntityPageAreaResolution =
  | { status: 'loading' }
  | { status: 'redirect'; path: string }
  | { status: 'ready'; area: EntityArea }

/**
 * The tab a project's page shows. A place naming no tab redirects to the default tab once it is known; a place naming
 * a tab the user can't see redirects to the first one they can once every check has settled (SWC-5808).
 */
export function resolveEntityPageArea(input: {
  projectId: string
  area?: EntityArea
  tabs: EntityAreaVisibility
}): EntityPageAreaResolution {
  const { projectId, area, tabs } = input
  if (area === undefined) {
    if (tabs.isDefaultAreaLoading) {
      return { status: 'loading' }
    }
    return {
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: projectId,
        area: getDefaultProjectArea(tabs.visibleAreas),
      }),
    }
  }
  if (!tabs.isLoading && !tabs.visibleAreas.has(area)) {
    return {
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: projectId,
        area: getFallbackArea(tabs.visibleAreas),
      }),
    }
  }
  return { status: 'ready', area }
}

/** The path each tab of a project last showed, so returning to a tab returns to where the user left it. */
export type EntityAreaPaths = {
  projectId: string
  paths: Partial<Record<EntityArea, string>>
}

export const EMPTY_ENTITY_AREA_PATHS: EntityAreaPaths = {
  projectId: '',
  paths: {},
}

/** Remembers where the user left a tab; leaving a tab of another project forgets the previous project's tabs. */
export function rememberAreaPath(
  state: EntityAreaPaths,
  projectId: string,
  area: EntityArea,
  path: string,
): EntityAreaPaths {
  return {
    projectId,
    paths: {
      ...getRememberedAreaPaths(state, projectId),
      [area]: path,
    },
  }
}

/** Where the user left each tab of the project. */
export function getRememberedAreaPaths(
  state: EntityAreaPaths,
  projectId: string,
): EntityAreaPaths['paths'] {
  return state.projectId === projectId ? state.paths : {}
}

/**
 * The path a tab links to: where the user left it, otherwise its start. The open tab links back to its start, such as
 * the project's list or the forum's threads, except the wiki, which stays on its page.
 */
export function getEntityPageTabPath(input: {
  tab: EntityArea
  openArea: EntityArea
  currentPath: string
  projectId: string
  remembered: EntityAreaPaths['paths']
}): string {
  const { tab, openArea, currentPath, projectId, remembered } = input
  const start = getSynapsePlacePath({ entityId: projectId, area: tab })
  if (tab === openArea) {
    return tab === 'wiki' ? currentPath : start
  }
  return remembered[tab] ?? start
}

/** The document title of an entity page: `<name> - <entity ID> - <tab title>`, or `<name> - <entity ID>` without a tab. */
export function getEntityPageTitle(
  name: string,
  entityId: string,
  area?: EntityArea,
): string {
  return area
    ? `${name} - ${entityId} - ${ENTITY_AREA_TITLES[area]}`
    : `${name} - ${entityId}`
}

/**
 * The path that shows an entity in a tab. A project names the tab; files, folders and Docker repositories are shown at
 * their own place, which selects their tab; tables and datasets name their tab so it can carry the query.
 */
export function getEntityAreaPath(input: {
  entityId: string
  entityType: EntityType
  versionNumber?: number
  isDraft?: boolean
  area: EntityArea
  areaToken?: string
}): string {
  const { entityType, area, ...place } = input
  if (
    entityType !== EntityType.project &&
    !ENTITY_AREA_FACTS[area].namesAreaInEntityPath
  ) {
    return getSynapsePlacePath({
      entityId: place.entityId,
      versionNumber: place.versionNumber,
      isDraft: place.isDraft,
    })
  }
  return getSynapsePlacePath({ ...place, area })
}

function isProjectHeader(header: EntityPathHeader): boolean {
  return convertToEntityType(header.type) === EntityType.project
}

/**
 * The breadcrumbs of an entity in a tab, from its path (root first, the entity last). The root is omitted and the
 * entity is the current, unlinked crumb, named `currentName` when given. In Files, Datasets and Tables the project
 * crumb reads as the tab and links to it. A Docker repository shows only the Docker tab and the repository.
 */
export function getEntityBreadcrumbItems(
  path: EntityPathHeader[],
  area?: EntityArea,
  currentName?: string,
): BreadcrumbItem[] {
  const current = path.at(-1)
  if (path.length < 2 || current == null) {
    return []
  }
  const ancestors = path.slice(1, -1)
  const currentItem: BreadcrumbItem = {
    text: currentName ?? current.name,
    current: true,
  }

  if (area === 'docker') {
    const project = ancestors.find(isProjectHeader)
    return [
      {
        text: ENTITY_AREA_TITLES.docker,
        to: project
          ? getSynapsePlacePath({ entityId: project.id, area: 'docker' })
          : undefined,
      },
      currentItem,
    ]
  }

  const ancestorItems = ancestors.map((header): BreadcrumbItem => {
    if (
      area != null &&
      ENTITY_AREA_FACTS[area].renamesProjectCrumb &&
      isProjectHeader(header)
    ) {
      return {
        text: ENTITY_AREA_TITLES[area],
        to: getSynapsePlacePath({ entityId: header.id, area }),
      }
    }
    return {
      text: header.name,
      to: getSynapsePlacePath({ entityId: header.id }),
    }
  })
  return [...ancestorItems, currentItem]
}
