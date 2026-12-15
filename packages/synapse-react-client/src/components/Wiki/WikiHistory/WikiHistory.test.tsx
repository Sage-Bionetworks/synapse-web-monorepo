import { MOCK_FILE_ENTITY_ID } from '@/mocks/entity/mockFileEntity'
import { getWikiHistoryHandler } from '@/mocks/msw/handlers/wikiHandlers'
import { server } from '@/mocks/msw/server'
import { createMockWikiHistorySnapshots } from '@/mocks/mockWikiHistory'
import {
  MOCK_USER_ID,
  MOCK_USER_ID_2,
  MOCK_USER_NAME,
  MOCK_USER_NAME_2,
} from '@/mocks/user/mock_user_profile'
import { WIKI_HISTORY_PAGE_SIZE } from '@/synapse-queries/wiki/useWikiNavigation'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_GROUP_HEADERS_BATCH } from '@/utils/APIConstants'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import dayjs from 'dayjs'
import { http, HttpResponse } from 'msw'
import {
  WIKI_HISTORY_CURRENT_LABEL,
  WikiHistory,
  WikiHistoryProps,
} from './WikiHistory'
import {
  RESTORE_WIKI_VERSION_MESSAGE,
  RESTORE_WIKI_VERSION_TITLE,
} from './RestoreWikiVersion'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const WIKI_HISTORY_URL = `${REPO}/repo/v1/entity/:ownerId/wiki2/:wikiId/wikihistory`
const RESTORE_URL = `${REPO}/repo/v1/entity/:ownerId/wiki2/:wikiId/:wikiVersion`

const wikiPage: WikiPageReference = {
  ownerObjectType: ObjectType.ENTITY,
  ownerObjectId: MOCK_FILE_ENTITY_ID,
  wikiPageId: '127',
}

const errorResponse = (reason: string) =>
  HttpResponse.json(
    { concreteType: 'org.sagebionetworks.repo.model.ErrorResponse', reason },
    { status: 500 },
  )

/** The URLs of the requests made to paths ending in `pathSuffix`. */
function recordRequests(pathSuffix: string) {
  const urls: URL[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname.endsWith(pathSuffix)) {
      urls.push(url)
    }
  })
  return urls
}

