import type { ResourceAccessAccessTypeEnum } from '@sage-bionetworks/synapse-client/generated/models/ResourceAccess'
import { addUserToEntityACL } from './acl'
import {
  createProject,
  deleteFileHandleWithRetry,
  deleteProject,
  generateEntityName,
  type Project,
} from './entities'
import { getAdminPAT, type TestUsers } from './testUser'
import type { UserPrefix } from './userConfig'

/** Creates a uniquely named project owned by the test user, for one spec's tests. */
export async function setupProject(
  users: TestUsers,
  projectCreator: UserPrefix,
): Promise<Project> {
  const name = generateEntityName('project')
  const id = await createProject(name, users[projectCreator].accessToken)
  return { name, id }
}

/** Creates the creator's project and grants another test user the permissions on it. */
export async function setupProjectWithPermissions(
  users: TestUsers,
  projectCreator: UserPrefix,
  projectAccessor: UserPrefix,
  accessorPermissions: ResourceAccessAccessTypeEnum[] = ['DOWNLOAD', 'READ'],
): Promise<Project> {
  const project = await setupProject(users, projectCreator)
  await addUserToEntityACL(
    project.id,
    Number(users[projectAccessor].userId),
    getAdminPAT(),
    accessorPermissions,
  )
  return project
}

/**
 * Deletes the projects, skipping the trash can, then the file handles their files used. Runs as the admin, so it
 * also cleans up after a test that failed part way.
 */
export async function teardownProjectsAndFileHandles(
  projects: Project[],
  fileHandleIds: string[],
) {
  const accessToken = getAdminPAT()
  await Promise.all(
    projects.map(project => deleteProject(project.id, accessToken)),
  )
  // Each deletion retries for up to 2 minutes while the deleted entities are purged, so deleting them one at a time
  // can exceed the hook timeout when there are several
  await Promise.all(
    fileHandleIds.map(fileHandleId =>
      deleteFileHandleWithRetry(accessToken, fileHandleId),
    ),
  )
}
