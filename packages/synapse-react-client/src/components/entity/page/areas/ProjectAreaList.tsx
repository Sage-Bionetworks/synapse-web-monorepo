import EntityTreeTable from '@/components/EntityTreeTable/EntityTreeTable'
import { EntityTreeColumnSet } from '@/components/EntityTreeTable/entityTreeTypes'
import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { DATASETS_HELP_URL } from '@/components/entity/actions/dialogs/CreateDatasetDialog'
import {
  getProjectListChildPath,
  getProjectListTypes,
  ProjectListArea,
} from '@/components/entity/page/entityPageAreas'
import { Box, Link, Typography } from '@mui/material'
import { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import styles from './EntityAreas.module.scss'
import ProjectAreaHeader from './ProjectAreaHeader'

export const DATASETS_DESCRIPTION =
  'Use Datasets to produce and distribute an immutable set of files found across one or more Projects or Folders.'
export const LEARN_MORE_TEXT = 'Learn More'

type ProjectListDisplay = {
  columnSet: EntityTreeColumnSet
  description?: ReactNode
  /** What the list says when the project has none of its entities; defaults to the tree's generic message */
  emptyText?: string
}

/** The tabs listing a project's children in a tree; the Docker tab has its own list */
export type ProjectAreaListArea = Exclude<ProjectListArea, 'docker'>

function getEmptyText(typeName: string): string {
  return `— There are no ${typeName}s associated with this project. Any ${typeName}s you create in this project will appear here.`
}

export const PROJECT_LIST_DISPLAY: Record<
  ProjectAreaListArea,
  ProjectListDisplay
> = {
  files: { columnSet: 'files' },
  tables: {
    columnSet: 'tables',
    emptyText: getEmptyText('Table'),
  },
  datasets: {
    columnSet: 'datasets',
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
}

export type ProjectAreaListProps = {
  projectId: string
  area: ProjectAreaListArea
  /** Host-owned actions of the tab's menu */
  hostActions?: EntityActionConfigurationMap
}

/**
 * A project's tab at the project level: the tab's title, the Datasets tab's description, the tab's menu and the
 * project's children of the tab's types.
 */
export default function ProjectAreaList({
  projectId,
  area,
  hostActions,
}: ProjectAreaListProps) {
  const navigate = useNavigate()
  const { columnSet, description, emptyText } = PROJECT_LIST_DISPLAY[area]
  return (
    <Box className={styles.area}>
      <ProjectAreaHeader
        projectId={projectId}
        area={area}
        hostActions={hostActions}
      />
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
