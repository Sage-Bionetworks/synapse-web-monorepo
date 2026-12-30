import {
  mockDucTemplateFileHandle,
  mockFileHandle,
  mockPreviewFileHandle,
} from '@/mocks/mock_file_handle'
import { server } from '@/mocks/msw/server'
import { WikiPageReference } from '@/synapse-queries/wiki/WikiPageReference'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { WIKI_OBJECT_TYPE } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FileHandle,
  FileHandleResults,
  ObjectType,
} from '@sage-bionetworks/synapse-types'
import { render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import {
  NO_ATTACHMENTS_MESSAGE,
  WikiAttachmentsList,
  WikiAttachmentsListProps,
} from './WikiAttachmentsList'
import { useWikiAttachmentFileHandles } from './useWikiAttachmentFileHandles'

const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const wikiPage: WikiPageReference = {
  ownerObjectType: ObjectType.ENTITY,
  ownerObjectId: 'syn123',
  wikiPageId: '456',
}

/** A second version of the DUC template attachment, uploaded under the same file name */
const duplicateNameFileHandle: FileHandle = {
  ...mockDucTemplateFileHandle,
  id: '64198199',
}

function serveSavedAttachments(
  list: FileHandle[],
  status = 200,
): { requestedPaths: string[] } {
  const requestedPaths: string[] = []
  server.use(
    http.get(
      `${repoOrigin}${WIKI_OBJECT_TYPE(ObjectType.ENTITY)}/:ownerId/wiki2/:wikiId/attachmenthandles`,
      ({ request }) => {
        requestedPaths.push(new URL(request.url).pathname)
        return status === 200
          ? HttpResponse.json<FileHandleResults>({ list })
          : HttpResponse.json({ reason: 'Wiki not found' }, { status })
      },
    ),
  )
  return { requestedPaths }
}

/** Holds the selection and removals the way a widget dialog does; defaulting the selection is the dialog's job */
function renderList(props: Partial<WikiAttachmentsListProps> = {}) {
  const onSelect = vi.fn()
  const onRemove = vi.fn()
  function Harness() {
    const [selectedFileName, setSelectedFileName] = useState(
      props.selectedFileName,
    )
    const [removedIds, setRemovedIds] = useState<string[]>(
      props.pendingRemovedIds ? [...props.pendingRemovedIds] : [],
    )
    return (
      <WikiAttachmentsList
        wikiPage={wikiPage}
        pendingRemovedIds={removedIds}
        selectedFileName={selectedFileName}
        onSelect={fileName => {
          onSelect(fileName)
          setSelectedFileName(fileName)
        }}
        onRemove={ids => {
          onRemove(ids)
          setRemovedIds(current => [...current, ...ids])
        }}
      />
    )
  }
  render(<Harness />, { wrapper: createWrapper() })
  return { user: userEvent.setup(), onSelect, onRemove }
}

describe('WikiAttachmentsList', () => {
  it("lists the page's attachments except previews", async () => {
    const { requestedPaths } = serveSavedAttachments([
      mockFileHandle,
      mockPreviewFileHandle,
      mockDucTemplateFileHandle,
    ])
    const { onSelect } = renderList()

    expect(
      await screen.findByRole('radio', { name: mockFileHandle.fileName }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('radio', { name: mockDucTemplateFileHandle.fileName }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('radio', { name: mockPreviewFileHandle.fileName }),
    ).not.toBeInTheDocument()
    expect(onSelect).not.toHaveBeenCalled()
    expect(requestedPaths).toEqual([
      '/repo/v1/entity/syn123/wiki2/456/attachmenthandles',
    ])
  })

  it('keeps the selection it is given', async () => {
    serveSavedAttachments([mockFileHandle, mockDucTemplateFileHandle])
    const { onSelect } = renderList({
      selectedFileName: mockDucTemplateFileHandle.fileName,
    })

    expect(
      await screen.findByRole('radio', {
        name: mockDucTemplateFileHandle.fileName,
      }),
    ).toBeChecked()
    expect(
      screen.getByRole('radio', { name: mockFileHandle.fileName }),
    ).not.toBeChecked()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('selects the attachment the user picks', async () => {
    serveSavedAttachments([mockFileHandle, mockDucTemplateFileHandle])
    const { user, onSelect } = renderList()

    await user.click(
      await screen.findByRole('radio', {
        name: mockDucTemplateFileHandle.fileName,
      }),
    )

    expect(onSelect).toHaveBeenLastCalledWith(
      mockDucTemplateFileHandle.fileName,
    )
    expect(
      screen.getByRole('radio', { name: mockDucTemplateFileHandle.fileName }),
    ).toBeChecked()
  })

  it('hides the attachments removed earlier in the edit session', async () => {
    serveSavedAttachments([mockFileHandle, mockDucTemplateFileHandle])
    renderList({ pendingRemovedIds: [mockFileHandle.id] })

    expect(
      await screen.findByRole('radio', {
        name: mockDucTemplateFileHandle.fileName,
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('radio', { name: mockFileHandle.fileName }),
    ).not.toBeInTheDocument()
  })

  it('removes every file handle with the file name, and clears the selection of a removed attachment', async () => {
    serveSavedAttachments([
      mockDucTemplateFileHandle,
      mockFileHandle,
      duplicateNameFileHandle,
    ])
    const { user, onSelect, onRemove } = renderList({
      selectedFileName: mockDucTemplateFileHandle.fileName,
    })

    const radios = await screen.findAllByRole('radio', {
      name: mockDucTemplateFileHandle.fileName,
    })
    expect(radios).toHaveLength(1)
    expect(radios[0]).toBeChecked()

    await user.click(
      screen.getByRole('button', {
        name: `Remove ${mockDucTemplateFileHandle.fileName}`,
      }),
    )

    expect(onRemove).toHaveBeenCalledExactlyOnceWith([
      mockDucTemplateFileHandle.id,
      duplicateNameFileHandle.id,
    ])
    expect(onSelect).toHaveBeenLastCalledWith(undefined)
    expect(
      screen.queryByRole('radio', { name: mockDucTemplateFileHandle.fileName }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('radio', { name: mockFileHandle.fileName }),
    ).not.toBeChecked()

    await user.click(
      screen.getByRole('button', { name: `Remove ${mockFileHandle.fileName}` }),
    )

    expect(onRemove).toHaveBeenLastCalledWith([mockFileHandle.id])
    expect(screen.getByText(NO_ATTACHMENTS_MESSAGE)).toBeInTheDocument()
  })

  it('keeps the selection when an unselected attachment is removed', async () => {
    serveSavedAttachments([mockFileHandle, mockDucTemplateFileHandle])
    const { user, onSelect } = renderList({
      selectedFileName: mockFileHandle.fileName,
    })

    await user.click(
      await screen.findByRole('button', {
        name: `Remove ${mockDucTemplateFileHandle.fileName}`,
      }),
    )

    expect(onSelect).not.toHaveBeenCalled()
    expect(
      screen.getByRole('radio', { name: mockFileHandle.fileName }),
    ).toBeChecked()
  })

  it('says there are no attachments, and selects nothing', async () => {
    serveSavedAttachments([mockPreviewFileHandle])
    const { onSelect } = renderList()

    expect(await screen.findByText(NO_ATTACHMENTS_MESSAGE)).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('shows why the attachments could not be loaded', async () => {
    serveSavedAttachments([], 404)
    renderList()

    expect(await screen.findByText('Wiki not found')).toBeInTheDocument()
    expect(screen.queryByText(NO_ATTACHMENTS_MESSAGE)).not.toBeInTheDocument()
  })
})

describe('useWikiAttachmentFileHandles', () => {
  it('fetches nothing while disabled', () => {
    const { requestedPaths } = serveSavedAttachments([mockFileHandle])
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()

    const { result } = renderHook(
      () =>
        useWikiAttachmentFileHandles({
          wikiPage,
          pendingRemovedIds: [],
          enabled: false,
        }),
      { wrapper: wrapperFn },
    )

    expect(result.current).toMatchObject({ fileNames: [], isLoading: false })
    expect(queryClient.isFetching()).toBe(0)
    expect(requestedPaths).toEqual([])
  })
})
