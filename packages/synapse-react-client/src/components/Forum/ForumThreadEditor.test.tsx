import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { THREAD } from '@/utils/APIConstants'
import {
  createIsEditingStore,
  NAVIGATE_AWAY_CONFIRMATION_MESSAGE,
} from '@/utils/context/GlobalIsEditingContext'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import {
  CreateDiscussionReply,
  CreateDiscussionThread,
  UpdateDiscussionReply,
  UpdateThreadMessageRequest,
  UpdateThreadTitleRequest,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import type { Mock } from 'vitest'
import * as ToastMessage from '../ToastMessage/ToastMessage'
import { UNSAVED_CHANGES } from '../WikiMarkdownEditor/WikiMarkdownEditor'
import {
  ForumThreadEditor,
  ForumThreadEditorProps,
  getForumDraftKeys,
  MESSAGE_REQUIRED,
  RESTORE_DRAFT_TITLE,
  SUCCESS_TOAST,
  TITLE_REQUIRED,
} from './ForumThreadEditor'

const BACKEND = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const FORUM_ID = '4567'
const THREAD_ID = '1234'
const REPLY_ID = '890'
const USER_ID = String(MOCK_USER_ID)
const MESSAGE_PLACEHOLDER = 'Write a reply...'

const mockDisplayToast = vi
  .spyOn(ToastMessage, 'displayToast')
  .mockImplementation(() => () => {})

const threadBundle = {
  id: THREAD_ID,
  forumId: FORUM_ID,
  projectId: 'syn123',
  title: 'title',
  etag: 'etag',
  messageKey: 'key',
}

const replyBundle = {
  id: REPLY_ID,
  threadId: THREAD_ID,
  forumId: FORUM_ID,
  projectId: 'syn123',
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
  const onSaved = vi.fn()
  const isEditingStore = createIsEditingStore()
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(
    undefined,
    isEditingStore,
  )
  const result = render(
    <ForumThreadEditor
      id={FORUM_ID}
      isReply={false}
      isDialog={false}
      onClose={onClose}
      onSaved={onSaved}
      {...props}
    />,
    { wrapper: wrapperFn },
  )
  // Drafts are keyed by the current user, so a test of drafts waits until the profile has loaded
  const waitForCurrentUser = () =>
    waitFor(() => expect(queryClient.isFetching()).toBe(0))
  return { ...result, onClose, onSaved, isEditingStore, waitForCurrentUser }
}

function expectSavedOnceBeforeClose(onSaved: Mock, onClose: Mock) {
  expect(onSaved).toHaveBeenCalledTimes(1)
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(onSaved.mock.invocationCallOrder[0]).toBeLessThan(
    onClose.mock.invocationCallOrder[0],
  )
}

function getTitleInput() {
  return screen.getByRole('textbox', { name: 'Title' })
}

function getMessageInput() {
  return screen.getByPlaceholderText(MESSAGE_PLACEHOLDER)
}

function mockNewThreadHandler(
  onRequest: (body: CreateDiscussionThread) => void = () => {},
) {
  server.use(
    http.post(`${BACKEND}${THREAD}`, async ({ request }) => {
      onRequest((await request.json()) as CreateDiscussionThread)
      return HttpResponse.json(threadBundle, { status: 201 })
    }),
  )
}

describe('ForumThreadEditor', () => {
  beforeEach(() => {
    sessionStorage.clear()
    mockDisplayToast.mockClear()
  })

  describe('validation', () => {
    it('requires a title and a message for a thread', async () => {
      const onRequest = vi.fn()
      mockNewThreadHandler(onRequest)
      const { onClose } = renderEditor()
      const user = userEvent.setup()

      await user.click(screen.getByRole('button', { name: 'Post' }))

      expect(screen.getByRole('alert')).toHaveTextContent(
        `${TITLE_REQUIRED} ${MESSAGE_REQUIRED}`,
      )
      expect(onRequest).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
    })

    it('treats a blank title as missing', async () => {
      renderEditor()
      const user = userEvent.setup()

      await user.type(getTitleInput(), '   ')
      await user.type(getMessageInput(), 'message')
      await user.click(screen.getByRole('button', { name: 'Post' }))

      expect(screen.getByRole('alert')).toHaveTextContent(TITLE_REQUIRED)
      expect(screen.getByRole('alert')).not.toHaveTextContent(MESSAGE_REQUIRED)
    })

    it('requires only a message for a reply', async () => {
      renderEditor({ id: THREAD_ID, isReply: true })
      const user = userEvent.setup()

      expect(
        screen.queryByRole('textbox', { name: 'Title' }),
      ).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Post' }))

      expect(screen.getByRole('alert')).toHaveTextContent(MESSAGE_REQUIRED)
      expect(screen.getByRole('alert')).not.toHaveTextContent(TITLE_REQUIRED)
    })
  })

  describe('saving', () => {
    it('creates a thread, shows a toast, clears the draft and closes', async () => {
      const onRequest = vi.fn()
      mockNewThreadHandler(onRequest)
      const { onClose, onSaved, waitForCurrentUser } = renderEditor()
      await waitForCurrentUser()
      const user = userEvent.setup()

      await user.type(getTitleInput(), 'My title')
      await user.type(getMessageInput(), 'My message')
      await user.click(screen.getByRole('button', { name: 'Post' }))

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
      expectSavedOnceBeforeClose(onSaved, onClose)
      expect(onRequest).toHaveBeenCalledWith({
        forumId: FORUM_ID,
        title: 'My title',
        messageMarkdown: 'My message',
      })
      expect(mockDisplayToast).toHaveBeenCalledWith(
        SUCCESS_TOAST.newThread.message,
        'success',
        { title: SUCCESS_TOAST.newThread.title },
      )
      const keys = getForumDraftKeys(false, FORUM_ID, USER_ID)
      expect(sessionStorage.getItem(keys.title!)).toBeNull()
      expect(sessionStorage.getItem(keys.message)).toBeNull()
    })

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
      const { onClose, onSaved } = renderEditor({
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
      expectSavedOnceBeforeClose(onSaved, onClose)
      expect(titleRequests).toEqual([
        expect.objectContaining({ title: 'New title' }),
      ])
      expect(messageRequests).toEqual([
        expect.objectContaining({ messageMarkdown: 'New message' }),
      ])
      expect(mockDisplayToast).toHaveBeenCalledTimes(1)
      expect(mockDisplayToast).toHaveBeenCalledWith(
        SUCCESS_TOAST.editThread.message,
        'success',
        { title: SUCCESS_TOAST.editThread.title },
      )
    })

    it('creates a reply', async () => {
      const requests: CreateDiscussionReply[] = []
      server.use(
        http.post(`${BACKEND}/repo/v1/reply`, async ({ request }) => {
          requests.push((await request.json()) as CreateDiscussionReply)
          return HttpResponse.json(replyBundle, { status: 201 })
        }),
      )
      const { onClose, onSaved } = renderEditor({
        id: THREAD_ID,
        isReply: true,
      })
      const user = userEvent.setup()

      await user.type(getMessageInput(), 'A reply')
      await user.click(screen.getByRole('button', { name: 'Post' }))

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
      expectSavedOnceBeforeClose(onSaved, onClose)
      expect(requests).toEqual([
        { threadId: THREAD_ID, messageMarkdown: 'A reply' },
      ])
      expect(mockDisplayToast).toHaveBeenCalledWith(
        SUCCESS_TOAST.newReply.message,
        'success',
        { title: SUCCESS_TOAST.newReply.title },
      )
    })

    it('edits a reply', async () => {
      const requests: { replyId: unknown; body: UpdateDiscussionReply }[] = []
      server.use(
        http.put(
          `${BACKEND}/repo/v1/reply/:id/message`,
          async ({ request, params }) => {
            requests.push({
              replyId: params.id,
              body: (await request.json()) as UpdateDiscussionReply,
            })
            return HttpResponse.json(replyBundle)
          },
        ),
      )
      const { onClose, onSaved } = renderEditor({
        id: REPLY_ID,
        isReply: true,
        initialText: 'Old reply',
      })
      const user = userEvent.setup()

      await user.type(getMessageInput(), ' edited')
      await user.click(screen.getByRole('button', { name: 'Post' }))

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
      expectSavedOnceBeforeClose(onSaved, onClose)
      expect(requests).toEqual([
        {
          replyId: REPLY_ID,
          body: expect.objectContaining({
            messageMarkdown: 'Old reply edited',
          }),
        },
      ])
      expect(mockDisplayToast).toHaveBeenCalledWith(
        SUCCESS_TOAST.editReply.message,
        'success',
        { title: SUCCESS_TOAST.editReply.title },
      )
    })

    it('shows a failed save in the editor and keeps the draft', async () => {
      const reason = 'The forum is read-only'
      server.use(
        http.post(`${BACKEND}${THREAD}`, () =>
          HttpResponse.json({ reason }, { status: 400 }),
        ),
      )
      const { onClose, onSaved, waitForCurrentUser } = renderEditor()
      await waitForCurrentUser()
      const user = userEvent.setup()

      await user.type(getTitleInput(), 'My title')
      await user.type(getMessageInput(), 'My message')
      await user.click(screen.getByRole('button', { name: 'Post' }))

      expect(await screen.findByText(reason)).toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
      expect(onSaved).not.toHaveBeenCalled()
      expect(mockDisplayToast).not.toHaveBeenCalled()
      const keys = getForumDraftKeys(false, FORUM_ID, USER_ID)
      expect(sessionStorage.getItem(keys.title!)).toBe('My title')
      expect(sessionStorage.getItem(keys.message)).toBe('My message')
    })
  })

  describe('drafts', () => {
    const threadKeys = getForumDraftKeys(false, FORUM_ID, USER_ID)

    it('uses the SWC sessionStorage keys', () => {
      expect(threadKeys).toEqual({
        title: `${FORUM_ID}_${USER_ID}_title`,
        message: `${FORUM_ID}_${USER_ID}_message`,
      })
      expect(getForumDraftKeys(true, THREAD_ID, USER_ID)).toEqual({
        message: `${THREAD_ID}_${USER_ID}_reply`,
      })
    })

    it('restores a thread draft when the user answers Yes', async () => {
      sessionStorage.setItem(threadKeys.title!, 'Draft title')
      sessionStorage.setItem(threadKeys.message, 'Draft message')
      renderEditor()
      const user = userEvent.setup()

      const prompt = await screen.findByRole('dialog', {
        name: RESTORE_DRAFT_TITLE,
      })
      await user.click(within(prompt).getByRole('button', { name: 'Yes' }))
      await waitFor(() => expect(prompt).not.toBeInTheDocument())

      expect(getTitleInput()).toHaveValue('Draft title')
      expect(getMessageInput()).toHaveValue('Draft message')
      expect(sessionStorage.getItem(threadKeys.title!)).toBeNull()
      expect(sessionStorage.getItem(threadKeys.message)).toBeNull()
    })

    it('discards a thread draft when the user answers No', async () => {
      sessionStorage.setItem(threadKeys.title!, 'Draft title')
      sessionStorage.setItem(threadKeys.message, 'Draft message')
      renderEditor()
      const user = userEvent.setup()

      const prompt = await screen.findByRole('dialog', {
        name: RESTORE_DRAFT_TITLE,
      })
      await user.click(within(prompt).getByRole('button', { name: 'No' }))

      await waitFor(() =>
        expect(
          screen.queryByRole('dialog', { name: RESTORE_DRAFT_TITLE }),
        ).not.toBeInTheDocument(),
      )
      expect(getTitleInput()).toHaveValue('')
      expect(getMessageInput()).toHaveValue('')
      expect(sessionStorage.getItem(threadKeys.title!)).toBeNull()
      expect(sessionStorage.getItem(threadKeys.message)).toBeNull()
    })

    it('restores a reply draft', async () => {
      const replyKeys = getForumDraftKeys(true, THREAD_ID, USER_ID)
      sessionStorage.setItem(replyKeys.message, 'Draft reply')
      renderEditor({ id: THREAD_ID, isReply: true })
      const user = userEvent.setup()

      const prompt = await screen.findByRole('dialog', {
        name: RESTORE_DRAFT_TITLE,
      })
      await user.click(within(prompt).getByRole('button', { name: 'Yes' }))
      await waitFor(() => expect(prompt).not.toBeInTheDocument())

      expect(getMessageInput()).toHaveValue('Draft reply')
      expect(sessionStorage.getItem(replyKeys.message)).toBeNull()
    })

    it('does not offer a draft when editing an existing thread', async () => {
      sessionStorage.setItem(`${THREAD_ID}_${USER_ID}_title`, 'Draft title')
      sessionStorage.setItem(`${THREAD_ID}_${USER_ID}_message`, 'Draft')
      const { waitForCurrentUser } = renderEditor({
        id: THREAD_ID,
        initialTitle: 'Old title',
        initialText: 'Old message',
      })
      await waitForCurrentUser()

      expect(
        screen.queryByRole('dialog', { name: RESTORE_DRAFT_TITLE }),
      ).not.toBeInTheDocument()
    })
  })

  describe('cancel', () => {
    it('closes at once without changes', async () => {
      const { onClose, onSaved } = renderEditor()
      const user = userEvent.setup()

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(onClose).toHaveBeenCalledTimes(1)
      expect(onSaved).not.toHaveBeenCalled()
      expect(
        screen.queryByRole('dialog', { name: UNSAVED_CHANGES }),
      ).not.toBeInTheDocument()
    })

    it('asks before discarding unsaved changes', async () => {
      const { onClose, onSaved } = renderEditor()
      const user = userEvent.setup()

      await user.type(getMessageInput(), 'unsaved')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      const confirm = screen.getByRole('dialog', { name: UNSAVED_CHANGES })
      expect(confirm).toHaveTextContent(NAVIGATE_AWAY_CONFIRMATION_MESSAGE)
      expect(onClose).not.toHaveBeenCalled()

      await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
      expect(onClose).not.toHaveBeenCalled()
      expect(getMessageInput()).toHaveValue('unsaved')

      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      await user.click(
        within(screen.getByRole('dialog', { name: UNSAVED_CHANGES })).getByRole(
          'button',
          { name: 'OK' },
        ),
      )
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(onSaved).not.toHaveBeenCalled()
    })
  })

  describe('editing state', () => {
    it('reports editing only while there are unsaved changes', async () => {
      const { isEditingStore, unmount } = renderEditor()
      const user = userEvent.setup()
      expect(isEditingStore.getSnapshot()).toBe(false)

      await user.type(getMessageInput(), 'x')
      expect(isEditingStore.getSnapshot()).toBe(true)

      await user.clear(getMessageInput())
      expect(isEditingStore.getSnapshot()).toBe(false)

      await user.type(getMessageInput(), 'x')
      expect(isEditingStore.getSnapshot()).toBe(true)
      unmount()
      expect(isEditingStore.getSnapshot()).toBe(false)
    })

    it('stops reporting editing after a successful save', async () => {
      mockNewThreadHandler()
      const { isEditingStore, onClose } = renderEditor()
      const user = userEvent.setup()

      await user.type(getTitleInput(), 'My title')
      await user.type(getMessageInput(), 'My message')
      expect(isEditingStore.getSnapshot()).toBe(true)
      await user.click(screen.getByRole('button', { name: 'Post' }))

      await waitFor(() => expect(onClose).toHaveBeenCalled())
      expect(isEditingStore.getSnapshot()).toBe(false)
    })

    it('stops reporting editing when a dialog closes', async () => {
      const isEditingStore = createIsEditingStore()
      function DialogHost() {
        const [open, setOpen] = useState(true)
        return (
          <ForumThreadEditor
            id={FORUM_ID}
            isReply={false}
            isDialog={true}
            openDialog={open}
            onClose={() => setOpen(false)}
          />
        )
      }
      render(<DialogHost />, {
        wrapper: createWrapper(undefined, isEditingStore),
      })
      const user = userEvent.setup()

      await user.type(getMessageInput(), 'unsaved')
      expect(isEditingStore.getSnapshot()).toBe(true)
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      await user.click(
        within(screen.getByRole('dialog', { name: UNSAVED_CHANGES })).getByRole(
          'button',
          { name: 'OK' },
        ),
      )

      expect(isEditingStore.getSnapshot()).toBe(false)
    })
  })

  it('starts a reopened dialog from the initial values', async () => {
    function DialogHost() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button onClick={() => setOpen(true)}>Edit</button>
          <ForumThreadEditor
            id={REPLY_ID}
            isReply={true}
            initialText="Saved reply"
            isDialog={true}
            openDialog={open}
            onClose={() => setOpen(false)}
          />
        </>
      )
    }
    render(<DialogHost />, { wrapper: createWrapper() })
    const user = userEvent.setup()

    await user.type(getMessageInput(), ' unsaved')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(
      within(screen.getByRole('dialog', { name: UNSAVED_CHANGES })).getByRole(
        'button',
        { name: 'OK' },
      ),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Edit Reply' }),
      ).not.toBeInTheDocument(),
    )
    await user.click(await screen.findByRole('button', { name: 'Edit' }))

    expect(
      await screen.findByRole('dialog', { name: 'Edit Reply' }),
    ).toBeInTheDocument()
    expect(getMessageInput()).toHaveValue('Saved reply')
  })
})
