import { CreateProjectModal } from '@/components/CreateProjectModal/CreateProjectModal'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import IconSvg from '@/components/IconSvg/IconSvg'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import ProfileSearchBar from '@/components/profile/ProfileSearchBar'
import { ProjectList } from '@/components/ProjectList/ProjectList'
import { ProjectRow, ProjectTable } from '@/components/ProjectList/ProjectRow'
import { useGetFavorites } from '@/synapse-queries/user/useFavorites'
import { useGetUserTeamsByNameInfinite } from '@/synapse-queries/user/useGetUserTeamIds'
import { convertToEntityType } from '@/utils/functions/EntityTypeUtils'
import {
  getProfilePlacePath,
  ProjectFilter,
} from '@/utils/places/ProfilePlaceToken'
import { getProjectSearchPath } from '@/utils/searchDefaults'
import Add from '@mui/icons-material/Add'
import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import {
  Box,
  Button,
  Divider,
  Menu,
  MenuItem,
  Stack,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { GetProjectsParameters } from '@sage-bionetworks/synapse-types'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

export type ProfileProjectsAreaProps = {
  /** The signed-in user, whose projects and teams are listed */
  userId: string
  projectFilter: ProjectFilter
  /** The team whose projects are listed, with the `team` filter */
  teamId?: string
}

export const PROJECT_FILTER_LIST_TYPE: Record<
  Exclude<ProjectFilter, 'favorites'>,
  GetProjectsParameters['filter']
> = {
  all: 'ALL',
  created_by_me: 'CREATED',
  shared_directly_with_me: 'PARTICIPATED',
  all_my_team_projects: 'TEAM',
  team: 'TEAM',
}

export const FAVORITES_HELP_TEXT =
  'Save the Project you’d like to revisit by marking it as a favorite. To mark an Project as a favorite, click the star icon next to its name.'

function FavoriteProjects() {
  const { data: favorites, isLoading, error } = useGetFavorites()
  const projects = useMemo(
    () =>
      (favorites ?? []).filter(
        header => convertToEntityType(header.type) === EntityType.project,
      ),
    [favorites],
  )
  if (isLoading) {
    return <SynapseSpinner />
  }
  if (error) {
    return <ErrorBanner error={error} />
  }
  if (projects.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 4 }}>
        <IconSvg icon="fav" sx={{ color: 'tertiary.main' }} wrap={false} />
        <Typography variant="headline3" component="h4">
          Favorites
        </Typography>
        <Typography variant="body1">{FAVORITES_HELP_TEXT}</Typography>
      </Box>
    )
  }
  return (
    <ProjectTable>
      <TableHead>
        <TableRow>
          <TableCell>Name</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {projects.map(project => (
          <ProjectRow
            key={project.id}
            project={project}
            showLastActivity={false}
          />
        ))}
      </TableBody>
    </ProjectTable>
  )
}
function TeamFilterMenu({
  userId,
  projectFilter,
  teamId,
}: ProfileProjectsAreaProps) {
  const navigate = useNavigate()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const { data, hasNextPage, fetchNextPage, isFetching, isFetchNextPageError } =
    useGetUserTeamsByNameInfinite(userId)

  // The menu lists every team, so every page is loaded. A failed page stops the loading, keeping the teams loaded so
  // far, because queries don't retry.
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) {
      void fetchNextPage()
    }
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])

  const teams = data?.pages.flatMap(page => page.teams) ?? []
  if (teams.length === 0) {
    return null
  }
  const choose = (filter: ProjectFilter, chosenTeamId?: string) => {
    setAnchorEl(null)
    void navigate(
      getProfilePlacePath({
        userId,
        area: 'projects',
        projectFilter: filter,
        teamId: chosenTeamId,
      }),
    )
  }
  const isTeamFilter =
    projectFilter === 'all_my_team_projects' || projectFilter === 'team'
  return (
    <>
      <Button
        variant={isTeamFilter ? 'contained' : 'outlined'}
        endIcon={<ArrowDropDown />}
        aria-haspopup="menu"
        aria-expanded={anchorEl != null}
        onClick={event => setAnchorEl(event.currentTarget)}
      >
        By Team
      </Button>
      <Menu
        anchorEl={anchorEl}
        open={anchorEl != null}
        onClose={() => setAnchorEl(null)}
      >
        <MenuItem
          selected={projectFilter === 'all_my_team_projects'}
          onClick={() => choose('all_my_team_projects')}
        >
          All of my teams
        </MenuItem>
        <Divider />
        {teams.map(team => (
          <MenuItem
            key={team.id}
            selected={projectFilter === 'team' && teamId === team.id}
            onClick={() => choose('team', team.id)}
          >
            {team.name}
          </MenuItem>
        ))}
        {hasNextPage && !isFetchNextPageError && (
          <MenuItem disabled>Loading...</MenuItem>
        )}
      </Menu>
    </>
  )
}

/**
 * The signed-in user's projects: a project search, project creation, and the projects of the chosen filter, sortable
 * by name or last activity and loading more as the end of the list comes into view.
 */
export default function ProfileProjectsArea(props: ProfileProjectsAreaProps) {
  const { userId, projectFilter, teamId } = props
  const navigate = useNavigate()
  const [searchText, setSearchText] = useState('')
  const [isCreatingProject, setIsCreatingProject] = useState(false)

  return (
    <Stack spacing={2}>
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
        <ProfileSearchBar
          label="Project name"
          buttonText="Search All Projects"
          value={searchText}
          onChange={setSearchText}
          onSearch={text => void navigate(getProjectSearchPath(text))}
        />
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setIsCreatingProject(true)}
        >
          Create a New Project
        </Button>
      </Stack>
      <Stack
        direction="row"
        useFlexGap
        spacing={1}
        sx={{ flexWrap: 'wrap', alignItems: 'center' }}
      >
        <ToggleButtonGroup
          exclusive
          size="small"
          aria-label="Project filter"
          value={projectFilter}
          onChange={(_event, value: ProjectFilter | null) => {
            if (value != null) {
              void navigate(
                getProfilePlacePath({
                  userId,
                  area: 'projects',
                  projectFilter: value,
                }),
              )
            }
          }}
        >
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="created_by_me">Created by me</ToggleButton>
          <ToggleButton value="favorites">
            <IconSvg icon="fav" wrap={false} sx={{ width: '18px', mr: 0.5 }} />
            Favorites
          </ToggleButton>
          <ToggleButton value="shared_directly_with_me">
            Shared directly with me
          </ToggleButton>
        </ToggleButtonGroup>
        <TeamFilterMenu {...props} />
      </Stack>
      {projectFilter === 'favorites' ? (
        <FavoriteProjects />
      ) : (
        <ProjectList
          key={`${projectFilter}/${teamId ?? ''}`}
          filter={PROJECT_FILTER_LIST_TYPE[projectFilter]}
          teamId={projectFilter === 'team' ? teamId : undefined}
        />
      )}
      <CreateProjectModal
        isShowingModal={isCreatingProject}
        onClose={() => setIsCreatingProject(false)}
        gotoPlace={href => void navigate(href)}
      />
    </Stack>
  )
}
