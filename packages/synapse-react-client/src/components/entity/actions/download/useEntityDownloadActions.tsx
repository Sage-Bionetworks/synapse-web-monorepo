import { displayToast } from '@/components/ToastMessage/ToastMessage'
import AddToDownloadListConfirmationAlert from '@/components/download_list/AddToDownloadListConfirmationAlert/AddToDownloadListConfirmationAlert'
import ProgrammaticInstructionsModal from '@/components/ProgrammaticInstructionsModal/ProgrammaticInstructionsModal'
import { useAddFileToDownloadList } from '@/synapse-queries/download/useDownloadList'
import { SynapseClientError } from '@/utils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { isContainerType } from '@/utils/functions/EntityTypeUtils'
import { useDirectDownloadHandler } from '@/utils/hooks/useDirectDownloadHandler'
import {
  isExternalObjectStoreFileHandle,
  isFileEntity,
} from '@/utils/types/IsType'
import { AddToDownloadListRequest } from '@sage-bionetworks/synapse-client'
import {
  EntityBundle,
  FileEntity,
  FileHandle,
  FileHandleAssociateType,
  RestrictionInformationResponse,
} from '@sage-bionetworks/synapse-types'
import { ReactNode, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { DOWNLOAD_CART_PATH, LOGIN_PATH } from '../entityActionPaths'
import { useNavigationAction } from '../useNavigationAction'
import {
  DownloadActionHandlers,
  getFileLinkActions,
} from './getFileLinkActions'
import {
  CONTAINER_PROGRAMMATIC_OPTIONS_TITLE,
  FILE_PROGRAMMATIC_OPTIONS_TITLE,
  getContainerProgrammaticDownloadCode,
  getFileProgrammaticDownloadCode,
  PROGRAMMATIC_OPTIONS_HELP_MARKDOWN,
  PROGRAMMATIC_OPTIONS_HELP_URL,
  ProgrammaticDownloadCode,
} from '@/components/ProgrammaticInstructionsModal/programmaticDownloadCode'
import S3DirectDownloadDialog from './S3DirectDownloadDialog'

export const SIGN_IN_TO_ADD_TO_DOWNLOAD_LIST_MESSAGE =
  'You will need to sign in to add a file to the Download List.'
export const VIEW_DOWNLOAD_LIST_BUTTON_TEXT = 'View Download List'
export const getAddedToDownloadListMessage = (entityName: string) =>
  `${entityName} has been added to your download list.`

export type UseEntityDownloadActionsOptions = {
  /** The entity (at the version being shown) whose download menu this is */
  bundle?: EntityBundle
  /** The file's access restrictions: the bundle's, or fetched when the bundle has none */
  restrictionInformation?: RestrictionInformationResponse
  isLoadingRestrictionInformation: boolean
  restrictionInformationError?: SynapseClientError | null
  /** The file's data file handle, when the user may see it */
  dataFileHandle?: FileHandle
}

export type EntityDownloadActions = {
  /** Handlers for DOWNLOAD_FILE, OPEN_EXTERNAL_FILE, ADD_TO_DOWNLOAD_CART and SHOW_PROGRAMMATIC_OPTIONS; visibility and text come from the action rules */
  actions: DownloadActionHandlers
  /** Render once; holds the dialogs the actions open */
  dialogs: ReactNode
  /** Render where the container's files are listed; asks to confirm adding a project's or folder's files to the Download List */
  addToDownloadListConfirmation: ReactNode
  /** True until the file's access restrictions are known */
  isLoading: boolean
}

type ProgrammaticOptions = ProgrammaticDownloadCode & { title: string }

/**
 * Handlers for the actions in an entity's download menu: downloading or opening a file (through its access
 * requirements, the keys to an external bucket, or a login when needed), adding the file or a container's files to
 * the Download List, and showing client code that downloads them.
 */
export function useEntityDownloadActions({
  bundle,
  restrictionInformation,
  isLoadingRestrictionInformation,
  restrictionInformationError,
  dataFileHandle,
}: UseEntityDownloadActionsOptions): EntityDownloadActions {
  const { accessToken } = useSynapseContext()
  const isLoggedIn = Boolean(accessToken)
  const navigate = useNavigate()
  const { downloadFile } = useDirectDownloadHandler()
  const linkTo = useNavigationAction()
  const [showS3DirectDownload, setShowS3DirectDownload] = useState(false)
  const [programmaticOptions, setProgrammaticOptions] =
    useState<ProgrammaticOptions>()
  const [showAddToDownloadList, setShowAddToDownloadList] = useState(false)

  const entity = bundle?.entity
  const fileEntity = entity && isFileEntity(entity) ? entity : undefined
  const isContainer =
    bundle?.entityType != null && isContainerType(bundle.entityType)

  const { mutate: addFileToDownloadList } = useAddFileToDownloadList({
    onSuccess: () => {
      displayToast(getAddedToDownloadListMessage(fileEntity!.name), 'info', {
        primaryButtonConfig: {
          text: VIEW_DOWNLOAD_LIST_BUTTON_TEXT,
          onClick: () => void navigate(DOWNLOAD_CART_PATH),
        },
      })
    },
    onError: error => {
      displayToast(error.reason, 'danger')
    },
  })

  const getFileActions = (file: FileEntity): DownloadActionHandlers => ({
    ...getFileLinkActions(
      {
        fileEntityId: file.id!,
        isLoggedIn,
        restrictionInformation,
        restrictionInformationError,
        dataFileHandle,
      },
      {
        linkTo,
        downloadFile: () =>
          void downloadFile({
            fileHandleId: file.dataFileHandleId,
            associatedObjectId: file.id!,
            associatedObjectType: FileHandleAssociateType.FileEntity,
          }),
        showS3DirectDownload: () => setShowS3DirectDownload(true),
      },
    ),
    ADD_TO_DOWNLOAD_CART: {
      onClick: () => {
        if (!isLoggedIn) {
          displayToast(SIGN_IN_TO_ADD_TO_DOWNLOAD_LIST_MESSAGE, 'danger')
          void navigate(LOGIN_PATH)
          return
        }
        addFileToDownloadList({
          entityId: file.id!,
          entityVersionNumber: file.versionNumber,
        })
      },
    },
    SHOW_PROGRAMMATIC_OPTIONS: {
      onClick: () =>
        setProgrammaticOptions({
          title: FILE_PROGRAMMATIC_OPTIONS_TITLE,
          // Code for the latest version leaves the version out, so it keeps working once a newer version is uploaded.
          ...getFileProgrammaticDownloadCode(
            file.id!,
            file.isLatestVersion ? undefined : file.versionNumber,
          ),
        }),
    },
  })

  const getContainerActions = (
    containerId: string,
  ): DownloadActionHandlers => ({
    ADD_TO_DOWNLOAD_CART: { onClick: () => setShowAddToDownloadList(true) },
    SHOW_PROGRAMMATIC_OPTIONS: {
      onClick: () =>
        setProgrammaticOptions({
          title: CONTAINER_PROGRAMMATIC_OPTIONS_TITLE,
          ...getContainerProgrammaticDownloadCode(containerId),
        }),
    },
  })

  let actions: DownloadActionHandlers = {}
  if (fileEntity) {
    actions = getFileActions(fileEntity)
  } else if (isContainer && entity?.id) {
    actions = getContainerActions(entity.id)
  }

  const addToDownloadListRequest = useMemo<AddToDownloadListRequest>(
    () => ({
      concreteType:
        'org.sagebionetworks.repo.model.download.AddToDownloadListRequest',
      parentId: entity?.id,
      recursive: true,
    }),
    [entity?.id],
  )

  const dialogs = (
    <>
      {showS3DirectDownload &&
        dataFileHandle &&
        isExternalObjectStoreFileHandle(dataFileHandle) && (
          <S3DirectDownloadDialog
            open
            onClose={() => setShowS3DirectDownload(false)}
            fileHandle={dataFileHandle}
          />
        )}
      {programmaticOptions && (
        <ProgrammaticInstructionsModal
          show
          onClose={() => setProgrammaticOptions(undefined)}
          helpMarkdown={PROGRAMMATIC_OPTIONS_HELP_MARKDOWN}
          helpUrl={PROGRAMMATIC_OPTIONS_HELP_URL}
          {...programmaticOptions}
        />
      )}
    </>
  )

  const addToDownloadListConfirmation =
    isContainer && showAddToDownloadList ? (
      <AddToDownloadListConfirmationAlert
        addToDownloadListRequest={addToDownloadListRequest}
        onClose={() => setShowAddToDownloadList(false)}
      />
    ) : null

  return {
    actions,
    dialogs,
    addToDownloadListConfirmation,
    isLoading: Boolean(fileEntity) && isLoadingRestrictionInformation,
  }
}
