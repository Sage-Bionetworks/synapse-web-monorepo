import mockFileEntityData from '@/mocks/entity/mockFileEntity'
import mockProjectData from '@/mocks/entity/mockProject'
import {
  EntityBundle,
  FileEntity,
  FileHandle,
  FileHandleAssociateType,
  Link,
  ProxyFileHandle,
  S3FileHandle,
} from '@sage-bionetworks/synapse-types'
import { PreviewRendererType } from './PreviewRendererType'
import {
  CODE_EXTENSIONS,
  getFileEntityPreviewTarget,
  getOriginalFileHandleRenderer,
  getPreviewFileHandleRenderer,
  IMAGE_CONTENT_TYPES,
  MARKDOWN_EXTENSIONS,
  VIDEO_EXTENSIONS,
} from './PreviewUtils'

const s3FileHandle: S3FileHandle = {
  bucketName: '',
  concreteType: 'org.sagebionetworks.repo.model.file.S3FileHandle',
  contentSize: 0,
  contentType: '',
  createdBy: '',
  createdOn: '',
  etag: '',
  fileName: '',
  id: '',
  isPreview: false,
  key: '',
  storageLocationId: 0,
  modifiedOn: '',
  status: 'AVAILABLE',
}

describe('PreviewUtils', () => {
  describe('getOriginalFileHandleRenderer', () => {
    it('returns NONE if not an S3 file handle', () => {
      const proxyFileHandle: ProxyFileHandle = {
        contentSize: 0,
        contentType: '',
        createdBy: '',
        createdOn: '',
        etag: '',
        fileName: '',
        filePath: '',
        storageLocationId: 0,
        concreteType: 'org.sagebionetworks.repo.model.file.ProxyFileHandle',
        id: '123',
        modifiedOn: '',
        status: 'AVAILABLE',
      }
      expect(getOriginalFileHandleRenderer(proxyFileHandle)).toBe(
        PreviewRendererType.NONE,
      )
    })
    it('returns VIDEO for files with video extensions', () => {
      const videoFileNames = VIDEO_EXTENSIONS.map(ext => `file${ext}`)

      videoFileNames.forEach(fileName => {
        expect(
          getOriginalFileHandleRenderer({ ...s3FileHandle, fileName }),
        ).toBe(PreviewRendererType.VIDEO)
      })
    })
    it('returns IPYNB for Python notebooks', () => {
      expect(
        getOriginalFileHandleRenderer({
          ...s3FileHandle,
          fileName: 'myNotebook.ipynb',
        }),
      ).toBe(PreviewRendererType.IPYNB)
    })
    it('returns IMAGE for image files', () => {
      IMAGE_CONTENT_TYPES.forEach(contentType => {
        expect(
          getOriginalFileHandleRenderer({
            ...s3FileHandle,
            fileName: 'myFile.ext',
            contentType,
          }),
        ).toBe(PreviewRendererType.IMAGE)
      })
    })

    it('returns HTML for HTML files', () => {
      expect(
        getOriginalFileHandleRenderer({
          ...s3FileHandle,
          fileName: 'myFile.html',
          contentType: 'text/html; charset=utf-8',
        }),
      ).toBe(PreviewRendererType.HTML)
    })

    it('returns PDF for PDF files', () => {
      expect(
        getOriginalFileHandleRenderer({
          ...s3FileHandle,
          fileName: 'myFile.pdf',
          contentType: 'application/pdf',
        }),
      ).toBe(PreviewRendererType.PDF)
    })

    it('returns CODE for code files', () => {
      const codeFileNames = CODE_EXTENSIONS.map(ext => `file${ext}`)

      codeFileNames.forEach(fileName => {
        expect(
          getOriginalFileHandleRenderer({
            ...s3FileHandle,
            fileName,
          }),
        ).toBe(PreviewRendererType.CODE)
      })
    })

    it('returns MARKDOWN for markdown files', () => {
      const codeFileNames = MARKDOWN_EXTENSIONS.map(ext => `file${ext}`)

      codeFileNames.forEach(fileName => {
        expect(
          getOriginalFileHandleRenderer({
            ...s3FileHandle,
            fileName,
          }),
        ).toBe(PreviewRendererType.MARKDOWN)
      })
    })

    it('returns TIFF for tiff files', () => {
      expect(
        getOriginalFileHandleRenderer({
          ...s3FileHandle,
          fileName: 'image.tiff',
          contentType: 'image/tiff',
        }),
      ).toBe(PreviewRendererType.TIFF)
    })

    it('returns NONE for no match', () => {
      expect(
        getOriginalFileHandleRenderer({
          ...s3FileHandle,
          fileName: 'image.zip',
          contentType: 'application/zip',
        }),
      ).toBe(PreviewRendererType.NONE)
    })
  })
  describe('getPreviewFileHandleRenderer', () => {
    it('returns NONE if the preview is not an S3 file handle', () => {
      const proxyFileHandle: ProxyFileHandle = {
        contentSize: 0,
        contentType: '',
        createdBy: '',
        createdOn: '',
        etag: '',
        fileName: '',
        filePath: '',
        storageLocationId: 0,
        concreteType: 'org.sagebionetworks.repo.model.file.ProxyFileHandle',
        id: '123',
        modifiedOn: '',
        status: 'AVAILABLE',
      }
      expect(getPreviewFileHandleRenderer(proxyFileHandle, s3FileHandle)).toBe(
        PreviewRendererType.NONE,
      )
    })
    it('returns IMAGE if the preview is an image', () => {
      IMAGE_CONTENT_TYPES.forEach(contentType => {
        expect(
          getPreviewFileHandleRenderer(
            { ...s3FileHandle, contentType },
            s3FileHandle,
          ),
        ).toBe(PreviewRendererType.IMAGE)
      })
    })
    it('returns ZIP if the preview is a CSV and the original file is a zip', () => {
      const previewFileHandle: S3FileHandle = {
        ...s3FileHandle,
        contentType: 'text/csv',
      }
      const dataFileHandle: S3FileHandle = {
        ...s3FileHandle,
        contentType: 'application/zip',
      }
      expect(
        getPreviewFileHandleRenderer(previewFileHandle, dataFileHandle),
      ).toBe(PreviewRendererType.ZIP)
    })
    it('returns CSV if the preview is a CSV and the original file is not a zip', () => {
      const previewFileHandle: S3FileHandle = {
        ...s3FileHandle,
        contentType: 'text/csv',
      }
      const dataFileHandle: S3FileHandle = {
        ...s3FileHandle,
      }
      expect(
        getPreviewFileHandleRenderer(previewFileHandle, dataFileHandle),
      ).toBe(PreviewRendererType.CSV)
    })
    it('returns TAB if the preview is a tsv file', () => {
      const previewFileHandle: S3FileHandle = {
        ...s3FileHandle,
        contentType: 'text/tab-separated-values',
      }
      const dataFileHandle: S3FileHandle = {
        ...s3FileHandle,
      }
      expect(
        getPreviewFileHandleRenderer(previewFileHandle, dataFileHandle),
      ).toBe(PreviewRendererType.TAB)
    })
    it('returns TAB if the preview is plain text and the original file is a tsv file', () => {
      expect(
        getPreviewFileHandleRenderer(
          { ...s3FileHandle, contentType: 'text/plain' },
          { ...s3FileHandle, contentType: 'text/tab-separated-values' },
        ),
      ).toBe(PreviewRendererType.TAB)
    })
    it('returns CSV if the preview is plain text and the original file is a csv file', () => {
      expect(
        getPreviewFileHandleRenderer(
          { ...s3FileHandle, contentType: 'text/plain' },
          { ...s3FileHandle, contentType: 'text/csv' },
        ),
      ).toBe(PreviewRendererType.CSV)
    })
    it('matches preview content types that have parameters', () => {
      expect(
        getPreviewFileHandleRenderer(
          { ...s3FileHandle, contentType: 'text/csv; charset=utf-8' },
          s3FileHandle,
        ),
      ).toBe(PreviewRendererType.CSV)
    })
    it('returns PLAINTEXT if the preview is plaintext', () => {
      const previewFileHandle: S3FileHandle = {
        ...s3FileHandle,
        contentType: 'text/plain',
      }
      const dataFileHandle: S3FileHandle = {
        ...s3FileHandle,
      }
      expect(
        getPreviewFileHandleRenderer(previewFileHandle, dataFileHandle),
      ).toBe(PreviewRendererType.PLAINTEXT)
    })
    it('returns PDF if the preview is a PDF', () => {
      const previewFileHandle: S3FileHandle = {
        ...s3FileHandle,
        contentType: 'application/pdf',
      }
      const dataFileHandle: S3FileHandle = {
        ...s3FileHandle,
      }
      expect(
        getPreviewFileHandleRenderer(previewFileHandle, dataFileHandle),
      ).toBe(PreviewRendererType.PDF)
    })
    it('returns NONE if the preview file handle has no renderer', () => {
      const previewFileHandle: S3FileHandle = {
        ...s3FileHandle,
        contentType: 'application/octet-stream',
      }
      const dataFileHandle: S3FileHandle = {
        ...s3FileHandle,
      }
      expect(
        getPreviewFileHandleRenderer(previewFileHandle, dataFileHandle),
      ).toBe(PreviewRendererType.NONE)
    })
  })

  describe('getFileEntityPreviewTarget', () => {
    const DATA_FILE_HANDLE_ID = '111'
    const PREVIEW_FILE_HANDLE_ID = '222'
    const fileEntity: FileEntity = {
      ...mockFileEntityData.entity,
      dataFileHandleId: DATA_FILE_HANDLE_ID,
    }
    const dataFileHandle: S3FileHandle = {
      ...s3FileHandle,
      id: DATA_FILE_HANDLE_ID,
      fileName: 'data.bin',
      contentType: 'application/octet-stream',
    }
    const previewFileHandle: S3FileHandle = {
      ...s3FileHandle,
      id: PREVIEW_FILE_HANDLE_ID,
      fileName: 'preview.txt',
      contentType: 'text/plain',
      isPreview: true,
    }
    function getBundle(fileHandles: FileHandle[]): EntityBundle {
      return { ...mockFileEntityData.bundle, entity: fileEntity, fileHandles }
    }
    function getAssociation(fileHandleId: string) {
      return {
        fileHandleId,
        associateObjectId: fileEntity.id!,
        associateObjectType: FileHandleAssociateType.FileEntity,
      }
    }

    type TargetCase = {
      dataFileHandle: FileHandle
      previewFileHandle?: S3FileHandle
    }
    // A Record so that a new PreviewRendererType fails type-checking until it gets a case here
    const casesByType: Record<
      Exclude<PreviewRendererType, PreviewRendererType.NONE>,
      TargetCase
    > = {
      [PreviewRendererType.VIDEO]: {
        dataFileHandle: { ...dataFileHandle, fileName: 'movie.mp4' },
      },
      [PreviewRendererType.IPYNB]: {
        dataFileHandle: { ...dataFileHandle, fileName: 'analysis.ipynb' },
      },
      [PreviewRendererType.IMAGE]: {
        dataFileHandle: { ...dataFileHandle, contentType: 'image/png' },
      },
      [PreviewRendererType.HTML]: {
        dataFileHandle: { ...dataFileHandle, contentType: 'text/html' },
      },
      [PreviewRendererType.PDF]: {
        dataFileHandle: { ...dataFileHandle, contentType: 'application/pdf' },
      },
      [PreviewRendererType.CODE]: {
        dataFileHandle: { ...dataFileHandle, fileName: 'script.py' },
      },
      [PreviewRendererType.MARKDOWN]: {
        dataFileHandle: { ...dataFileHandle, fileName: 'README.md' },
      },
      [PreviewRendererType.TIFF]: {
        dataFileHandle: { ...dataFileHandle, contentType: 'image/tiff' },
      },
      [PreviewRendererType.PLAINTEXT]: { dataFileHandle, previewFileHandle },
      [PreviewRendererType.ZIP]: {
        dataFileHandle: { ...dataFileHandle, contentType: 'application/zip' },
        previewFileHandle: { ...previewFileHandle, contentType: 'text/csv' },
      },
      [PreviewRendererType.CSV]: {
        dataFileHandle: { ...dataFileHandle, contentType: 'text/csv' },
        previewFileHandle,
      },
      [PreviewRendererType.TAB]: {
        dataFileHandle,
        previewFileHandle: {
          ...previewFileHandle,
          contentType: 'text/tab-separated-values',
        },
      },
    }

    it.each(Object.entries(casesByType))(
      'chooses %s for a file that can be previewed that way',
      (previewType, testCase) => {
        const fileHandles = [testCase.dataFileHandle]
        if (testCase.previewFileHandle) {
          fileHandles.push(testCase.previewFileHandle)
        }
        const expectedFileHandle =
          testCase.previewFileHandle ?? testCase.dataFileHandle

        expect(
          getFileEntityPreviewTarget(getBundle(fileHandles), true),
        ).toEqual({
          status: 'ready',
          previewType,
          fileHandle: expectedFileHandle,
          fileHandleAssociation: getAssociation(expectedFileHandle.id),
        })
      },
    )

    it('shows a preview image from the data file handle', () => {
      const imagePreview = { ...previewFileHandle, contentType: 'image/png' }
      expect(
        getFileEntityPreviewTarget(
          getBundle([dataFileHandle, imagePreview]),
          true,
        ),
      ).toEqual({
        status: 'ready',
        previewType: PreviewRendererType.IMAGE,
        fileHandle: dataFileHandle,
        fileHandleAssociation: getAssociation(DATA_FILE_HANDLE_ID),
      })
    })

    it('prefers the data file handle when both can be rendered', () => {
      const pdf = { ...dataFileHandle, contentType: 'application/pdf' }
      expect(
        getFileEntityPreviewTarget(getBundle([pdf, previewFileHandle]), true),
      ).toMatchObject({
        status: 'ready',
        previewType: PreviewRendererType.PDF,
        fileHandle: pdf,
      })
    })

    it('returns none for an entity that is not a file', () => {
      expect(getFileEntityPreviewTarget(mockProjectData.bundle, true)).toEqual({
        status: 'none',
      })
    })

    it('returns none for a Link, whose target must be previewed instead', () => {
      const link: Link = {
        concreteType: 'org.sagebionetworks.repo.model.Link',
        id: 'syn999',
        name: 'A link',
        linksTo: { targetId: fileEntity.id! },
        linksToClassName: 'org.sagebionetworks.repo.model.FileEntity',
      }
      expect(
        getFileEntityPreviewTarget(
          { ...getBundle([dataFileHandle]), entity: link },
          true,
        ),
      ).toEqual({ status: 'none' })
    })

    it('asks an anonymous user to sign in when the data file handle is not visible', () => {
      expect(getFileEntityPreviewTarget(getBundle([]), false)).toEqual({
        status: 'signInRequired',
      })
    })

    it('returns none for a signed-in user who cannot see the data file handle', () => {
      expect(getFileEntityPreviewTarget(getBundle([]), true)).toEqual({
        status: 'none',
      })
    })

    it('previews a file that only has a renderable preview for an anonymous user who can see it', () => {
      expect(
        getFileEntityPreviewTarget(
          getBundle([dataFileHandle, previewFileHandle]),
          false,
        ),
      ).toMatchObject({
        status: 'ready',
        previewType: PreviewRendererType.PLAINTEXT,
        fileHandle: previewFileHandle,
      })
    })

    it('returns none when neither file handle can be rendered', () => {
      expect(
        getFileEntityPreviewTarget(getBundle([dataFileHandle]), true),
      ).toEqual({ status: 'none' })
      expect(
        getFileEntityPreviewTarget(
          getBundle([
            dataFileHandle,
            { ...previewFileHandle, contentType: 'application/octet-stream' },
          ]),
          true,
        ),
      ).toEqual({ status: 'none' })
    })

    it('ignores a preview file handle that is not stored in the cloud', () => {
      const proxyPreview: ProxyFileHandle = {
        ...previewFileHandle,
        concreteType: 'org.sagebionetworks.repo.model.file.ProxyFileHandle',
        filePath: '',
      }
      expect(
        getFileEntityPreviewTarget(
          getBundle([dataFileHandle, proxyPreview]),
          true,
        ),
      ).toEqual({ status: 'none' })
    })
  })
})
