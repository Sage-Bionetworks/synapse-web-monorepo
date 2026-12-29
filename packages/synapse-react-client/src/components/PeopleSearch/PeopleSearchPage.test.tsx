import { server } from '@/mocks/msw/server'
import { USER_GROUP_HEADER_SEARCH_PAGE_SIZE } from '@/synapse-queries/user/useUserGroupHeader'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import {
  USER_GROUP_HEADERS,
  USER_PROFILE,
  USER_PROFILE_ID,
} from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getPeopleSearchPath } from '@/utils/places/PeopleSearchPlaceToken'
import {
  IdList,
  TypeFilter,
  UserGroupHeader,
} from '@sage-bionetworks/synapse-client'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import { createMemoryRouter, RouterProvider } from 'react-router'
import PeopleSearchPage, {
  FIND_PEOPLE_LABEL,
  NO_PEOPLE_FOUND_TEXT,
  PEOPLE_SEARCH_TITLE,
} from './PeopleSearchPage'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const ALL_PEOPLE: UserGroupHeader[] = Array.from(
  { length: USER_GROUP_HEADER_SEARCH_PAGE_SIZE + 5 },
  (_, i) => ({
    ownerId: String(1000 + i),
    userName: `person${i}`,
    isIndividual: true,
  }),
)

/** Requests to `GET /userGroupHeaders`, by search params */
let searchRequests: URLSearchParams[]
/** The IDs requested by each `POST /userProfile` */
let profileBatchRequests: string[][]
/** The IDs requested one at a time by `GET /userProfile/{id}` */
let profileByIdRequests: string[]

function servePeople(headers: UserGroupHeader[]) {
  server.use(
    http.get(`${REPO}${USER_GROUP_HEADERS}`, ({ request }) => {
      const params = new URL(request.url).searchParams
      searchRequests.push(params)
      const prefix = params.get('prefix') ?? ''
      const offset = Number(params.get('offset'))
      const limit = Number(params.get('limit'))
      const matches = headers.filter(header =>
        header.userName!.startsWith(prefix),
      )
      return HttpResponse.json({
        children: matches.slice(offset, offset + limit),
      })
    }),
    http.post<never, IdList>(`${REPO}${USER_PROFILE}`, async ({ request }) => {
      const ids = ((await request.json()).list ?? []).map(String)
      profileBatchRequests.push(ids)
      return HttpResponse.json({
        list: headers
          .filter(header => ids.includes(header.ownerId!))
          .map(({ ownerId, userName }) => ({ ownerId, userName })),
      })
    }),
    http.get(`${REPO}${USER_PROFILE_ID(':id')}`, ({ params }) => {
      profileByIdRequests.push(String(params.id))
      const header = headers.find(header => header.ownerId === params.id)
      return HttpResponse.json({
        ownerId: header!.ownerId,
        userName: header!.userName,
      })
    }),
  )
}

function renderPage(searchTerm: string, start = 0) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: <PeopleSearchPage place={{ searchTerm, start }} />,
      },
    ],
    { initialEntries: [getPeopleSearchPath(searchTerm, start)] },
  )
  const { wrapperFn, queryClient } = createWrapperAndQueryClient()
  render(<RouterProvider router={router} />, { wrapper: wrapperFn })
  return { router, queryClient }
}

