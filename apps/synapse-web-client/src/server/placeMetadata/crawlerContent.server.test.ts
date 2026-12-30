// @vitest-environment node
import { delay, http, HttpResponse } from 'msw'
import { getEntityPageTitle } from 'synapse-react-client/components/entity/page/entityPageAreas'
import { getProfilePageTitle } from 'synapse-react-client/components/profile/profilePageTitle'
import { getTeamPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import {
  getPlaceMetaDescriptors,
  type PlaceSummaryLink,
} from '../../placeMetadata'
import { findPlaceView } from '../../placeRoutes'
import { createServerSynapseClient } from '../synapseClient.server'
import { MAX_CONCURRENT_CRAWLER_REQUESTS } from './crawlerBudget.server'
import {
  MAX_CHILD_PAGES,
  MAX_THREAD_PAGES,
  THREAD_PAGE_SIZE,
} from './entityCrawlerContent.server'
import {
  createPlaceMetadataSource,
  CRAWLER_CONTENT_TIMEOUT_MS,
  type GetPlaceMetadata,
  MAX_DETAILS_LENGTH,
} from './getPlaceMetadata.server'
import {
  CRAWLER_REPLY_COUNT,
  MAX_REPLY_TEXT_LENGTH,
} from './synapseMetadata.server'
import { CRAWLER_MEMBER_COUNT } from './teamMetadata.server'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const MESSAGE_ORIGIN = 'https://discussion-messages.example.org'

let getPlaceMetadata: GetPlaceMetadata

function load(path: string, isBot: boolean) {
  const url = new URL(`https://www.synapse.org${path}`)
  return getPlaceMetadata(parsePlaceUrl(url.pathname)!, url, { isBot })
}

/** The metadata of a page as a search engine's crawler asks for it */
const loadForCrawler = (path: string) => load(path, true)
/** The metadata of a page as a visitor's browser asks for it */
const loadForVisitor = (path: string) => load(path, false)

type MockEntity = {
  concreteType?: string
  name?: string
  description?: string
  createdBy?: string
  annotations?: Record<string, string[]>
  wikiMarkdown?: string
}

function toBundle(id: string, entity: MockEntity) {
  return {
    entity: {
      concreteType:
        entity.concreteType ?? 'org.sagebionetworks.repo.model.Project',
      id,
      name: entity.name ?? `Project ${id}`,
      description: entity.description,
      createdBy: entity.createdBy,
    },
    annotations: {
      id,
      etag: 'etag',
      annotations: Object.fromEntries(
        Object.entries(entity.annotations ?? {}).map(([key, value]) => [
          key,
          { type: 'STRING', value },
        ]),
      ),
    },
  }
}

function mockEntity(id: string, entity: MockEntity = {}) {
  server.use(
    http.post(`${REPO}/repo/v1/entity/${id}/bundle2`, () =>
      HttpResponse.json(toBundle(id, entity)),
    ),
    http.get(`${REPO}/repo/v1/entity/${id}/wiki`, () =>
      entity.wikiMarkdown === undefined
        ? HttpResponse.json({ reason: 'No wiki' }, { status: 404 })
        : HttpResponse.json({ id: '1', markdown: entity.wikiMarkdown }),
    ),
  )
}

/** The pages of an entity's children; each page but the last leads to the next */
function mockChildren(
  parentId: string,
  pages: { id: string; name: string }[][],
) {
  const pageTokens: (string | undefined)[] = []
  server.use(
    http.post(`${REPO}/repo/v1/entity/children`, async ({ request }) => {
      const body = (await request.json()) as {
        parentId: string
        nextPageToken?: string
      }
      if (body.parentId !== parentId) {
        return undefined
      }
      pageTokens.push(body.nextPageToken)
      const index = body.nextPageToken ? Number(body.nextPageToken) : 0
      return HttpResponse.json({
        page: pages[index] ?? [],
        nextPageToken: index + 1 < pages.length ? String(index + 1) : undefined,
      })
    }),
  )
  return pageTokens
}

/** A parent with no children */
const mockNoChildren = (parentId: string) => mockChildren(parentId, [[]])

/** A project's forum, whose threads Synapse answers by `getPage` for each requested offset */
function mockForum(
  projectId: string,
  getPage: (offset: number) => Response | Promise<Response>,
) {
  const forumId = `forum-${projectId}`
  const offsets: number[] = []
  server.use(
    http.get(`${REPO}/repo/v1/project/${projectId}/forum`, () =>
      HttpResponse.json({ id: forumId, projectId }),
    ),
    http.get(`${REPO}/repo/v1/forum/${forumId}/threads`, ({ request }) => {
      const offset = Number(new URL(request.url).searchParams.get('offset'))
      offsets.push(offset)
      return getPage(offset)
    }),
  )
  return offsets
}

/** A page of a forum's threads, named `Thread <n>` with ID `<n>` from `start` */
function threadPage(start: number, count: number) {
  return HttpResponse.json({
    results: Array.from({ length: count }, (_, index) => ({
      id: String(start + index),
      title: `Thread ${start + index}`,
    })),
  })
}

function mockProfile(ownerId: string, profile: Record<string, string>) {
  server.use(
    http.get(`${REPO}/repo/v1/userProfile/${ownerId}`, () =>
      HttpResponse.json({ ownerId, ...profile }),
    ),
  )
}

/** Every link to a page of the app leads to a page the app shows */
function expectLinksToPlaces(links: PlaceSummaryLink[]) {
  const pathsWithoutPage = links
    .map(({ href }) => new URL(href, 'https://www.synapse.org').pathname)
    .filter(path => findPlaceView(path) === null)
  expect(pathsWithoutPage).toEqual([])
}

const ADA = { firstName: 'Ada', lastName: 'Lovelace', userName: 'ada' }

describe('getPlaceMetadata for crawlers', () => {
  const unhandledRequests: string[] = []
  const onUnhandledRequest = ({ request }: { request: Request }) => {
    unhandledRequests.push(`${request.method} ${request.url}`)
  }
  let time = 0

  beforeAll(() => {
    server.events.on('request:unhandled', onUnhandledRequest)
  })
  afterAll(() => {
    server.events.removeListener('request:unhandled', onUnhandledRequest)
  })
  beforeEach(() => {
    time = 0
    // A source per test, so no test reads a page another test cached
    getPlaceMetadata = createPlaceMetadataSource({
      synapse: createServerSynapseClient(),
      now: () => time,
    })
  })
  afterEach(() => {
    // A request no handler answered would silently empty a list, so every test answers every request it causes
    expect(unhandledRequests.splice(0)).toEqual([])
  })

  it("gives a crawler a long wiki's and a thread message's whole text", async () => {
    const text = Array.from(
      { length: 2_000 },
      (_, index) => `word${index}`,
    ).join(' ')
    mockEntity('syn5800', { wikiMarkdown: text })
    mockNoChildren('syn5800')
    mockForum('syn5800', () => threadPage(0, 0))
    server.use(
      http.get(`${REPO}/repo/v1/thread/7800`, () =>
        HttpResponse.json({ id: '7800', title: 'Long', messageKey: 'long' }),
      ),
      http.get(`${REPO}/repo/v1/thread/messageUrl`, () =>
        HttpResponse.json({ messageUrl: `${MESSAGE_ORIGIN}/long` }),
      ),
      http.get(`${MESSAGE_ORIGIN}/long`, () => HttpResponse.text(text)),
      http.get(`${REPO}/repo/v1/thread/7800/replies`, () =>
        HttpResponse.json({ results: [] }),
      ),
    )

    for (const path of [
      '/Synapse:syn5800',
      '/Synapse:syn5800/discussion/threadId=7800',
    ]) {
      const metadata = await loadForCrawler(path)
      expect(metadata?.description).toBe(text)
      expect(metadata?.summary?.text).toBe(text)
    }
  })

  it("describes an entity with its facts, creator, project's threads and children", async () => {
    mockEntity('syn5000', {
      description: 'A study of cells',
      createdBy: '4100',
      annotations: { species: ['human', 'mouse'] },
      wikiMarkdown: '# About\n\nThe **cells**.',
    })
    mockProfile('4100', ADA)
    const threadPages: Record<number, Response> = {
      0: threadPage(7000, THREAD_PAGE_SIZE),
      [THREAD_PAGE_SIZE]: threadPage(8000, 1),
    }
    const threadOffsets = mockForum(
      'syn5000',
      offset => threadPages[offset] ?? threadPage(0, 0),
    )
    const childPageTokens = mockChildren('syn5000', [
      [{ id: 'syn5001', name: 'Data' }],
      [{ id: 'syn5002', name: 'Code' }],
    ])

    const metadata = await loadForCrawler('/Synapse:syn5000/wiki/1')
    const links = metadata?.summary?.links ?? []

    expect(metadata?.summary).toMatchObject({
      heading: 'Project syn5000',
      text: 'About The cells.',
      details: ['syn5000', 'A study of cells', 'species: human mouse'],
    })
    expect(links[0]).toEqual({
      href: '/Profile:4100',
      label: 'Ada Lovelace (ada)',
      description: 'Created by',
    })
    // The forum is read a page at a time until a page has no threads
    expect(threadOffsets).toEqual([0, THREAD_PAGE_SIZE, 2 * THREAD_PAGE_SIZE])
    const threadLinks = links.filter(link => link.label.startsWith('Thread'))
    expect(threadLinks).toHaveLength(THREAD_PAGE_SIZE + 1)
    expect(threadLinks[0]).toEqual({
      href: '/Synapse:syn5000/discussion/threadId=7000',
      label: 'Thread 7000',
    })
    expect(childPageTokens).toEqual([undefined, '1'])
    expect(links.slice(-2)).toEqual([
      { href: '/Synapse:syn5001', label: 'Data' },
      { href: '/Synapse:syn5002', label: 'Code' },
    ])
    expectLinksToPlaces(links)
  })

  it("reads at most a few pages of a busy forum's threads and of an entity's children", async () => {
    mockEntity('syn5050')
    const threadOffsets = mockForum('syn5050', offset =>
      threadPage(offset, THREAD_PAGE_SIZE),
    )
    const childPageTokens = mockChildren(
      'syn5050',
      Array.from({ length: MAX_CHILD_PAGES + 3 }, (_, page) => [
        { id: `syn6${page}`, name: `Child ${page}` },
      ]),
    )

    const links = (await loadForCrawler('/Synapse:syn5050'))?.summary?.links

    expect(threadOffsets).toHaveLength(MAX_THREAD_PAGES)
    expect(childPageTokens).toHaveLength(MAX_CHILD_PAGES)
    expect(links).toHaveLength(
      MAX_THREAD_PAGES * THREAD_PAGE_SIZE + MAX_CHILD_PAGES,
    )
  })

  it("describes a dataset by its latest stable version's name, facts and indexing rule, titled by its draft", async () => {
    mockEntity('syn5100', {
      concreteType: 'org.sagebionetworks.repo.model.table.Dataset',
      name: 'Cohort',
      description: 'Draft description',
      annotations: { release: ['draft'] },
    })
    mockNoChildren('syn5100')
    server.use(
      http.get(`${REPO}/repo/v1/entity/syn5100/version`, () =>
        HttpResponse.json({
          results: [{ id: 'syn5100', versionNumber: 3 }],
          totalNumberOfResults: 3,
        }),
      ),
      http.post(`${REPO}/repo/v1/entity/syn5100/version/3/bundle2`, () =>
        HttpResponse.json(
          toBundle('syn5100', {
            concreteType: 'org.sagebionetworks.repo.model.table.Dataset',
            name: 'Cohort v3',
            description: 'Stable description',
            annotations: { release: ['3'], noindex: [] },
          }),
        ),
      ),
    )

    const metadata = await loadForCrawler('/Synapse:syn5100')

    expect(metadata).toMatchObject({
      title: getEntityPageTitle('Cohort', 'syn5100', 'datasets'),
      robots: 'noindex',
      summary: {
        heading: 'Cohort v3',
        details: ['syn5100', 'Stable description', 'release: 3', 'noindex: '],
      },
    })
  })

  it("reads a thread's replies a few at a time, and keeps each reply's text and all of them within their limits", async () => {
    let inFlight = 0
    let maxInFlight = 0
    mockEntity('syn5400')
    server.use(
      http.get(`${REPO}/repo/v1/thread/7400`, () =>
        HttpResponse.json({ id: '7400', title: 'Busy' }),
      ),
      http.get(`${REPO}/repo/v1/thread/7400/replies`, () =>
        HttpResponse.json({
          results: Array.from({ length: CRAWLER_REPLY_COUNT }, (_, index) => ({
            messageKey: `reply${index}`,
          })),
        }),
      ),
      http.get(`${REPO}/repo/v1/reply/messageUrl`, ({ request }) =>
        HttpResponse.json({
          messageUrl: `${MESSAGE_ORIGIN}/${new URL(request.url).searchParams.get('messageKey')}`,
        }),
      ),
      http.get(`${MESSAGE_ORIGIN}/:reply`, async () => {
        inFlight++
        maxInFlight = Math.max(maxInFlight, inFlight)
        await delay(5)
        inFlight--
        return HttpResponse.text('x'.repeat(2 * MAX_REPLY_TEXT_LENGTH))
      }),
    )

    const details =
      (await loadForCrawler('/Synapse:syn5400/discussion/threadId=7400'))
        ?.summary?.details ?? []

    expect(maxInFlight).toBe(MAX_CONCURRENT_CRAWLER_REQUESTS)
    expect(details.length).toBeGreaterThan(0)
    expect(details.every(text => text.length <= MAX_REPLY_TEXT_LENGTH)).toBe(
      true,
    )
    expect(details.join('').length).toBe(MAX_DETAILS_LENGTH)
  })

  it("describes a thread with its message, its author and its newest replies' text", async () => {
    const replyParameters: Record<string, string>[] = []
    mockProfile('4300', ADA)
    server.use(
      http.get(`${REPO}/repo/v1/thread/7300`, () =>
        HttpResponse.json({
          id: '7300',
          title: 'How do I upload?',
          messageKey: 'thread7300',
          createdBy: '4300',
        }),
      ),
      http.get(`${REPO}/repo/v1/thread/messageUrl`, ({ request }) =>
        HttpResponse.json({
          messageUrl: `${MESSAGE_ORIGIN}/${new URL(request.url).searchParams.get('messageKey')}`,
        }),
      ),
      http.get(`${REPO}/repo/v1/thread/7300/replies`, ({ request }) => {
        replyParameters.push(
          Object.fromEntries(new URL(request.url).searchParams.entries()),
        )
        return HttpResponse.json({
          results: [{ messageKey: 'reply1' }, { messageKey: 'reply2' }],
        })
      }),
      http.get(`${REPO}/repo/v1/reply/messageUrl`, ({ request }) =>
        HttpResponse.json({
          messageUrl: `${MESSAGE_ORIGIN}/${new URL(request.url).searchParams.get('messageKey')}`,
        }),
      ),
      http.get(`${MESSAGE_ORIGIN}/thread7300`, () =>
        HttpResponse.text('Use the *upload* button.'),
      ),
      http.get(`${MESSAGE_ORIGIN}/reply1`, () =>
        HttpResponse.text('It worked.'),
      ),
      http.get(`${MESSAGE_ORIGIN}/reply2`, () =>
        HttpResponse.text('**Thanks**'),
      ),
    )

    expect(
      await loadForCrawler('/Synapse:syn5300/discussion/threadId=7300'),
    ).toMatchObject({
      title: 'How do I upload?',
      summary: {
        heading: 'How do I upload?',
        text: 'Use the upload button.',
        details: ['It worked.', 'Thanks'],
        links: [
          {
            href: '/Profile:4300',
            label: 'Ada Lovelace (ada)',
            description: 'Created by',
          },
        ],
      },
    })
    expect(replyParameters).toEqual([
      expect.objectContaining({
        limit: String(CRAWLER_REPLY_COUNT),
        ascending: 'false',
      }),
    ])
  })

  it("links a team's page to its first members", async () => {
    const memberLimits: (string | null)[] = []
    server.use(
      http.get(`${REPO}/repo/v1/team/3200`, () =>
        HttpResponse.json({
          id: '3200',
          name: 'Curators',
          description: 'We curate.',
        }),
      ),
      http.get(`${REPO}/repo/v1/teamMembers/3200`, ({ request }) => {
        memberLimits.push(new URL(request.url).searchParams.get('limit'))
        return HttpResponse.json({
          results: [{ teamId: '3200', member: { ownerId: '4201', ...ADA } }],
          totalNumberOfResults: 1,
        })
      }),
    )

    expect((await loadForCrawler('/Team:3200'))?.summary).toEqual({
      heading: getTeamPageTitle('Curators'),
      text: 'We curate.',
      links: [{ href: '/Profile:4201', label: 'Ada Lovelace (ada)' }],
    })
    expect(memberLimits).toEqual([String(CRAWLER_MEMBER_COUNT)])
  })

  it("describes a user's profile with its fields and names them in the profile's Open Graph tags", async () => {
    mockProfile('4400', {
      ...ADA,
      summary: 'Analyst.',
      location: 'London',
      position: 'Mathematician',
      company: 'Analytical Engines',
    })

    const metadata = await loadForCrawler('/Profile:4400')

    expect(metadata?.summary).toEqual({
      heading: 'Ada Lovelace (ada)',
      text: 'Analyst.',
      details: ['London', 'Mathematician', 'Analytical Engines'],
    })
    expect(
      getPlaceMetaDescriptors(metadata, 'https://www.synapse.org/Profile:4400'),
    ).toEqual(
      expect.arrayContaining([
        { property: 'profile:first_name', content: 'Ada' },
        { property: 'profile:last_name', content: 'Lovelace' },
        { property: 'profile:username', content: 'ada' },
      ]),
    )
  })

  describe('a visitor', () => {
    it.each([
      ['/Team:3500', getTeamPageTitle('Visited')],
      ['/Profile:4500', getProfilePageTitle(ADA, 'profile')],
    ])('gets %s without its lists or details', async (path, title) => {
      server.use(
        http.get(`${REPO}/repo/v1/team/3500`, () =>
          HttpResponse.json({ id: '3500', name: 'Visited' }),
        ),
      )
      mockProfile('4500', { ...ADA, location: 'London' })

      const metadata = await loadForVisitor(path)

      expect(metadata?.title).toBe(title)
      expect(metadata?.summary).not.toHaveProperty('links')
      expect(metadata?.summary).not.toHaveProperty('details')
      expect(metadata).not.toHaveProperty('profile')
    })

    it("is not answered from a crawler's cached page, nor a crawler from a visitor's", async () => {
      let teamRequests = 0
      server.use(
        http.get(`${REPO}/repo/v1/team/3600`, () => {
          teamRequests++
          return HttpResponse.json({ id: '3600', name: 'Shared' })
        }),
        http.get(`${REPO}/repo/v1/teamMembers/3600`, () =>
          HttpResponse.json({
            results: [{ teamId: '3600', member: { ownerId: '4601', ...ADA } }],
          }),
        ),
      )

      const crawlerPage = await loadForCrawler('/Team:3600')
      const visitorPage = await loadForVisitor('/Team:3600')

      expect(crawlerPage?.summary?.links).toHaveLength(1)
      expect(visitorPage?.summary).not.toHaveProperty('links')
      expect(await loadForCrawler('/Team:3600')).toEqual(crawlerPage)
      expect(await loadForVisitor('/Team:3600')).toEqual(visitorPage)
      expect(teamRequests).toBe(2)
    })
  })

  it("keeps a list's earlier pages when a later page fails", async () => {
    mockEntity('syn5700')
    mockNoChildren('syn5700')
    mockForum('syn5700', offset =>
      offset === 0
        ? threadPage(7700, THREAD_PAGE_SIZE)
        : // A status the client doesn't retry
          HttpResponse.json({ reason: 'Forbidden' }, { status: 403 }),
    )

    expect(
      (await loadForCrawler('/Synapse:syn5700'))?.summary?.links,
    ).toHaveLength(THREAD_PAGE_SIZE)
  })

  describe('with a slow Synapse', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it("sends the metadata with a list's earlier pages once the crawler's time is up", async () => {
      mockEntity('syn5600', { wikiMarkdown: 'Slow children.' })
      mockForum('syn5600', () => threadPage(0, 0))
      const { promise: secondPageRequested, resolve } =
        Promise.withResolvers<void>()
      server.use(
        http.post(`${REPO}/repo/v1/entity/children`, async ({ request }) => {
          const { nextPageToken } = (await request.json()) as {
            nextPageToken?: string
          }
          if (nextPageToken) {
            resolve()
            await delay('infinite')
          }
          return HttpResponse.json({
            page: [{ id: 'syn5601', name: 'First child' }],
            nextPageToken: 'next',
          })
        }),
      )

      const metadata = loadForCrawler('/Synapse:syn5600')
      await secondPageRequested
      await vi.advanceTimersByTimeAsync(CRAWLER_CONTENT_TIMEOUT_MS)

      expect(await metadata).toMatchObject({
        title: getEntityPageTitle('Project syn5600', 'syn5600', 'wiki'),
        description: 'Slow children.',
        summary: {
          links: [{ href: '/Synapse:syn5601', label: 'First child' }],
        },
      })
    })
  })
})
