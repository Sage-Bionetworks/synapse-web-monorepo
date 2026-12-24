import ErrorPage, { SynapseErrorType } from '@/components/error/ErrorPage'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { useDocumentMetadata } from '@/utils/context/DocumentMetadataContext'
import {
  ENTITY_AREAS,
  EntityArea,
  getSynapsePlacePath,
  SynapsePlace,
} from '@/utils/places/SynapsePlaceToken'
import { Box, Tab, Tabs } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { DoiObjectType } from '@sage-bionetworks/synapse-client/generated/models/DoiObjectType'
import { ReactNode, useCallback, useRef, useState } from 'react'
import {
  createPath,
  Link,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router'
import ChallengeArea from './areas/ChallengeArea'
import DiscussionArea from './areas/DiscussionArea'
import DockerArea from './areas/docker/DockerArea'
import EntityAreaLayout from './areas/EntityAreaLayout'
import { ReadyEntityPageTarget } from './areas/EntityAreaProps'
import EntityWiki from './areas/EntityWiki'
import FilesArea from './areas/FilesArea'
import ProjectAreaList from './areas/ProjectAreaList'
import TablesArea from './areas/TablesArea'
import WikiArea from './areas/WikiArea'
import styles from './EntityPage.module.scss'
import {
  EMPTY_ENTITY_AREA_PATHS,
  ENTITY_AREA_TITLES,
  EntityAreaPaths,
  getEntityPageTabPath,
  getEntityPageTitle,
  getRememberedAreaPaths,
  isProjectListArea,
  isTableArea,
  rememberAreaPath,
  resolveEntityPageArea,
} from './entityPageAreas'
import EntityPageProjectHeader from './header/EntityPageProjectHeader'
import { useEntityPageTabs } from './useEntityPageTabs'
import { useEntityPageTarget } from './useEntityPageTarget'

/** Where the host mounts a project's Tasks and Actions tab */
export type EntityPageMetadataArea = {
  projectId: string
  /** The tab's path, below which the tab's pages are */
  basename: string
}

export type EntityPageProps = {
  place: SynapsePlace
  /** The project's Tasks and Actions tab: the host mounts the project's metadata task routes at `basename` */
  renderMetadataArea: (area: EntityPageMetadataArea) => ReactNode
}

function EntityPageError({
  error,
  place,
}: {
  error: SynapseClientError | Error
  place: SynapsePlace
}) {
  const navigate = useNavigate()
  if (
    error instanceof SynapseClientError &&
    (error.status === 404 || error.status === 403)
  ) {
    return (
      <ErrorPage
        type={
          error.status === 404
            ? SynapseErrorType.NOT_FOUND
            : SynapseErrorType.ACCESS_DENIED
        }
        id={place.entityId}
        version={place.versionNumber}
        objectType={DoiObjectType.ENTITY}
        gotoPlace={path => void navigate(path)}
      />
    )
  }
  return <ErrorBanner error={error} />
}

type ReadyEntityPageProps = Pick<EntityPageProps, 'renderMetadataArea'> & {
  target: ReadyEntityPageTarget
  /** True while the place's next entity loads or redirects: the page keeps showing `target`, with a spinner as the tab's content */
  isLoadingNextTarget: boolean
  /** Where each other tab of the project was left */
  areaPaths: Partial<Record<EntityArea, string>>
  onLeaveArea: (area: EntityArea, path: string) => void
}

function AreaContent({
  area,
  target,
  renderMetadataArea,
}: Pick<ReadyEntityPageProps, 'target' | 'renderMetadataArea'> & {
  area: EntityArea
}) {
  const projectId = target.project.id
  if (area === 'files') {
    return <FilesArea target={target} />
  }
  if (area === 'docker') {
    return <DockerArea target={target} />
  }
  if (isProjectListArea(area)) {
    if (target.bundle.entityType === EntityType.project) {
      return <ProjectAreaList projectId={projectId} area={area} />
    }
    if (isTableArea(area)) {
      return <TablesArea target={target} area={area} />
    }
    return (
      <EntityAreaLayout target={target} area={area}>
        <EntityWiki bundle={target.bundle} />
      </EntityAreaLayout>
    )
  }
  switch (area) {
    case 'wiki':
      return <WikiArea target={target} />
    case 'discussion':
      return <DiscussionArea target={target} />
    case 'challenge':
      return <ChallengeArea target={target} />
    case 'metadata':
      return renderMetadataArea({
        projectId,
        // react-router's basename must not end with a slash, or the tab's own path (without one) matches nothing
        basename: getSynapsePlacePath({
          entityId: projectId,
          area: 'metadata',
        }).replace(/\/$/, ''),
      })
  }
}

function ReadyEntityPage(props: ReadyEntityPageProps) {
  const {
    target,
    isLoadingNextTarget,
    areaPaths,
    onLeaveArea,
    renderMetadataArea,
  } = props
  const { bundle, versionNumber, project, areaToken } = target
  const entityId = bundle.entity.id!
  const projectId = project.id
  const location = useLocation()
  const currentPath = createPath(location)

  const tabs = useEntityPageTabs({
    projectId,
    projectBundle: project.bundle,
    targetEntityType: bundle.entityType,
  })
  const resolution = resolveEntityPageArea({
    projectId,
    area: target.area,
    tabs,
  })
  const area = resolution.status === 'ready' ? resolution.area : undefined

  useDocumentMetadata({
    title: area && getEntityPageTitle(bundle.entity.name, entityId, area),
  })

  if (resolution.status === 'loading') {
    return <SynapseSpinner />
  }
  if (resolution.status === 'redirect') {
    // The redirect belongs to the target shown while the next one loads, whose place has already replaced it. The
    // hash, such as a table's query, belongs to the page and stays.
    return isLoadingNextTarget ? (
      <SynapseSpinner />
    ) : (
      <Navigate replace to={resolution.path + location.hash} />
    )
  }
  const openArea = resolution.area

  const showsEntity = isProjectListArea(openArea)
  const visibleTabs = ENTITY_AREAS.filter(tab => tabs.visibleAreas.has(tab))

  function onTabClick(tab: EntityArea) {
    if (tab !== openArea) {
      onLeaveArea(openArea, currentPath)
    }
    window.scrollTo(0, 0)
  }

  return (
    <Box className={styles.page}>
      {!project.error && (
        <EntityPageProjectHeader
          projectId={projectId}
          entityId={showsEntity ? entityId : undefined}
          versionNumber={showsEntity ? versionNumber : undefined}
          wikiPageId={openArea === 'wiki' ? areaToken : undefined}
        />
      )}
      {!project.error && tabs.showsTabStrip && (
        <Tabs
          className={styles.tabs}
          value={tabs.visibleAreas.has(openArea) ? openArea : false}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Project tabs"
        >
          {visibleTabs.map(tab => (
            <Tab
              key={tab}
              value={tab}
              label={ENTITY_AREA_TITLES[tab]}
              component={Link}
              to={getEntityPageTabPath({
                tab,
                openArea,
                currentPath,
                projectId,
                remembered: areaPaths,
              })}
              onClick={() => onTabClick(tab)}
            />
          ))}
        </Tabs>
      )}
      {isLoadingNextTarget ? (
        <SynapseSpinner />
      ) : (
        <AreaContent
          // A new entity or version starts with its own state, such as whether its version history is open
          key={`${entityId}.${versionNumber ?? ''}`}
          area={openArea}
          target={target}
          renderMetadataArea={renderMetadataArea}
        />
      )}
    </Box>
  )
}

/**
 * The page of a `Synapse:` place: the project's header and tabs, with the tab of the entity the place names, and the
 * URL naming the tab, entity and version shown. Links, a request for the current version, and a dataset without a
 * version redirect; an entity that isn't found or can't be seen shows why. While the next entity of a place loads,
 * the page keeps the header and tabs it showed and shows a spinner as the tab's content. Navigates with react-router,
 * so it must be rendered in the host's router.
 */
export default function EntityPage({
  place,
  renderMetadataArea,
}: EntityPageProps) {
  const target = useEntityPageTarget(place)
  const location = useLocation()
  const lastReadyTarget = useRef<ReadyEntityPageTarget | undefined>(undefined)
  // The page shown while the next entity loads or redirects; after an error, the next entity loads on its own
  if (target.status === 'ready' || target.status === 'error') {
    lastReadyTarget.current = target.status === 'ready' ? target : undefined
  }
  const [areaPaths, setAreaPaths] = useState<EntityAreaPaths>(
    EMPTY_ENTITY_AREA_PATHS,
  )
  const isLoadingNextTarget =
    target.status === 'loading' || target.status === 'redirect'
  const shownTarget = isLoadingNextTarget ? lastReadyTarget.current : target
  const projectId =
    shownTarget?.status === 'ready' ? shownTarget.project.id : undefined
  const onLeaveArea = useCallback(
    (area: EntityArea, path: string) => {
      if (projectId != null) {
        setAreaPaths(previous =>
          rememberAreaPath(previous, projectId, area, path),
        )
      }
    },
    [projectId],
  )

  const redirect =
    target.status === 'redirect' ? (
      <Navigate replace to={target.path + location.hash} />
    ) : null
  if (shownTarget == null) {
    return redirect ?? <SynapseSpinner />
  }
  if (shownTarget.status === 'error') {
    return <EntityPageError error={shownTarget.error} place={place} />
  }
  // The redirect renders beside the page, which stays mounted, so the header and tabs don't flash away
  return (
    <>
      {redirect}
      <ReadyEntityPage
        target={shownTarget}
        isLoadingNextTarget={isLoadingNextTarget}
        areaPaths={getRememberedAreaPaths(areaPaths, shownTarget.project.id)}
        onLeaveArea={onLeaveArea}
        renderMetadataArea={renderMetadataArea}
      />
    </>
  )
}
