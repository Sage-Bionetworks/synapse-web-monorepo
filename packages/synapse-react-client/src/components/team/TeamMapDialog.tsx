import { DialogBase } from '@/components/DialogBase'
import Map from '@/components/GoogleMap/GoogleMap'
import { Box, Button } from '@mui/material'

export type TeamMapDialogProps = {
  teamId: string
  teamName: string
  open: boolean
  onClose: () => void
}

/** A full-screen map of where a team's members are */
export default function TeamMapDialog({
  teamId,
  teamName,
  open,
  onClose,
}: TeamMapDialogProps) {
  return (
    <DialogBase
      open={open}
      onCancel={onClose}
      title={teamName}
      DialogProps={{ fullScreen: true }}
      content={
        // The map fills its container, which GWT sized to the window less the dialog's header and footer
        <Box sx={{ height: 'calc(100vh - 200px)' }}>
          {open && <Map teamId={teamId} />}
        </Box>
      }
      actions={
        <Button variant="contained" onClick={onClose}>
          Ok
        </Button>
      }
    />
  )
}
