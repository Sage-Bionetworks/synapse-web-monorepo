// @vitest-environment node
import { delay, http, HttpResponse } from 'msw'
import { getProfilePageTitle } from 'synapse-react-client/components/profile/profilePageTitle'
import { getTeamPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import { createServerSynapseClient } from '../synapseClient.server'
import { DEADLINE_WARNING_PREFIX } from './deadlineWarning.server'
import {
  CACHE_TTL_MS,
  createPlaceMetadataSource,
  type GetPlaceMetadata,
  PLACE_METADATA_TIMEOUT_MS,
} from './getPlaceMetadata.server'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const TEAM_ID = '3001'
const USER_ID = '4001'

let time = 0
let getPlaceMetadata: GetPlaceMetadata

beforeEach(() => {
  time = 0
  getPlaceMetadata = createPlaceMetadataSource({
    synapse: createServerSynapseClient(),
    now: () => time,
  })
})

/** The metadata of a page as a visitor's browser asks for it */
function loadMetadata(path: string) {
  const url = new URL(`https://www.synapse.org${path}`)
  return getPlaceMetadata(parsePlaceUrl(url.pathname)!, url, { isBot: false })
}

/** The team, counting the requests for it */
function mockTeam(team: Record<string, string>) {
  const requests = { count: 0 }
  server.use(
    http.get(`${REPO}/repo/v1/team/${TEAM_ID}`, () => {
      requests.count++
      return HttpResponse.json({ id: TEAM_ID, ...team })
    }),
  )
  return requests
}

describe('getPlaceMetadata', () => {
  it("titles a team's page as its view does, `Team - <name>`, and describes it by its description", async () => {
    mockTeam({ name: 'Curators', description: 'We curate.' })

    expect(await loadMetadata(`/Team:${TEAM_ID}`)).toMatchObject({
      title: 'Team - Curators',
      description: 'We curate.',
    })
  })

  it("titles a user's profile as its view does, by their name and username, and describes it by their summary", async () => {
    server.use(
      http.get(`${REPO}/repo/v1/userProfile/${USER_ID}`, () =>
        HttpResponse.json({
          ownerId: USER_ID,
          firstName: 'Ada',
          lastName: 'Lovelace',
          userName: 'ada',
          summary: 'Analyst.',
        }),
      ),
    )

    const metadata = await loadMetadata(`/Profile:${USER_ID}`)

    expect(metadata).toMatchObject({
      title: getProfilePageTitle(
        { firstName: 'Ada', lastName: 'Lovelace', userName: 'ada' },
        'profile',
      ),
      description: 'Analyst.',
    })
    expect(metadata?.title).toBe('Ada Lovelace (ada)')
  })

  it.each(['/Profile:v', `/Profile:${USER_ID}/projects`, '/Profile:edit'])(
    'leaves %s, which is not a public profile, to the defaults without asking Synapse',
    async path => {
      let requests = 0
      server.use(
        http.get(`${REPO}/repo/v1/userProfile/:id`, () => {
          requests++
          return HttpResponse.json({ ownerId: USER_ID, userName: 'ada' })
        }),
      )

      expect(await loadMetadata(path)).toBeNull()
      expect(requests).toBe(0)
    },
  )

  it('leaves a place SynapseWebClient did not describe to the defaults', async () => {
    expect(await loadMetadata('/Trash:0')).toBeNull()
  })

  it('leaves the page to the defaults when Synapse fails, and asks again on the next request', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/team/${TEAM_ID}`, () =>
        // A status the client doesn't retry
        HttpResponse.json({ reason: 'Forbidden' }, { status: 403 }),
      ),
    )
    expect(await loadMetadata(`/Team:${TEAM_ID}`)).toBeNull()

    mockTeam({ name: 'Back' })
    expect(await loadMetadata(`/Team:${TEAM_ID}`)).toMatchObject({
      title: getTeamPageTitle('Back'),
    })
  })

  it('caches what Synapse answered until its time to live is up', async () => {
    const requests = mockTeam({ name: 'Cached' })

    await loadMetadata(`/Team:${TEAM_ID}`)
    time += CACHE_TTL_MS - 1
    expect(await loadMetadata(`/Team:${TEAM_ID}`)).toMatchObject({
      title: getTeamPageTitle('Cached'),
    })
    expect(requests.count).toBe(1)

    time += 1
    await loadMetadata(`/Team:${TEAM_ID}`)
    expect(requests.count).toBe(2)
  })

  it('asks Synapse once for requests that arrive while a page loads', async () => {
    const requests = mockTeam({ name: 'Popular' })

    const pages = await Promise.all([
      loadMetadata(`/Team:${TEAM_ID}`),
      loadMetadata(`/Team:${TEAM_ID}`),
    ])

    expect(pages[0]).toEqual(pages[1])
    expect(requests.count).toBe(1)
  })

  describe('with a slow Synapse', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })
    afterEach(() => {
      vi.useRealTimers()
      vi.restoreAllMocks()
    })

    it('stops waiting, cancels the request, reports it and leaves the page to the defaults', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const signals: AbortSignal[] = []
      server.use(
        http.get(`${REPO}/repo/v1/team/${TEAM_ID}`, async ({ request }) => {
          signals.push(request.signal)
          await delay('infinite')
          return HttpResponse.json({})
        }),
      )

      const metadata = loadMetadata(`/Team:${TEAM_ID}`)
      await vi.advanceTimersByTimeAsync(PLACE_METADATA_TIMEOUT_MS)

      expect(await metadata).toBeNull()
      expect(signals).toHaveLength(1)
      expect(signals[0].aborted).toBe(true)
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        `${DEADLINE_WARNING_PREFIX}Metadata of Team:${TEAM_ID} gave up after ${PLACE_METADATA_TIMEOUT_MS} ms`,
      )
    })

    it("doesn't report a page that loaded in time", async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      mockTeam({ name: 'Quick' })

      await loadMetadata(`/Team:${TEAM_ID}`)
      await vi.advanceTimersByTimeAsync(PLACE_METADATA_TIMEOUT_MS)

      expect(warn).not.toHaveBeenCalled()
    })
  })
})
