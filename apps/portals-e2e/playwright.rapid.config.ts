import { defineConfig, devices } from '@playwright/test'
import { STORYBOOK_ORIGIN } from './rapid/rapidDemo'

const baseURL = STORYBOOK_ORIGIN
const viewport = { width: 1600, height: 1000 }

/**
 * Records the RAPID executor flow through Storybook stories that run against a local Synapse
 * (see the specs in `rapid/`). Each step leaves a video and screenshots in the output directory.
 */
export default defineConfig({
  testDir: './rapid',
  outputDir: process.env.RAPID_DEMO_OUTPUT_DIR ?? 'test-results/rapid',
  // The specs are one flow, in order, against one backend.
  fullyParallel: false,
  workers: 1,
  // A batch runs on rapid-intake in LocalStack Lambda, which starts slowly
  timeout: 15 * 60 * 1000,
  expect: { timeout: 30 * 1000 },
  reporter: 'list',
  use: {
    baseURL,
    video: 'on',
    screenshot: 'on',
    // A trace records the requests' bearer tokens
    trace: 'off',
    viewport,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport },
    },
  ],
  webServer: {
    command: 'pnpm nx run synapse-react-client:start',
    url: baseURL,
    reuseExistingServer: true,
    timeout: 10 * 60 * 1000,
  },
})
