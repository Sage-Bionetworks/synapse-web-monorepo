import {
  GetProjectsParameters,
  ProjectHeader,
} from '@sage-bionetworks/synapse-types'
import { mockProjectsEntityData } from '.'
import { MOCK_TEAM_ID } from '../team/mockTeam'

/** A project the mock `GET /projects` lists, with what its filters read */
export type MockListedProject = {
  header: ProjectHeader
  /** The ID of the user who created the project */
  createdBy: string
  /** The teams the project is shared with */
  teamIds: string[]
}

/** The mock projects, each shared with {@link MOCK_TEAM_ID} */
export const mockListedProjects: MockListedProject[] =
  mockProjectsEntityData.map(project => ({
    header: {
      name: project.name,
      id: project.id,
      lastActivity: '2024-01-04T21:11:59.000Z',
      modifiedBy: Number.parseInt(project.entity.modifiedBy!),
      modifiedOn: project.entity.modifiedOn!,
    },
    createdBy: project.entity.createdBy!,
    teamIds: [String(MOCK_TEAM_ID)],
  }))

function isListed(
  project: MockListedProject,
  userId: string,
  { filter = 'ALL', teamId }: GetProjectsParameters,
): boolean {
  switch (filter) {
    case 'ALL':
      return true
    case 'CREATED':
      return project.createdBy === userId
    case 'PARTICIPATED':
      return project.createdBy !== userId
    case 'TEAM':
      return teamId
        ? project.teamIds.includes(teamId)
        : project.teamIds.length > 0
  }
}

function compareProjects(
  a: ProjectHeader,
  b: ProjectHeader,
  sort: GetProjectsParameters['sort'],
): number {
  return sort === 'PROJECT_NAME'
    ? a.name.localeCompare(b.name)
    : a.lastActivity.localeCompare(b.lastActivity)
}

/**
 * A page of `projects` as `GET /projects` returns it to `userId`: filtered, sorted, and paged by `limit` (all of them
 * when there is none) with the offset of the next page as its token.
 */
export function getMockProjectsPage(
  projects: MockListedProject[],
  userId: string,
  searchParams: URLSearchParams,
) {
  const params: GetProjectsParameters = {
    filter: (searchParams.get('filter') ??
      undefined) as GetProjectsParameters['filter'],
    teamId: searchParams.get('teamId') ?? undefined,
    sort: (searchParams.get('sort') ??
      undefined) as GetProjectsParameters['sort'],
    sortDirection: (searchParams.get('sortDirection') ??
      undefined) as GetProjectsParameters['sortDirection'],
  }
  const headers = projects
    .filter(project => isListed(project, userId, params))
    .map(project => project.header)
  if (params.sort) {
    headers.sort((a, b) => compareProjects(a, b, params.sort))
    if (params.sortDirection === 'DESC') {
      headers.reverse()
    }
  }
  const offset = Number(searchParams.get('nextPageToken') ?? 0)
  const limit = Number(searchParams.get('limit') ?? headers.length)
  const nextOffset = offset + limit
  return {
    results: headers.slice(offset, nextOffset),
    nextPageToken: nextOffset < headers.length ? String(nextOffset) : null,
  }
}
