import { type Browser, type Page, test as base } from '@playwright/test'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { defaultTestTimeout } from '../../playwright.config'
import { APP_ORIGIN } from '../helpers/origins'
import {
  acceptSiteCookies,
  cleanupTestUser,
  createTestUser,
  DASHBOARD_PATH,
  getAdminPAT,
  goToDashboardPage,
  setCertifiedUserStatus,
  signInWithSessionCookie,
  type TestUsers,
} from '../helpers/testUser'
import {
  storageStateDir,
  userConfigs,
  userPrefix,
  type UserPrefix,
  userValidatedPrefix,
} from '../helpers/userConfig'

type AuthenticatedUserPageTestFixtures = {
  userPage: Page
  validatedUserPage: Page
}

export type StorageStatePaths = Record<UserPrefix, string>

type AuthenticatedUserPageWorkerFixtures = {
  users: TestUsers
  storageStatePaths: StorageStatePaths
}

const userPrefixes = Object.keys(userConfigs) as UserPrefix[]

/**
 * Waits for every promise, so none still runs when the caller cleans up after a failure, then rethrows the first
 * failure.
 */
async function settleAll(promises: Promise<void>[]) {
  const failure = (await Promise.allSettled(promises)).find(
    result => result.status === 'rejected',
  )
  if (failure) {
    throw failure.reason
  }
}

// A page signed in as the user, in its own context (https://github.com/microsoft/playwright/issues/14570).
// Fixture callbacks are named `provide`, not Playwright's usual `use`, which the React hooks lint rule claims.
function createUserPageFixture(prefix: UserPrefix) {
  return async (
    {
      browser,
      storageStatePaths,
    }: { browser: Browser; storageStatePaths: StorageStatePaths },
    provide: (page: Page) => Promise<void>,
  ) => {
    const context = await browser.newContext({
      storageState: storageStatePaths[prefix],
    })
    await provide(await context.newPage())
    await context.close()
  }
}

/**
 * `test` with signed-in pages. Each worker (one browser) creates and certifies the users in userConfigs through the
 * admin API, signs each in once with the access token the API issued, and deletes them after its tests.
 */
export const testAuth = base.extend<
  AuthenticatedUserPageTestFixtures,
  AuthenticatedUserPageWorkerFixtures
>({
  users: [
    // Playwright reads a fixture's dependencies from its destructured first parameter; this one has none
    // oxlint-disable-next-line no-empty-pattern
    async ({}, provide) => {
      const adminPAT = getAdminPAT()
      const users: Partial<TestUsers> = {}
      try {
        await settleAll(
          userPrefixes.map(prefix =>
            base.step(`create test user - ${prefix}`, async () => {
              const user = await createTestUser(userConfigs[prefix], adminPAT)
              users[prefix] = user
              await setCertifiedUserStatus(user.userId, true, adminPAT)
            }),
          ),
        )
        await provide(users as TestUsers)
      } finally {
        // Best effort: a user that still owns objects can't be deleted (e.g. a table, PLFM-8179), and that mustn't
        // fail the run
        await Promise.all(
          Object.values(users).map(user =>
            cleanupTestUser(user.userId).catch((error: unknown) => {
              console.error(
                `Failed to clean up test user ${user.username} (${user.userId}):\n${String(error)}`,
              )
            }),
          ),
        )
      }
    },
    // Fixture time doesn't count towards the first test's time (https://github.com/microsoft/playwright/issues/15338)
    { scope: 'worker', timeout: defaultTestTimeout * 2 },
  ],
  storageStatePaths: [
    async ({ browser, browserName, users }, provide, workerInfo) => {
      const storageStatePaths: Partial<StorageStatePaths> = {}
      try {
        await settleAll(
          userPrefixes.map(prefix => {
            const user = users[prefix]
            return base.step(`authenticate: ${user.username}`, async () => {
              // Worker fixtures have no baseURL
              const context = await browser.newContext({ baseURL: APP_ORIGIN })
              try {
                await signInWithSessionCookie(context, user.accessToken)
                const page = await context.newPage()
                await goToDashboardPage(page, DASHBOARD_PATH)
                // Accept cookies, so the banner doesn't cover buttons in the tests
                await acceptSiteCookies(page)
                const storageStatePath = path.join(
                  storageStateDir,
                  `${browserName}_${workerInfo.parallelIndex}_${user.username}.json`,
                )
                await context.storageState({ path: storageStatePath })
                storageStatePaths[prefix] = storageStatePath
              } finally {
                await context.close()
              }
            })
          }),
        )
        await provide(storageStatePaths as StorageStatePaths)
      } finally {
        // The files hold the users' sessions
        for (const storageStatePath of Object.values(storageStatePaths)) {
          rmSync(storageStatePath, { force: true })
        }
      }
    },
    { scope: 'worker', timeout: defaultTestTimeout * 2 },
  ],
  userPage: createUserPageFixture(userPrefix),
  validatedUserPage: createUserPageFixture(userValidatedPrefix),
})
