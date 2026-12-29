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
import { getTeamSearchPath } from 'synapse-react-client/utils/places/TeamSearchPlaceToken'
import {
  getPlaceMetaDescriptors,
  type PlaceMetadata,
  type PlaceSummaryLink,
  SYNAPSE_DESCRIPTION,
  SYNAPSE_TITLE,
} from '../../placeMetadata'
import {
  DATA_CATALOG_DESCRIPTION,
  DATA_CATALOG_TITLE,
} from '../../places/dataCatalogPageMetadata'
import { findPlaceView } from '../../placeRoutes'
import { createServerSynapseClient } from '../synapseClient.server'
import { MAX_CONCURRENT_CRAWLER_REQUESTS } from './crawlerBudget.server'
import {
  CROISSANT_CACHE_TTL_MS,
  CROISSANT_FILE_TIMEOUT_MS,
  CROISSANT_INDEX_TIMEOUT_MS,
  SYNAPSE_CROISSANT_TABLE,
} from './croissantJsonLd.server'
import { DEADLINE_WARNING_PREFIX } from './deadlineWarning.server'
import {
  DATA_CATALOG_TABLE_ID,
  MAX_CATALOG_ROWS,
} from './dataCatalogMetadata.server'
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
  CRAWLER_TEAM_PAGE_SIZE,
  SEARCH_RESULTS_HEADING,
  TEAMS_HEADING,
} from './searchMetadata.server'
import {
  CRAWLER_REPLY_COUNT,
  MAX_REPLY_TEXT_LENGTH,
} from './synapseMetadata.server'
import { CRAWLER_MEMBER_COUNT } from './teamMetadata.server'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const MESSAGE_ORIGIN = 'https://discussion-messages.example.org'
const CROISSANT_ORIGIN = 'https://croissant.s3.amazonaws.com'
const CROISSANT_DATASET_ID = 'syn5200'
const CROISSANT_JSON_LD = {
  '@context': { '@vocab': 'https://schema.org/' },
  '@type': 'sc:Dataset',
  name: 'A croissant dataset',
}

let getPlaceMetadata: GetPlaceMetadata

function load(path: string, isBot: boolean) {
  const url = new URL(`https://www.synapse.org${path}`)
  return getPlaceMetadata(parsePlaceUrl(url.pathname)!, url, { isBot })
}

/** The metadata of a page as a search engine's crawler asks for it */
const loadForCrawler = (path: string) => load(path, true)
/** The metadata of a page as a visitor's browser asks for it */
const loadForVisitor = (path: string) => load(path, false)

/** A table query that Synapse answers with `rows` after reporting it in progress `processingPolls` times */
function mockTableQuery(
  tableId: string,
  columns: string[],
  rows: (string | null)[][],
  { processingPolls = 0 } = {},
) {
  const jobId = `query-${tableId}`
  const queries: unknown[] = []
  let polls = 0
  server.use(
    http.post(
      `${REPO}/repo/v1/entity/${tableId}/table/query/async/start`,
      async ({ request }) => {
        const body = (await request.json()) as { query: unknown }
        queries.push(body.query)
        return HttpResponse.json({ token: jobId }, { status: 201 })
      },
    ),
    http.get(`${REPO}/repo/v1/asynchronous/job/${jobId}`, () => {
      polls++
      if (polls <= processingPolls) {
        return HttpResponse.json({ jobId, jobState: 'PROCESSING' })
      }
      return HttpResponse.json({
        jobId,
        jobState: 'COMPLETE',
        responseBody: {
          concreteType:
            'org.sagebionetworks.repo.model.table.QueryResultBundle',
          queryResult: {
            concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
            queryResults: {
              tableId,
              headers: columns.map(name => ({ name })),
              rows: rows.map(values => ({ values })),
            },
          },
        },
      })
    }),
  )
  return { queries, polls: () => polls }
}

