import { EntityTypeIcon } from '@/components/EntityIcon'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { getProjectListChildPath } from '@/components/entity/page/entityPageAreas'
import { useGetEntity } from '@/synapse-queries/entity/useEntity'
import { useGetEntityChildrenInfinite } from '@/synapse-queries/entity/useGetEntityChildren'
import { formatDate } from '@/utils/functions/DateFormatter'
import { isDockerRepository } from '@/utils/types/IsType'
import { Box, Button, Link, Stack, Typography } from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  Direction,
  EntityChildrenRequest,
  EntityHeader,
  SortBy,
} from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { useMemo } from 'react'
import { Link as RouterLink } from 'react-router'

export const DOCKER_EMPTY_TEXT = '— Empty'
export const LAST_UPDATED_PREFIX = 'Last Updated: '
export const DOCKER_REPO_LOADING_TEXT = 'Loading...'
export const LOAD_MORE_TEXT = 'Load more'

export type DockerRepoListProps = {
  projectId: string
}

function DockerRepoListItem({ header }: { header: EntityHeader }) {
  // A repository's header names it by its ID, so its name comes from the repository itself, when it can be loaded
  const { data: entity, isLoading } = useGetEntity(header.id)
  const repositoryName =
    entity && isDockerRepository(entity) ? entity.repositoryName : undefined
  const fallbackName = isLoading ? DOCKER_REPO_LOADING_TEXT : header.name
  return (
    <Stack
      component="li"
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center' }}
    >
      <EntityTypeIcon type={EntityType.dockerrepo} />
      <Box>
        <Link
          component={RouterLink}
          to={getProjectListChildPath(header.id, 'docker')}
        >
          {repositoryName ?? fallbackName}
        </Link>
        <Typography variant="smallText1">
          {LAST_UPDATED_PREFIX}
          {formatDate(dayjs(header.modifiedOn))}
        </Typography>
      </Box>
    </Stack>
  )
}

/** A project's Docker repositories, newest first, each named by its repository name */
export default function DockerRepoList({ projectId }: DockerRepoListProps) {
  const request = useMemo<EntityChildrenRequest>(
    () => ({
      parentId: projectId,
      includeTypes: [EntityType.dockerrepo],
      sortBy: SortBy.CREATED_ON,
      sortDirection: Direction.DESC,
    }),
    [projectId],
  )
  const { data, isLoading, error, hasNextPage, fetchNextPage, isFetching } =
    useGetEntityChildrenInfinite(request)

  if (isLoading) {
    return <SynapseSpinner />
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  const headers = data?.pages.flatMap(page => page.page) ?? []
  if (headers.length === 0) {
    return <Typography variant="body1">{DOCKER_EMPTY_TEXT}</Typography>
  }
  return (
    <Box>
      <Stack component="ul" spacing={2} sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {headers.map(header => (
          <DockerRepoListItem key={header.id} header={header} />
        ))}
      </Stack>
      {hasNextPage && (
        <Button
          variant="outlined"
          disabled={isFetching}
          onClick={() => void fetchNextPage()}
          sx={{ mt: 2 }}
        >
          {LOAD_MORE_TEXT}
        </Button>
      )}
    </Box>
  )
}
