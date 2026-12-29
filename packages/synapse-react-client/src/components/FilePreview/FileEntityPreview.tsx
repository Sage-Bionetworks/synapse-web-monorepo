import { SmartLink } from '@/components/SmartLink/SmartLink'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { isFileEntity } from '@/utils/types/IsType'
import { Alert } from '@mui/material'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import { SignInPrompt } from '../error/ErrorBanner'
import FileHandleContentRenderer from './FileHandleContentRenderer'
import { getFileEntityPreviewTarget } from './PreviewUtils'

export const NO_PREVIEW_AVAILABLE_TEXT = 'No preview is available for'

export const getPreviewUnavailableText = (name: string, id: string) =>
  `Preview unavailable for "${name}" (${id})`

export type FileEntityPreviewProps = {
  /** An entity bundle containing a FileEntity, and its fileHandles */
  bundle: EntityBundle
}

/**
 * Given an entity bundle that contains a FileEntity, render a preview of the file. The rendered preview will be determined based on the
 * content type and file name of the file handle(s) associated with the FileEntity.
 */
export default function FileEntityPreview(props: FileEntityPreviewProps) {
  const { bundle } = props
  const { entity } = bundle
  const { isAuthenticated } = useSynapseContext()

  if (!isFileEntity(entity)) {
    return (
      <Alert severity="error">
        {getPreviewUnavailableText(entity.name, entity.id!)}
      </Alert>
    )
  }

  const target = getFileEntityPreviewTarget(bundle, isAuthenticated)
  switch (target.status) {
    case 'ready':
      return (
        <FileHandleContentRenderer
          fileHandle={target.fileHandle}
          fileHandleAssociation={target.fileHandleAssociation}
          previewType={target.previewType}
          entityName={entity.name}
        />
      )
    case 'signInRequired':
      return (
        <Alert severity="error">
          <SignInPrompt />
        </Alert>
      )
    case 'none': {
      const entityVersion =
        entity.versionNumber == null
          ? entity.id!
          : `${entity.id!}.${entity.versionNumber}`
      return (
        <Alert severity="info">
          {NO_PREVIEW_AVAILABLE_TEXT}{' '}
          <SmartLink
            href={`${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}Synapse:${entityVersion}`}
          >
            {entityVersion}
          </SmartLink>
        </Alert>
      )
    }
  }
}
