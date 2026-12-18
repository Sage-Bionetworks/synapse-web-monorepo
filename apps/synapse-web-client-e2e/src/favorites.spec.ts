import { expect, type Page } from '@playwright/test'
import { testAuth } from './fixtures/authenticatedUserPages'
import { entityUrlPathname, type Project } from './helpers/entities'
import { APP_ORIGIN } from './helpers/origins'
import {
  goToDashboard,
  goToDashboardPage,
  reloadDashboardPage,
} from './helpers/testUser'

// A public project on the backend dev stack, owned by its swc-e2e-admin user, shared by every run: the spec needs it to
// stay public and keep this name
const PUBLIC_PROJECT: Project = {
  name: 'swc-e2e-test-project',
  id: 'syn12366772',
}

async function expectFavoritesPageLoaded(page: Page) {
  await expect(
    page.getByRole('heading', { name: 'Your Favorites' }),
  ).toBeVisible()
  await expect(page.getByPlaceholder('Favorite Name')).toBeVisible()
}

async function goToFavorites(page: Page) {
  await page.getByLabel('Favorites', { exact: true }).click()
  await expectFavoritesPageLoaded(page)
}

async function expectProjectPageLoaded(
  page: Page,
  projectName: string,
  projectId: string,
) {
  // the default tab depends on the project's content, so only check the project itself, in this app
  await page.waitForURL(
    url =>
      url.origin === APP_ORIGIN &&
      url.pathname.startsWith(entityUrlPathname(projectId)),
  )
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible()
}

testAuth.describe('Favorites', () => {
  testAuth('should be visible', async ({ userPage }) => {
    await goToDashboard(userPage)
    await goToFavorites(userPage)
  })

  testAuth(
    'should be able to favorite and unfavorite a project',
    async ({ userPage }) => {
      // FavoriteButton is disabled while it saves the change, then named for the next one
      const addFavorite = userPage.getByRole('button', {
        name: 'Add to Favorites',
        exact: true,
      })
      const removeFavorite = userPage.getByRole('button', {
        name: 'Remove from Favorites',
        exact: true,
      })
      const projectLink = userPage.getByRole('link', {
        name: PUBLIC_PROJECT.name,
      })

      await testAuth.step('user goes to public project', async () => {
        await goToDashboardPage(userPage, entityUrlPathname(PUBLIC_PROJECT.id))
        await expectProjectPageLoaded(
          userPage,
          PUBLIC_PROJECT.name,
          PUBLIC_PROJECT.id,
        )
      })

      await testAuth.step('user favorites project', async () => {
        await expect(addFavorite).toBeVisible()
        await expect(removeFavorite).not.toBeVisible()

        await addFavorite.click()

        await expect(addFavorite).not.toBeVisible()
        await expect(removeFavorite).toBeVisible()
        await expect(removeFavorite).toBeEnabled()
      })

      await testAuth.step(
        'user views project on their favorites page',
        async () => {
          await goToFavorites(userPage)
          await expect(projectLink).toBeVisible()
        },
      )

      await testAuth.step(
        'user navigates to project from favorites',
        async () => {
          await projectLink.click()

          await expectProjectPageLoaded(
            userPage,
            PUBLIC_PROJECT.name,
            PUBLIC_PROJECT.id,
          )
        },
      )

      await testAuth.step('user removes project as a favorite', async () => {
        await expect(addFavorite).not.toBeVisible()
        await expect(removeFavorite).toBeVisible()
        await expect(removeFavorite).toBeEnabled()

        await removeFavorite.click()

        await expect(addFavorite).toBeVisible()
        await expect(addFavorite).toBeEnabled()
        await expect(removeFavorite).not.toBeVisible()
      })

      await testAuth.step(
        'User does not have project listed on their favorites page',
        async () => {
          await goToFavorites(userPage)

          // Reloading shows the list as the server has it, not the app's cached copy
          await reloadDashboardPage(userPage)
          await expectFavoritesPageLoaded(userPage)

          await expect(projectLink).not.toBeVisible()
        },
      )
    },
  )
})
