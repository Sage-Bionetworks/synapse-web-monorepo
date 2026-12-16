import { getUserChallengesHandler } from '@/mocks/msw/handlers/challengeHandlers'
import { getEntityHeadersHandler } from '@/mocks/msw/handlers/entityHandlers'
import { server } from '@/mocks/msw/server'
import { USER_CHALLENGES_PAGE_SIZE } from '@/synapse-queries/user/useGetUserChallenges'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { Challenge, EntityHeader } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import ProfileChallengesArea, {
  CHALLENGES_HELP_URL,
  getNoChallengesText,
  SHOW_MORE_CHALLENGES_TEXT,
} from './ProfileChallengesArea'

const REPO_ORIGIN = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const USER_ID = '3350396'
const DISPLAY_NAME = 'Jane Doe (jdoe)'

function makeChallenge(index: number): Challenge {
  return {
    id: String(index),
    projectId: `syn${1000 + index}`,
    etag: 'etag',
    participantTeamId: String(index),
  }
}

function makeHeader(index: number): EntityHeader {
  return {
    id: `syn${1000 + index}`,
    name: `Challenge Project ${index}`,
    type: 'org.sagebionetworks.repo.model.Project',
  } as EntityHeader
}

/** The `GET /challenge` requests made, for asserting what was asked for */
let challengeRequestUrls: URL[]

beforeEach(() => {
  challengeRequestUrls = []
})

/**
 * Serves `total` challenges a page at a time, with a project header for each challenge `withHeader` accepts
 */
function serveChallenges(
  total: number,
  withHeader: (index: number) => boolean = () => true,
) {
  const indexes = Array.from({ length: total }, (_, i) => i)
  server.use(
    // Records the request, then lets the next handler answer it
    http.get(`${REPO_ORIGIN}/repo/v1/challenge`, ({ request }) => {
      challengeRequestUrls.push(new URL(request.url))
    }),
    getUserChallengesHandler(REPO_ORIGIN, indexes.map(makeChallenge)),
    getEntityHeadersHandler(
      REPO_ORIGIN,
      indexes.filter(withHeader).map(makeHeader),
    ),
  )
}

function renderArea() {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <ProfileChallengesArea userId={USER_ID} displayName={DISPLAY_NAME} />
        ),
      },
    ],
    { initialEntries: ['/Profile:3350396/challenges'] },
  )
  render(<RouterProvider router={router} />, { wrapper: createWrapper() })
}

describe('ProfileChallengesArea', () => {
  it('links each challenge to its project', async () => {
    serveChallenges(2)
    renderArea()

    const link = await screen.findByRole('link', {
      name: 'Challenge Project 0',
    })
    expect(link).toHaveAttribute(
      'href',
      getSynapsePlacePath({ entityId: 'syn1000' }),
    )
    expect(
      screen.getByRole('link', { name: 'Challenge Project 1' }),
    ).toHaveAttribute('href', getSynapsePlacePath({ entityId: 'syn1001' }))
    expect(
      screen.queryByRole('button', { name: SHOW_MORE_CHALLENGES_TEXT }),
    ).not.toBeInTheDocument()
    expect(challengeRequestUrls).toHaveLength(1)
    expect(challengeRequestUrls[0].searchParams.get('participantId')).toBe(
      USER_ID,
    )
  })

  it('leaves out a challenge whose project header is not returned', async () => {
    serveChallenges(3, index => index !== 1)
    renderArea()

    expect(
      await screen.findByRole('link', { name: 'Challenge Project 0' }),
    ).toHaveAttribute('href', getSynapsePlacePath({ entityId: 'syn1000' }))
    expect(
      screen.getByRole('link', { name: 'Challenge Project 2' }),
    ).toHaveAttribute('href', getSynapsePlacePath({ entityId: 'syn1002' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('loads the next page on "Show more results..." until a page is short', async () => {
    const user = userEvent.setup()
    const total = 25
    serveChallenges(total)
    renderArea()

    await screen.findByRole('link', { name: 'Challenge Project 0' })
    expect(screen.getAllByRole('listitem')).toHaveLength(
      USER_CHALLENGES_PAGE_SIZE,
    )

    await user.click(
      screen.getByRole('button', { name: SHOW_MORE_CHALLENGES_TEXT }),
    )

    await screen.findByRole('link', { name: `Challenge Project ${total - 1}` })
    expect(screen.getAllByRole('listitem')).toHaveLength(total)
    expect(
      screen.queryByRole('button', { name: SHOW_MORE_CHALLENGES_TEXT }),
    ).not.toBeInTheDocument()
    expect(
      challengeRequestUrls.map(url => url.searchParams.get('offset')),
    ).toEqual(['0', String(USER_CHALLENGES_PAGE_SIZE)])
  })

  it('explains the area when the user is registered for no challenges', async () => {
    serveChallenges(0)
    renderArea()

    expect(
      await screen.findByText(getNoChallengesText(DISPLAY_NAME)),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Challenges' })).toHaveAttribute(
      'href',
      CHALLENGES_HELP_URL,
    )
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })
})
