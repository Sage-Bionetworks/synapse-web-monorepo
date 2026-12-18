import { defineConfig, devices } from '@playwright/test'
import dotenv from 'dotenv'
import {
  APP_ORIGIN,
  DEV_REPO_ENDPOINT,
  ONE_SAGE_ORIGIN,
} from './src/helpers/origins'

/**
 * Local settings (`ADMIN_PAT`, `CI`) from `.env`; CI sets them from the workflow's secrets.
 * https://github.com/motdotla/dotenv
 */
dotenv.config({ quiet: true })

// Expect timeouts aren't exposed to fixtures through testInfo, so helpers import this one
// (https://github.com/microsoft/playwright/issues/27915)
export const defaultExpectTimeout = process.env.CI ? 60 * 1000 : 5 * 1000
export const defaultTestTimeout = 2 * 60 * 1000

const isCI = !!process.env.CI
// Set by `pnpm e2e:server` (and CI without ADMIN_PAT): the server project needs only the app, so OneSage isn't started
const isServerOnly = process.env.SWC_E2E_SERVER_ONLY === 'true'
const serverSpec = 'server.spec.ts'
const oneSageUrl = new URL(ONE_SAGE_ORIGIN)

/**
 * See https://playwright.dev/docs/test-configuration. The config doesn't build: `pnpm app:build` builds
 * synapse-web-client and SageAccountWeb first.
 */
export default defineConfig({
  testDir: './src',
  timeout: defaultTestTimeout,
  expect: { timeout: defaultExpectTimeout },
  fullyParallel: true,
  forbidOnly: isCI,
  maxFailures: isCI ? 10 : undefined,
  retries: isCI ? 1 : 0,
  workers: isCI ? 1 : 2,
  // CI uploads the HTML report (playwright-report/) as an artifact
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'html',
  use: {
    baseURL: APP_ORIGIN,
    // Traces record the session cookies, the homepage test's sign-in (its password) and the admin PAT of the test-user
    // requests, and CI reports are public artifacts. Locally, record only on the first retry: always tracing slows
    // WebKit down
    // (https://github.com/microsoft/playwright/issues/18119#issuecomment-1370734489).
    trace: isCI ? 'off' : 'on-first-retry',
  },
  projects: [
    {
      // Server contracts, checked over HTTP without a browser
      name: 'server',
      testMatch: serverSpec,
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: serverSpec,
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: serverSpec,
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: serverSpec,
    },
  ],
  webServer: [
    {
      // The production server (`node server.js`), as the image runs it. No proxy sits in front of it here. The app
      // calls the dev stack, as the helpers do, with its own origin as the portal, so the browser calls its /Portal/*
      // endpoints rather than GWT's.
      command: 'pnpm --filter synapse-web-client start',
      env: {
        PORT: new URL(APP_ORIGIN).port,
        TRUSTED_PROXY_COUNT: '0',
        SYNAPSE_REPO_ENDPOINT: DEV_REPO_ENDPOINT,
        SYNAPSE_PORTAL_ENDPOINT: `${APP_ORIGIN}/`,
      },
      url: `${APP_ORIGIN}/healthz`,
      reuseExistingServer: !isCI,
      stdout: 'pipe',
    },
    ...(isServerOnly
      ? []
      : [
          {
            // Vite listens on `localhost`, which may resolve to IPv6 only, so it is bound to the origin's address
            command: `pnpm --filter SageAccountWeb preview --host ${oneSageUrl.hostname} --port ${oneSageUrl.port} --strictPort`,
            url: ONE_SAGE_ORIGIN,
            reuseExistingServer: !isCI,
            stdout: 'pipe' as const,
          },
        ]),
  ],
})
