import { useIsChallengeManager } from '@/synapse-queries/challenge/useIsChallengeManager'
import { useGetCurationTasksInfinite } from '@/synapse-queries/curation/task/useCurationTask'
import { useHasEntityChildren } from '@/synapse-queries/entity/useHasEntityChildren'
import { useGetRootWikiPageKey } from '@/synapse-queries/wiki/useWiki'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { EntityBundle, ObjectType } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'
import {
  AREAS_DECIDING_DEFAULT_PROJECT_AREA,
  ENTITY_AREA_FACTS,
  EntityAreaVisibility,
  getVisibleEntityAreas,
  isFilesAreaTarget,
  ProjectListArea,
} from './entityPageAreas'

export type UseEntityPageTabsInput = {
  projectId: string
  /** The project's bundle; without permissions in it, the user is treated as an editor. */
  projectBundle?: EntityBundle
  targetEntityType: EntityType
}

export type EntityPageTabs = EntityAreaVisibility & {
  /** The tab strip is shown only when there is more than one tab to choose from. */
  showsTabStrip: boolean
}

/**
 * The tabs of a project's entity page that the user can see, as {@link getVisibleEntityAreas} decides them. A check
 * that can't change the outcome isn't requested: editors skip the content checks, and a file or folder target skips
 * the check for files.
 */
export function useEntityPageTabs({
  projectId,
  projectBundle,
  targetEntityType,
}: UseEntityPageTabsInput): EntityPageTabs {
  const { accessToken } = useSynapseContext()
  const isSignedIn = accessToken != null
  const canEdit = projectBundle?.permissions?.canEdit ?? true
  const checksContent = !canEdit

  const wiki = useGetRootWikiPageKey(ObjectType.ENTITY, projectId, {
    enabled: checksContent,
  })
  const files = useHasEntityChildren(
    projectId,
    ENTITY_AREA_FACTS.files.childTypes,
    { enabled: checksContent && !isFilesAreaTarget(targetEntityType) },
  )
  const datasets = useHasEntityChildren(
    projectId,
    ENTITY_AREA_FACTS.datasets.childTypes,
    { enabled: checksContent },
  )
  const tables = useHasEntityChildren(
    projectId,
    ENTITY_AREA_FACTS.tables.childTypes,
    { enabled: checksContent },
  )
  const docker = useHasEntityChildren(
    projectId,
    ENTITY_AREA_FACTS.docker.childTypes,
    { enabled: checksContent },
  )
  const challenge = useIsChallengeManager(projectId, canEdit)
  const curationTasksRequest = useMemo(() => ({ projectId }), [projectId])
  const curationTasks = useGetCurationTasksInfinite(curationTasksRequest, {
    enabled: isSignedIn,
  })

  const firstCurationTaskPage = curationTasks.data?.pages[0]
  const hasCurationTasks =
    (firstCurationTaskPage?.page?.length ?? 0) > 0 ||
    (firstCurationTaskPage?.bundlePage?.length ?? 0) > 0
  const hasRootWiki = wiki.data != null
  const isChallengeManager = challenge.isChallengeManager
  const hasFiles = Boolean(files.hasChildren)
  const hasDatasets = Boolean(datasets.hasChildren)
  const hasTables = Boolean(tables.hasChildren)
  const hasDocker = Boolean(docker.hasChildren)

  const visibleAreas = useMemo(() => {
    const areasWithChildren = new Set<ProjectListArea>()
    if (hasFiles) areasWithChildren.add('files')
    if (hasDatasets) areasWithChildren.add('datasets')
    if (hasTables) areasWithChildren.add('tables')
    if (hasDocker) areasWithChildren.add('docker')
    return getVisibleEntityAreas({
      canEdit,
      isSignedIn,
      targetEntityType,
      hasRootWiki,
      areasWithChildren,
      isChallengeManager,
      hasCurationTasks,
    })
  }, [
    canEdit,
    isSignedIn,
    targetEntityType,
    hasRootWiki,
    hasFiles,
    hasDatasets,
    hasTables,
    hasDocker,
    isChallengeManager,
    hasCurationTasks,
  ])

  const defaultAreaChecks = { wiki, files, datasets, tables }
  const isDefaultAreaLoading = AREAS_DECIDING_DEFAULT_PROJECT_AREA.some(
    area => defaultAreaChecks[area].isLoading,
  )
  const isLoading =
    isDefaultAreaLoading ||
    docker.isLoading ||
    challenge.isLoading ||
    curationTasks.isLoading

  return {
    visibleAreas,
    isLoading,
    isDefaultAreaLoading,
    showsTabStrip: visibleAreas.size > 1,
  }
}
