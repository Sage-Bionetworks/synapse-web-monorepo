import { expect, test } from '@playwright/test'
import {
  cleanupTestUser,
  createTestUser,
  type CreatedTestUser,
  getAdminPAT,
  loginTestUser,
  setCertifiedUserStatus,
} from './helpers/testUser'
import { createUserConfig } from './helpers/userConfig'
import { waitForAppReady } from './helpers/utils'

/**
 * `test` with a user of the test's own, which owns nothing and is deleted when the test ends, for the only sign-in
 * through OneSage's form: the report records the password it types. A test-scoped fixture's teardown runs even after
 * the test times out.
 */
const testWithOneSageUser = test.extend<{ oneSageUser: CreatedTestUser }>({
  oneSageUser:
    // Playwright reads a fixture's dependencies from its destructured first parameter; this one has none.
    // The callback is named `provide`, not Playwright's usual `use`, which the React hooks lint rule claims.
    // oxlint-disable-next-line no-empty-pattern
    async ({}, provide) => {
      const adminPAT = getAdminPAT()
      const user = await createTestUser(
        createUserConfig('swc-e2e-user-homepage', false),
        adminPAT,
      )
      try {
        await setCertifiedUserStatus(user.userId, true, adminPAT)
        await provide(user)
      } finally {
        await cleanupTestUser(user.userId)
      }
    },
})

// SynapseHomepageNavBar's desktop buttons; its mobile menu isn't rendered at the desktop viewports

test.describe('Homepage - Unauthenticated', () => {
  test('should show Log In To Synapse button when logged out', async ({
    page,
  }) => {
    await page.goto('/')
    await waitForAppReady(page)

    await expect(
      page.getByRole('button', { name: 'Login', exact: true }),
    ).toHaveCount(1)
    await expect(
      page.getByRole('button', { name: 'View Dashboard' }),
    ).toHaveCount(0)
  })
})

testWithOneSageUser.describe('Homepage - Authenticated', () => {
  testWithOneSageUser(
    'should show View Dashboard button when logged in',
    async ({ page, oneSageUser }) => {
      await page.goto('/')
      await waitForAppReady(page)
      await loginTestUser(page, oneSageUser.username, oneSageUser.password)

      // `Home:x` keeps a signed-in user on the homepage; other Home tokens send them to their projects
      await page.goto('/Home:x')
      await waitForAppReady(page)

      // The page shows the signed-out buttons until the session is read, so wait for the signed-in one first
      await expect(
        page.getByRole('button', { name: 'View Dashboard' }),
      ).toHaveCount(1)
      await expect(
        page.getByRole('button', { name: 'Login', exact: true }),
      ).toHaveCount(0)
    },
  )
})
