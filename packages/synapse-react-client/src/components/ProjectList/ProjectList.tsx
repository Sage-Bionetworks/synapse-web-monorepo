import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import {
  lastActivityColumnSx,
  ProjectRow,
} from '@/components/ProjectList/ProjectRow'
import ProjectTable from '@/components/ProjectList/ProjectTable'
import { useGetProjectsInfinite } from '@/synapse-queries/user/useProjects'
import {
  Box,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
} from '@mui/material'
import { GetProjectsParameters } from '@sage-bionetworks/synapse-types'
import { useMemo, useState } from 'react'
import { useFetchNextPageWhenInView } from '@/utils/hooks/useFetchNextPageWhenInView'

export const PROJECTS_PAGE_SIZE = 20

type ProjectSort = NonNullable<GetProjectsParameters['sort']>
type SortDirection = NonNullable<GetProjectsParameters['sortDirection']>

/** The direction a column sorts in when it is first chosen */
const DEFAULT_SORT_DIRECTION: Record<ProjectSort, SortDirection> = {
  PROJECT_NAME: 'ASC',
  LAST_ACTIVITY: 'DESC',
}

const toMuiSortDirection = (direction: SortDirection) =>
  direction === 'ASC' ? 'asc' : 'desc'

export type ProjectListProps = {
  /** Which of the signed-in user's projects are listed */
  filter: GetProjectsParameters['filter']
  /** The team whose projects are listed, with the `TEAM` filter; all of the user's teams without one */
  teamId?: string
  /** Called when a project's link is followed */
  onProjectClick?: () => void
}

/**
 * Projects visible to the signed-in user, sortable by name or last activity (most recent first by default), loading
 * more as the end of the list comes into view.
 */
export function ProjectList({
  filter,
  teamId,
  onProjectClick,
}: ProjectListProps) {
  const [sort, setSort] = useState<ProjectSort>('LAST_ACTIVITY')
  const [sortDirection, setSortDirection] = useState<SortDirection>('DESC')
  const params = useMemo<GetProjectsParameters>(
    () => ({
      filter,
      teamId,
      sort,
      sortDirection,
      limit: PROJECTS_PAGE_SIZE,
    }),
    [filter, teamId, sort, sortDirection],
  )
  const {
    data,
    isLoading,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGetProjectsInfinite(params)
  const ref = useFetchNextPageWhenInView({
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  })

  const chooseSort = (column: ProjectSort) => {
    if (column === sort) {
      setSortDirection(sortDirection === 'ASC' ? 'DESC' : 'ASC')
    } else {
      setSort(column)
      setSortDirection(DEFAULT_SORT_DIRECTION[column])
    }
  }
  const muiSortDirection = toMuiSortDirection(sortDirection)
  const sortHeader = (column: ProjectSort, label: string) => (
    <TableSortLabel
      active={sort === column}
      direction={
        sort === column
          ? muiSortDirection
          : toMuiSortDirection(DEFAULT_SORT_DIRECTION[column])
      }
      onClick={() => chooseSort(column)}
    >
      {label}
    </TableSortLabel>
  )

  if (error) {
    return <ErrorBanner error={error} />
  }
  const projects = data?.pages.flatMap(page => page.results) ?? []
  return (
    <>
      <ProjectTable>
        <TableHead>
          <TableRow>
            <TableCell
              sortDirection={sort === 'PROJECT_NAME' ? muiSortDirection : false}
            >
              {sortHeader('PROJECT_NAME', 'Name')}
            </TableCell>
            <TableCell
              sortDirection={
                sort === 'LAST_ACTIVITY' ? muiSortDirection : false
              }
              sx={{ width: '140px', ...lastActivityColumnSx }}
            >
              {sortHeader('LAST_ACTIVITY', 'Last Activity On')}
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {projects.map(project => (
            <ProjectRow
              key={project.id}
              project={{ ...project, modifiedBy: String(project.modifiedBy) }}
              showLastActivity
              onProjectClick={onProjectClick}
            />
          ))}
        </TableBody>
      </ProjectTable>
      {(isLoading || hasNextPage) && (
        <Box ref={ref}>
          <SynapseSpinner />
        </Box>
      )}
    </>
  )
}
