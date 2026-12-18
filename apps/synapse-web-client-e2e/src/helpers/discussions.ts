import { expect, type Locator, type Page } from '@playwright/test'
import { defaultExpectTimeout } from '../../playwright.config'
import { testAuth } from '../fixtures/authenticatedUserPages'
import { entityUrlPathname } from './entities'
import { dismissHoverCards } from './utils'

/** The project's Discussion tab, showing its thread list. */
export function getDiscussionListPath(projectId: string) {
  return `${entityUrlPathname(projectId)}/discussion/`
}

export function getDiscussionThreadPath(projectId: string, threadId: number) {
  return `${entityUrlPathname(projectId)}/discussion/threadId=${threadId}`
}

/**
 * The thread shown on a thread page. DiscussionThread and each DiscussionReply are `article`s, the replies inside the
 * thread's, and only the thread has the reply sort controls.
 */
export function getDiscussionThread(page: Page) {
  return page
    .getByRole('article')
    .filter({ has: page.getByRole('button', { name: 'Date Posted' }) })
}

export function getDiscussionReplies(page: Page) {
  return getDiscussionThread(page).getByRole('article')
}

/** The markdown textbox of a thread or reply editor (ForumThreadEditor's MarkdownEditor). */
export function getMarkdownTextbox(container: Page | Locator) {
  return container.getByRole('textbox', { name: 'markdown', exact: true })
}

export async function expectDiscussionPageLoaded(
  page: Page,
  projectId: string,
  expectTimeout: number = defaultExpectTimeout,
) {
  await testAuth.step('Discussion thread list has loaded', async () => {
    await page.waitForURL(getDiscussionListPath(projectId))
    await expect(page.getByRole('heading', { name: 'Discussion' })).toBeVisible(
      { timeout: expectTimeout },
    )
    await expect(page.getByRole('button', { name: 'New Thread' })).toBeVisible({
      timeout: expectTimeout,
    })
    // ForumSearch's `type="search"` input
    await expect(
      page.getByRole('searchbox', { name: 'Search discussions' }),
    ).toBeVisible({ timeout: expectTimeout })
  })
}

export async function expectDiscussionThreadLoaded(
  page: Page,
  threadId: number,
  threadTitle: string,
  threadBody: string,
  projectId: string,
) {
  await testAuth.step('Discussion thread has loaded', async () => {
    await page.waitForURL(getDiscussionThreadPath(projectId, threadId))
    // The thread is usually opened by clicking its title, so the cursor may rest on the author's badge
    await dismissHoverCards(page)
    await expect(
      page.getByRole('heading', { name: 'Discussion' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Show All Threads' }),
    ).toBeVisible({ timeout: defaultExpectTimeout * 3 }) // the thread response can be slow

    const discussionThread = getDiscussionThread(page)
    await expect(
      discussionThread.getByRole('button', { name: 'Most Recent' }),
    ).toBeVisible()
    await expect(
      discussionThread.getByRole('heading', { name: threadTitle }),
    ).toBeVisible()
    await expect(discussionThread.getByText(threadBody)).toBeVisible()
  })
}
