import GridMenuButton from '@/components/DataGrid/components/GridMenuButton/GridMenuButton'
import UploadCsvToGridDialog from '@/components/DataGrid/components/UploadCsvToGridDialog'
import { GridSize } from '@/components/DataGrid/utils/gridCellUsage'
import { useGetEntity } from '@/synapse-queries/entity/useEntity'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import UploadTwoTone from '@mui/icons-material/UploadTwoTone'
import { ListItemText, Menu, MenuItem } from '@mui/material'
import Skeleton from '@mui/material/Skeleton'
import { instanceOfRecordSet } from '@sage-bionetworks/synapse-client'
import { MouseEvent, useId, useState } from 'react'
import styles from './UploadToGridButton.module.scss'

export const UPLOAD_BUTTON_LABEL = 'Upload'
export const UPLOAD_CSV_LABEL = 'Upload a CSV'
export const UPLOAD_CSV_DESCRIPTION =
  'Add new entries and update existing ones from your own CSV file'
export const SEND_FILES_TO_CURIE_LABEL = 'Send Files to Curie'
export const SEND_FILES_TO_CURIE_DESCRIPTION =
  'Upload supporting documents and Curie, our AI agent, will annotate the grid for you'

export type UploadToGridButtonProps = {
  gridSessionId: string
  /** The grid's size, from `getGridSize`, to warn about a CSV that could make it too large */
  gridSize: GridSize
  /** The grid's source entity. A CSV can be uploaded only to a grid whose source is a record set. */
  sourceEntityId?: string
  /** Sends supporting documents to Curie. Without it, the button offers only CSV upload. */
  onSendFilesToCurie?: () => void
}

/**
 * The grid toolbar's Upload button. A record-set grid can take a CSV upload or files for Curie, so
 * the button opens a menu of both. Any other grid can only send files to Curie, which the button
 * does directly. Renders nothing when neither is available.
 */
export default function UploadToGridButton({
  gridSessionId,
  gridSize,
  sourceEntityId,
  onSendFilesToCurie,
}: UploadToGridButtonProps) {
  const buttonId = useId()
  const menuId = useId()
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [showCsvDialog, setShowCsvDialog] = useState(false)

  const { data: sourceEntity, isLoading: isLoadingSourceEntity } = useGetEntity(
    sourceEntityId,
    undefined,
    { enabled: !!sourceEntityId },
  )

  if (isLoadingSourceEntity) {
    return <Skeleton variant="rectangular" width={100} />
  }

  const canUploadCsv = !!sourceEntity && instanceOfRecordSet(sourceEntity)
  if (!canUploadCsv && !onSendFilesToCurie) {
    return null
  }
  const hasMenu = canUploadCsv && !!onSendFilesToCurie
  const isMenuOpen = menuAnchor != null

  const openCsvDialog = () => setShowCsvDialog(true)
  const closeMenu = () => setMenuAnchor(null)

  const handleButtonClick = (event: MouseEvent<HTMLElement>) => {
    if (hasMenu) {
      setMenuAnchor(event.currentTarget)
    } else if (canUploadCsv) {
      openCsvDialog()
    } else {
      onSendFilesToCurie?.()
    }
  }

  return (
    <>
      <GridMenuButton
        id={buttonId}
        variant="outlined"
        startIcon={<UploadTwoTone />}
        endIcon={hasMenu ? <KeyboardArrowDownIcon /> : undefined}
        aria-haspopup={hasMenu ? 'menu' : 'dialog'}
        aria-controls={isMenuOpen ? menuId : undefined}
        aria-expanded={hasMenu ? isMenuOpen : undefined}
        onClick={handleButtonClick}
      >
        {UPLOAD_BUTTON_LABEL}
      </GridMenuButton>
      {hasMenu && (
        <Menu
          id={menuId}
          anchorEl={menuAnchor}
          open={isMenuOpen}
          onClose={closeMenu}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: { className: styles.menu },
            list: { 'aria-labelledby': buttonId },
          }}
        >
          <MenuItem
            className={styles.option}
            onClick={() => {
              closeMenu()
              openCsvDialog()
            }}
          >
            <ListItemText
              primary={UPLOAD_CSV_LABEL}
              secondary={UPLOAD_CSV_DESCRIPTION}
            />
          </MenuItem>
          <MenuItem
            className={styles.option}
            onClick={() => {
              closeMenu()
              onSendFilesToCurie()
            }}
          >
            <ListItemText
              primary={SEND_FILES_TO_CURIE_LABEL}
              secondary={SEND_FILES_TO_CURIE_DESCRIPTION}
            />
          </MenuItem>
        </Menu>
      )}
      {showCsvDialog && (
        // Explicitly unmount the dialog when it is closed so that its state is reset
        // This prevents a user from getting stuck in an error state/uploading the wrong CSV
        <UploadCsvToGridDialog
          gridSessionId={gridSessionId}
          gridSize={gridSize}
          open={showCsvDialog}
          onClose={() => setShowCsvDialog(false)}
          onComplete={() => setShowCsvDialog(false)}
        />
      )}
    </>
  )
}