function renderComponent(props?: Partial<WikiHistoryProps>) {
  const onSelectVersion = vi.fn()
  const onRestored = vi.fn()
  render(
    <WikiHistory
      wikiPage={wikiPage}
      onSelectVersion={onSelectVersion}
      onRestored={onRestored}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { onSelectVersion, onRestored }
}

async function getBodyRows() {
  const table = await screen.findByRole('table')
  return within(table).getAllByRole('row').slice(1)
}

describe('WikiHistory', () => {
  afterEach(() => {
    server.events.removeAllListeners('request:start')
  })

  it('lists each version with who modified it and when', async () => {
    const snapshots = createMockWikiHistorySnapshots(3)
    server.use(getWikiHistoryHandler(REPO, snapshots))
    renderComponent()

    const rows = await getBodyRows()
    expect(rows).toHaveLength(3)
    expect(await screen.findAllByText(`@${MOCK_USER_NAME}`)).toHaveLength(3)
    for (const [index, snapshot] of snapshots.entries()) {
      const row = within(rows[index])
      expect(row.getByText(snapshot.version!)).toBeInTheDocument()
      expect(
        row.getByText(formatDate(dayjs(snapshot.modifiedOn))),
      ).toBeInTheDocument()
      expect(row.getByText(`@${MOCK_USER_NAME}`)).toBeInTheDocument()
    }
    expect(
      screen.queryByRole('button', { name: 'Load more history' }),
    ).not.toBeInTheDocument()
  })

  it('loads the users who modified the page in one request', async () => {
    const headerRequests = recordRequests(USER_GROUP_HEADERS_BATCH)
    server.use(
      getWikiHistoryHandler(
        REPO,
        createMockWikiHistorySnapshots(4, [
          String(MOCK_USER_ID),
          String(MOCK_USER_ID_2),
        ]),
      ),
    )
    renderComponent()

    expect(await screen.findAllByText(`@${MOCK_USER_NAME}`)).toHaveLength(2)
    expect(await screen.findAllByText(`@${MOCK_USER_NAME_2}`)).toHaveLength(2)
    expect(headerRequests).toHaveLength(1)
    expect(
      headerRequests[0].searchParams.get('ids')!.split(',').toSorted(),
    ).toEqual([String(MOCK_USER_ID_2), String(MOCK_USER_ID)].toSorted())
  })

  it('shows who modified each version when the batch request for users fails', async () => {
    server.use(
      getWikiHistoryHandler(
        REPO,
        createMockWikiHistorySnapshots(4, [
          String(MOCK_USER_ID),
          String(MOCK_USER_ID_2),
        ]),
      ),
      // Only the batch fails; each badge's own one-user request reaches the default handler
      http.get(`${REPO}${USER_GROUP_HEADERS_BATCH}`, ({ request }) => {
        if (new URL(request.url).searchParams.get('ids')?.includes(',')) {
          return HttpResponse.json({ reason: 'Unavailable' }, { status: 500 })
        }
        return undefined
      }),
    )
    renderComponent()

    expect(await screen.findAllByText(`@${MOCK_USER_NAME}`)).toHaveLength(2)
    expect(await screen.findAllByText(`@${MOCK_USER_NAME_2}`)).toHaveLength(2)
  })

  it('says so when the page has no history', async () => {
    server.use(getWikiHistoryHandler(REPO, []))
    renderComponent()

    expect(
      await screen.findByText('This wiki page has no history.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('marks the newest version as current instead of offering a preview', async () => {
    server.use(getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(3)))
    renderComponent()

    const [newest, ...older] = await getBodyRows()
    expect(
      within(newest).getByText(WIKI_HISTORY_CURRENT_LABEL),
    ).toBeInTheDocument()
    expect(within(newest).queryByRole('button')).not.toBeInTheDocument()
    for (const row of older) {
      expect(
        within(row).getByRole('button', { name: 'Preview' }),
      ).toBeInTheDocument()
      expect(
        within(row).queryByText(WIKI_HISTORY_CURRENT_LABEL),
      ).not.toBeInTheDocument()
    }
  })

  it('marks only the selected version as the one on display', async () => {
    server.use(getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(3)))
    renderComponent({ selectedVersion: '1' })

    const [newest, middle, oldest] = await getBodyRows()
    expect(middle).toHaveAttribute('aria-current', 'true')
    expect(newest).not.toHaveAttribute('aria-current')
    expect(oldest).not.toHaveAttribute('aria-current')
  })

  it('calls back with the version to preview', async () => {
    server.use(getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(3)))
    const { onSelectVersion } = renderComponent()

    const rows = await getBodyRows()
    await userEvent.click(
      within(rows[2]).getByRole('button', { name: 'Preview' }),
    )

    expect(onSelectVersion).toHaveBeenCalledExactlyOnceWith('0')
  })

  it('loads more history until a page comes back short', async () => {
    const snapshots = createMockWikiHistorySnapshots(WIKI_HISTORY_PAGE_SIZE + 2)
    const historyRequests = recordRequests('/wikihistory')
    server.use(getWikiHistoryHandler(REPO, snapshots))
    renderComponent()

    expect(await getBodyRows()).toHaveLength(WIKI_HISTORY_PAGE_SIZE)
    await userEvent.click(
      screen.getByRole('button', { name: 'Load more history' }),
    )

    await waitFor(async () =>
      expect(await getBodyRows()).toHaveLength(snapshots.length),
    )
    expect(
      historyRequests.map(url => Number(url.searchParams.get('offset'))),
    ).toEqual([0, WIKI_HISTORY_PAGE_SIZE])
    const lastRow = (await getBodyRows()).at(-1)!
    expect(within(lastRow).getByText('0')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Load more history' }),
    ).not.toBeInTheDocument()
  })

  it('shows the error when the history cannot be loaded', async () => {
    const reason = 'The wiki history could not be found'
    server.use(http.get(WIKI_HISTORY_URL, () => errorResponse(reason)))
    renderComponent()

    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('keeps the loaded versions when loading more history fails', async () => {
    const reason = 'The next page could not be loaded'
    const snapshots = createMockWikiHistorySnapshots(WIKI_HISTORY_PAGE_SIZE + 2)
    server.use(
      http.get(WIKI_HISTORY_URL, ({ request }) => {
        if (Number(new URL(request.url).searchParams.get('offset')) > 0) {
          return errorResponse(reason)
        }
        return undefined
      }),
      getWikiHistoryHandler(REPO, snapshots),
    )
    renderComponent()

    expect(await getBodyRows()).toHaveLength(WIKI_HISTORY_PAGE_SIZE)
    await userEvent.click(
      screen.getByRole('button', { name: 'Load more history' }),
    )

    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(await getBodyRows()).toHaveLength(WIKI_HISTORY_PAGE_SIZE)
  })
})

describe('WikiHistory restoration', () => {
  /** The paths of the restorations requested, each answered with `status`. */
  function serveRestorations(status = 200) {
    const paths: string[] = []
    server.use(
      http.put(RESTORE_URL, ({ request, params }) => {
        paths.push(new URL(request.url).pathname)
        return status === 200
          ? HttpResponse.json({ id: params.wikiId })
          : errorResponse('The version could not be restored')
      }),
    )
    return paths
  }

  async function askToRestoreOldestVersion() {
    const rows = await getBodyRows()
    await userEvent.click(
      within(rows.at(-1)!).getByRole('button', { name: 'Restore' }),
    )
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(RESTORE_WIKI_VERSION_TITLE)
    expect(dialog).toHaveTextContent(RESTORE_WIKI_VERSION_MESSAGE)
    return dialog
  }

  beforeEach(() => {
    server.use(getWikiHistoryHandler(REPO, createMockWikiHistorySnapshots(3)))
  })

  afterEach(() => {
    server.events.removeAllListeners('request:start')
  })

  it('offers no restoration to a reader who cannot edit the wiki', async () => {
    renderComponent()

    await getBodyRows()
    expect(
      screen.queryByRole('columnheader', { name: 'Restore' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Restore' }),
    ).not.toBeInTheDocument()
  })

  it('offers editors a restoration of each version but the current one', async () => {
    renderComponent({ canEdit: true })

    const [newest, ...older] = await getBodyRows()
    expect(
      screen.getByRole('columnheader', { name: 'Restore' }),
    ).toBeInTheDocument()
    expect(
      within(newest).getByText(WIKI_HISTORY_CURRENT_LABEL),
    ).toBeInTheDocument()
    expect(within(newest).queryByRole('button')).not.toBeInTheDocument()
    for (const row of older) {
      expect(
        within(row).getByRole('button', { name: 'Restore' }),
      ).toBeInTheDocument()
      expect(
        within(row).getByRole('button', { name: 'Preview' }),
      ).toBeInTheDocument()
    }
  })

  it('restores the version the editor confirms, then reloads the history', async () => {
    const restorations = serveRestorations()
    const historyRequests = recordRequests('/wikihistory')
    const { onRestored, onSelectVersion } = renderComponent({ canEdit: true })

    const dialog = await askToRestoreOldestVersion()
    await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))

    await waitFor(() => expect(onRestored).toHaveBeenCalledOnce())
    expect(restorations).toEqual([
      `/repo/v1/entity/${MOCK_FILE_ENTITY_ID}/wiki2/${wikiPage.wikiPageId}/0`,
    ])
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(historyRequests).toHaveLength(2))
    expect(onSelectVersion).not.toHaveBeenCalled()
  })

  it('restores nothing when the editor cancels', async () => {
    const restorations = serveRestorations()
    const { onRestored } = renderComponent({ canEdit: true })

    const dialog = await askToRestoreOldestVersion()
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(restorations).toEqual([])
    expect(onRestored).not.toHaveBeenCalled()
  })

  it('shows why a version could not be restored', async () => {
    const restorations = serveRestorations(500)
    const { onRestored } = renderComponent({ canEdit: true })

    const dialog = await askToRestoreOldestVersion()
    await userEvent.click(within(dialog).getByRole('button', { name: 'OK' }))

    expect(
      await screen.findByText('The version could not be restored'),
    ).toBeInTheDocument()
    expect(restorations).toHaveLength(1)
    expect(onRestored).not.toHaveBeenCalled()
    expect(await getBodyRows()).toHaveLength(3)
  })
})
