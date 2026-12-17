// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { getProfilePageTitle } from 'synapse-react-client/components/profile/profilePageTitle'
import { getTeamPageTitle } from 'synapse-react-client/components/team/teamPageTitles'
import { server } from 'synapse-react-client/mocks/msw/server'
import {
  BackendDestinationEnum,
  getEndpoint,
} from 'synapse-react-client/utils/functions/getEndpoint'
import { parsePlaceUrl } from 'synapse-react-client/utils/places/PlaceUrl'
import { getPlaceMetaDescriptors } from '../../placeMetadata'
import { createServerSynapseClient } from '../synapseClient.server'
import {
  createPlaceMetadataSource,
  type GetPlaceMetadata,
} from './getPlaceMetadata.server'
import { CRAWLER_MEMBER_COUNT } from './teamMetadata.server'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

let getPlaceMetadata: GetPlaceMetadata

function load(path: string, isBot: boolean) {
  const url = new URL(`https://www.synapse.org${path}`)
  return getPlaceMetadata(parsePlaceUrl(url.pathname)!, url, { isBot })
}

/** The metadata of a page as a search engine's crawler asks for it */
const loadForCrawler = (path: string) => load(path, true)
/** The metadata of a page as a visitor's browser asks for it */
const loadForVisitor = (path: string) => load(path, false)

function mockProfile(ownerId: string, profile: Record<string, string>) {
  server.use(
    http.get(`${REPO}/repo/v1/userProfile/${ownerId}`, () =>
      HttpResponse.json({ ownerId, ...profile }),
    ),
  )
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
})
