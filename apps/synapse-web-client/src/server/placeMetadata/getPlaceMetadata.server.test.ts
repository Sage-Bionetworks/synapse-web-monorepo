// @vitest-environment node
import { delay, http, HttpResponse } from 'msw'
import { getEntityPageTitle } from 'synapse-react-client/components/entity/page/entityPageAreas'
import { getProfilePageTitle } from 'synapse-react-client/components/profile/profilePageTitle'
import { getSearchPageTitle } from 'synapse-react-client/components/SynapseSearchPageResults/searchPageTitle'
import {
  getTeamPageTitle,
  getTeamSearchPageTitle,
} from 'synapse-react-client/components/team/teamPageTitles'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
  STACK_MAP,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import {
  MAX_DESCRIPTION_LENGTH,
  SYNAPSE_PLATFORM_DESCRIPTION,
  truncate,
} from '../../placeMetadata'
import {
  DATA_CATALOG_DESCRIPTION,
  DATA_CATALOG_TITLE,
} from '../../places/dataCatalogPageMetadata'
import { createServerSynapseClient } from '../synapseClient.server'
import { DEADLINE_WARNING_PREFIX } from './deadlineWarning.server'
import {
  CACHE_TTL_MS,
  createPlaceMetadataSource,
  type GetPlaceMetadata,
  PLACE_METADATA_TIMEOUT_MS,
} from './getPlaceMetadata.server'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const MESSAGE_ORIGIN = 'https://discussion-messages.example.org'
const ENTITY_ID = 'syn1001'
const TEAM_ID = '3001'
const USER_ID = '4001'

let time = 0
let getPlaceMetadata: GetPlaceMetadata

beforeEach(() => {
  time = 0
  getPlaceMetadata = createPlaceMetadataSource({
    synapse: createServerSynapseClient(STACK_MAP.production),
    now: () => time,
  })
})

/** The metadata of a page as a visitor's browser asks for it */
function loadMetadata(path: string) {
  const url = new URL(`https://www.synapse.org${path}`)
  return getPlaceMetadata(parsePlaceUrl(url.pathname)!, url, { isBot: false })
}

