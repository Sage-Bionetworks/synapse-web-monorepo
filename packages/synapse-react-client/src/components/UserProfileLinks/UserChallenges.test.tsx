import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { USER_CHALLENGES_PAGE_SIZE } from '@/synapse-queries/user/useGetUserChallenges'
import { ChallengeWithProjectHeader } from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils'
import UserChallenges from './UserChallenges'

const userId = '10000'

function mockChallengeWithProject(
  id: number,
  name: string,
): ChallengeWithProjectHeader {
  return {
    challenge: {
      id: String(id),
      projectId: `syn${id}`,
      etag: '123456',
      participantTeamId: '1000',
    },
    projectHeader: {
      id: `syn${id}`,
      name,
      benefactorId: 1,
      createdBy: 'x',
      createdOn: 'today',
      modifiedBy: 'y',
      modifiedOn: 'today',
      type: 'org.sagebionetworks.repo.model.Project',
      isLatestVersion: true,
    },
  } as ChallengeWithProjectHeader
}

// A full first page, so that another is requested
const page1: ChallengeWithProjectHeader[] = Array.from(
  { length: USER_CHALLENGES_PAGE_SIZE },
  (_, index) =>
    mockChallengeWithProject(
      100 + index,
      index === 0 ? 'The first' : `Challenge project ${index}`,
    ),
)

const page2: ChallengeWithProjectHeader[] = [
  mockChallengeWithProject(200, 'The second'),
]

function renderComponent() {
  return render(<UserChallenges userId={userId} />, {
    wrapper: createWrapper(),
  })
}

/**
 * Serves `pages` of challenges and the project headers of the challenges `hasHeader` accepts. Returns a mock called
 * with the offset of each challenge request.
 */
function serveChallengePages(
  pages: ChallengeWithProjectHeader[][],
  hasHeader: (item: ChallengeWithProjectHeader) => boolean = () => true,
) {
  const onChallengeRequest = vi.fn()
  const allItems = pages.flat()
  server.use(
    http.get(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/challenge`,
      ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get('offset'))
        onChallengeRequest(offset)
        const pageItems = pages[offset / USER_CHALLENGES_PAGE_SIZE] ?? []
        return HttpResponse.json({
          results: pageItems.map(item => item.challenge),
          totalNumberOfResults: allItems.length,
        })
      },
    ),
    http.post<never, { references: { targetId: string }[] }>(
      `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/entity/header`,
      async ({ request }) => {
        const { references } = await request.json()
        return HttpResponse.json({
          results: allItems
            .filter(
              item =>
                hasHeader(item) &&
                references.some(
                  ref => ref.targetId === item.challenge.projectId,
                ),
            )
            .map(item => item.projectHeader),
        })
      },
    ),
  )
  return onChallengeRequest
}

describe('UserChallenges tests', () => {
  it('loads more challenges when inView', async () => {
    const onChallengeRequest = serveChallengePages([page1, page2])

    renderComponent()

    await screen.findByText('The first')
    expect(screen.getByRole('link', { name: 'The first' })).toHaveAttribute(
      'href',
      '/Synapse:syn100/challenge/',
    )
    expect(screen.queryByText('The second')).not.toBeInTheDocument()
    expect(onChallengeRequest).toHaveBeenCalledTimes(1)

    act(() => {
      mockAllIsIntersecting(true)
    })

    await screen.findByText('The second')
    expect(onChallengeRequest).toHaveBeenLastCalledWith(
      USER_CHALLENGES_PAGE_SIZE,
    )
  })

  it('keeps loading after a page whose challenges are all left out', async () => {
    const onChallengeRequest = serveChallengePages(
      [page1, page2],
      item => !page1.includes(item),
    )

    renderComponent()

    // The trigger only exists once the first page says another follows, so keep scrolling it into view until then
    await waitFor(() => {
      act(() => {
        mockAllIsIntersecting(true)
      })
      expect(onChallengeRequest).toHaveBeenCalledTimes(2)
    })

    await screen.findByText('The second')
    expect(onChallengeRequest).toHaveBeenLastCalledWith(
      USER_CHALLENGES_PAGE_SIZE,
    )
    expect(screen.queryByText('The first')).not.toBeInTheDocument()
    expect(screen.queryByText('Empty')).not.toBeInTheDocument()
  })
})
