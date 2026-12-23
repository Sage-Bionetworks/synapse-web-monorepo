import {
  getCopyFileHandlesHandler,
  getUpdateEntityHandler,
  MOCK_COPIED_FILE_HANDLE_ID,
} from '@/mocks/msw/handlers/entityMetadataHandlers'
import { server } from '@/mocks/msw/server'
import { getFileHandleCopyFailureMessage } from '@/synapse-queries/file/useUpdateFileEntityFileHandle'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { ENTITY_ID } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  FILE_ENTITY_CONCRETE_TYPE_VALUE,
  FileEntity,
  FileHandle,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import EditFileMetadataDialog, {
  CONTENT_TYPE_LABEL,
  EDIT_FILE_METADATA_TITLE,
  ENTITY_NAME_LABEL,
  FILE_NAME_LABEL,
  FILE_NAME_REQUIRED_ERROR,
} from './EditFileMetadataDialog'
import { NAME_REQUIRED_ERROR, SAVE_BUTTON_TEXT } from './dialogText'

const fileEntity: FileEntity = {
  id: 'syn10',
  name: 'My File',
  etag: 'etag',
  parentId: 'syn1',
  dataFileHandleId: '123',
  fileNameOverride: 'override.txt',
  concreteType: FILE_ENTITY_CONCRETE_TYPE_VALUE,
}
const fileHandle = {
  id: '123',
  fileName: 'data.csv',
  contentType: 'text/csv',
  concreteType: 'org.sagebionetworks.repo.model.file.S3FileHandle',
} as FileHandle

const backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

function setUp() {
  const onClose = vi.fn()
  const onEntityUpdated = vi.fn()
  const updateRequest = vi.fn()
  const copyRequest = vi.fn()
  server.use(
    getUpdateEntityHandler(backendOrigin, updateRequest),
    getCopyFileHandlesHandler(backendOrigin, copyRequest),
  )
  render(
    <EditFileMetadataDialog
      open
      onClose={onClose}
      fileEntity={fileEntity}
      fileHandle={fileHandle}
      onEntityUpdated={onEntityUpdated}
    />,
    { wrapper: createWrapper() },
  )
  return { onClose, onEntityUpdated, updateRequest, copyRequest }
}

async function replaceText(label: string, text: string) {
  const field = screen.getByLabelText(label)
  await userEvent.clear(field)
  if (text) {
    await userEvent.type(field, text)
  }
}

const save = () =>
  userEvent.click(screen.getByRole('button', { name: SAVE_BUTTON_TEXT }))

describe('EditFileMetadataDialog', () => {
  it("shows the entity's name and its file handle's name and content type", () => {
    setUp()
    screen.getByRole('heading', { name: EDIT_FILE_METADATA_TITLE })
    expect(screen.getByLabelText(ENTITY_NAME_LABEL)).toHaveValue('My File')
    expect(screen.getByLabelText(FILE_NAME_LABEL)).toHaveValue('data.csv')
    expect(screen.getByLabelText(CONTENT_TYPE_LABEL)).toHaveValue('text/csv')
  })

  it('updates only the entity when only the name changed', async () => {
    const { onClose, onEntityUpdated, updateRequest, copyRequest } = setUp()
    await replaceText(ENTITY_NAME_LABEL, 'Renamed')
    await save()

    await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith('syn10'))
    expect(copyRequest).not.toHaveBeenCalled()
    expect(updateRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Renamed',
        dataFileHandleId: '123',
        fileNameOverride: 'override.txt',
      }),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it.each([
    {
      field: FILE_NAME_LABEL,
      value: 'renamed.csv',
      newFileName: 'renamed.csv',
      newContentType: 'text/csv',
    },
    {
      field: CONTENT_TYPE_LABEL,
      value: 'text/plain',
      newFileName: 'data.csv',
      newContentType: 'text/plain',
    },
    {
      field: CONTENT_TYPE_LABEL,
      value: '',
      newFileName: 'data.csv',
      newContentType: undefined,
    },
  ])(
    'copies the file handle when $field changes to "$value"',
    async ({ field, value, newFileName, newContentType }) => {
      const { onEntityUpdated, updateRequest, copyRequest } = setUp()
      await replaceText(ENTITY_NAME_LABEL, 'Renamed')
      await replaceText(field, value)
      await save()

      await waitFor(() => expect(onEntityUpdated).toHaveBeenCalledWith('syn10'))
      expect(copyRequest).toHaveBeenCalledWith({
        copyRequests: [
          {
            originalFile: {
              fileHandleId: '123',
              associateObjectId: 'syn10',
              associateObjectType: 'FileEntity',
            },
            newFileName,
            newContentType,
          },
        ],
      })
      const savedEntity = updateRequest.mock.calls[0][0] as FileEntity
      expect(savedEntity).toEqual(
        expect.objectContaining({
          name: 'Renamed',
          dataFileHandleId: MOCK_COPIED_FILE_HANDLE_ID,
        }),
      )
      expect(savedEntity.fileNameOverride).toBeUndefined()
    },
  )

  it('closes without saving when nothing changed', async () => {
    const { onClose, updateRequest, copyRequest } = setUp()
    await save()

    expect(onClose).toHaveBeenCalled()
    expect(updateRequest).not.toHaveBeenCalled()
    expect(copyRequest).not.toHaveBeenCalled()
  })

  it.each([
    { field: ENTITY_NAME_LABEL, error: NAME_REQUIRED_ERROR },
    { field: FILE_NAME_LABEL, error: FILE_NAME_REQUIRED_ERROR },
  ])('requires $field', async ({ field, error }) => {
    const { onClose, updateRequest, copyRequest } = setUp()
    await replaceText(field, '')
    await save()

    await screen.findByText(error)
    expect(onClose).not.toHaveBeenCalled()
    expect(updateRequest).not.toHaveBeenCalled()
    expect(copyRequest).not.toHaveBeenCalled()
  })

  it('shows the error and stays open when saving fails', async () => {
    const { onClose } = setUp()
    server.use(
      http.put(`${backendOrigin}${ENTITY_ID(':entityId')}`, () =>
        HttpResponse.json(
          { reason: 'The entity was changed by someone else.' },
          { status: 412 },
        ),
      ),
    )
    await replaceText(ENTITY_NAME_LABEL, 'Renamed')
    await save()

    await screen.findByText('The entity was changed by someone else.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows the failure when the file handle cannot be copied', async () => {
    const { onClose, updateRequest } = setUp()
    server.use(
      http.post(`${backendOrigin}/file/v1/filehandles/copy`, () =>
        HttpResponse.json(
          {
            copyResults: [
              { originalFileHandleId: '123', failureCode: 'UNAUTHORIZED' },
            ],
          },
          { status: 201 },
        ),
      ),
    )
    await replaceText(FILE_NAME_LABEL, 'renamed.csv')
    await save()

    await screen.findByText(getFileHandleCopyFailureMessage('UNAUTHORIZED'))
    expect(updateRequest).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })
})