function mockEntity(
  id: string,
  {
    wikiMarkdown,
    annotations = {},
  }: { wikiMarkdown?: string; annotations?: Record<string, unknown> },
) {
  server.use(
    http.post(`${REPO}/repo/v1/entity/${id}/bundle2`, () =>
      HttpResponse.json({
        entity: {
          concreteType: 'org.sagebionetworks.repo.model.Project',
          id,
          name: `Project ${id}`,
        },
        annotations: { id, etag: 'etag', annotations },
      }),
    ),
    http.get(`${REPO}/repo/v1/entity/${id}/wiki`, () =>
      wikiMarkdown === undefined
        ? HttpResponse.json({ reason: 'No wiki' }, { status: 404 })
        : HttpResponse.json({ id: '1', markdown: wikiMarkdown }),
    ),
  )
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
  it("titles an entity as its view does and describes it by its root wiki's plain text, without its widgets", async () => {
    mockEntity(ENTITY_ID, {
      wikiMarkdown:
        '# About\n\nThe **study** of ${image?fileName=a.png} [cells](https://example.org).',
    })
    const title = getEntityPageTitle(`Project ${ENTITY_ID}`, ENTITY_ID, 'files')

    expect(await loadMetadata(`/Synapse:${ENTITY_ID}/files`)).toEqual({
      title,
      description: 'About The study of cells.',
      summary: { heading: title, text: 'About The study of cells.' },
    })
  })

  it('titles a project that names no tab by its wiki, which its view opens on', async () => {
    mockEntity(ENTITY_ID, { wikiMarkdown: 'About' })

    expect(await loadMetadata(`/Synapse:${ENTITY_ID}`)).toMatchObject({
      title: getEntityPageTitle(`Project ${ENTITY_ID}`, ENTITY_ID, 'wiki'),
    })
  })

  it.each([`/Synapse:${ENTITY_ID}`, `/Synapse:${ENTITY_ID}/wiki`])(
    "titles %s, of a project without a wiki, by the project alone, since the view doesn't show its Wiki tab",
    async path => {
      mockEntity(ENTITY_ID, {})

      expect(await loadMetadata(path)).toMatchObject({
        title: getEntityPageTitle(`Project ${ENTITY_ID}`, ENTITY_ID),
      })
    },
  )

  it('describes an entity without a wiki by what it is, as SynapseWebClient did (SWC-6862)', async () => {
    mockEntity(ENTITY_ID, {})

    expect(await loadMetadata(`/Synapse:${ENTITY_ID}`)).toMatchObject({
      description: `'Project ${ENTITY_ID}' (Synapse ID: ${ENTITY_ID}) is a project on Synapse. ${SYNAPSE_PLATFORM_DESCRIPTION}`,
    })
  })

  it("gives a visitor only the start of a long wiki, which the page's description shows", async () => {
    const words = Array.from({ length: 2_000 }, (_, index) => `word${index}`)
    mockEntity(ENTITY_ID, { wikiMarkdown: words.join(' ') })

    const metadata = await loadMetadata(`/Synapse:${ENTITY_ID}`)

    const description = truncate(words.join(' '), MAX_DESCRIPTION_LENGTH)
    expect(metadata?.description).toBe(description)
    expect(metadata?.summary?.text).toBe(description)
  })

  it.each([
    ['with', { noindex: { type: 'STRING', value: [] } }, 'noindex'],
    ['without', {}, undefined],
  ])(
    'asks crawlers not to index an entity %s a noindex annotation',
    async (_, annotations, robots) => {
      mockEntity(ENTITY_ID, { wikiMarkdown: 'Text', annotations })

      expect((await loadMetadata(`/Synapse:${ENTITY_ID}`))?.robots).toBe(robots)
    },
  )

  it("titles a project's forum thread by the thread, as its view does, and describes it by its message", async () => {
    server.use(
      http.get(`${REPO}/repo/v1/thread/messageUrl`, ({ request }) =>
        HttpResponse.json({
          messageUrl: `${MESSAGE_ORIGIN}/${new URL(request.url).searchParams.get('messageKey')}`,
        }),
      ),
      http.get(`${REPO}/repo/v1/thread/2001`, () =>
        HttpResponse.json({
          id: '2001',
          title: 'How do I upload?',
          messageKey: 'key2001',
        }),
      ),
      http.get(`${MESSAGE_ORIGIN}/key2001`, () =>
        HttpResponse.text('Use the *upload* button.'),
      ),
    )

    expect(
      await loadMetadata(`/Synapse:${ENTITY_ID}/discussion/threadId=2001`),
    ).toMatchObject({
      title: 'How do I upload?',
      description: 'Use the upload button.',
    })
  })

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

  it('titles a search as its view does, by its terms, and leaves one without terms to the defaults', async () => {
    const query = encodeURIComponent(
      JSON.stringify({ queryTerm: ['cancer', 'genomics'] }),
    )
    expect(
      await loadMetadata(`/SearchV2:default?query=${query}`),
    ).toMatchObject({ title: getSearchPageTitle(['cancer', 'genomics']) })
    expect(getSearchPageTitle(['cancer', 'genomics'])).toBe(
      'Searching for: cancer genomics',
    )
    expect(await loadMetadata('/SearchV2:default?query=not+json')).toBeNull()
    expect(await loadMetadata('/SearchV2:default')).toBeNull()
  })

  it('titles a team search as its view does, by its term, and leaves one without a term to the defaults', async () => {
    expect(
      await loadMetadata('/TeamSearch:Alzheimer%27s/start/30'),
    ).toMatchObject({ title: getTeamSearchPageTitle("Alzheimer's") })
    expect(getTeamSearchPageTitle("Alzheimer's")).toBe(
      "Searching for Team: Alzheimer's",
    )
    expect(await loadMetadata('/TeamSearch:')).toBeNull()
  })

  it("titles and describes the Data Catalog as its page does, as much as a visitor's page shows", async () => {
    expect(await loadMetadata('/DataCatalog:0')).toMatchObject({
      title: DATA_CATALOG_TITLE,
      description: truncate(DATA_CATALOG_DESCRIPTION, MAX_DESCRIPTION_LENGTH),
    })
  })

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
