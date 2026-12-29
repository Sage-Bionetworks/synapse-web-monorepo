import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { ActionConfiguration } from '@/components/entity/page/action_menu/EntityActionMenu'
import { SynapseClientError } from '@/utils'
import { getPortalFileHandleServletUrl } from '@/synapse-client/SynapseClient'
import {
  isExternalFileHandle,
  isExternalObjectStoreFileHandle,
} from '@/utils/types/IsType'
import {
  FileHandle,
  FileHandleAssociateType,
  RestrictionInformationResponse,
} from '@sage-bionetworks/synapse-types'
import { EntityActionName } from '../entityActionNames'
import { getAccessRequirementsPath } from '@/utils/places/AccessRequirementPlaceToken'
import { RestrictableObjectType } from '@sage-bionetworks/synapse-client'
import { LOGIN_PATH } from '../entityActionPaths'

export const SFTP_DOWNLOAD_ERROR_TITLE = 'SFTP Download Error'
export const SFTP_DOWNLOAD_ERROR_MESSAGE =
  'This file is hosted on a SFTP server. Please use a SFTP client to access this file.'

const SFTP_URL_PREFIX = 'sftp://'

export type DownloadActionHandler = Pick<
  ActionConfiguration,
  'onClick' | 'href' | 'disabled' | 'tooltipText'
>

export type DownloadActionHandlers = Partial<
  Record<EntityActionName, DownloadActionHandler>
>

export type FileLinkActionsInput = {
  fileEntityId: string
  isLoggedIn: boolean
  restrictionInformation?: RestrictionInformationResponse
  restrictionInformationError?: SynapseClientError | null
  /** The file's data file handle; absent when the user may not see it */
  dataFileHandle?: FileHandle
}

export type FileLinkActionCallbacks = {
  /** A link to an app path */
  linkTo: (path: string) => DownloadActionHandler
  /** Downloads the file through its file entity association */
  downloadFile: () => void
  /** Asks for the keys to the external object store that holds the file */
  showS3DirectDownload: () => void
}

/**
 * The DOWNLOAD_FILE and OPEN_EXTERNAL_FILE handlers for a file: blocked by unmet access requirements, through the
 * keys to an external bucket, an SFTP error, a login, or a download through Synapse.
 */
export function getFileLinkActions(
  input: FileLinkActionsInput,
  callbacks: FileLinkActionCallbacks,
): DownloadActionHandlers {
  const {
    fileEntityId,
    isLoggedIn,
    restrictionInformation,
    restrictionInformationError,
    dataFileHandle,
  } = input
  const { linkTo, downloadFile, showS3DirectDownload } = callbacks

  if (restrictionInformationError) {
    const unavailable = {
      disabled: true,
      tooltipText: restrictionInformationError.reason,
    }
    return { DOWNLOAD_FILE: unavailable, OPEN_EXTERNAL_FILE: unavailable }
  }
  if (!restrictionInformation) {
    return {}
  }
  if (restrictionInformation.hasUnmetAccessRequirement) {
    // Unmet requirements block downloading the file itself; a file Synapse stores can still go to the Download List.
    return {
      DOWNLOAD_FILE: { disabled: true },
      OPEN_EXTERNAL_FILE: linkTo(
        getAccessRequirementsPath({
          id: fileEntityId,
          type: RestrictableObjectType.ENTITY,
        }),
      ),
    }
  }
  if (dataFileHandle) {
    if (isExternalObjectStoreFileHandle(dataFileHandle)) {
      return { DOWNLOAD_FILE: { onClick: showS3DirectDownload } }
    }
    if (isExternalFileHandle(dataFileHandle)) {
      if (
        dataFileHandle.externalURL.toLowerCase().startsWith(SFTP_URL_PREFIX)
      ) {
        const sftpError = {
          onClick: () =>
            displayToast(SFTP_DOWNLOAD_ERROR_MESSAGE, 'danger', {
              title: SFTP_DOWNLOAD_ERROR_TITLE,
            }),
        }
        return { DOWNLOAD_FILE: sftpError, OPEN_EXTERNAL_FILE: sftpError }
      }
      // A plain link, so the browser opens it from the click; the servlet checks access before redirecting to the URL.
      const externalLink = {
        href: getPortalFileHandleServletUrl(
          dataFileHandle.id,
          fileEntityId,
          FileHandleAssociateType.FileEntity,
        ),
      }
      return { DOWNLOAD_FILE: externalLink, OPEN_EXTERNAL_FILE: externalLink }
    }
    const directDownload = { onClick: downloadFile }
    return { DOWNLOAD_FILE: directDownload, OPEN_EXTERNAL_FILE: directDownload }
  }
  if (!isLoggedIn) {
    const login = linkTo(LOGIN_PATH)
    return { DOWNLOAD_FILE: login, OPEN_EXTERNAL_FILE: login }
  }
  return {}
}