/** The Croissant table, listing one dataset, and its file in S3; the index queries started and file requests made */
function mockCroissantFiles() {
  const fileRequests: string[] = []
  const { queries: indexQueries } = mockTableQuery(
    SYNAPSE_CROISSANT_TABLE.tableId,
    ['dataset', SYNAPSE_CROISSANT_TABLE.fileUrlColumn],
    [
      [
        CROISSANT_DATASET_ID,
        `${CROISSANT_ORIGIN}/${CROISSANT_DATASET_ID}.json`,
      ],
    ],
  )
  server.use(
    http.get(`${CROISSANT_ORIGIN}/:file`, ({ request }) => {
      fileRequests.push(request.url)
      return HttpResponse.text(JSON.stringify(CROISSANT_JSON_LD))
    }),
  )
  return { fileRequests, indexQueries }
}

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

/** The value of the `query` parameter of a search's path */
function getSearchQuery(href: string) {
  return JSON.parse(
    new URL(href, 'https://www.synapse.org').searchParams.get('query')!,
  ) as unknown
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
  let croissantFileRequests: string[] = []
  let indexQueries: unknown[] = []
  let time = 0

  beforeAll(() => {
    server.events.on('request:unhandled', onUnhandledRequest)
  })
  afterAll(() => {
    server.events.removeListener('request:unhandled', onUnhandledRequest)
  })
  beforeEach(() => {
    time = 0
    // A source per test, so no test reads a page or Croissant index another test cached
    getPlaceMetadata = createPlaceMetadataSource({
      synapse: createServerSynapseClient(STACK_MAP.production),
      now: () => time,
    })
    ;({ fileRequests: croissantFileRequests, indexQueries } =
      mockCroissantFiles())
  })
  afterEach(() => {
    // A request no handler answered would silently empty a list, so every test answers every request it causes
    expect(unhandledRequests.splice(0)).toEqual([])
  })

  it('links the home page to every team, the Data Catalog and every project', async () => {
    const metadata = await loadForCrawler('/Home:0')
    const links = metadata?.summary?.links ?? []

    expect(metadata).toMatchObject({
      title: SYNAPSE_TITLE,
      description: SYNAPSE_DESCRIPTION,
    })
    expect(links.map(link => link.label)).toEqual([
      'Teams',
      'Data Catalog',
      'Projects',
    ])
    expect(links[1].href).toBe('/DataCatalog:0')
    expect(getSearchQuery(links[2].href)).toMatchObject({
      booleanQuery: [{ key: 'node_type', value: 'project' }],
      start: 0,
    })
    expectLinksToPlaces(links)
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
    expect(metadata?.jsonLd).toBeUndefined()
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

  describe('Croissant JSON-LD', () => {
    beforeEach(() => {
      mockEntity(CROISSANT_DATASET_ID, {
        concreteType: 'org.sagebionetworks.repo.model.table.Dataset',
      })
      mockNoChildren(CROISSANT_DATASET_ID)
      server.use(
        http.get(`${REPO}/repo/v1/entity/${CROISSANT_DATASET_ID}/version`, () =>
          HttpResponse.json({ results: [] }),
        ),
      )
    })

    it(`gives a crawler the Croissant file ${SYNAPSE_CROISSANT_TABLE.tableId} lists for a dataset, as the page's structured data`, async () => {
      const metadata = await loadForCrawler(`/Synapse:${CROISSANT_DATASET_ID}`)

      expect(metadata?.jsonLd).toEqual(CROISSANT_JSON_LD)
      expect(
        getPlaceMetaDescriptors(metadata, 'https://www.synapse.org/'),
      ).toContainEqual({ 'script:ld+json': CROISSANT_JSON_LD })
    })

    it('gives a visitor no structured data, without reading the Croissant file', async () => {
      const metadata = await loadForVisitor(
        `/Synapse:${CROISSANT_DATASET_ID}/files`,
      )

      expect(metadata).not.toBeNull()
      expect(metadata?.jsonLd).toBeUndefined()
      expect(croissantFileRequests).toEqual([])
    })

    it('gives a crawler no structured data for an entity the table does not list', async () => {
      mockEntity('syn5250')
      mockNoChildren('syn5250')
      mockForum('syn5250', () => threadPage(0, 0))

      const metadata = await loadForCrawler('/Synapse:syn5250')

      expect(metadata?.jsonLd).toBeUndefined()
      expect(
        getPlaceMetaDescriptors(metadata, 'https://www.synapse.org/'),
      ).not.toContainEqual(
        expect.objectContaining({ 'script:ld+json': expect.anything() }),
      )
    })

    it('reads the index again after a failed query, so the next page has the structured data', async () => {
      server.use(
        http.post(
          `${REPO}/repo/v1/entity/${SYNAPSE_CROISSANT_TABLE.tableId}/table/query/async/start`,
          // A status the client doesn't retry
          () => HttpResponse.json({ reason: 'Forbidden' }, { status: 403 }),
          { once: true },
        ),
      )

      expect(
        (await loadForCrawler(`/Synapse:${CROISSANT_DATASET_ID}`))?.jsonLd,
      ).toBeUndefined()
      expect(
        (await loadForCrawler(`/Synapse:${CROISSANT_DATASET_ID}/datasets`))
          ?.jsonLd,
      ).toEqual(CROISSANT_JSON_LD)
    })

    it('serves the last index while its refresh fails, and asks again on a later page', async () => {
      expect(
        (await loadForCrawler(`/Synapse:${CROISSANT_DATASET_ID}`))?.jsonLd,
      ).toEqual(CROISSANT_JSON_LD)
      time += CROISSANT_CACHE_TTL_MS
      server.use(
        http.post(
          `${REPO}/repo/v1/entity/${SYNAPSE_CROISSANT_TABLE.tableId}/table/query/async/start`,
          () => {
            indexQueries.push('refused')
            return HttpResponse.json({ reason: 'Forbidden' }, { status: 403 })
          },
          { once: true },
        ),
      )

      expect(
        (await loadForCrawler(`/Synapse:${CROISSANT_DATASET_ID}/datasets`))
          ?.jsonLd,
      ).toEqual(CROISSANT_JSON_LD)
      expect(indexQueries).toHaveLength(2)
      // Each page is its own path, so it isn't answered from the page cache
      let page = 0
      await vi.waitFor(async () => {
        page++
        expect(
          (
            await loadForCrawler(
              `/Synapse:${CROISSANT_DATASET_ID}/wiki/${page}`,
            )
          )?.jsonLd,
        ).toEqual(CROISSANT_JSON_LD)
        expect(indexQueries).toHaveLength(3)
      })
    })

    describe('with a slow Synapse or S3', () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      })
      afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
      })

      /** The crawler's page for the dataset's `path`, once the crawler's time is up */
      async function loadWithinCrawlerTime(path: string) {
        const metadata = loadForCrawler(path)
        await vi.advanceTimersByTimeAsync(CRAWLER_CONTENT_TIMEOUT_MS)
        return metadata
      }

      it('gives up an index query that never finishes and reports it, so a later page has the structured data', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        let isStuck = true
        server.use(
          http.get(
            `${REPO}/repo/v1/asynchronous/job/query-${SYNAPSE_CROISSANT_TABLE.tableId}`,
            () =>
              isStuck
                ? HttpResponse.json({ jobState: 'PROCESSING' })
                : undefined,
          ),
        )

        expect(
          (await loadWithinCrawlerTime(`/Synapse:${CROISSANT_DATASET_ID}`))
            ?.jsonLd,
        ).toBeUndefined()
        await vi.advanceTimersByTimeAsync(CROISSANT_INDEX_TIMEOUT_MS)
        isStuck = false

        expect(
          (
            await loadWithinCrawlerTime(
              `/Synapse:${CROISSANT_DATASET_ID}/datasets`,
            )
          )?.jsonLd,
        ).toEqual(CROISSANT_JSON_LD)
        expect(indexQueries).toHaveLength(2)
        expect(warn).toHaveBeenCalledExactlyOnceWith(
          `${DEADLINE_WARNING_PREFIX}Croissant index ${SYNAPSE_CROISSANT_TABLE.tableId} gave up after ${CROISSANT_INDEX_TIMEOUT_MS} ms`,
        )
      })

      it("keeps reading a file another crawler is waiting for when the first crawler's time is up", async () => {
        const firstCrawlerHeadStart = 1_000
        server.use(
          http.get(
            `${CROISSANT_ORIGIN}/:file`,
            async () => {
              // Arrives after the first crawler's time is up, within the second's
              await delay(CRAWLER_CONTENT_TIMEOUT_MS + 300)
              return HttpResponse.text(JSON.stringify(CROISSANT_JSON_LD))
            },
            { once: true },
          ),
        )

        const first = loadForCrawler(`/Synapse:${CROISSANT_DATASET_ID}`)
        await vi.advanceTimersByTimeAsync(firstCrawlerHeadStart)
        const second = loadForCrawler(
          `/Synapse:${CROISSANT_DATASET_ID}/datasets`,
        )
        await vi.advanceTimersByTimeAsync(CRAWLER_CONTENT_TIMEOUT_MS)

        expect((await first)?.jsonLd).toBeUndefined()
        expect((await second)?.jsonLd).toEqual(CROISSANT_JSON_LD)
      })

      it('gives up a file read that never finishes and reports it, so a later page has the structured data', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        server.use(
          http.get(
            `${CROISSANT_ORIGIN}/:file`,
            async () => {
              await delay('infinite')
              return HttpResponse.text('')
            },
            { once: true },
          ),
        )

        expect(
          (await loadWithinCrawlerTime(`/Synapse:${CROISSANT_DATASET_ID}`))
            ?.jsonLd,
        ).toBeUndefined()
        await vi.advanceTimersByTimeAsync(CROISSANT_FILE_TIMEOUT_MS)

        expect(
          (
            await loadWithinCrawlerTime(
              `/Synapse:${CROISSANT_DATASET_ID}/datasets`,
            )
          )?.jsonLd,
        ).toEqual(CROISSANT_JSON_LD)
        expect(warn).toHaveBeenCalledExactlyOnceWith(
          `${DEADLINE_WARNING_PREFIX}Croissant file ${CROISSANT_ORIGIN}/${CROISSANT_DATASET_ID}.json gave up after ${CROISSANT_FILE_TIMEOUT_MS} ms`,
        )
      })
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

  it('links a search to its results and to the next page of them', async () => {
    const query = { queryTerm: ['cancer'], start: 10, size: 2 }
    server.use(
      http.post(`${REPO}/repo/v1/search`, () =>
        HttpResponse.json({
          hits: [
            { id: 'syn9001', name: 'Cancer study' },
            { id: 'syn9002', name: 'Cancer cells' },
          ],
          start: 10,
          found: 40,
        }),
      ),
    )

    const metadata = await loadForCrawler(
      `/SearchV2:default?query=${encodeURIComponent(JSON.stringify(query))}`,
    )
    const links = metadata?.summary?.links ?? []

    expect(metadata?.title).toBe(getSearchPageTitle(['cancer']))
    expect(links.slice(0, 2)).toEqual([
      { href: '/Synapse:syn9001', label: 'Cancer study' },
      { href: '/Synapse:syn9002', label: 'Cancer cells' },
    ])
    expect(links[2].label).toBe('Next Page')
    expect(getSearchQuery(links[2].href)).toEqual({ ...query, start: 12 })
    expectLinksToPlaces(links)
  })

  it('links a team search to the teams found and to the next page of them', async () => {
    const teamRequests: URLSearchParams[] = []
    server.use(
      http.get(`${REPO}/repo/v1/teams`, ({ request }) => {
        teamRequests.push(new URL(request.url).searchParams)
        return HttpResponse.json({
          results: [
            { id: '3101', name: 'Cancer curators' },
            { id: '3102', name: 'Cancer analysts' },
          ],
        })
      }),
    )

    const links =
      (await loadForCrawler('/TeamSearch:cancer/start/50'))?.summary?.links ??
      []

    expect(
      teamRequests.map(params => Object.fromEntries(params.entries())),
    ).toEqual([
      {
        fragment: 'cancer',
        limit: String(CRAWLER_TEAM_PAGE_SIZE),
        offset: '50',
      },
    ])
    expect(links).toEqual([
      { href: '/Team:3101', label: 'Cancer curators' },
      { href: '/Team:3102', label: 'Cancer analysts' },
      { href: '/TeamSearch:cancer/start/52', label: 'Next Page' },
    ])
    expectLinksToPlaces(links)
  })

  it('titles a search without terms by Synapse and heads its results generically', async () => {
    server.use(
      http.post(`${REPO}/repo/v1/search`, () =>
        HttpResponse.json({ hits: [], start: 0, found: 0 }),
      ),
    )

    const metadata = await loadForCrawler(
      `/SearchV2:default?query=${encodeURIComponent(JSON.stringify({ queryTerm: [] }))}`,
    )

    expect(metadata?.title).toBe(SYNAPSE_TITLE)
    expect(metadata?.summary?.heading).toBe(SEARCH_RESULTS_HEADING)
  })

  it('titles a team search without a name by Synapse and links every team', async () => {
    server.use(
      http.get(`${REPO}/repo/v1/teams`, () =>
        HttpResponse.json({
          results: [
            { id: '3101', name: 'Cancer curators' },
            { id: '3102', name: 'Cancer analysts' },
          ],
        }),
      ),
    )

    const metadata = await loadForCrawler(getTeamSearchPath(''))
    const links = metadata?.summary?.links ?? []

    expect(metadata?.title).toBe(SYNAPSE_TITLE)
    expect(metadata?.summary?.heading).toBe(TEAMS_HEADING)
    expect(links.slice(0, 2)).toEqual([
      { href: '/Team:3101', label: 'Cancer curators' },
      { href: '/Team:3102', label: 'Cancer analysts' },
    ])
    expectLinksToPlaces(links)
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

  it("lists the Data Catalog's datasets, linking those that have a page", async () => {
    const { queries } = mockTableQuery(
      DATA_CATALOG_TABLE_ID,
      ['name', 'description', 'link'],
      [
        ['Dataset A', 'About A', 'https://a.example.org'],
        ['Dataset B', 'About B', null],
        [null, 'Unnamed', null],
      ],
      { processingPolls: 1 },
    )

    expect(await loadForCrawler('/DataCatalog:0')).toEqual({
      title: DATA_CATALOG_TITLE,
      description: DATA_CATALOG_DESCRIPTION,
      summary: {
        heading: DATA_CATALOG_TITLE,
        text: DATA_CATALOG_DESCRIPTION,
        details: ['Dataset B: About B'],
        links: [
          {
            href: 'https://a.example.org',
            label: 'Dataset A',
            description: 'About A',
          },
        ],
      },
    })
    expect(queries).toEqual([
      expect.objectContaining({
        sql: expect.stringContaining("includedInDataCatalog = 'true'"),
        limit: MAX_CATALOG_ROWS,
      }),
    ])
  })

  describe('a visitor', () => {
    it.each([
      ['/Team:3500', getTeamPageTitle('Visited')],
      ['/Profile:4500', getProfilePageTitle(ADA, 'profile')],
      ['/TeamSearch:visit', getTeamSearchPageTitle('visit')],
      ['/DataCatalog:2', DATA_CATALOG_TITLE],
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

    it('gets the home page with the defaults', async () => {
      expect(await loadForVisitor('/Home:0')).toBeNull()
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

    it("stops polling the Data Catalog's query once the crawler's time is up", async () => {
      const { polls } = mockTableQuery(
        DATA_CATALOG_TABLE_ID,
        ['name', 'description', 'link'],
        [],
        { processingPolls: Infinity },
      )

      const metadata = loadForCrawler('/DataCatalog:1')
      await vi.advanceTimersByTimeAsync(CRAWLER_CONTENT_TIMEOUT_MS)

      expect(await metadata).toEqual({
        title: DATA_CATALOG_TITLE,
        description: DATA_CATALOG_DESCRIPTION,
        summary: {
          heading: DATA_CATALOG_TITLE,
          text: DATA_CATALOG_DESCRIPTION,
          details: [],
          links: [],
        },
      } satisfies PlaceMetadata)
      const pollsWhenSent = polls()
      await vi.advanceTimersByTimeAsync(10 * CRAWLER_CONTENT_TIMEOUT_MS)
      expect(polls()).toBe(pollsWhenSent)
    })
  })
})
