import {
  MOCK_FILE_ENTITY_ID,
  MOCK_FILE_NAME,
} from '@/mocks/entity/mockFileEntity'
import { createMockWikiHistorySnapshots } from '@/mocks/mockWikiHistory'
import {
  getWikiHeaderTreeHandler,
  getWikiHistoryHandler,
} from '@/mocks/msw/handlers/wikiHandlers'
import { mockEntityRootWikiPage, mockEntityWikiPage } from '@/mocks/mockWiki'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import { YOU_ARE_NOT_AUTHORIZED_MESSAGE } from '@/components/error/ErrorBanner'
import WikiPage, { WikiPageProps } from './WikiPage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function renderWikiPage(props: Partial<WikiPageProps> = {}) {
  return render(
    <MemoryRouter>
      <WikiPage
        wikiPage={{
          ownerObjectType: ObjectType.ENTITY,
          ownerObjectId: MOCK_FILE_ENTITY_ID,
        }}
        getWikiPagePath={wikiPageId => `/pages/${wikiPageId}`}
        {...props}
      />
    </MemoryRouter>,
    { wrapper: createWrapper() },
  )
}

describe('WikiPage', () => {
  it("shows an entity wiki's root page beside its page tree, without a title", async () => {
    renderWikiPage()

    expect(
      await screen.findByText(mockEntityRootWikiPage.markdown),
    ).toBeVisible()
    const tree = await screen.findByRole('navigation', { name: 'Wiki pages' })
    expect(
      await within(tree).findByRole('link', { name: mockEntityWikiPage.title }),
    ).toHaveAttribute('href', `/pages/${mockEntityWikiPage.id}`)
    // The root is labelled with the entity's name
    expect(
      await within(tree).findByRole('link', { name: MOCK_FILE_NAME }),
    ).toHaveAttribute('href', `/pages/${mockEntityRootWikiPage.id}`)
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
    expect(
      screen.getByText(/^Wiki created on .* and last modified on/),
    ).toBeVisible()
  })

  it("titles a subpage with the page's title", async () => {
    renderWikiPage({
      wikiPage: {
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: MOCK_FILE_ENTITY_ID,
        wikiPageId: mockEntityWikiPage.id,
      },
    })

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: mockEntityWikiPage.title,
      }),
    ).toBeVisible()
    expect(screen.getByText(mockEntityWikiPage.markdown)).toBeVisible()
  })

  it("renders the page's markdown headings as plain HTML headings", async () => {
    server.use(
      http.get(
        `${REPO}/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki/${mockEntityRootWikiPage.id}`,
        () =>
          HttpResponse.json({
            ...mockEntityRootWikiPage,
            markdown: '## A section',
          }),
      ),
    )
    renderWikiPage()

    expect(
      await screen.findByRole('heading', { level: 2, name: 'A section' }),
    ).not.toHaveClass('MuiTypography-root')
  })

  it('says there is no content for an owner without a wiki', async () => {
    renderWikiPage({
      wikiPage: { ownerObjectType: ObjectType.ENTITY, ownerObjectId: 'syn999' },
    })

    expect(await screen.findByText('There is no content.')).toBeVisible()
  })

  it('shows the root page instead of a page that does not exist, saying so', async () => {
    renderWikiPage({
      wikiPage: {
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: MOCK_FILE_ENTITY_ID,
        wikiPageId: '999',
      },
      fallsBackToRootPage: true,
    })

    expect(
      await screen.findByText(
        'Wiki not found (id=999), loading root wiki page instead.',
      ),
    ).toBeVisible()
    expect(
      await screen.findByText(mockEntityRootWikiPage.markdown),
    ).toBeVisible()
    // The tree shows the root page, which is on screen, not the missing one
    const tree = await screen.findByRole('navigation', { name: 'Wiki pages' })
    expect(
      within(tree).getByRole('link', { name: MOCK_FILE_NAME }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('shows the error when the page cannot be read', async () => {
    server.use(
      http.get(
        `${REPO}/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki/${mockEntityWikiPage.id}`,
        () =>
          HttpResponse.json(
            { reason: 'You lack READ access to the requested entity.' },
            { status: 403 },
          ),
      ),
    )
    renderWikiPage({
      wikiPage: {
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: MOCK_FILE_ENTITY_ID,
        wikiPageId: mockEntityWikiPage.id,
      },
    })

    expect(
      await screen.findByText(YOU_ARE_NOT_AUTHORIZED_MESSAGE),
    ).toBeVisible()
    expect(screen.queryByText(mockEntityWikiPage.markdown)).toBeNull()
  })

  /** The root page has two versions; version 0 has `firstVersion`'s markdown, or fails with `firstVersionStatus`. */
  function serveTwoVersions({
    firstVersion = 'The first version',
    firstVersionStatus = 200,
  }: { firstVersion?: string; firstVersionStatus?: number } = {}) {
    server.use(
      getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(2)),
      http.get(
        `${REPO}/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki/${mockEntityRootWikiPage.id}`,
        ({ request }) =>
          new URL(request.url).searchParams.get('wikiVersion') === '0'
            ? HttpResponse.json(
                firstVersionStatus === 200
                  ? { ...mockEntityRootWikiPage, markdown: firstVersion }
                  : { reason: 'The version could not be read' },
                { status: firstVersionStatus },
              )
            : HttpResponse.json(mockEntityRootWikiPage),
      ),
    )
  }

  async function previewFirstVersion() {
    await userEvent.click(
      await screen.findByRole('button', { name: 'Wiki Revision History' }),
    )
    await userEvent.click(
      await screen.findByRole('button', { name: 'Preview' }),
    )
  }

  it('shows an older version picked from the history until the reader returns to the current one', async () => {
    serveTwoVersions()
    renderWikiPage()

    await previewFirstVersion()

    expect(await screen.findByText('The first version')).toBeVisible()
    expect(
      screen.getByText('You are viewing an old version of this page.'),
    ).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: 'View the current version' }),
    )

    expect(
      await screen.findByText(mockEntityRootWikiPage.markdown),
    ).toBeVisible()
    expect(
      screen.queryByText('You are viewing an old version of this page.'),
    ).toBeNull()
  })

  it("renders an older version's markdown headings as plain HTML headings", async () => {
    serveTwoVersions({ firstVersion: '## Old section' })
    renderWikiPage()

    await previewFirstVersion()

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Old section' }),
    ).not.toHaveClass('MuiTypography-root')
  })

  it('says an older version without content has none, rather than showing the current content', async () => {
    serveTwoVersions({ firstVersion: '' })
    renderWikiPage()

    await previewFirstVersion()

    expect(await screen.findByText('There is no content.')).toBeVisible()
    expect(screen.queryByText(mockEntityRootWikiPage.markdown)).toBeNull()
  })

  it('shows why an older version could not be read', async () => {
    serveTwoVersions({ firstVersionStatus: 500 })
    renderWikiPage()

    await previewFirstVersion()

    expect(
      await screen.findByText('The version could not be read'),
    ).toBeVisible()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  /** The same WikiPage, showing another page of the mock entity's wiki */
  function pageOfMockWiki(wikiPageId?: string) {
    return (
      <MemoryRouter>
        <WikiPage
          wikiPage={{
            ownerObjectType: ObjectType.ENTITY,
            ownerObjectId: MOCK_FILE_ENTITY_ID,
            wikiPageId,
          }}
          getWikiPagePath={wikiPageId => `/pages/${wikiPageId}`}
        />
      </MemoryRouter>
    )
  }

  it('drops the previewed version when the reader returns to a page already shown', async () => {
    serveTwoVersions()
    // The subpage is loaded first, so returning to it shows it at once rather than after a spinner
    const { rerender } = render(pageOfMockWiki(mockEntityWikiPage.id), {
      wrapper: createWrapper(),
    })
    await screen.findByText(mockEntityWikiPage.markdown)
    rerender(pageOfMockWiki())
    await previewFirstVersion()
    await screen.findByText('The first version')

    rerender(pageOfMockWiki(mockEntityWikiPage.id))

    expect(await screen.findByText(mockEntityWikiPage.markdown)).toBeVisible()
    expect(
      screen.queryByText('You are viewing an old version of this page.'),
    ).toBeNull()
  })

  describe('restoring a version', () => {
    const RESTORED_MARKDOWN = 'The restored first version'

    /**
     * The root page has two versions. Restoring version 0 makes its markdown the current page's. Returns the
     * paths of the restorations requested.
     */
    function serveRestorableVersions() {
      const restorations: string[] = []
      let isRestored = false
      server.use(
        getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(2)),
        http.get(
          `${REPO}/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki/${mockEntityRootWikiPage.id}`,
          ({ request }) =>
            HttpResponse.json({
              ...mockEntityRootWikiPage,
              markdown:
                isRestored ||
                new URL(request.url).searchParams.get('wikiVersion') === '0'
                  ? RESTORED_MARKDOWN
                  : mockEntityRootWikiPage.markdown,
            }),
        ),
        http.put(
          `${REPO}/repo/v1/entity/:ownerId/wiki2/:wikiId/:wikiVersion`,
          ({ request, params }) => {
            restorations.push(new URL(request.url).pathname)
            isRestored = true
            return HttpResponse.json({ id: params.wikiId })
          },
        ),
      )
      return restorations
    }

    async function confirmRestoration() {
      await userEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: 'OK',
        }),
      )
    }

    it('offers no restoration to a reader who cannot edit the wiki', async () => {
      serveRestorableVersions()
      renderWikiPage()

      await previewFirstVersion()

      await screen.findByText(RESTORED_MARKDOWN)
      expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull()
      expect(screen.queryByRole('columnheader', { name: 'Restore' })).toBeNull()
    })

    it('restores the previewed version from its alert, then shows the current version', async () => {
      const restorations = serveRestorableVersions()
      renderWikiPage({ canEdit: true })
      await previewFirstVersion()
      const alert = await screen.findByRole('alert')

      await userEvent.click(
        within(alert).getByRole('button', { name: 'Restore' }),
      )
      await confirmRestoration()

      await waitFor(() =>
        expect(
          screen.queryByText('You are viewing an old version of this page.'),
        ).toBeNull(),
      )
      expect(restorations).toEqual([
        `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki2/${mockEntityRootWikiPage.id}/0`,
      ])
      // The current version, reloaded, is the restored one
      expect(await screen.findByText(RESTORED_MARKDOWN)).toBeVisible()
    })

    it("restores a version from the history, reloading the current version's content", async () => {
      const restorations = serveRestorableVersions()
      renderWikiPage({ canEdit: true })
      await screen.findByText(mockEntityRootWikiPage.markdown)
      await userEvent.click(
        screen.getByRole('button', { name: 'Wiki Revision History' }),
      )

      await userEvent.click(
        await screen.findByRole('button', { name: 'Restore' }),
      )
      await confirmRestoration()

      expect(await screen.findByText(RESTORED_MARKDOWN)).toBeVisible()
      expect(restorations).toHaveLength(1)
      expect(
        screen.queryByText('You are viewing an old version of this page.'),
      ).toBeNull()
    })
  })

  it('hides and shows the page tree', async () => {
    renderWikiPage()
    await screen.findByRole('navigation', { name: 'Wiki pages' })

    await userEvent.click(screen.getByRole('button', { name: '« Hide Pages' }))

    expect(screen.queryByRole('navigation', { name: 'Wiki pages' })).toBeNull()
    const showButton = screen.getByRole('button', { name: 'Show Pages »' })
    expect(showButton).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(showButton)

    expect(screen.getByRole('navigation', { name: 'Wiki pages' })).toBeVisible()
  })

  it('keeps the pages hidden while the reader moves to another page', async () => {
    const { rerender } = renderWikiPage()
    await screen.findByRole('navigation', { name: 'Wiki pages' })
    await userEvent.click(screen.getByRole('button', { name: '« Hide Pages' }))

    rerender(pageOfMockWiki(mockEntityWikiPage.id))

    expect(await screen.findByText(mockEntityWikiPage.markdown)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Show Pages »' })).toBeVisible()
  })

  it('shows the page order editor in place of the page tree while reordering, until the user is done', async () => {
    const onReorderDone = vi.fn()
    const wikiPageWhileReordering = (isReorderingPages: boolean) => (
      <MemoryRouter>
        <WikiPage
          wikiPage={{
            ownerObjectType: ObjectType.ENTITY,
            ownerObjectId: MOCK_FILE_ENTITY_ID,
          }}
          getWikiPagePath={wikiPageId => `/pages/${wikiPageId}`}
          isReorderingPages={isReorderingPages}
          onReorderDone={onReorderDone}
        />
      </MemoryRouter>
    )
    const { rerender } = render(wikiPageWhileReordering(true), {
      wrapper: createWrapper(),
    })

    expect(
      await screen.findByRole('heading', { name: 'Edit Order' }),
    ).toBeVisible()
    // The order editor lists the pages once the tree has loaded, and the tree stays out of sight
    expect(
      await screen.findByRole('button', { name: mockEntityWikiPage.title }),
    ).toBeVisible()
    expect(screen.queryByRole('navigation', { name: 'Wiki pages' })).toBeNull()
    expect(screen.queryByRole('button', { name: '« Hide Pages' })).toBeNull()
    expect(
      await screen.findByText(mockEntityRootWikiPage.markdown),
    ).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onReorderDone).toHaveBeenCalledTimes(1)

    rerender(wikiPageWhileReordering(false))

    expect(screen.queryByRole('heading', { name: 'Edit Order' })).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Wiki pages' })).toBeVisible()
  })

  describe('a wiki whose page 126 has a subpage', () => {
    beforeEach(() => {
      // The mock wiki page handler serves each of these pages by its ID
      server.use(
        getWikiHeaderTreeHandler(REPO, [
          { id: '127', title: '' },
          { id: '128', title: '', parentId: '127' },
          { id: '124', title: '', parentId: '127' },
          { id: '126', title: '', parentId: '127' },
          { id: '125', title: '', parentId: '126' },
        ]),
      )
    })

    async function collapsePage126() {
      const tree = await screen.findByRole('navigation', { name: 'Wiki pages' })
      // On a subpage every page with subpages starts expanded
      await within(tree).findByRole('link', { name: '125' })
      const toggles = within(tree).getAllByRole('button', {
        name: 'Collapse Wiki tree',
      })
      await userEvent.click(toggles.at(-1)!)
      // The branch closes with a transition before its pages leave the document
      await waitFor(() =>
        expect(within(tree).queryByRole('link', { name: '125' })).toBeNull(),
      )
    }

    it("keeps the tree's collapsed pages collapsed while the reader moves to another page", async () => {
      const { rerender } = render(pageOfMockWiki('128'), {
        wrapper: createWrapper(),
      })
      await collapsePage126()

      rerender(pageOfMockWiki('124'))

      await screen.findByText(/^Wiki created on/)
      expect(screen.queryByRole('link', { name: '125' })).toBeNull()
    })

    it("keeps the tree's collapsed pages collapsed when the reader hides and shows the pages", async () => {
      render(pageOfMockWiki('128'), { wrapper: createWrapper() })
      await collapsePage126()

      await userEvent.click(
        screen.getByRole('button', { name: '« Hide Pages' }),
      )
      await userEvent.click(
        screen.getByRole('button', { name: 'Show Pages »' }),
      )

      expect(screen.getByRole('link', { name: '126' })).toBeVisible()
      expect(screen.queryByRole('link', { name: '125' })).toBeNull()
    })
  })

  it('says there is no content for a missing page when it does not fall back to the root page', async () => {
    renderWikiPage({
      wikiPage: {
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: MOCK_FILE_ENTITY_ID,
        wikiPageId: '999',
      },
    })

    expect(await screen.findByText('There is no content.')).toBeVisible()
  })

  it('shows no page tree for a wiki that an entity does not own', async () => {
    // An entity with this ID would have subpages
    server.use(
      getWikiHeaderTreeHandler(REPO, [
        { id: '123', title: '' },
        { id: '9', title: 'Sub', parentId: '123' },
      ]),
    )
    renderWikiPage({
      wikiPage: {
        ownerObjectType: ObjectType.ACCESS_REQUIREMENT,
        ownerObjectId: '1',
        wikiPageId: '123',
      },
    })

    await screen.findByText(/^Wiki created on/)
    expect(screen.queryByRole('navigation', { name: 'Wiki pages' })).toBeNull()
  })
})
