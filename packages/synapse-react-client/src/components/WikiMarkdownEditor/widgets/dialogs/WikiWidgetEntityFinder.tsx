import { EntityFinderModal } from '@/components/EntityFinder/EntityFinderModal'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import type { EntityTreeContainer } from '@/components/EntityFinder/tree/VirtualizedTree'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { useGetEntityPath } from '@/synapse-queries/entity/useEntity'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { ObjectType, Reference } from '@sage-bionetworks/synapse-types'
import { ReactNode } from 'react'

export const ALL_ENTITY_TYPES: EntityType[] = Object.values(EntityType)
export const ALL_ENTITY_TYPES_BUT_LINK: EntityType[] = ALL_ENTITY_TYPES.filter(
  type => type !== EntityType.link,
)
export const FILE_ENTITY_TYPES: EntityType[] = [
  EntityType.file,
  EntityType.recordset,
]

const DEFAULT_HELP_MARKDOWN =
  'Finding items in Synapse can be done by either “browsing”, “searching,” or directly entering the Synapse ID.\nAlternatively, navigate to the desired location in the current project, favorite projects or projects you own.'

export type WikiWidgetEntityFinderProps = {
  open: boolean
  /** The page being edited; the finder opens in its project */
  wikiPage: WikiPageReference
  title?: string
  helpMarkdown?: string
  promptCopy?: string
  confirmButtonCopy?: string
  selectMultiple: boolean
  selectableTypes: EntityType[]
  /** Default TRACKED: any version, or always the latest */
  versionSelection?: VersionSelectionType
  /** The container types to browse in the tree; default projects and folders */
  visibleTypesInTree?: EntityType[]
  /** False to open on the projects the user created, as editors that didn't name an initial container did */
  opensInProject?: boolean
  /** Overrides the scope `opensInProject` picks */
  initialScope?: FinderScope
  /** Overrides the container `opensInProject` picks */
  initialContainer?: EntityTreeContainer
  onConfirm: (selected: Reference[]) => void
  onCancel: () => void
}

/**
 * The entity finder as SynapseWebClient's widget editors opened it: in the project of the entity whose
 * wiki is being edited, with any version selectable.
 */
export function WikiWidgetEntityFinder(
  props: WikiWidgetEntityFinderProps,
): ReactNode {
  const {
    open,
    wikiPage,
    title = 'Find in Synapse',
    helpMarkdown = DEFAULT_HELP_MARKDOWN,
    promptCopy = '',
    confirmButtonCopy = 'Select',
    selectMultiple,
    selectableTypes,
    versionSelection = VersionSelectionType.TRACKED,
    visibleTypesInTree,
    opensInProject = true,
    initialScope,
    initialContainer,
    onConfirm,
    onCancel,
  } = props
  const isEntityWiki = wikiPage.ownerObjectType === ObjectType.ENTITY
  const { data: entityPath, isLoading } = useGetEntityPath(
    wikiPage.ownerObjectId,
    { enabled: open && isEntityWiki },
  )
  // The path starts at the root, so its second entry is the project.
  const projectId = entityPath?.path[1]?.id
  const startsInProject = opensInProject && projectId !== undefined
  const defaultContainer = startsInProject ? projectId : null

  if (!open || isLoading) {
    return null
  }
  return (
    <EntityFinderModal
      show
      title={title}
      titleHelpPopoverProps={{ markdownText: helpMarkdown }}
      promptCopy={promptCopy}
      confirmButtonCopy={confirmButtonCopy}
      configuration={{
        selectMultiple,
        projectId,
        // Without a project there is no "Current Project" to open, so fall back to the finder's own default.
        initialScope:
          initialScope ??
          (startsInProject
            ? FinderScope.CURRENT_PROJECT
            : FinderScope.CREATED_BY_ME),
        // `null` is a container choice of its own (none), so only an absent override falls back.
        initialContainer:
          initialContainer === undefined ? defaultContainer : initialContainer,
        selectableTypes,
        visibleTypesInTree,
        versionSelection,
      }}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  )
}
