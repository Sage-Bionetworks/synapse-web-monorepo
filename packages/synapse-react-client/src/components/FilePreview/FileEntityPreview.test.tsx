import mockDatasetData from '@/mocks/entity/mockDataset'
import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import { MOCK_FILE_HANDLE_ID } from '@/mocks/mock_file_handle'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  EntityBundle,
  FileEntity,
  FileHandleAssociateType,
  FileHandleAssociation,
  S3FileHandle,
} from '@sage-bionetworks/synapse-types'
import { render, screen, within } from '@testing-library/react'
import FileEntityPreview, {
  FileEntityPreviewProps,
  getPreviewUnavailableText,
  NO_PREVIEW_AVAILABLE_TEXT,
} from './FileEntityPreview'
import * as FileHandleContentRendererModule from './FileHandleContentRenderer'
import { PreviewRendererType } from './PreviewRendererType'

const RENDERER_TEXT = 'FileHandleContentRenderer'
vi.spyOn(FileHandleContentRendererModule, 'default').mockImplementation(() => {
  return <div>{RENDERER_TEXT}</div>
})

function renderComponent(
  props: FileEntityPreviewProps,
  wrapperProps: Partial<SynapseContextType> = MOCK_CONTEXT_VALUE,
) {
  return render(<FileEntityPreview {...props} />, {
    wrapper: createWrapper(wrapperProps),
  })
}

const MOCK_PREVIEW_FILE_HANDLE_ID = '1234'

const baseFileHandle: S3FileHandle = {
  bucketName: '',
  key: '',
  id: MOCK_FILE_HANDLE_ID,
  fileName: 'test.html',
  contentSize: 100,
  contentType: 'text/html',
  etag: '',
  createdBy: '',
  createdOn: '',
  concreteType: 'org.sagebionetworks.repo.model.file.S3FileHandle',
  storageLocationId: 0,
  isPreview: false,
  modifiedOn: '',
  status: 'AVAILABLE',
}
const htmlFileHandle = baseFileHandle
const zipFileHandle: S3FileHandle = {
  ...baseFileHandle,
  fileName: 'test.zip',
  contentType: 'application/zip',
}
const previewFileHandle: S3FileHandle = {
  ...baseFileHandle,
  id: MOCK_PREVIEW_FILE_HANDLE_ID,
  fileName: 'test_preview.csv',
  contentType: 'text/csv',
  isPreview: true,
}

const fileEntity = {
  ...mockFileEntityData.entity,
  dataFileHandleId: MOCK_FILE_HANDLE_ID,
} as FileEntity
const entityBundle: EntityBundle = {
  ...mockFileEntityData.bundle,
  entity: fileEntity,
  fileHandles: [htmlFileHandle, previewFileHandle],
}

function getAssociation(fileHandleId: string): FileHandleAssociation {
  return {
    fileHandleId,
    associateObjectId: mockFileEntityData.id,
    associateObjectType: FileHandleAssociateType.FileEntity,
  }
}

describe('FileEntityPreview', () => {
  it('renders the data file handle when its own type can be previewed', async () => {
    renderComponent({ bundle: entityBundle })

    await screen.findByText(RENDERER_TEXT)
    expect(FileHandleContentRendererModule.default).toHaveBeenRenderedWithProps(
      {
        fileHandle: htmlFileHandle,
        fileHandleAssociation: getAssociation(MOCK_FILE_HANDLE_ID),
        previewType: PreviewRendererType.HTML,
        entityName: fileEntity.name,
      },
    )
  })

  it('renders the preview file handle of a ZIP file as its content listing', async () => {
    renderComponent({
      bundle: {
        ...entityBundle,
        fileHandles: [zipFileHandle, previewFileHandle],
      },
    })

    await screen.findByText(RENDERER_TEXT)
    expect(FileHandleContentRendererModule.default).toHaveBeenRenderedWithProps(
      expect.objectContaining({
        fileHandle: previewFileHandle,
        fileHandleAssociation: getAssociation(MOCK_PREVIEW_FILE_HANDLE_ID),
        previewType: PreviewRendererType.ZIP,
      }),
    )
  })

  it('reports that an entity that is not a file cannot be previewed', async () => {
    renderComponent({ bundle: mockDatasetData.bundle })

    const { entity } = mockDatasetData.bundle
    expect(await screen.findByRole('alert')).toHaveTextContent(
      getPreviewUnavailableText(entity.name, entity.id!),
    )
    expect(FileHandleContentRendererModule.default).not.toHaveBeenCalled()
  })

  it('links to the file version when no file handle can be previewed', async () => {
    renderComponent({
      bundle: { ...entityBundle, fileHandles: [zipFileHandle] },
    })

    const alert = await screen.findByRole('alert')
    const entityVersion = `${fileEntity.id!}.${fileEntity.versionNumber!}`
    expect(alert).toHaveTextContent(
      `${NO_PREVIEW_AVAILABLE_TEXT} ${entityVersion}`,
    )
    expect(
      within(alert).getByRole('link', { name: entityVersion }),
    ).toHaveAttribute(
      'href',
      `${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}Synapse:${entityVersion}`,
    )
    expect(FileHandleContentRendererModule.default).not.toHaveBeenCalled()
  })

  it('reports no preview to a signed-in user who cannot see the data file handle', async () => {
    renderComponent({ bundle: { ...entityBundle, fileHandles: [] } })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      NO_PREVIEW_AVAILABLE_TEXT,
    )
  })

  it('prompts an anonymous user to sign in when the data file handle is not visible', async () => {
    renderComponent(
      { bundle: { ...entityBundle, fileHandles: [] } },
      { ...MOCK_CONTEXT_VALUE, accessToken: undefined, isAuthenticated: false },
    )

    await screen.findByText('Sign In')
    expect(
      screen.queryByText(NO_PREVIEW_AVAILABLE_TEXT),
    ).not.toBeInTheDocument()
  })
})
