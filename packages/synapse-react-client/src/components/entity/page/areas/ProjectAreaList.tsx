import EntityTreeTable from '@/components/EntityTreeTable/EntityTreeTable'
import { EntityTreeColumnSet } from '@/components/EntityTreeTable/entityTreeTypes'
import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { DATASETS_HELP_URL } from '@/components/entity/actions/dialogs/CreateDatasetDialog'
import {
  ENTITY_AREA_TITLES,
  getProjectListChildPath,
  getProjectListTypes,
  ProjectListArea,
} from '@/components/entity/page/entityPageAreas'
import { Box, Link, Typography } from '@mui/material'
import { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import styles from './EntityAreas.module.scss'
import ProjectAreaMenu from './ProjectAreaMenu'

export const DATASETS_DESCRIPTION =
  'Use Datasets to produce and distribute an immutable set of files found across one or more Projects or Folders.'
export const LEARN_MORE_TEXT = 'Learn More'

type ProjectListDisplay = {
  columnSet: EntityTreeColumnSet
  /** Whether the tab's list is headed by the tab's title */
  isTitled: boolean
  description?: ReactNode
  /** What the list says when the project has none of its entities; defaults to the tree's generic message */
  emptyText?: string
}

function getEmptyText(typeName: string): string {
  return `— There are no ${typeName}s associated with this project. Any ${typeName}s you create in this project will appear here.`
}

export const PROJECT_LIST_DISPLAY: Record<ProjectListArea, ProjectListDisplay> =
  {
    files: { columnSet: 'files', isTitled: true },
    tables: {
      columnSet: 'tables',
      isTitled: true,
      emptyText: getEmptyText('Table'),
    },
    datasets: {
      columnSet: 'datasets',
      isTitled: true,
      description: (
        <>
          {DATASETS_DESCRIPTION}{' '}
          <Link href={DATASETS_HELP_URL} target="_blank" rel="noopener">
            {LEARN_MORE_TEXT}
          </Link>
        </>
      ),
      emptyText: getEmptyText('Dataset'),
    },
    docker: { columnSet: 'files', isTitled: false },
  }

export type ProjectAreaListProps = {
  projectId: string
  area: ProjectListArea
  /** Host-owned actions of the tab's menu */
  hostActions?: EntityActionConfigurationMap
}

/**
 * A project's tab at the project level: the tab's title (except Docker's), the Datasets tab's description, the tab's
 * menu and the project's children of the tab's types.
 */
export default function ProjectAreaList({
  projectId,
  area,
  hostActions,
}: ProjectAreaListProps) {
  const navigate = useNavigate()
  const { columnSet, isTitled, description, emptyText } =
    PROJECT_LIST_DISPLAY[area]
  const menu = (
    <ProjectAreaMenu
      projectId={projectId}
      area={area}
      hostActions={hostActions}
    />
  )
  return (
    <Box className={styles.area}>
      {isTitled ? (
        <Box className={styles.projectAreaHeader}>
          <Typography variant="headline2" component="h3">
            {ENTITY_AREA_TITLES[area]}
          </Typography>
          {menu}
        </Box>
      ) : (
        menu
      )}
      {description && <Typography variant="body1">{description}</Typography>}
      <EntityTreeTable
        // Each tab's list starts with its own columns and order
        key={area}
        rootId={projectId}
        showRootNode={false}
        includeTypes={getProjectListTypes(area)}
        columnSet={columnSet}
        emptyContent={
          emptyText && <Typography variant="body1">{emptyText}</Typography>
        }
        onEntityIdClicked={entityId =>
          void navigate(getProjectListChildPath(entityId, area))
        }
      />
    </Box>
  )
}
