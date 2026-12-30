import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  V2WikiHeader,
  V2WikiOrderHint,
  V2WikiPage,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import WikiPageOrderEditor from './WikiPageOrderEditor'

const ENTITY_ID = 'syn123'
const ROOT_TITLE = 'My Project'
const ENTITY_PATH = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/entity/${ENTITY_ID}`
const MARKDOWN_FILE_HANDLE_ID = 'markdown-file-handle'

// My Project
// ├─ A
// │  ├─ A1
// │  │  └─ A1a
// │  └─ A2
// ├─ B
// │  └─ B1
// └─ C
const INITIAL_HEADERS: V2WikiHeader[] = [
  { id: 'root', title: '' },
  { id: 'A', title: 'A', parentId: 'root' },
  { id: 'A1', title: 'A1', parentId: 'A' },
  { id: 'A1a', title: 'A1a', parentId: 'A1' },
  { id: 'A2', title: 'A2', parentId: 'A' },
  { id: 'B', title: 'B', parentId: 'root' },
  { id: 'B1', title: 'B1', parentId: 'B' },
  { id: 'C', title: 'C', parentId: 'root' },
]

const INITIAL_OUTLINE = [
  ROOT_TITLE,
  '- A',
  '-- A1',
  '--- A1a',
  '-- A2',
  '- B',
  '-- B1',
  '- C',
]

type RecordedRequest = { method: string; path: string; body?: unknown }

let headers: V2WikiHeader[]
let orderHint: V2WikiOrderHint
let requests: RecordedRequest[]
let orderHintSaved: Promise<void> | undefined

async function record(request: Request) {
  const text = await request.clone().text()
  requests.push({
    method: request.method,
    path: new URL(request.url).pathname.replace(/^.*\/entity\/[^/]+/, ''),
    body: text ? JSON.parse(text) : undefined,
  })
}

// A wiki whose header tree, order hint and pages change as the repository's would
function useMockWiki() {
  server.use(
    http.get(`${ENTITY_PATH}/wikiheadertree2`, ({ request }) => {
      const url = new URL(request.url)
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Number(url.searchParams.get('limit') ?? headers.length)
      return HttpResponse.json({
        results: headers.slice(offset, offset + limit),
        totalNumberOfResults: headers.length,
      })
    }),
    http.get(`${ENTITY_PATH}/wiki2orderhint`, async ({ request }) => {
      await record(request)
      return HttpResponse.json(orderHint)
    }),
    http.put<never, V2WikiOrderHint>(
      `${ENTITY_PATH}/wiki2orderhint`,
      async ({ request }) => {
        await record(request)
        await orderHintSaved
        const { idList, etag } = await request.json()
        if (etag !== orderHint.etag) {
          return HttpResponse.json(
            { reason: 'Conflicting update' },
            { status: 412 },
          )
        }
        orderHint = { ...orderHint, idList, etag: `${etag}+` }
        return HttpResponse.json(orderHint)
      },
    ),
    http.get<{ wikiId: string }>(
      `${ENTITY_PATH}/wiki2/:wikiId`,
      async ({ params, request }) => {
        await record(request)
        const header = headers.find(h => h.id === params.wikiId)!
        const page: V2WikiPage = {
          id: header.id,
          title: header.title,
          parentWikiId: header.parentId,
          etag: `etag-${header.id}`,
          markdownFileHandleId: MARKDOWN_FILE_HANDLE_ID,
        }
        return HttpResponse.json(page)
      },
    ),
    http.put<{ wikiId: string }, V2WikiPage>(
      `${ENTITY_PATH}/wiki2/:wikiId`,
      async ({ params, request }) => {
        await record(request)
        const page = await request.json()
        headers = headers.map(header =>
          header.id === params.wikiId
            ? { ...header, parentId: page.parentWikiId }
            : header,
        )
        return HttpResponse.json(page)
      },
    ),
  )
}

function renderEditor() {
  const onDone = vi.fn()
  render(
    <WikiPageOrderEditor
      entityId={ENTITY_ID}
      rootTitle={ROOT_TITLE}
      onDone={onDone}
    />,
    { wrapper: createWrapper() },
  )
  return { onDone }
}

function getTree() {
  return screen.getByRole('list', { name: 'Wiki pages' })
}

/** Each page's title, prefixed with one dash per level below the root. */
function getOutline() {
  const tree = getTree()
  return within(tree)
    .getAllByRole('button')
    .map(row => {
      let depth = -1
      for (let el: Element | null = row; el && el !== tree;) {
        el = el.parentElement
        if (el?.tagName === 'LI') depth++
      }
      return depth === 0
        ? row.textContent
        : `${'-'.repeat(depth)} ${row.textContent}`
    })
}

const getMoveButton = (direction: 'up' | 'down' | 'left' | 'right') =>
  screen.getByRole('button', { name: `Move page ${direction}` })

async function selectPage(name: string) {
  await userEvent.click(
    await within(
      await screen.findByRole('list', { name: 'Wiki pages' }),
    ).findByRole('button', { name }),
  )
}

async function waitForSaveToFinish() {
  await waitFor(() =>
    expect(
      screen.getByRole('group', { name: 'Move page' }).parentElement,
    ).toHaveAttribute('aria-busy', 'false'),
  )
}

describe('WikiPageOrderEditor', () => {
  beforeEach(() => {
    headers = INITIAL_HEADERS.map(header => ({ ...header }))
    orderHint = {
      ownerId: ENTITY_ID,
      ownerObjectType: 'ENTITY',
      idList: [],
      etag: 'hint-etag',
    }
    requests = []
    orderHintSaved = undefined
    useMockWiki()
  })

  it('shows every page in order, nested under its parent, with the root labelled by the root title', async () => {
    renderEditor()
    await screen.findByRole('list', { name: 'Wiki pages' })
    expect(getOutline()).toEqual(INITIAL_OUTLINE)
  })

  it('orders the pages by the saved order hint', async () => {
    orderHint.idList = ['root', 'C', 'B', 'B1', 'A', 'A2', 'A1', 'A1a']
    renderEditor()
    await waitFor(() =>
      expect(getOutline()).toEqual([
        ROOT_TITLE,
        '- C',
        '- B',
        '-- B1',
        '- A',
        '-- A2',
        '-- A1',
        '--- A1a',
      ]),
    )
  })

  it('disables every move until a page is selected', async () => {
    renderEditor()
    await screen.findByRole('list', { name: 'Wiki pages' })
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      expect(getMoveButton(direction)).toBeDisabled()
    }
  })

  it.each([
    { page: ROOT_TITLE, enabled: [] },
    { page: 'A', enabled: ['down'] },
    { page: 'B', enabled: ['up', 'down', 'right'] },
    { page: 'C', enabled: ['up', 'right'] },
    { page: 'A1', enabled: ['down', 'left'] },
    { page: 'A2', enabled: ['up', 'left', 'right'] },
    { page: 'A1a', enabled: ['left'] },
  ])(
    'for page $page, enables only the moves it can make: $enabled',
    async ({ page, enabled }) => {
      renderEditor()
      await selectPage(page)
      expect(
        screen.getByRole('button', { name: page, pressed: true }),
      ).toBeInTheDocument()
      for (const direction of ['up', 'down', 'left', 'right'] as const) {
        if (enabled.includes(direction)) {
          expect(getMoveButton(direction)).toBeEnabled()
        } else {
          expect(getMoveButton(direction)).toBeDisabled()
        }
      }
    },
  )

  it('moves a page up by saving the new order hint, keeping it selected', async () => {
    renderEditor()
    await selectPage('C')
    await userEvent.click(getMoveButton('up'))

    await waitFor(() =>
      expect(getOutline()).toEqual([
        ROOT_TITLE,
        '- A',
        '-- A1',
        '--- A1a',
        '-- A2',
        '- C',
        '- B',
        '-- B1',
      ]),
    )
    await waitForSaveToFinish()
    expect(requests.filter(r => r.method === 'PUT')).toEqual([
      {
        method: 'PUT',
        path: '/wiki2orderhint',
        body: {
          ownerId: ENTITY_ID,
          ownerObjectType: 'ENTITY',
          etag: 'hint-etag',
          idList: ['root', 'A', 'A1', 'A1a', 'A2', 'C', 'B', 'B1'],
        },
      },
    ])
    expect(
      screen.getByRole('button', { name: 'C', pressed: true }),
    ).toBeInTheDocument()
    // C is no longer last, and B is now below it
    expect(getMoveButton('down')).toBeEnabled()
  })

  it('moves a page down, with its subpages, by saving the new order hint', async () => {
    renderEditor()
    await selectPage('A')
    await userEvent.click(getMoveButton('down'))

    await waitFor(() =>
      expect(getOutline()).toEqual([
        ROOT_TITLE,
        '- B',
        '-- B1',
        '- A',
        '-- A1',
        '--- A1a',
        '-- A2',
        '- C',
      ]),
    )
    await waitForSaveToFinish()
    expect(
      requests.filter(r => r.method === 'PUT').map(r => [r.path, r.body]),
    ).toEqual([
      [
        '/wiki2orderhint',
        expect.objectContaining({
          idList: ['root', 'B', 'B1', 'A', 'A1', 'A1a', 'A2', 'C'],
        }),
      ],
    ])
    expect(
      screen.getByRole('button', { name: 'A', pressed: true }),
    ).toBeInTheDocument()
  })

  it('moves a page left by re-parenting it to its grandparent, right after its old parent', async () => {
    renderEditor()
    await selectPage('A1')
    await userEvent.click(getMoveButton('left'))

    await waitFor(() =>
      expect(getOutline()).toEqual([
        ROOT_TITLE,
        '- A',
        '-- A2',
        '- A1',
        '-- A1a',
        '- B',
        '-- B1',
        '- C',
      ]),
    )
    await waitForSaveToFinish()
    expect(requests).toEqual([
      expect.objectContaining({ method: 'GET', path: '/wiki2orderhint' }),
      { method: 'GET', path: '/wiki2/A1', body: undefined },
      {
        method: 'PUT',
        path: '/wiki2/A1',
        body: {
          id: 'A1',
          title: 'A1',
          parentWikiId: 'root',
          etag: 'etag-A1',
          markdownFileHandleId: MARKDOWN_FILE_HANDLE_ID,
        },
      },
      expect.objectContaining({ method: 'GET', path: '/wiki2orderhint' }),
      {
        method: 'PUT',
        path: '/wiki2orderhint',
        body: expect.objectContaining({
          idList: ['root', 'A', 'A2', 'A1', 'A1a', 'B', 'B1', 'C'],
        }),
      },
    ])
    expect(
      screen.getByRole('button', { name: 'A1', pressed: true }),
    ).toBeInTheDocument()
    expect(getMoveButton('left')).toBeDisabled()
  })

  it('moves a page right by re-parenting it under the page above, after that page’s subpages', async () => {
    renderEditor()
    await selectPage('C')
    await userEvent.click(getMoveButton('right'))

    await waitFor(() =>
      expect(getOutline()).toEqual([
        ROOT_TITLE,
        '- A',
        '-- A1',
        '--- A1a',
        '-- A2',
        '- B',
        '-- B1',
        '-- C',
      ]),
    )
    await waitForSaveToFinish()
    expect(
      requests.filter(r => r.method === 'PUT').map(r => [r.path, r.body]),
    ).toEqual([
      ['/wiki2/C', expect.objectContaining({ parentWikiId: 'B' })],
      [
        '/wiki2orderhint',
        expect.objectContaining({
          idList: ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C'],
        }),
      ],
    ])
    expect(
      screen.getByRole('button', { name: 'C', pressed: true }),
    ).toBeInTheDocument()
    expect(getMoveButton('left')).toBeEnabled()
  })

  it('ignores moves while a save is in flight', async () => {
    const { promise, resolve: finishSave } = Promise.withResolvers<void>()
    orderHintSaved = promise
    renderEditor()
    await selectPage('C')
    await userEvent.click(getMoveButton('up'))
    await waitFor(() =>
      expect(requests.filter(r => r.method === 'PUT')).toHaveLength(1),
    )

    await userEvent.click(getMoveButton('up'))
    await userEvent.click(getMoveButton('right'))
    finishSave()

    await waitFor(() =>
      expect(getOutline()).toEqual([
        ROOT_TITLE,
        '- A',
        '-- A1',
        '--- A1a',
        '-- A2',
        '- C',
        '- B',
        '-- B1',
      ]),
    )
    await waitForSaveToFinish()
    expect(requests.filter(r => r.method === 'PUT')).toHaveLength(1)
  })

  it('accepts the next move once the previous save finishes', async () => {
    renderEditor()
    await selectPage('C')
    await userEvent.click(getMoveButton('up'))
    await waitForSaveToFinish()
    await waitFor(() => expect(getOutline()[5]).toBe('- C'))
    await userEvent.click(getMoveButton('up'))

    await waitFor(() =>
      expect(getOutline()).toEqual([
        ROOT_TITLE,
        '- C',
        '- A',
        '-- A1',
        '--- A1a',
        '-- A2',
        '- B',
        '-- B1',
      ]),
    )
    await waitForSaveToFinish()
    expect(getMoveButton('up')).toBeDisabled()
  })

  it('shows an error when a save fails, and keeps the tree as saved', async () => {
    server.use(
      http.put(`${ENTITY_PATH}/wiki2orderhint`, () =>
        HttpResponse.json(
          { reason: 'You lack UPDATE access' },
          { status: 403 },
        ),
      ),
    )
    renderEditor()
    await selectPage('C')
    await userEvent.click(getMoveButton('up'))

    expect(
      await screen.findByText('You lack UPDATE access'),
    ).toBeInTheDocument()
    await waitForSaveToFinish()
    expect(getOutline()).toEqual(INITIAL_OUTLINE)
  })

  it('shows an error when re-parenting a page fails, and saves no order for it', async () => {
    server.use(
      http.put(`${ENTITY_PATH}/wiki2/:wikiId`, async ({ request }) => {
        await record(request)
        return HttpResponse.json(
          { reason: 'You lack UPDATE access' },
          { status: 403 },
        )
      }),
    )
    renderEditor()
    await selectPage('C')
    await userEvent.click(getMoveButton('right'))

    expect(
      await screen.findByText('You lack UPDATE access'),
    ).toBeInTheDocument()
    await waitForSaveToFinish()
    expect(getOutline()).toEqual(INITIAL_OUTLINE)
    expect(requests.filter(r => r.method === 'PUT').map(r => r.path)).toEqual([
      '/wiki2/C',
    ])
  })

  it('calls onDone when Done is clicked', async () => {
    const { onDone } = renderEditor()
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})
