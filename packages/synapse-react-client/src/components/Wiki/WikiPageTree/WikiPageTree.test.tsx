import { V2WikiHeader } from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useParams } from 'react-router'
import WikiPageTree from './WikiPageTree'
import { buildWikiTree } from './wikiTree'

const ENTITY_ID = 'syn123'
const ROOT_TITLE = 'My Project'

const HEADERS: V2WikiHeader[] = [
  { id: '1', title: '' },
  { id: '2', title: 'Getting started', parentId: '1' },
  { id: '3', title: 'Data', parentId: '1' },
  { id: '4', title: '', parentId: '1' },
  { id: '5', title: 'Raw data', parentId: '3' },
  { id: '6', title: 'Sequencing', parentId: '5' },
  { id: '8', title: 'Installation', parentId: '2' },
]
const ROOT = buildWikiTree(HEADERS)!

function getWikiPagePath(wikiPageId: string) {
  return `/${ENTITY_ID}/wiki/${wikiPageId}`
}

function WikiPageTreeAtRoute() {
  const { wikiPageId } = useParams()
  return (
    <WikiPageTree
      root={ROOT}
      currentWikiPageId={wikiPageId}
      rootTitle={ROOT_TITLE}
      getWikiPagePath={getWikiPagePath}
    />
  )
}

function renderTree(initialPath = `/${ENTITY_ID}/wiki`) {
  const router = createMemoryRouter(
    [
      {
        path: '/:entityId/wiki/:wikiPageId?',
        element: <WikiPageTreeAtRoute />,
      },
    ],
    { initialEntries: [initialPath] },
  )
  return render(<RouterProvider router={router} />)
}

function getItem(linkName: string) {
  return screen.getByRole('link', { name: linkName }).closest('li')!
}

describe('WikiPageTree', () => {
  it('links every listed page to its path, labelling the root with the root title and untitled pages with their ID', () => {
    renderTree()

    expect(screen.getByRole('link', { name: ROOT_TITLE })).toHaveAttribute(
      'href',
      getWikiPagePath('1'),
    )
    expect(
      screen.getByRole('link', { name: 'Getting started' }),
    ).toHaveAttribute('href', getWikiPagePath('2'))
    expect(screen.getByRole('link', { name: '4' })).toHaveAttribute(
      'href',
      getWikiPagePath('4'),
    )
  })

  it('on the root page, marks the root current and lists its subpages with theirs collapsed', () => {
    renderTree()

    expect(screen.getByRole('link', { name: ROOT_TITLE })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Data' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      screen.queryByRole('link', { name: 'Raw data' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Installation' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getAllByRole('button', { name: 'Expand Wiki tree' }),
    ).toHaveLength(2)
  })

  it('on a subpage, marks it current and expands every page with subpages', () => {
    renderTree(getWikiPagePath('6'))

    expect(screen.getByRole('link', { name: 'Sequencing' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: ROOT_TITLE })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      screen.getByRole('link', { name: 'Installation' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Expand Wiki tree' }),
    ).not.toBeInTheDocument()
  })

  it('expands and collapses a page', async () => {
    const user = userEvent.setup()
    renderTree()

    const expandData = within(getItem('Data')).getByRole('button', {
      name: 'Expand Wiki tree',
    })
    await user.click(expandData)
    expect(
      await screen.findByRole('link', { name: 'Raw data' }),
    ).toHaveAttribute('href', getWikiPagePath('5'))

    await user.click(
      within(getItem('Raw data')).getByRole('button', {
        name: 'Expand Wiki tree',
      }),
    )
    expect(
      await screen.findByRole('link', { name: 'Sequencing' }),
    ).toBeInTheDocument()

    const collapseData = within(getItem('Data')).getAllByRole('button', {
      name: 'Collapse Wiki tree',
    })[0]
    expect(collapseData).toHaveAttribute('aria-expanded', 'true')
    await user.click(collapseData)
    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: 'Raw data' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('moves the current page and lists its subpages when a page link is followed', async () => {
    const user = userEvent.setup()
    renderTree()

    await user.click(screen.getByRole('link', { name: 'Data' }))

    expect(screen.getByRole('link', { name: 'Data' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: ROOT_TITLE })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      await screen.findByRole('link', { name: 'Raw data' }),
    ).toBeInTheDocument()
  })

  it('keeps pages the user collapsed collapsed when another page is shown', async () => {
    const user = userEvent.setup()
    renderTree(getWikiPagePath('6'))

    await user.click(
      within(getItem('Getting started')).getByRole('button', {
        name: 'Collapse Wiki tree',
      }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: 'Installation' }),
      ).not.toBeInTheDocument(),
    )

    await user.click(screen.getByRole('link', { name: 'Raw data' }))

    expect(screen.getByRole('link', { name: 'Raw data' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Sequencing' })).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Installation' }),
    ).not.toBeInTheDocument()
  })

  it("reveals the shown page's path even through a page the user collapsed", async () => {
    const user = userEvent.setup()
    renderTree(getWikiPagePath('6'))

    await user.click(
      within(getItem('Raw data')).getByRole('button', {
        name: 'Collapse Wiki tree',
      }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: 'Sequencing' }),
      ).not.toBeInTheDocument(),
    )

    await user.click(screen.getByRole('link', { name: 'Raw data' }))

    expect(
      await screen.findByRole('link', { name: 'Sequencing' }),
    ).toBeInTheDocument()
  })
})
