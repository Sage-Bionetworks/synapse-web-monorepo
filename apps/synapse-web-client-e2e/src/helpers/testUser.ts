import {
  type BrowserContext,
  expect,
  type Page,
  request,
  test,
} from '@playwright/test'
import type { LoginResponse } from '@sage-bionetworks/synapse-client/generated/models/LoginResponse'
import { defaultExpectTimeout } from '../../playwright.config'
import { APP_ORIGIN, DEV_REPO_ENDPOINT } from './origins'
import { createSynapseClient } from './synapseApi'
import type { TestUser, UserPrefix } from './userConfig'
import { waitForAppReady } from './utils'

const TEST_USER_URI = '/repo/v1/admin/user'
// synapse-react-client's ACCESS_TOKEN_COOKIE_KEY and COOKIES_AGREEMENT_COOKIE_KEY
const ACCESS_TOKEN_COOKIE = 'org.sagebionetworks.security.user.login.token'
const COOKIE_PREFERENCES_COOKIE =
  'org.sagebionetworks.security.cookies.portal.preference'
// USER_BUNDLE_MASK_VERIFICATION_SUBMISSION in synapse-react-client's SynapseConstants
const USER_BUNDLE_MASK_VERIFICATION_SUBMISSION = 0x4

/** A test user the admin API created, with the access token the API issued it. */
export type CreatedTestUser = TestUser & { userId: string; accessToken: string }

/** The worker's test users (the `users` fixture), by their userConfigs key. */
export type TestUsers = Record<UserPrefix, CreatedTestUser>

/** The dev-stack admin PAT from `ADMIN_PAT`; the authenticated fixtures and teardown helpers can't run without it. */
export function getAdminPAT(): string {
  const adminPAT = process.env.ADMIN_PAT
  if (!adminPAT) {
    throw new Error(
      'ADMIN_PAT is not set. Tests that sign in need a PAT of a dev-stack admin (View, Download and Modify): set it in apps/synapse-web-client-e2e/.env, see its README.',
    )
  }
  return adminPAT
}

function getUserIdFromJwt(token: string): string {
  const payload = JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString(),
  ) as { sub: string }
  return payload.sub
}

/**
 * Calls the admin API that creates and deletes test users. The OpenAPI spec has no such operations, so the generated
 * client can't. Resolves with the response body; rejects with the method, path, status and body for a non-2xx
 * status.
 */
async function requestAdminUserApi(
  adminAccessToken: string,
  method: 'POST' | 'DELETE',
  path: string,
  data?: TestUser,
): Promise<string> {
  const context = await request.newContext({
    baseURL: DEV_REPO_ENDPOINT,
    extraHTTPHeaders: {
      Accept: 'application/json',
      Authorization: `Bearer ${adminAccessToken}`,
    },
  })
  try {
    const response = await context.fetch(path, { method, data })
    const body = await response.text()
    if (!response.ok()) {
      throw new Error(`${method} ${path} → ${response.status()}: ${body}`)
    }
    return body
  } finally {
    await context.dispose()
  }
}

/** Creates the user on the dev stack. For Synapse administrators only. */
export async function createTestUser(
  testUser: TestUser,
  adminAccessToken: string,
): Promise<CreatedTestUser> {
  const { accessToken } = JSON.parse(
    await requestAdminUserApi(
      adminAccessToken,
      'POST',
      TEST_USER_URI,
      testUser,
    ),
  ) as LoginResponse
  if (!accessToken) {
    throw new Error(`No access token for test user ${testUser.username}`)
  }
  return { ...testUser, userId: getUserIdFromJwt(accessToken), accessToken }
}

/** Sets a user's certification status. For Synapse administrators only. */
export async function setCertifiedUserStatus(
  userId: string,
  isCertified: boolean,
  adminAccessToken: string,
) {
  await createSynapseClient(
    adminAccessToken,
  ).certifiedUserServicesClient.putRepoV1AdminUserIdCertificationStatus({
    id: Number(userId),
    isCertified,
  })
}

export async function getVerificationSubmissionId(
  userId: string,
  accessToken: string,
): Promise<string | undefined> {
  const bundle = await createSynapseClient(
    accessToken,
  ).userProfileServicesClient.getRepoV1UserIdBundle({
    id: userId,
    mask: USER_BUNDLE_MASK_VERIFICATION_SUBMISSION,
  })
  return bundle.verificationSubmission?.id
}

export async function deleteVerificationSubmissionIfExists(
  userId: string,
  accessToken: string,
) {
  const verificationSubmissionId = await getVerificationSubmissionId(
    userId,
    accessToken,
  )
  if (verificationSubmissionId) {
    await createSynapseClient(
      accessToken,
    ).verificationServicesClient.deleteRepoV1VerificationSubmissionId({
      id: Number(verificationSubmissionId),
    })
  }
}

export async function deleteTestUser(
  testUserId: string,
  adminAccessToken: string,
) {
  await requestAdminUserApi(
    adminAccessToken,
    'DELETE',
    `${TEST_USER_URI}/${testUserId}`,
  )
}

/**
 * Deletes the user and its verification submission. The user can't be deleted while it owns other objects, e.g. a
 * table (PLFM-8179), so specs delete what they create first.
 */
