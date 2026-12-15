import FileDropOverlay from '@/components/FileDropOverlay/FileDropOverlay'
import { EntityActionHost } from '@/components/entity/actions/EntityActionHost'
import { ENTITY_ACTION_GUARDS } from '@/components/entity/actions/entityActionGuards'
import { EntityActionConfigurationMap } from '@/components/entity/actions/entityActionNames'
import { getUploadActionName } from '@/components/entity/actions/entityActionStates'
import { useEntityActionPreflight } from '@/components/entity/actions/useEntityActionPreflight'
import { EntityUploadHandle } from '@/components/EntityUpload/EntityUpload'
import { EntityUploadModal } from '@/components/EntityUpload/EntityUploadModal'
import { useFileDrop } from '@/utils/hooks/useFileDrop'
import CloudUpload from '@mui/icons-material/CloudUpload'
import { Box, Typography } from '@mui/material'
import { EntityBundle } from '@sage-bionetworks/synapse-types'
import classNames from 'classnames'
import { ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import styles from './EntityAreas.module.scss'

export const DROP_FILES_TEXT = 'Drop files to upload'

export type FilesAreaUploadTargetProps = {
  /** The project, folder or file the Files tab shows */
  bundle: EntityBundle
  host: EntityActionHost
  /**
   * The tab's content, given the host-owned actions of its menu: the upload action, which opens the upload dialog,
   * or undefined when the user may not upload
   */
  children: (hostActions: EntityActionConfigurationMap | undefined) => ReactNode
}

/**
 * The Files tab's content, which uploads to the tab's entity: files to a project or folder, or a new version of a
 * file. Those who may upload there drop files on the content, or choose the menu's upload action; both share one
 * dialog, once the user passes the upload's checks (such as certification). Closing the dialog reloads the entity,
 * and the next upload starts in an empty dialog.
 */
export default function FilesAreaUploadTarget({
  bundle,
  host,
  children,
}: FilesAreaUploadTargetProps) {
  const { entity, entityType, permissions } = bundle
  const entityId = entity.id!
  const { runChecked, dialog: preflightDialog } =
    useEntityActionPreflight(permissions)
  const [dropTarget, setDropTarget] = useState<HTMLElement | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isUploadReady, setIsUploadReady] = useState(false)
  const [dialogKey, setDialogKey] = useState(0)
  const uploadRef = useRef<EntityUploadHandle>(null)

  const uploadActionName = getUploadActionName(
    entityType,
    'files',
    permissions.canCertifiedUserEdit,
  )
  const uploadPreflight =
    uploadActionName && ENTITY_ACTION_GUARDS[uploadActionName].preflight

  const hostActions = useMemo<EntityActionConfigurationMap | undefined>(
    () =>
      uploadActionName && uploadPreflight
        ? {
            [uploadActionName]: {
              onClick: () => runChecked(uploadPreflight, () => setIsOpen(true)),
            },
          }
        : undefined,
    [uploadActionName, uploadPreflight, runChecked],
  )

  const { dragState } = useFileDrop({
    target: uploadPreflight ? dropTarget : null,
    // Dropped files go to the dialog's uploader, so none are accepted until it is ready for them
    disabled: !isUploadReady,
    onDrop: files => {
      if (uploadPreflight) {
        runChecked(uploadPreflight, () => {
          uploadRef.current?.handleUploads(files)
          setIsOpen(true)
        })
      }
    },
  })

  const onUploadReady = useCallback(() => setIsUploadReady(true), [])
  const onClose = () => {
    setIsOpen(false)
    setIsUploadReady(false)
    setDialogKey(key => key + 1)
    host.onEntityUpdated?.(entityId)
  }

  return (
    <>
      <Box
        ref={setDropTarget}
        className={classNames(styles.area, styles.dropTarget)}
      >
        {children(hostActions)}
        {dragState !== 'idle' && (
          <FileDropOverlay dragState={dragState} className={styles.dropZone}>
            <CloudUpload fontSize="large" />
            <Typography variant="headline2" component="p">
              {DROP_FILES_TEXT}
            </Typography>
          </FileDropOverlay>
        )}
      </Box>
      {uploadActionName && (
        // Mounted while the user may upload, so a drop can start uploading before the dialog opens
        <EntityUploadModal
          key={dialogKey}
          ref={uploadRef}
          entityId={entityId}
          open={isOpen}
          onClose={onClose}
          onUploadReady={onUploadReady}
        />
      )}
      {preflightDialog}
    </>
  )
}
