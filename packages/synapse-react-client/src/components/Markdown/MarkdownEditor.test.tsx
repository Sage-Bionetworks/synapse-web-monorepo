import { mockFileHandle } from '@/mocks/mock_file_handle'
import { mockEntityWikiPage } from '@/mocks/mockWiki'
import { mockEntityWikiPageKey } from '@/mocks/mockWikiPageKey'
import { server } from '@/mocks/msw/server'
import { mockUserGroupHeader } from '@/mocks/user/mock_user_profile'
import type { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FileHandleResults,
  ObjectType,
  S3FileHandle,
} from '@sage-bionetworks/synapse-types'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createRef, useState } from 'react'
import {
  MarkdownEditor,
  MarkdownEditorHandle,
  MarkdownEditorProps,
  SINGLE_LINE_COMMAND_MESSAGE,
} from './MarkdownEditor'

const onSetText = vi.fn()

type HarnessProps = Omit<MarkdownEditorProps, 'text' | 'setText'> & {
  initialText: string
}

function Harness({ initialText, ...props }: HarnessProps) {
  const [text, setText] = useState(initialText)
  return (
    <MarkdownEditor
      {...props}
      text={text}
      setText={newText => {
        onSetText(newText)
        setText(newText)
      }}
    />
  )
}

function renderEditor(props: HarnessProps) {
  const user = userEvent.setup()
  render(<Harness {...props} />, { wrapper: createWrapper() })
  const textarea = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'markdown',
  })
  return { user, textarea }
}