describe('PeopleSearchPage', () => {
  beforeEach(() => {
    searchRequests = []
    profileBatchRequests = []
    profileByIdRequests = []
  })

  it('titles the page with the search term', async () => {
    servePeople(ALL_PEOPLE)
    renderPage('ali')

    await waitFor(() => expect(document.title).toBe("People Search 'ali'"))
  })

  it('lists the matching individuals as cards', async () => {
    servePeople([
      { ownerId: '9', userName: 'person team', isIndividual: false },
      ...ALL_PEOPLE,
    ])
    renderPage('person')

    expect(
      screen.getByRole('heading', { name: PEOPLE_SEARCH_TITLE }),
    ).toBeVisible()
    expect(
      screen.getByRole('textbox', { name: FIND_PEOPLE_LABEL }),
    ).toHaveValue('person')
    expect(await screen.findByText('person0')).toBeVisible()
    // The first page holds one header that is not an individual, which gets no card
    await waitFor(() =>
      expect(screen.getAllByRole('listitem')).toHaveLength(
        USER_GROUP_HEADER_SEARCH_PAGE_SIZE - 1,
      ),
    )
    expect(screen.queryByText('person team')).toBeNull()
    expect(searchRequests[0].get('prefix')).toBe('person')
    expect(searchRequests[0].get('typeFilter')).toBe(TypeFilter.USERS_ONLY)
  })

  it('loads the next page when the end is in view, past a short page, and stops after an empty page', async () => {
    servePeople(ALL_PEOPLE)
    const { queryClient } = renderPage('')

    await screen.findByText('person0')
    expect(screen.queryByText('person28')).toBeNull()

    mockAllIsIntersecting(true)
    expect(await screen.findByText('person28')).toBeVisible()
    await waitFor(() =>
      expect(screen.getAllByRole('listitem')).toHaveLength(ALL_PEOPLE.length),
    )

    // The second page was short, which does not end the results: the end coming into view again requests a third
    mockAllIsIntersecting(false)
    mockAllIsIntersecting(true)
    await waitFor(() => expect(searchRequests).toHaveLength(3))
    expect(searchRequests[1].get('offset')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE),
    )
    expect(searchRequests[2].get('offset')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE * 2),
    )

    // The third page was empty, which ends them: the end coming into view again must not request a fourth
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    mockAllIsIntersecting(false)
    mockAllIsIntersecting(true)
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(searchRequests).toHaveLength(3)
  })

  it("fetches each page's profiles in one request, not one per person", async () => {
    servePeople(ALL_PEOPLE)
    renderPage('')

    await screen.findByText('person0')
    mockAllIsIntersecting(true)
    expect(await screen.findByText('person28')).toBeVisible()

    await waitFor(() =>
      expect(screen.getAllByRole('listitem')).toHaveLength(ALL_PEOPLE.length),
    )
    expect(profileBatchRequests).toEqual([
      ALL_PEOPLE.slice(0, USER_GROUP_HEADER_SEARCH_PAGE_SIZE).map(
        header => header.ownerId,
      ),
      ALL_PEOPLE.slice(USER_GROUP_HEADER_SEARCH_PAGE_SIZE).map(
        header => header.ownerId,
      ),
    ])
    expect(profileByIdRequests).toEqual([])
  })

  it('shows an error from fetching the profiles', async () => {
    servePeople(ALL_PEOPLE)
    server.use(
      http.post(`${REPO}${USER_PROFILE}`, () =>
        HttpResponse.json({ reason: 'Profiles failed' }, { status: 500 }),
      ),
    )
    renderPage('')

    expect(await screen.findByText('Profiles failed')).toBeVisible()
    expect(screen.queryByText('person0')).toBeNull()
  })

  it('starts at the place offset', async () => {
    servePeople(ALL_PEOPLE)
    renderPage('', USER_GROUP_HEADER_SEARCH_PAGE_SIZE)

    expect(await screen.findByText('person24')).toBeVisible()
    expect(screen.queryByText('person0')).toBeNull()
    expect(searchRequests[0].get('offset')).toBe(
      String(USER_GROUP_HEADER_SEARCH_PAGE_SIZE),
    )
  })

  it('shows the empty state when nobody matches', async () => {
    servePeople(ALL_PEOPLE)
    renderPage('nobody')

    expect(await screen.findByText(NO_PEOPLE_FOUND_TEXT)).toBeVisible()
    expect(screen.getByRole('img')).toBeVisible()
  })

  it('searches the box text at its PeopleSearch place', async () => {
    servePeople(ALL_PEOPLE)
    const { router } = renderPage('', USER_GROUP_HEADER_SEARCH_PAGE_SIZE)
    const box = screen.getByRole('textbox', { name: FIND_PEOPLE_LABEL })

    await userEvent.type(box, 'a/b{Enter}')

    expect(router.state.location.pathname).toBe(getPeopleSearchPath('a/b'))
  })

  it('shows an error from the search', async () => {
    server.use(
      http.get(`${REPO}${USER_GROUP_HEADERS}`, () =>
        HttpResponse.json({ reason: 'Search failed' }, { status: 500 }),
      ),
    )
    renderPage('x')

    expect(await screen.findByText('Search failed')).toBeVisible()
    expect(screen.queryByText(NO_PEOPLE_FOUND_TEXT)).toBeNull()
  })
})
