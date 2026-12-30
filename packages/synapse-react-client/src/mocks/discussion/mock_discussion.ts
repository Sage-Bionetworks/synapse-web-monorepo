import {
  DiscussionReplyBundle,
  DiscussionThreadBundle,
} from '@sage-bionetworks/synapse-types'
import {
  mockUserProfileData,
  mockUserProfileData2,
} from '../user/mock_user_profile'
import { times } from 'lodash-es'
import {
  generateDiscussionThreadBundle,
  generateForum,
} from '../faker/generateDiscussion'
import mockProject from '../entity/mockProject'
import { mockProjects } from '../entity'

export const MOCK_FORUM_ID = '984321189'

export const mockForums = mockProjects.map(project =>
  generateForum({
    projectId: project.id!,
  }),
)
const generatedDiscussionThreadBundles = mockForums.flatMap(forum => {
  return times(10).map(i =>
    generateDiscussionThreadBundle({
      forumId: forum.id,
      projectId: forum.projectId,
    }),
  )
})

export const mockDiscussionThreadBundle: DiscussionThreadBundle = {
  id: '999',
  forumId: MOCK_FORUM_ID,
  projectId: mockProject.id,
  title: 'mockTitle1',
  createdOn: '2022-09-28',
  createdBy: mockUserProfileData.ownerId,
  modifiedOn: '2022-09-28',
  etag: 'xxx',
  messageKey: 'xxx',
  numberOfViews: 2,
  numberOfReplies: 3,
  lastActivity: '2022-09-28',
  activeAuthors: [mockUserProfileData.ownerId, mockUserProfileData2.ownerId],
  isEdited: false,
  isDeleted: false,
  isPinned: false,
}

export const mockDiscussionThreadBundle2: DiscussionThreadBundle = {
  ...mockDiscussionThreadBundle,
  id: '888',
  projectId: mockProject.id,
  title: 'mockTitle2',
  createdBy: mockUserProfileData2.ownerId,
  numberOfViews: 14,
  numberOfReplies: 3,
}

export const mockDiscussionReplyBundle: DiscussionReplyBundle = {
  ...mockDiscussionThreadBundle,
  id: '123',
  createdBy: mockUserProfileData2.ownerId,
  threadId: mockDiscussionThreadBundle.id,
}

export const mockDiscussionReplyBundle2: DiscussionReplyBundle = {
  ...mockDiscussionReplyBundle,
  id: '124',
  createdBy: mockUserProfileData.ownerId,
  createdOn: '2022-09-29',
  modifiedOn: '2022-09-29',
  messageKey: 'reply-124-message',
}

export const mockDeletedDiscussionReplyBundle: DiscussionReplyBundle = {
  ...mockDiscussionReplyBundle,
  id: '125',
  createdOn: '2022-09-30',
  modifiedOn: '2022-09-30',
  messageKey: 'reply-125-message',
  isDeleted: true,
}

export const mockDeletedDiscussionThreadBundle: DiscussionThreadBundle = {
  ...mockDiscussionThreadBundle,
  id: '777',
  title: 'mockDeletedTitle',
  messageKey: 'thread-777-message',
  numberOfReplies: 0,
  isDeleted: true,
}

export const mockDiscussionThreadBundles: DiscussionThreadBundle[] = [
  ...generatedDiscussionThreadBundles,
  mockDiscussionThreadBundle,
  mockDiscussionThreadBundle2,
  mockDeletedDiscussionThreadBundle,
]

export const mockDiscussionReplyBundles: DiscussionReplyBundle[] = [
  mockDiscussionReplyBundle,
  mockDiscussionReplyBundle2,
  mockDeletedDiscussionReplyBundle,
]

/** The markdown the mocked message store serves for a message key it was not given a body for */
export function getMockDiscussionMessage(messageKey: string) {
  return `Mock discussion message ${messageKey}`
}
