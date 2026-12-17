import { expect, type Page } from '@playwright/test'
import { defaultExpectTimeout } from '../../playwright.config'

// The first page load of a run may wait for the app server's first render and for Synapse
const APP_READY_TIMEOUT = 2 * 60 * 1000

/**
 * Waits until the page runs in the browser and its view has loaded. The server renders a place as a summary with a
 * spinner (`PlaceSummary`); the view replaces it only after hydration and shows a spinner (`SynapseSpinner`,
 * role `progressbar`) while its code or first data loads. So a page `main` with no progressbar left is hydrated and
 * showing its content.
 */
export async function waitForAppReady(page: Page) {
  const main = page.getByRole('main')
  await expect(main).toBeVisible({ timeout: APP_READY_TIMEOUT })
  await expect(main.getByRole('progressbar')).toHaveCount(0, {
    timeout: APP_READY_TIMEOUT,
  })
}

/** Closes the alert (a toast or banner) with the text, once it shows. */
export async function dismissAlert(page: Page, alertText: string) {
  const alert = page.getByRole('alert').filter({ hasText: alertText })
  // Alerts can follow slow requests, e.g. creating a file
  await expect(alert).toBeVisible({ timeout: defaultExpectTimeout * 3 })
  await alert.getByRole('button', { name: 'Close' }).click()
  await expect(alert).not.toBeVisible()
}

/**
 * The cursor may come to rest on a user badge after a click (e.g. after navigating, the badge renders where the
 * clicked element was). That opens the badge's hover card, an MUI Popover that aria-hides the rest of the page, so
 * role-based locators find nothing. Moves the cursor off any badge and waits for the card to close.
 */
export async function dismissHoverCards(page: Page) {
  await page.mouse.move(0, 0)
  await expect(page.locator('.MuiPopover-root')).toHaveCount(0)
}
