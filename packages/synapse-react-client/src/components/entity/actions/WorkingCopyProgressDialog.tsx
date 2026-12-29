import { DialogBase } from '@/components/DialogBase'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { Stack, Typography } from '@mui/material'

export const CREATING_WORKING_COPY_TITLE = 'Loading...'
export const CREATING_WORKING_COPY_MESSAGE = 'Creating Working Copy...'

export type WorkingCopyProgressDialogProps = {
  open: boolean
}

/** Shown while a working copy (grid session) of a table, view or record set is created; it can't be closed */
export default function WorkingCopyProgressDialog({
  open,
}: WorkingCopyProgressDialogProps) {
  return (
    <DialogBase
      open={open}
      title={CREATING_WORKING_COPY_TITLE}
      hasCloseButton={false}
      maxWidth="xs"
      onCancel={() => {}}
      content={
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <SynapseSpinner />
          <Typography>{CREATING_WORKING_COPY_MESSAGE}</Typography>
        </Stack>
      }
    />
  )
}
