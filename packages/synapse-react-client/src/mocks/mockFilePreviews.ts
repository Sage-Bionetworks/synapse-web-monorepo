import type { FilePreviewRendererProps } from '@/components/FilePreview/FilePreviewRendererProps'
import {
  FileHandleAssociateType,
  S3FileHandle,
} from '@sage-bionetworks/synapse-types'
import { uniqueId } from 'lodash-es'
import { mockFileHandle } from './mock_file_handle'
import type { MockPreviewFile } from './msw/handlers/filePreviewHandlers'

export const MOCK_PREVIEW_ENTITY_ID = 'syn5550000'

export type MockFilePreview = {
  /** Props for a renderer showing the file */
  rendererProps: FilePreviewRendererProps
  /** Serves the file's content with getFilePreviewHandlers */
  previewFile: MockPreviewFile
}

/** A file of the mock entity, whose content getFilePreviewHandlers can serve to a preview renderer */
export function getMockFilePreview(
  fileName: string,
  contentType: string,
  body: string,
): MockFilePreview {
  const fileHandle: S3FileHandle = {
    ...mockFileHandle,
    id: String(555000000 + Number(uniqueId())),
    fileName,
    contentType,
    contentSize: new TextEncoder().encode(body).length,
  }
  return {
    rendererProps: {
      fileHandle,
      fileHandleAssociation: {
        fileHandleId: fileHandle.id,
        associateObjectId: MOCK_PREVIEW_ENTITY_ID,
        associateObjectType: FileHandleAssociateType.FileEntity,
      },
      entityName: fileName,
    },
    previewFile: {
      fileHandleId: fileHandle.id,
      preSignedURL: `https://mock-bucket.s3.amazonaws.com/${fileHandle.id}/${encodeURIComponent(fileName)}`,
      body,
      contentType,
    },
  }
}
