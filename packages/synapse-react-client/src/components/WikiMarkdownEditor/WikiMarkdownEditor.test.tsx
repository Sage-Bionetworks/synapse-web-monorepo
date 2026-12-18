import { MOCK_FILE_HANDLE_ID } from '@/mocks/mock_file_handle'
import { mockEntityRootWikiPage, mockEntityWikiPage } from '@/mocks/mockWiki'
import {
  mockEntityRootWikiPageKey,
  mockEntityWikiPageKey,
} from '@/mocks/mockWikiPageKey'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { WIKI_PAGE_ID } from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { ErrorResponse, ObjectType } from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import {
  createIsEditingStore,
  NAVIGATE_AWAY_CONFIRMATION_MESSAGE,
} from '@/utils/context/GlobalIsEditingContext'
import { WIKI_ALIASES } from '@/utils/places/WikiPlaceToken'
import { FORMATTING_GUIDE_TITLE } from './WikiFormattingGuide'
import {
  EDIT_WIKI_TITLE,
  ERROR_SAVING_WIKI,
  UNSAVED_CHANGES,
  WikiMarkdownEditor,
  WikiMarkdownEditorProps,
} from './WikiMarkdownEditor'
import { useWikiMarkdownEditorContext } from './WikiMarkdownEditorContext'
import type { WikiWidgetAttachmentChanges } from './widgets/WikiWidgetDialogProps'

const onCancel = vi.fn()
const onSave = vi.fn()

const defaultRootWikiPageProps: WikiMarkdownEditorProps = {
  onSave,
  onCancel,
  open: true,
  ownerObjectId: mockEntityRootWikiPageKey.ownerObjectId,
  ownerObjectType: mockEntityRootWikiPageKey.ownerObjectType,
  wikiPage: mockEntityRootWikiPage,
}

const defaultSubWikiPageProps: WikiMarkdownEditorProps = {
  onSave,
  onCancel,
  open: true,
  ownerObjectId: mockEntityWikiPageKey.ownerObjectId,
  ownerObjectType: mockEntityWikiPageKey.ownerObjectType,
  wikiPage: mockEntityWikiPage,
}

function renderComponent(props: WikiMarkdownEditorProps) {
  const isEditingStore = createIsEditingStore()
  const component = render(<WikiMarkdownEditor {...props} />, {
    wrapper: createWrapper(undefined, isEditingStore),
  })
  return { component, isEditingStore }
}

function queryTitleField() {
  return screen.queryByRole('textbox', { name: 'Title' })
}

function queryMarkdownField() {
  return screen.queryByRole('textbox', { name: 'markdown' })
}

function setUp(props: WikiMarkdownEditorProps) {
  const user = userEvent.setup()
  return { ...renderComponent(props), user }
}

const NEW_ATTACHMENT_ID = '9001'
const INSERTED_WIDGET = '${image?fileName=new%2Epng}'

/** Stands in for the insert menu: a dialog that uploads an image, inserts it and deletes an older attachment */
function FakeInsertMenu() {
  const { editor, updateAttachments, wikiPage } = useWikiMarkdownEditorContext()
  return (
    <button
      onClick={() => {
        editor.insertAtCursor(INSERTED_WIDGET)
        updateAttachments({
          added: [NEW_ATTACHMENT_ID],
          removed: [MOCK_FILE_HANDLE_ID],
        })
      }}
    >
      Insert image into {wikiPage.wikiPageId}
    </button>
  )
}

/** Stands in for a widget dialog that only changes the page's attachments, applying each change in turn */
function FakeAttachmentsMenu({
  changes,
}: {
  changes: WikiWidgetAttachmentChanges[]
}) {
  const { updateAttachments } = useWikiMarkdownEditorContext()
  return (
    <button onClick={() => changes.forEach(updateAttachments)}>
      Change attachments
    </button>
  )
}