describe('MarkdownEditor', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('formatting commands, as the forum uses them', () => {
    test.each([
      ['Bold', 'a **bc** d'],
      ['Italic', 'a _bc_ d'],
      ['Strikethrough', 'a --bc-- d'],
      ['Latex', String.raw`a $$\(bc\)$$ d`],
      ['Subscript', 'a ~bc~ d'],
      ['Superscript', 'a ^bc^ d'],
      ['Title', 'a ###bc d'],
      ['Link', 'a [bc](url) d'],
      ['Image', 'a ![bc](image-url) d'],
      ['Code', 'a \r\n```\r\nbc\r\n```\r\n d'],
    ])('%s wraps the selection', async (button, expected) => {
      const { user, textarea } = renderEditor({ initialText: 'a bc d' })
      textarea.setSelectionRange(2, 4)

      await user.click(screen.getByRole('button', { name: button }))

      expect(onSetText).toHaveBeenLastCalledWith(expected)
    })
  })

  describe('wiki formatting commands', () => {
    test.each([
      ['Bold', 'a **bc** d'],
      ['Italic', 'a _bc_ d'],
      ['Strike-through', 'a --bc-- d'],
      ['TeX', String.raw`a $$\(bc\)$$ d`],
      ['Subscript', 'a ~bc~ d'],
      ['Superscript', 'a ^bc^ d'],
      ['Code Block', 'a \n```\nbc\n```\n d'],
    ])(
      '%s wraps the selection and keeps it selected',
      async (button, expected) => {
        const { user, textarea } = renderEditor({
          initialText: 'a bc d',
          commands: 'wiki',
        })
        textarea.setSelectionRange(2, 4)

        await user.click(screen.getByRole('button', { name: button }))

        expect(textarea).toHaveValue(expected)
        expect(
          textarea.value.substring(
            textarea.selectionStart,
            textarea.selectionEnd,
          ),
        ).toBe('bc')
        expect(textarea).toHaveFocus()
      },
    )

    test('inserts an empty pair at the cursor and puts the cursor between the tags', async () => {
      const { user, textarea } = renderEditor({
        initialText: 'ab',
        commands: 'wiki',
      })
      textarea.setSelectionRange(1, 1)

      await user.click(screen.getByRole('button', { name: 'Bold' }))

      expect(textarea).toHaveValue('a****b')
      expect(textarea.selectionStart).toBe(3)
      expect(textarea.selectionEnd).toBe(3)
    })

    test.each([
      ['Bold', 'a **bc** d', 4, 6],
      ['Code Block', 'a \n```\nbc\n```\n d', 7, 9],
    ])(
      '%s removes its tags when they already surround the selection',
      async (button, initialText, start, end) => {
        const { user, textarea } = renderEditor({
          initialText,
          commands: 'wiki',
        })
        textarea.setSelectionRange(start, end)

        await user.click(screen.getByRole('button', { name: button }))

        expect(textarea).toHaveValue('a bc d')
        expect(textarea.selectionStart).toBe(2)
        expect(textarea.selectionEnd).toBe(4)
      },
    )

    test.each([1, 2, 3, 4, 5, 6])(
      'Heading %i writes its #s with no trailing space and returns focus to the text',
      async level => {
        const { user, textarea } = renderEditor({
          initialText: 'Title',
          commands: 'wiki',
        })
        textarea.setSelectionRange(0, 0)

        await user.click(screen.getByRole('button', { name: 'Heading' }))
        await user.click(
          screen.getByRole('menuitem', { name: `Heading ${level}` }),
        )

        expect(textarea).toHaveValue(`${'#'.repeat(level)}Title`)
        expect(textarea.selectionStart).toBe(level)
        await waitFor(() => expect(textarea).toHaveFocus())
      },
    )

    test('refuses a multi-line selection for a single-line command', async () => {
      const { user, textarea } = renderEditor({
        initialText: 'one\ntwo',
        commands: 'wiki',
      })
      textarea.setSelectionRange(0, 7)

      await user.click(screen.getByRole('button', { name: 'Italic' }))

      expect(screen.getByRole('alert')).toHaveTextContent(
        SINGLE_LINE_COMMAND_MESSAGE.replace('\n', ' '),
      )
      expect(textarea).toHaveValue('one\ntwo')
      expect(onSetText).not.toHaveBeenCalled()

      textarea.setSelectionRange(0, 3)
      await user.click(screen.getByRole('button', { name: 'Italic' }))

      expect(textarea).toHaveValue('_one_\ntwo')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    test('wraps a multi-line selection in a code block', async () => {
      const { user, textarea } = renderEditor({
        initialText: 'one\ntwo',
        commands: 'wiki',
      })
      textarea.setSelectionRange(0, 7)

      await user.click(screen.getByRole('button', { name: 'Code Block' }))

      expect(textarea).toHaveValue('\n```\none\ntwo\n```\n')
    })

    test('has no link or image templates, whose dialogs are in the wiki insert menu', () => {
      renderEditor({ initialText: '', commands: 'wiki' })

      expect(
        screen.queryByRole('button', { name: 'Link' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Image' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Title' }),
      ).not.toBeInTheDocument()
    })
  })

  test('shows toolbar extras only while writing', async () => {
    const { user } = renderEditor({
      initialText: 'hello',
      toolbarExtras: <button>Insert</button>,
    })
    expect(screen.getByRole('button', { name: 'Insert' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'PREVIEW' }))

    expect(
      screen.queryByRole('button', { name: 'Insert' }),
    ).not.toBeInTheDocument()
    expect(await screen.findByText('hello')).toBeInTheDocument()
  })

  describe('editorRef', () => {
    test('inserts at the cursor and moves the cursor after the inserted text', () => {
      const editorRef = createRef<MarkdownEditorHandle>()
      const { textarea } = renderEditor({ initialText: 'abcdef', editorRef })
      textarea.setSelectionRange(3, 3)

      act(() => editorRef.current!.insertAtCursor('${toc}'))

      expect(textarea).toHaveValue('abc${toc}def')
      expect(textarea).toHaveFocus()
      expect(editorRef.current!.getSelection()).toEqual({ start: 9, end: 9 })
    })

    test('inserts before a selection instead of replacing it', () => {
      const editorRef = createRef<MarkdownEditorHandle>()
      const { textarea } = renderEditor({ initialText: 'abcdef', editorRef })
      textarea.setSelectionRange(1, 4)

      expect(editorRef.current!.getSelection()).toEqual({ start: 1, end: 4 })
      act(() => editorRef.current!.insertAtCursor('X'))

      expect(textarea).toHaveValue('aXbcdef')
    })

    test('replaces a range, as when a widget is edited', () => {
      const editorRef = createRef<MarkdownEditorHandle>()
      const { textarea } = renderEditor({
        initialText: 'see ${reference?text=old} here',
        editorRef,
      })

      act(() =>
        editorRef.current!.replaceRange(4, 25, '${reference?text=new text}'),
      )

      expect(textarea).toHaveValue('see ${reference?text=new text} here')
      expect(editorRef.current!.getSelection()).toEqual({ start: 30, end: 30 })
    })

    test.each([
      ['before the start and past the end, replacing everything', -3, 99, 'X'],
      ['past the end, appending', 10, 10, 'abcX'],
    ])('clamps a range %s', (_description, start, end, expected) => {
      const editorRef = createRef<MarkdownEditorHandle>()
      const { textarea } = renderEditor({ initialText: 'abc', editorRef })

      act(() => editorRef.current!.replaceRange(start, end, 'X'))

      expect(textarea).toHaveValue(expected)
      expect(editorRef.current!.getSelection()).toEqual({
        start: expected.length,
        end: expected.length,
      })
    })

    test('opens the user and team picker and writes the pick as a mention at the cursor', async () => {
      const editorRef = createRef<MarkdownEditorHandle>()
      const { user, textarea } = renderEditor({
        initialText: 'hi there',
        editorRef,
        commands: 'wiki',
      })
      textarea.setSelectionRange(3, 3)
      const { userName } = mockUserGroupHeader

      act(() => editorRef.current!.openMentionPicker())
      const dialog = await screen.findByRole('dialog', {
        name: 'Find User or Team',
      })
      await user.type(within(dialog).getByRole('combobox'), userName)
      const [option] = await screen.findAllByRole('option')
      await user.click(option)

      const mention = `@${userName}`
      expect(textarea).toHaveValue(`hi ${mention}there`)
      await waitFor(() => expect(textarea).toHaveFocus())
      expect(textarea.selectionStart).toBe(3 + mention.length)
    })

    test('opens the picker when the user types @, and completes that @ with the pick', async () => {
      const { user, textarea } = renderEditor({
        initialText: '',
        commands: 'wiki',
      })
      const { userName } = mockUserGroupHeader

      await user.type(textarea, 'hi @')
      const dialog = await screen.findByRole('dialog', {
        name: 'Find User or Team',
      })
      await user.type(within(dialog).getByRole('combobox'), userName)
      const [option] = await screen.findAllByRole('option')
      await user.click(option)

      expect(textarea).toHaveValue(`hi @${userName}`)
      await waitFor(() => expect(textarea).toHaveFocus())
      expect(textarea.selectionStart).toBe('hi @'.length + userName.length)
    })

    test('inserts at the cursor the textarea had before the preview was shown', async () => {
      const editorRef = createRef<MarkdownEditorHandle>()
      const { user, textarea } = renderEditor({
        initialText: 'abcdef',
        editorRef,
      })
      await user.click(textarea)
      textarea.setSelectionRange(2, 2)
      await user.click(screen.getByRole('tab', { name: 'PREVIEW' }))

      act(() => editorRef.current!.insertAtCursor('X'))
      await user.click(screen.getByRole('tab', { name: 'WRITE' }))

      expect(screen.getByRole('textbox', { name: 'markdown' })).toHaveValue(
        'abXcdef',
      )
    })
  })

  describe('onSelectionChange', () => {
    test('reports where the user puts the cursor', async () => {
      const onSelectionChange = vi.fn()
      const { user, textarea } = renderEditor({
        initialText: 'abcdef',
        onSelectionChange,
      })

      await user.pointer({ target: textarea, offset: 4, keys: '[MouseLeft]' })

      expect(onSelectionChange).toHaveBeenLastCalledWith({ start: 4, end: 4 })
    })

    test('reports the cursor an edit leaves', () => {
      const onSelectionChange = vi.fn()
      const editorRef = createRef<MarkdownEditorHandle>()
      renderEditor({ initialText: 'abc', editorRef, onSelectionChange })

      act(() => editorRef.current!.replaceRange(1, 2, 'XYZ'))

      expect(onSelectionChange).toHaveBeenLastCalledWith({ start: 4, end: 4 })
    })
  })

  test('previews widgets with the attachments of the given wiki page', async () => {
    const attachment: S3FileHandle = {
      ...mockFileHandle,
      id: '1003',
      fileName: 'samples.csv',
      previewId: undefined,
    }
    const wikiPage: WikiPageReference = {
      ownerObjectType: ObjectType.ENTITY,
      ownerObjectId: mockEntityWikiPageKey.ownerObjectId,
      wikiPageId: mockEntityWikiPage.id,
    }
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1/entity/${wikiPage.ownerObjectId}/wiki2/${wikiPage.wikiPageId}/attachmenthandles`,
        () => HttpResponse.json<FileHandleResults>({ list: [attachment] }),
      ),
    )
    const { user } = renderEditor({
      initialText: 'See ${previewattachment?fileName=samples%2Ecsv}',
      previewWikiPage: wikiPage,
    })

    await user.click(screen.getByRole('tab', { name: 'PREVIEW' }))

    const link = await screen.findByRole('link', { name: 'samples.csv' })
    expect(link.getAttribute('href')).toContain(
      `fileHandleId=${attachment.id}&associatedObjectId=${wikiPage.wikiPageId}&`,
    )
  })
})
