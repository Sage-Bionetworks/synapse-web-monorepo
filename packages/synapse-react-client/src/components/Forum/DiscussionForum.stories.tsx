import {
  mockDiscussionThreadBundle,
  MOCK_FORUM_ID,
} from '@/mocks/discussion/mock_discussion'
import mockProject from '@/mocks/entity/mockProject'
import { getDiscussionHandlers } from '@/mocks/msw/handlers/discussionHandlers'
import { MOCK_REPO_ORIGIN } from '@/utils/functions/getEndpoint'
import { getDiscussionPath } from '@/utils/places/DiscussionPlaceToken'
import { Meta, StoryObj } from '@storybook/react-vite'
import { ComponentProps } from 'react'
import { http, HttpResponse } from 'msw'
import DiscussionForum from './DiscussionForum'

type StoryArgs = ComponentProps<typeof DiscussionForum> & {
  /** Whether the story's user is signed in */
  isAuthenticated: boolean
}

const emptyForumHandlers = [
  http.get(`${MOCK_REPO_ORIGIN}/repo/v1/forum/:forumId/threads`, () =>
    HttpResponse.json({ results: [], totalNumberOfResults: 0 }),
  ),
  http.get(`${MOCK_REPO_ORIGIN}/repo/v1/forum/:forumId/threadcount`, () =>
    HttpResponse.json({ count: 0 }),
  ),
]

const meta = {
  title: 'Synapse/Forum/DiscussionForum',
  component: DiscussionForum,
  parameters: { stack: 'mock', withRouter: true },
  argTypes: { isAuthenticated: { control: { type: 'boolean' } } },
  args: {
    forumId: MOCK_FORUM_ID,
    projectId: mockProject.id,
    location: {},
    getPath: location => getDiscussionPath(mockProject.id, location),
    isAuthenticated: true,
  },
} satisfies Meta<StoryArgs>
export default meta
type Story = StoryObj<StoryArgs>

export const Populated: Story = {}

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: {
        discussion: [
          ...emptyForumHandlers,
          ...getDiscussionHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const EmptyWithoutDefaultThread: Story = {
  parameters: {
    msw: {
      handlers: {
        discussion: [
          ...emptyForumHandlers,
          http.get(`${MOCK_REPO_ORIGIN}/repo/v1/thread/:id`, () =>
            HttpResponse.json({ reason: 'Not found' }, { status: 404 }),
          ),
          ...getDiscussionHandlers(MOCK_REPO_ORIGIN),
        ],
      },
    },
  },
}

export const Anonymous: Story = {
  args: { isAuthenticated: false },
}

export const DeletedThreadsShown: Story = {
  args: { showDeletedThreads: true },
}

export const Thread: Story = {
  args: { location: { threadId: mockDiscussionThreadBundle.id } },
}
