import { expect, type Page } from '@playwright/test'
import { testAuth } from './fixtures/authenticatedUserPages'
import {
  deleteProject,
  generateEntityName,
  getEntityIdFromPathname,
} from './helpers/entities'
import { getAdminPAT, goToDashboard } from './helpers/testUser'
import { dismissAlert } from './helpers/utils'

const PROJECT_NAME = generateEntityName('project')
let projectId: string | undefined = undefined

async function createProject(page: Page, projectName: string) {
  await page.getByLabel('Projects', { exact: true }).click()
  // The projects dashboard has its own Create a New Project button. The nav drawer's opens in a modal drawer that
  // hides the rest of the page from assistive technology, so one button is left once the drawer is open.
  const createProjectButton = page.getByRole('button', {
    name: 'Create a New Project',
  })
  await expect(createProjectButton).toHaveCount(1)
  await createProjectButton.click()

  const projectNameInput = page.getByLabel('Project Name')
  await projectNameInput.fill(projectName)
  await expect(projectNameInput).toHaveValue(projectName)

  await page.getByRole('button', { name: 'Save' }).click()
}

// Run multiple describes in parallel, but run tests inside each describe in order
// ...tests within describe expect afterAll to be run with the same users, i.e. on the same worker
// https://playwright.dev/docs/api/class-test#test-describe-configure
testAuth.describe.configure({ mode: 'serial' })

testAuth.describe('Projects', () => {
  testAuth('should create a project', async ({ userPage }) => {
    await testAuth.step(
      'should create a project with a unique name',
      async () => {
        await goToDashboard(userPage)
        await createProject(userPage, PROJECT_NAME)
        await expect(
          userPage.getByRole('heading', { name: PROJECT_NAME }),
        ).toBeVisible()
        // A new project's wiki has no page yet, so its Tools menu holds only Delete Wiki Page, shown as a button
        await expect(
          userPage.getByRole('button', { name: 'Delete Wiki Page' }),
        ).toBeVisible()
        projectId = getEntityIdFromPathname(new URL(userPage.url()).pathname)
      },
    )

    await testAuth.step(
      'should show an alert when creating a project with an existing name',
      async () => {
        await createProject(userPage, PROJECT_NAME)
        await expect(
          userPage.getByText(/an entity with the name.*already exists/i),
        ).toBeVisible()
        await userPage.getByRole('button', { name: 'Cancel' }).click()
        await expect(
          userPage.getByText('Create a new Project', { exact: true }),
        ).not.toBeVisible()
        // The error is a toast. It's only exposed to the accessibility tree once the modal is closed.
        await dismissAlert(
          userPage,
          `An entity with the name: ${PROJECT_NAME} already exists`,
        )
      },
    )

    await testAuth.step('should delete project', async () => {
      await userPage.getByRole('button', { name: 'Project Tools' }).click()
      await userPage.getByRole('menuitem', { name: 'Delete Project' }).click()

      await expect(
        userPage.getByRole('heading', { name: 'Confirm Deletion' }),
      ).toBeVisible()
      await expect(
        userPage.getByText(
          `Are you sure you want to delete Project ${PROJECT_NAME}?`,
        ),
      ).toBeVisible()

      await userPage
        .getByRole('button', { name: 'Delete', exact: true })
        .click()
    })

    await testAuth.step('confirm project deleted', async () => {
      await dismissAlert(userPage, 'The Project was successfully deleted.')
      await expect(userPage.getByText(PROJECT_NAME)).not.toBeVisible()
      projectId = undefined
    })
  })

  testAuth.afterAll(async () => {
    testAuth.slow()
    // if test failed before project was deleted, then delete project here
    if (projectId) {
      await deleteProject(projectId, getAdminPAT())
    }
  })
})