export async function cleanupTestUser(testUserId: string) {
  const adminAccessToken = getAdminPAT()
  await deleteVerificationSubmissionIfExists(testUserId, adminAccessToken)
  await deleteTestUser(testUserId, adminAccessToken)
}

export async function expectAuthenticatedNavDrawerLoaded(page: Page) {
  await test.step('authenticated nav drawer is loaded', async () => {
    // SynapseNavDrawer's item tooltips; Projects and Your Account show only for a signed-in user
    await expect(page.getByLabel('Search')).toBeVisible()
    await expect(page.getByLabel('Projects', { exact: true })).toBeVisible()
    await expect(page.getByLabel('Your Account')).toBeVisible()
  })
}

export async function acceptSiteCookies(page: Page) {
  // CookiesNotification
  const cookieBanner = page.getByText('Our site uses cookies.')
  const allowAllButton = page.getByRole('button', { name: 'ALLOW ALL' })
  await expect(allowAllButton.first()).toBeVisible()
  // The banner can be (re)mounted while the page initializes, so a click may land on an instance that is discarded
  // and the banner remains. Retry until it is gone.
  await expect(async () => {
    if (await allowAllButton.first().isVisible()) {
      await allowAllButton.first().click({ timeout: 5_000 })
    }
    await expect(cookieBanner).toHaveCount(0, { timeout: 5_000 })
  }).toPass({ timeout: defaultExpectTimeout })
  // The consent cookie must be stored, so the saved storageState keeps the banner away
  await expect(async () => {
    const cookies = await page.context().cookies()
    expect(
      cookies.find(cookie => cookie.name === COOKIE_PREFERENCES_COOKIE),
    ).not.toBeUndefined()
  }).toPass()
}

/**
 * Signs the context's pages in as the user without typing a password, so no password reaches a report: Playwright
 * names a `fill` step after the value it types. Off synapse.org (here `127.0.0.1`), synapse-react-client keeps the
 * session in this JavaScript cookie, host-only and on path `/`, and its `getAccessTokenFromCookie` reads it from
 * there, so a cookie set for the app's origin is the one it reads.
 */
export async function signInWithSessionCookie(
  context: BrowserContext,
  accessToken: string,
) {
  await context.addCookies([
    { name: ACCESS_TOKEN_COOKIE, value: accessToken, url: APP_ORIGIN },
  ])
}

/**
 * Signs in through OneSage, as a person would: the homepage's Login button sends a signed-out user to OneSage,
 * which returns them to their projects once signed in. Typing the password records it in the report's step titles,
 * so only a user that is deleted after its test may sign in this way.
 */
export async function loginTestUser(
  page: Page,
  testUserName: string,
  testUserPassword: string,
) {
  // Accept cookies, so the banner doesn't cover buttons in other tests
  await acceptSiteCookies(page)

  await page.getByRole('button', { name: 'Login', exact: true }).click()
  const emailSignInButton = page.getByRole('button', {
    name: 'Sign in with your email',
  })
  const usernameInput = page.getByLabel('Username or Email Address')
  // OneSage may not have hydrated when the button first renders, in which case the click is dropped: retry until the
  // email sign-in form appears
  await expect(async () => {
    if (await emailSignInButton.isVisible()) {
      await emailSignInButton.click()
    }
    await expect(usernameInput).toBeVisible({ timeout: 5000 })
  }).toPass({ timeout: defaultExpectTimeout * 3 })
  await usernameInput.fill(testUserName)
  await expect(usernameInput).toHaveValue(testUserName)

  const passwordInput = page.getByLabel('Password')
  await expect(passwordInput).toBeEmpty()
  await passwordInput.fill(testUserPassword)
  await expect(passwordInput).not.toBeEmpty()

  const successfulLoginResponsePromise = page.waitForResponse(
    response =>
      response.url().includes('/auth/v1/login2') && response.status() === 201,
    { timeout: defaultExpectTimeout * 3 },
  )
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()

  await expect(
    page.getByText('The provided username/password combination is incorrect'),
  ).not.toBeVisible()
  await successfulLoginResponsePromise

  // OneSage returns to the app's LoginPlace, which forwards to the user's projects
  await expect(() => {
    const url = page.url()
    expect(url.startsWith(APP_ORIGIN)).toBe(true)
    expect(url).not.toContain('LoginPlace')
  }).toPass({ timeout: defaultExpectTimeout * 3 })
  await waitForAppReady(page)
  await expectAuthenticatedNavDrawerLoaded(page)
}

/**
 * A signed-in user's projects. synapse-react-client's `DASHBOARD_LINK` (SynapseHomepageNavBar) is the source of
 * truth; this package doesn't depend on synapse-react-client, so it repeats the path.
 */
export const DASHBOARD_PATH = '/Profile:v/projects/all'

/** Opens the root, which sends a signed-in user to their projects, and waits until it shows them signed in. */
export async function goToDashboard(page: Page) {
  await goToDashboardPage(page, '/')
}

export async function goToDashboardPage(page: Page, urlPath: string) {
  await page.goto(urlPath)
  await waitForAppReady(page)
  await expectAuthenticatedNavDrawerLoaded(page)
}

export async function reloadDashboardPage(page: Page) {
  await test.step('reload dashboard page', async () => {
    await page.reload()
    await waitForAppReady(page)
    await expectAuthenticatedNavDrawerLoaded(page)
  })
}