async function waitForMarkdownSet(markdown: string) {
  return await waitFor(() => {
    const markdownField = queryMarkdownField()
    expect(markdownField).not.toBeNull()
    expect(markdownField).toHaveValue(markdown)
    return markdownField!
  })
}

async function waitForTitleSet(title: string) {
  return await waitFor(() => {
    const titleField = queryTitleField()
    expect(titleField).not.toBeNull()
    expect(titleField).toHaveValue(title)
    return titleField!
  })
}

describe('WikiMarkdownEditor', () => {
  type UpdateWikiPageRequest = { path: string; body: unknown }
  let updateRequests: UpdateWikiPageRequest[]

  beforeEach(() => {
    vi.clearAllMocks()
    updateRequests = []
    // Records each save and lets the default handler answer it
    server.use(
      http.put(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_PAGE_ID(
          ObjectType.ENTITY,
          ':ownerObjectId',
          ':wikiPageId',
        )}`,
        async ({ request }) => {
          updateRequests.push({
            path: new URL(request.url).pathname,
            body: await request.clone().json(),
          })
        },
      ),
    )
  })

  test('does not display title for root WikiPage', async () => {
    setUp(defaultRootWikiPageProps)
    await waitForMarkdownSet(mockEntityRootWikiPage.markdown)
    expect(queryTitleField()).toBeNull()
  })

  test('displays title for non-root WikiPage', async () => {
    setUp(defaultSubWikiPageProps)
    await waitForMarkdownSet(mockEntityWikiPage.markdown)
    expect(queryTitleField()).not.toBeNull()
  })

  test('warns user before cancelling if markdown has changed', async () => {
    const { user } = setUp(defaultRootWikiPageProps)

    const markdownField = await waitForMarkdownSet(
      mockEntityRootWikiPage.markdown,
    )

    const extraText = 'some extra text'
    await user.type(markdownField, extraText)
    expect(markdownField).toHaveValue(
      mockEntityRootWikiPage.markdown + extraText,
    )

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' })
    await user.click(cancelBtn)

    const confirmDialog = await screen.findByRole('dialog', {
      name: UNSAVED_CHANGES,
    })
    expect(confirmDialog).toHaveTextContent(NAVIGATE_AWAY_CONFIRMATION_MESSAGE)
    expect(onCancel).not.toHaveBeenCalled()

    const confirmBtn = screen.getByRole('button', { name: 'OK' })
    await user.click(confirmBtn)

    await waitFor(() => {
      expect(confirmDialog).not.toBeInTheDocument()
    })
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSave).not.toHaveBeenCalled()
    expect(updateRequests).toHaveLength(0)
  })

  test('allows user to abort cancelling if markdown has changed', async () => {
    const { user } = setUp(defaultRootWikiPageProps)

    const markdownField = await waitForMarkdownSet(
      mockEntityRootWikiPage.markdown,
    )

    const extraText = 'some extra text'
    await user.type(markdownField, extraText)
    expect(markdownField).toHaveValue(
      mockEntityRootWikiPage.markdown + extraText,
    )

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' })
    await user.click(cancelBtn)

    const confirmDialog = await screen.findByRole('dialog', {
      name: UNSAVED_CHANGES,
    })
    expect(confirmDialog).toHaveTextContent(NAVIGATE_AWAY_CONFIRMATION_MESSAGE)
    expect(onCancel).not.toHaveBeenCalled()

    const confirmDialogCancelBtn = within(confirmDialog).getByRole('button', {
      name: 'Cancel',
    })
    await user.click(confirmDialogCancelBtn)

    await waitFor(() => {
      expect(confirmDialog).not.toBeInTheDocument()
    })
    expect(onCancel).not.toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()
    expect(updateRequests).toHaveLength(0)
  })

  test('does not warn user before cancelling if markdown has not changed', async () => {
    const { user } = setUp(defaultRootWikiPageProps)

    await waitForMarkdownSet(mockEntityRootWikiPage.markdown)

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' })
    await user.click(cancelBtn)

    await waitFor(() => {
      expect(onCancel).toHaveBeenCalledTimes(1)
      expect(onSave).not.toHaveBeenCalled()
      expect(updateRequests).toHaveLength(0)
    })
  })

  test('updates wiki page', async () => {
    const { user } = setUp(defaultSubWikiPageProps)

    const markdownField = await waitForMarkdownSet(mockEntityWikiPage.markdown)
    const newMarkdown = 'some new markdown'
    await user.clear(markdownField)
    await user.type(markdownField, newMarkdown)

    const titleField = await waitForTitleSet(mockEntityWikiPage.title)
    const newTitle = 'a great new title'
    await user.clear(titleField)
    await user.type(titleField, newTitle)

    const saveBtn = screen.getByRole('button', { name: 'Save' })
    await user.click(saveBtn)

    await waitFor(() => {
      expect(updateRequests).toEqual([
        {
          path: `/repo/v1/entity/${mockEntityWikiPageKey.ownerObjectId}/wiki/${mockEntityWikiPage.id}`,
          body: {
            ...mockEntityWikiPage,
            title: newTitle,
            markdown: newMarkdown,
          },
        },
      ])
      expect(onSave).toHaveBeenCalled()
      expect(onCancel).not.toHaveBeenCalled()
    })
  })

  test('displays error if failed to update wiki page', async () => {
    const errorResponse: ErrorResponse = {
      concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
      reason: `USER is not authorized to 'UPDATE' a WikiPage with an ownerId ${defaultSubWikiPageProps.ownerObjectId} of type: '${defaultSubWikiPageProps.ownerObjectType}'`,
    }
    server.use(
      http.put(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_PAGE_ID(
          defaultSubWikiPageProps.ownerObjectType,
          ':ownerObjectId',
          ':wikiPageId',
        )}`,
        () => {
          return HttpResponse.json(errorResponse, { status: 403 })
        },
      ),
    )

    const { user } = setUp(defaultSubWikiPageProps)

    const markdownField = await waitForMarkdownSet(mockEntityWikiPage.markdown)
    const newMarkdown = 'some new markdown'
    await user.clear(markdownField)
    await user.type(markdownField, newMarkdown)

    const saveBtn = screen.getByRole('button', { name: 'Save' })
    await user.click(saveBtn)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(ERROR_SAVING_WIKI + errorResponse.reason)

    expect(onSave).not.toHaveBeenCalled()
    expect(onCancel).not.toHaveBeenCalled()
  })

  describe('editing state', () => {
    test('is reported while open and cleared when saved', async () => {
      const { user, isEditingStore } = setUp(defaultSubWikiPageProps)
      await waitForMarkdownSet(mockEntityWikiPage.markdown)
      expect(isEditingStore.getSnapshot()).toBe(true)

      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(onSave).toHaveBeenCalled())
      expect(isEditingStore.getSnapshot()).toBe(false)
    })

    test('is kept when saving fails', async () => {
      server.use(
        http.put(
          `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_PAGE_ID(
            ObjectType.ENTITY,
            ':ownerObjectId',
            ':wikiPageId',
          )}`,
          () => HttpResponse.json({ reason: 'Forbidden' }, { status: 403 }),
        ),
      )
      const { user, isEditingStore } = setUp(defaultSubWikiPageProps)
      await waitForMarkdownSet(mockEntityWikiPage.markdown)

      await user.click(screen.getByRole('button', { name: 'Save' }))

      await screen.findByRole('alert')
      expect(isEditingStore.getSnapshot()).toBe(true)
    })

    test('is kept when the user aborts cancelling, and cleared once they confirm', async () => {
      const { user, isEditingStore } = setUp(defaultRootWikiPageProps)
      const markdownField = await waitForMarkdownSet(
        mockEntityRootWikiPage.markdown,
      )
      await user.type(markdownField, '!')

      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      let confirmDialog = await screen.findByRole('dialog', {
        name: UNSAVED_CHANGES,
      })
      await user.click(
        within(confirmDialog).getByRole('button', { name: 'Cancel' }),
      )
      await waitFor(() => expect(confirmDialog).not.toBeInTheDocument())
      expect(isEditingStore.getSnapshot()).toBe(true)

      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      confirmDialog = await screen.findByRole('dialog', {
        name: UNSAVED_CHANGES,
      })
      await user.click(
        within(confirmDialog).getByRole('button', { name: 'OK' }),
      )

      expect(onCancel).toHaveBeenCalledTimes(1)
      expect(isEditingStore.getSnapshot()).toBe(false)
    })

    test('is cleared when the editor closes', async () => {
      const { component, isEditingStore } = renderComponent(
        defaultSubWikiPageProps,
      )
      await waitForMarkdownSet(mockEntityWikiPage.markdown)
      expect(isEditingStore.getSnapshot()).toBe(true)

      component.rerender(
        <WikiMarkdownEditor {...defaultSubWikiPageProps} open={false} />,
      )

      expect(isEditingStore.getSnapshot()).toBe(false)
    })
  })

  test('warns user before cancelling if only the title has changed', async () => {
    const { user } = setUp(defaultSubWikiPageProps)
    const titleField = await waitForTitleSet(mockEntityWikiPage.title)
    await user.type(titleField, ' (renamed)')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(
      await screen.findByRole('dialog', { name: UNSAVED_CHANGES }),
    ).toBeInTheDocument()
    expect(onCancel).not.toHaveBeenCalled()
  })

  test('warns user before cancelling if only the attachments have changed', async () => {
    const { user } = setUp({
      ...defaultSubWikiPageProps,
      insertMenu: (
        <FakeAttachmentsMenu changes={[{ removed: [MOCK_FILE_HANDLE_ID] }]} />
      ),
    })
    await waitForMarkdownSet(mockEntityWikiPage.markdown)

    await user.click(screen.getByRole('button', { name: 'Change attachments' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(
      await screen.findByRole('dialog', { name: UNSAVED_CHANGES }),
    ).toBeInTheDocument()
    expect(onCancel).not.toHaveBeenCalled()
  })

  test('does not warn user before cancelling if the attachments are as saved, in another order', async () => {
    const { user } = setUp({
      ...defaultSubWikiPageProps,
      wikiPage: { ...mockEntityWikiPage, attachmentFileHandleIds: ['1', '2'] },
      insertMenu: (
        <FakeAttachmentsMenu changes={[{ removed: ['1'] }, { added: ['1'] }]} />
      ),
    })
    await waitForMarkdownSet(mockEntityWikiPage.markdown)

    await user.click(screen.getByRole('button', { name: 'Change attachments' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(
      screen.queryByRole('dialog', { name: UNSAVED_CHANGES }),
    ).not.toBeInTheDocument()
  })

  test('is titled as SynapseWebClient titled it', async () => {
    setUp(defaultSubWikiPageProps)

    expect(
      await screen.findByRole('dialog', { name: EDIT_WIKI_TITLE }),
    ).toBeInTheDocument()
  })

  test("formats with SynapseWebClient's wiki commands", async () => {
    const { user } = setUp(defaultSubWikiPageProps)
    const markdownField = await waitForMarkdownSet(mockEntityWikiPage.markdown)
    await user.click(markdownField)
    ;(markdownField as HTMLTextAreaElement).setSelectionRange(5, 7)

    await user.click(screen.getByRole('button', { name: 'Strike-through' }))

    expect(markdownField).toHaveValue(
      `This --is-- ${mockEntityWikiPage.markdown.slice(8)}`,
    )
  })

  test('saves the attachments that the insert menu added and removed, with the markdown it inserted', async () => {
    const { user } = setUp({
      ...defaultSubWikiPageProps,
      insertMenu: <FakeInsertMenu />,
    })
    const markdownField = await waitForMarkdownSet(mockEntityWikiPage.markdown)
    await user.click(markdownField)
    ;(markdownField as HTMLTextAreaElement).setSelectionRange(4, 4)

    await user.click(
      screen.getByRole('button', {
        name: `Insert image into ${mockEntityWikiPage.id}`,
      }),
    )
    const expectedMarkdown =
      mockEntityWikiPage.markdown.slice(0, 4) +
      INSERTED_WIDGET +
      mockEntityWikiPage.markdown.slice(4)
    expect(markdownField).toHaveValue(expectedMarkdown)

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(updateRequests).toHaveLength(1)
    expect(updateRequests[0].body).toEqual({
      ...mockEntityWikiPage,
      markdown: expectedMarkdown,
      attachmentFileHandleIds: [NEW_ATTACHMENT_ID],
    })
  })

  describe('Delete Page', () => {
    test('is not offered without onDelete', async () => {
      setUp(defaultSubWikiPageProps)
      await waitForMarkdownSet(mockEntityWikiPage.markdown)
      expect(
        screen.queryByRole('button', { name: 'Delete Page' }),
      ).not.toBeInTheDocument()
    })

    // The caller asks the user to confirm; until the page is deleted, it is still being edited
    test('calls onDelete and keeps the editing state for the caller to clear once the page is deleted', async () => {
      const onDelete = vi.fn()
      const { user, isEditingStore } = setUp({
        ...defaultSubWikiPageProps,
        onDelete,
      })
      await waitForMarkdownSet(mockEntityWikiPage.markdown)

      await user.click(screen.getByRole('button', { name: 'Delete Page' }))

      expect(onDelete).toHaveBeenCalledTimes(1)
      expect(isEditingStore.getSnapshot()).toBe(true)
      expect(onCancel).not.toHaveBeenCalled()
      expect(updateRequests).toHaveLength(0)
    })
  })

  test("previews the markdown with the page's attachments", async () => {
    const attachmentRequests: string[] = []
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/:objectType/:objectId/wiki2/:wikiId/attachmenthandles`,
        ({ request }) => {
          attachmentRequests.push(new URL(request.url).pathname)
          return HttpResponse.json({ list: [] })
        },
      ),
    )
    const { user } = setUp(defaultSubWikiPageProps)
    await waitForMarkdownSet(mockEntityWikiPage.markdown)

    await user.click(screen.getByRole('tab', { name: 'PREVIEW' }))

    expect(
      await screen.findByText(mockEntityWikiPage.markdown),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(attachmentRequests).toEqual([
        `/repo/v1/entity/${mockEntityWikiPageKey.ownerObjectId}/wiki2/${mockEntityWikiPage.id}/attachmenthandles`,
      ]),
    )
  })

  test('shows the formatting guide beside the editor', async () => {
    const guide = WIKI_ALIASES.FormattingGuide
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${WIKI_PAGE_ID(
          guide.ownerObjectType,
          guide.ownerObjectId,
          guide.wikiPageId,
        )}`,
        () =>
          HttpResponse.json({
            ...mockEntityRootWikiPage,
            id: guide.wikiPageId,
            markdown: 'Wrap text in double asterisks to make it bold',
          }),
      ),
    )
    const { user } = setUp(defaultSubWikiPageProps)
    await waitForMarkdownSet(mockEntityWikiPage.markdown)

    await user.click(
      screen.getByRole('button', { name: FORMATTING_GUIDE_TITLE }),
    )

    const panel = screen.getByRole('complementary', {
      name: FORMATTING_GUIDE_TITLE,
    })
    expect(
      await within(panel).findByText(
        'Wrap text in double asterisks to make it bold',
      ),
    ).toBeInTheDocument()
    expect(queryMarkdownField()).toBeInTheDocument()

    await user.click(within(panel).getByRole('button', { name: 'Close' }))

    expect(panel).not.toBeInTheDocument()
  })
})
