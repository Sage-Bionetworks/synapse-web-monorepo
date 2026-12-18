import { randomUUID } from 'node:crypto'
import path from 'node:path'

/** A dev-stack user the admin API creates (`POST /repo/v1/admin/user`) for one worker and browser. */
export type TestUser = {
  username: string
  email: string
  password: string
  /** Whether the user has accepted the Synapse terms of use */
  tou: boolean
  /** Whether the user gets an approved identity verification */
  validatedUser: boolean
}

/** Where the storageStatePaths fixture saves each test user's signed-in browser state, deleted after the run. */
export const storageStateDir = path.join(
  import.meta.dirname,
  '../../playwright/.auth',
)

export const userPrefix = 'swc-e2e-user'
export const userValidatedPrefix = 'swc-e2e-user-validated'
export type UserPrefix = typeof userPrefix | typeof userValidatedPrefix

/** A new user's config, named after the prefix */
export function createUserConfig(
  prefix: string,
  validatedUser: boolean,
): TestUser {
  // Unique per run, so concurrent runs against the shared dev stack don't collide. To debug a run by signing in as
  // its users, use fixed names and passwords here instead (unique per worker, e.g. with TEST_PARALLEL_INDEX).
  return {
    username: `${prefix}-${randomUUID()}`,
    email: `${prefix}-${randomUUID()}@test.com`,
    password: `password-${randomUUID()}`,
    tou: true,
    validatedUser,
  }
}

/**
 * The users each worker creates. Every worker process loads this module once, so its users' names are its own.
 */
export const userConfigs: Record<UserPrefix, TestUser> = {
  [userPrefix]: createUserConfig(userPrefix, false),
  [userValidatedPrefix]: createUserConfig(userValidatedPrefix, true),
}
