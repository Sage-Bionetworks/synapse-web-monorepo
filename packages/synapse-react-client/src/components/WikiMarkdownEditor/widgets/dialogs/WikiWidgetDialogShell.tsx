import { DialogBaseTitle } from '@/components/DialogBase'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogProps,
} from '@mui/material'
import { ReactNode, useState } from 'react'

export type WikiWidgetDialogShellProps = {
  open: boolean
  /** The widget's label */
  title: string
  onCancel: () => void
  maxWidth?: DialogProps['maxWidth']
  /** Usually a {@link WikiWidgetDialogForm}. It is unmounted while the dialog is closed, so its state resets on every open. */
  children: ReactNode
}

/** The modal every wiki widget dialog uses. */
export function WikiWidgetDialogShell(
  props: WikiWidgetDialogShellProps,
): ReactNode {
  const { open, title, onCancel, maxWidth = 'md', children } = props
  return (
    <Dialog open={open} onClose={onCancel} fullWidth maxWidth={maxWidth}>
      <DialogBaseTitle title={title} onCancel={onCancel} />
      {children}
    </Dialog>
  )
}

export type WikiWidgetDialogFormProps = {
  children: ReactNode
  onCancel: () => void
  /**
   * Validates the fields and, when they are valid, applies the widget. Returns the message to show when
   * they are not; the dialog then stays open.
   */
  onSave: () => string | undefined
}

/** A widget dialog's fields, its validation error, and its Cancel and Save buttons. */
export function WikiWidgetDialogForm(
  props: WikiWidgetDialogFormProps,
): ReactNode {
  const { children, onCancel, onSave } = props
  const [error, setError] = useState<string>()
  return (
    <>
      <DialogContent>
        {children}
        {error && (
          <Alert severity="error" sx={{ mt: 2, whiteSpace: 'pre-wrap' }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => setError(onSave())}>
          Save
        </Button>
      </DialogActions>
    </>
  )
}
