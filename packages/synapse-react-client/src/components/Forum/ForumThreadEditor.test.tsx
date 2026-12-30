import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { THREAD } from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import {
  UpdateThreadMessageRequest,
  UpdateThreadTitleRequest,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { ForumThreadEditor, ForumThreadEditorProps } from './ForumThreadEditor'

const BACKEND = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const FORUM_ID = '4567'
const THREAD_ID = '1234'
const MESSAGE_PLACEHOLDER = 'Write a reply...'

const threadBundle = {
  id: THREAD_ID,
  forumId: FORUM_ID,
  projectId: 'syn123',
  title: 'title',
  etag: 'etag',
  messageKey: 'key',
}

function renderEditor(
  props: Partial<
    Pick<
      ForumThreadEditorProps,
      'id' | 'isReply' | 'initialTitle' | 'initialText'
    >
  > = {},
) {
  const onClose = vi.fn()
  const result = render(
    <ForumThreadEditor
      id={FORUM_ID}
      isReply={false}
      isDialog={false}
      onClose={onClose}
      {...props}
    />,
    { wrapper: createWrapper() },
  )
  return { ...result, onClose }
}

function getTitleInput() {
  return screen.getByRole('textbox', { name: 'Title' })
}

function getMessageInput() {
  return screen.getByPlaceholderText(MESSAGE_PLACEHOLDER)
}

describe('ForumThreadEditor', () => {
  describe('saving', () => {
    it('edits a thread with one save and closes once', async () => {
      const titleRequests: UpdateThreadTitleRequest[] = []
      const messageRequests: UpdateThreadMessageRequest[] = []
      server.use(
        http.put(`${BACKEND}${THREAD}/:id/title`, async ({ request }) => {
          titleRequests.push((await request.json()) as UpdateThreadTitleRequest)
          return HttpResponse.json(threadBundle)
        }),
        http.put(`${BACKEND}${THREAD}/:id/message`, async ({ request }) => {
          messageRequests.push(
            (await request.json()) as UpdateThreadMessageRequest,
          )
          return HttpResponse.json(threadBundle)
        }),
      )
      const { onClose } = renderEditor({
        id: THREAD_ID,
        initialTitle: 'Old title',
        initialText: 'Old message',
      })
      const user = userEvent.setup()

      await user.clear(getTitleInput())
      await user.type(getTitleInput(), 'New title')
      await user.clear(getMessageInput())
      await user.type(getMessageInput(), 'New message')
      await user.click(screen.getByRole('button', { name: 'Post' }))

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
      expect(titleRequests).toEqual([
        expect.objectContaining({ title: 'New title' }),
      ])
      expect(messageRequests).toEqual([
        expect.objectContaining({ messageMarkdown: 'New message' }),
      ])
    })
  })
})
