import {
  FileHandle,
  FileHandleAssociation,
} from '@sage-bionetworks/synapse-types'

/** The props every preview renderer chosen by FileHandleContentRenderer receives */
export type FilePreviewRendererProps = {
  /** The file handle to render; for IMAGE previews this is the data file handle */
  fileHandle: FileHandle
  /** The association that gives the user access to the file handle's content */
  fileHandleAssociation: FileHandleAssociation
  /** The name of the entity the file belongs to, used in messages */
  entityName?: string
}
