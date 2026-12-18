import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import EntityRefreshAlert, {
  ENTITY_REFRESH_INTERVAL_MS,
  EntityRefreshAlertProps,
  OUT_OF_DATE_TEXT,
  REFRESH_TEXT,
} from './EntityRefreshAlert'

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const ENTITY_ID = 'syn8191001'
const ENTITY_URL = `${REPO}/entity/${ENTITY_ID}`
const SHOWN_ETAG = 'etag-shown'

/**
 * Counts the checks as they are sent, so a check that was sent but not yet answered is counted, as it must be for
 * a test to see that no further check was sent
 */
function countChecks() {
  let checks = 0
  const onRequestStart = ({ request }: { request: Request }) => {
    if (request.method === 'GET' && request.url === ENTITY_URL) {
      checks++
    }
  }
  server.events.on('request:start', onRequestStart)
  onTestFinished(() => {
    server.events.removeListener('request:start', onRequestStart)
  })
  return () => checks
}

/** Serves the entity with each etag in turn, then the last one */
function mockEntityEtags(...etags: string[]) {
  let served = 0
  server.use(
    http.get(ENTITY_URL, () => {
      const etag = etags[Math.min(served, etags.length - 1)]
      served++
      return HttpResponse.json({ id: ENTITY_ID, etag })
    }),
  )
}

function renderAlert(props: Partial<EntityRefreshAlertProps> = {}) {
  const onRefresh = vi.fn()
  render(
    <EntityRefreshAlert
      entityId={ENTITY_ID}
      etag={SHOWN_ETAG}
      onRefresh={onRefresh}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { onRefresh }
}

async function advanceTime(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms))
}

describe('EntityRefreshAlert', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('checks the entity every minute from when it is shown, and once it has changed says so and stops checking', async () => {
    const getChecks = countChecks()
    mockEntityEtags(SHOWN_ETAG, 'etag-new')
    renderAlert()

    // Real time also advances the clock (shouldAdvanceTime), so assert well before the interval, not 1 ms before it
    await advanceTime(ENTITY_REFRESH_INTERVAL_MS / 2)
    expect(getChecks()).toBe(0)
    await advanceTime(ENTITY_REFRESH_INTERVAL_MS / 2)
    await waitFor(() => expect(getChecks()).toBe(1))

    await advanceTime(ENTITY_REFRESH_INTERVAL_MS)

    expect(await screen.findByText(OUT_OF_DATE_TEXT)).toBeVisible()
    expect(getChecks()).toBe(2)
    await advanceTime(ENTITY_REFRESH_INTERVAL_MS)
    expect(getChecks()).toBe(2)
  })

  it('checks at once when the page loaded its etag over a minute ago', async () => {
    mockEntityEtags('etag-new')
    renderAlert({ etagLoadedAt: Date.now() - ENTITY_REFRESH_INTERVAL_MS })

    expect(await screen.findByText(OUT_OF_DATE_TEXT)).toBeVisible()
  })

  it('refreshes the page and goes away when Refresh is chosen', async () => {
    mockEntityEtags('etag-new')
    const { onRefresh } = renderAlert({ etagLoadedAt: 0 })

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(await screen.findByRole('button', { name: REFRESH_TEXT }))

    expect(onRefresh).toHaveBeenCalledOnce()
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()
  })

  it('stops checking once a check fails', async () => {
    const getChecks = countChecks()
    server.use(
      http.get(ENTITY_URL, () =>
        HttpResponse.json({ reason: 'Server error' }, { status: 500 }),
      ),
    )
    renderAlert()

    await advanceTime(ENTITY_REFRESH_INTERVAL_MS)
    await waitFor(() => expect(getChecks()).toBe(1))
    await advanceTime(ENTITY_REFRESH_INTERVAL_MS)
    await advanceTime(ENTITY_REFRESH_INTERVAL_MS)

    expect(getChecks()).toBe(1)
    expect(screen.queryByText(OUT_OF_DATE_TEXT)).not.toBeInTheDocument()
  })
})
