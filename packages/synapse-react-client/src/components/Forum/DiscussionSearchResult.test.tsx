import '@/mocks/msw/server'
import {
  getMockDiscussionMessage,
  mockDiscussionReplyBundle2,
  mockDiscussionThreadBundle,
} from '@/mocks/discussion/mock_discussion'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { formatDate } from '@/utils/functions/DateFormatter'
import {
  DiscussionLocation,
  getDiscussionPath,
} from '@/utils/places/DiscussionPlaceToken'
import { render, screen } from '@testing-library/react'
import dayjs from 'dayjs'
import DiscussionSearchResult from './DiscussionSearchResult'

const thread = mockDiscussionThreadBundle
const reply = mockDiscussionReplyBundle2

describe('DiscussionSearchResult', () => {
  it('links a matching thread to the thread in its forum', async () => {
    render(<DiscussionSearchResult threadId={thread.id} />, {
      wrapper: createWrapper(),
    })

    const link = await screen.findByRole('link', { name: thread.title })
    expect(link).toHaveAttribute(
      'href',
      getDiscussionPath(thread.projectId, { threadId: thread.id }),
    )
    expect(
      await screen.findByText(getMockDiscussionMessage(thread.messageKey)),
    ).toBeInTheDocument()
    expect(screen.getByText(/^Thread by/)).toHaveTextContent(
      formatDate(dayjs(thread.createdOn)),
    )
  })

  it('links a matching reply to the reply in its thread, with the date it was posted', async () => {
    render(<DiscussionSearchResult threadId={thread.id} replyId={reply.id} />, {
      wrapper: createWrapper(),
    })

    const link = await screen.findByRole('link', { name: thread.title })
    expect(link).toHaveAttribute(
      'href',
      getDiscussionPath(thread.projectId, {
        threadId: thread.id,
        replyId: reply.id,
      }),
    )
    expect(
      await screen.findByText(getMockDiscussionMessage(reply.messageKey)),
    ).toBeInTheDocument()
    const footer = screen.getByText(/^Reply by/)
    expect(footer).toHaveTextContent(formatDate(dayjs(reply.createdOn)))
    expect(footer).not.toHaveTextContent(formatDate(dayjs(thread.createdOn)))
  })
  it("links a matching reply to the host's path of the reply", async () => {
    const getPath = ({ threadId, replyId }: DiscussionLocation) =>
      `/community?threadId=${threadId}&replyId=${replyId}`
    render(
      <DiscussionSearchResult
        threadId={thread.id}
        replyId={reply.id}
        getPath={getPath}
      />,
      { wrapper: createWrapper() },
    )

    expect(
      await screen.findByRole('link', { name: thread.title }),
    ).toHaveAttribute(
      'href',
      getPath({ threadId: thread.id, replyId: reply.id }),
    )
  })

  it('shows an error when the thread cannot be loaded', async () => {
    render(<DiscussionSearchResult threadId="does-not-exist" />, {
      wrapper: createWrapper(),
    })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
