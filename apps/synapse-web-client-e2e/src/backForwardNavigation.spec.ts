import { expect, type Page } from '@playwright/test'
import { testAuth } from './fixtures/authenticatedUserPages'
import {
  createFolder,
  createWikiPage,
  entityUrlPathname,
  generateEntityName,
  type Project,
} from './helpers/entities'
import {
  setupProject,
  teardownProjectsAndFileHandles,
} from './helpers/setupTeardown'
import { userPrefix } from './helpers/userConfig'
import { waitForAppReady } from './helpers/utils'

// SWC-6153: browser Back/Forward must show the page for the URL, without reloading the app

const rootWikiText = 'Root wiki page for back/forward navigation'
const subpageTitle = 'Back forward subpage'
const subpageText = 'Wiki subpage for back/forward navigation'

let userProject: Project
let folderName: string
let folderId: string
let subpageId: string

// Set on the window once the app has loaded. A full page load clears it.
const setNoReloadMarker = async (page: Page) => {
  await page.evaluate(() => {
    ;(window as unknown as Record<string, unknown>).swcBackForwardMarker = true
  })
}

const expectNoReload = async (page: Page) => {
  expect(
    await page.evaluate(
      () => (window as unknown as Record<string, unknown>).swcBackForwardMarker,
    ),
  ).toBe(true)
}

const goBack = async (page: Page) => {
  await page.evaluate(() => window.history.back())
}

const goForward = async (page: Page) => {
  await page.evaluate(() => window.history.forward())
}

// Entity page titles are `<name> - <entity ID> - <tab>` (getEntityPageTitle)
const expectWikiTab = async (page: Page) => {
  await page.waitForURL(`${entityUrlPathname(userProject.id)}/wiki/**`)
  await expect(page.getByText(rootWikiText)).toBeVisible()
  await expect(page).toHaveTitle(/ - Wiki$/)
}

const expectFilesTab = async (page: Page) => {
  await page.waitForURL(`${entityUrlPathname(userProject.id)}/files/`)
  await expect(page.getByRole('link', { name: folderName })).toBeVisible()
  await expect(page).toHaveTitle(/ - Files$/)
}

const expectFolderPage = async (page: Page) => {
  await page.waitForURL(entityUrlPathname(folderId))
  await expect(page).toHaveTitle(new RegExp(`^${folderName} - ${folderId}`))
}

const expectSubpage = async (page: Page) => {
  await page.waitForURL(
    `${entityUrlPathname(userProject.id)}/wiki/${subpageId}`,
  )
  await expect(page.getByText(subpageText)).toBeVisible()
  await expect(page.getByText(rootWikiText)).not.toBeVisible()
}

const openProjectWiki = async (page: Page) => {
  await page.goto(`${entityUrlPathname(userProject.id)}/wiki/`)
  await waitForAppReady(page)
  await expectWikiTab(page)
  await setNoReloadMarker(page)
}

testAuth.describe('Back/Forward navigation', () => {
  testAuth.beforeAll(async ({ users }) => {
    userProject = await setupProject(users, userPrefix)
    const { accessToken } = users[userPrefix]
    folderName = generateEntityName('folder')
    folderId = await createFolder(folderName, userProject.id, accessToken)
    const rootWiki = await createWikiPage(
      userProject.id,
      { title: userProject.name, markdown: rootWikiText },
      accessToken,
    )
    const subpage = await createWikiPage(
      userProject.id,
      { title: subpageTitle, markdown: subpageText, parentWikiId: rootWiki.id },
      accessToken,
    )
    subpageId = subpage.id!
  })

  testAuth.afterAll(async () => {
    testAuth.slow()
    if (userProject?.id) {
      await teardownProjectsAndFileHandles([userProject], [])
    }
  })

  testAuth('entity page tabs and folders', async ({ userPage: page }) => {
    await testAuth.step('open the project wiki', async () => {
      await openProjectWiki(page)
    })

    await testAuth.step('open the Files tab, then a folder', async () => {
      await page.getByRole('tab', { name: 'Files', exact: true }).click()
      await expectFilesTab(page)
      await page.getByRole('link', { name: folderName }).click()
      await expectFolderPage(page)
    })

    await testAuth.step(
      'Back to the Files tab, then the Wiki tab',
      async () => {
        await goBack(page)
        await expectFilesTab(page)
        await goBack(page)
        await expectWikiTab(page)
        await expectNoReload(page)
      },
    )

    await testAuth.step(
      'Forward to the Files tab, then the folder',
      async () => {
        await goForward(page)
        await expectFilesTab(page)
        await goForward(page)
        await expectFolderPage(page)
        await expectNoReload(page)
      },
    )
  })

  testAuth('wiki subpages', async ({ userPage: page }) => {
    await testAuth.step('open the project wiki', async () => {
      await openProjectWiki(page)
    })

    await testAuth.step('open the subpage', async () => {
      await page.getByRole('link', { name: subpageTitle }).click()
      await expectSubpage(page)
    })

    await testAuth.step(
      'Back to the root page, Forward to the subpage',
      async () => {
        await goBack(page)
        await expectWikiTab(page)
        await expect(page.getByText(subpageText)).not.toBeVisible()
        await goForward(page)
        await expectSubpage(page)
        await expectNoReload(page)
      },
    )

    await testAuth.step('Back and Forward again', async () => {
      // Showing the root page again must not have dropped the Forward entry
      await goBack(page)
      await expectWikiTab(page)
      await goForward(page)
      await expectSubpage(page)
      await expectNoReload(page)
    })
  })
})
