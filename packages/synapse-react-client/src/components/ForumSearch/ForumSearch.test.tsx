import {
  MOCK_FORUM_ID,
  mockDiscussionThreadBundle,
} from '@/mocks/discussion/mock_discussion'
import mockProject from '@/mocks/entity/mockProject'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  DiscussionLocation,
  getDiscussionPath,
} from '@/utils/places/DiscussionPlaceToken'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import ForumSearch, { ForumSearchProps } from './ForumSearch'

function renderForumSearch(props: Partial<ForumSearchProps> = {}) {
  const onSearchResultsVisible = vi.fn()
  render(
    <ForumSearch
      forumId={MOCK_FORUM_ID}
      onSearchResultsVisible={onSearchResultsVisible}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { user: userEvent.setup(), onSearchResultsVisible }
}

function getSearchBox() {
  return screen.getByRole('searchbox', { name: 'Search discussions' })
}

describe('ForumSearch', () => {
  it('shows the matching threads, linked to them in their forum', async () => {
    const { user, onSearchResultsVisible } = renderForumSearch()

    await user.type(
      getSearchBox(),
      `${mockDiscussionThreadBundle.title}{Enter}`,
    )

    expect(onSearchResultsVisible).toHaveBeenLastCalledWith(true)
    const link = await screen.findByRole('link', {
      name: mockDiscussionThreadBundle.title,
    })
    expect(link).toHaveAttribute(
      'href',
      getDiscussionPath(mockDiscussionThreadBundle.projectId, {
        threadId: mockDiscussionThreadBundle.id,
      }),
    )
  })

  it("links the results to the host's path of the thread", async () => {
    const getPath = ({ threadId }: DiscussionLocation) =>
      `/community?threadId=${threadId}`
    const { user } = renderForumSearch({ getPath })

    await user.type(
      getSearchBox(),
      `${mockDiscussionThreadBundle.title}{Enter}`,
    )

    expect(
      await screen.findByRole('link', {
        name: mockDiscussionThreadBundle.title,
      }),
    ).toHaveAttribute(
      'href',
      getPath({ threadId: mockDiscussionThreadBundle.id }),
    )
  })

  it('says when nothing matches', async () => {
    const { user } = renderForumSearch()

    await user.type(getSearchBox(), 'no thread has this title{Enter}')

    expect(
      await screen.findByText('No results with this query'),
    ).toBeInTheDocument()
  })

  it('keeps showing the forum when Enter is pressed in an empty search box', async () => {
    const { user, onSearchResultsVisible } = renderForumSearch()

    await user.type(getSearchBox(), '  {Enter}')

    expect(onSearchResultsVisible).not.toHaveBeenCalledWith(true)
    expect(onSearchResultsVisible).toHaveBeenLastCalledWith(false)
    expect(getSearchBox()).toHaveValue('')
  })

  it('fetches the project only once results show, to name it', async () => {
    const requestedEntityIds: string[] = []
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${ENTITY_ID(':entityId')}`,
        ({ params }) => {
          requestedEntityIds.push(params.entityId as string)
          return HttpResponse.json(mockProject.entity)
        },
      ),
    )
    const { user } = renderForumSearch({ projectId: mockProject.id })

    await user.type(getSearchBox(), mockDiscussionThreadBundle.title)
    expect(requestedEntityIds).toEqual([])

    await user.keyboard('{Enter}')

    expect(
      await screen.findByText(
        `Results for "${mockDiscussionThreadBundle.title}" in ${mockProject.name}:`,
      ),
    ).toBeInTheDocument()
    expect(requestedEntityIds).toEqual([mockProject.id])
  })

  it('hides the results when the search is cleared', async () => {
    const { user, onSearchResultsVisible } = renderForumSearch()

    await user.type(
      getSearchBox(),
      `${mockDiscussionThreadBundle.title}{Enter}`,
    )
    await screen.findByRole('link', { name: mockDiscussionThreadBundle.title })

    await user.click(screen.getByRole('button', { name: 'Clear search' }))

    expect(onSearchResultsVisible).toHaveBeenLastCalledWith(false)
    expect(
      screen.queryByRole('link', { name: mockDiscussionThreadBundle.title }),
    ).not.toBeInTheDocument()
    expect(getSearchBox()).toHaveValue('')
  })

  it('links the results through the router when it has one', async () => {
    const getPath = ({ threadId }: DiscussionLocation) =>
      `/community?threadId=${threadId}`
    const user = userEvent.setup()
    render(
      <MemoryRouter basename="/portal" initialEntries={['/portal']}>
        <ForumSearch forumId={MOCK_FORUM_ID} getPath={getPath} />
      </MemoryRouter>,
      { wrapper: createWrapper() },
    )

    await user.type(
      getSearchBox(),
      `${mockDiscussionThreadBundle.title}{Enter}`,
    )

    expect(
      await screen.findByRole('link', {
        name: mockDiscussionThreadBundle.title,
      }),
    ).toHaveAttribute(
      'href',
      `/portal${getPath({ threadId: mockDiscussionThreadBundle.id })}`,
    )
  })
})
