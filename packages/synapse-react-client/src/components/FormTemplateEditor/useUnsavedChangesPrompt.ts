/*
 * Guards an editor's unsaved changes against being lost by leaving it. The editor's own exits (e.g. Cancel) ask in a
 * dialog. Any other navigation is asked about by the host app (SWC: GWT's `mayStop`), which reads the global editing
 * state this hook sets.
 */
import { useGlobalIsEditingContext } from '@/utils/context/GlobalIsEditingContext'
import { useCallback, useEffect, useState } from 'react'

export const DISCARD_CHANGES_TITLE = 'Discard unsaved changes?'
export const DISCARD_CHANGES_MESSAGE =
  'You have unsaved changes. If you leave now, they will be lost.'
export const DISCARD_CHANGES_CONFIRM_TEXT = 'Discard changes'
export const KEEP_EDITING_TEXT = 'Keep editing'

export type UnsavedChangesPrompt = {
  /** Runs `exit` right away when clean; otherwise asks first and runs it only if the user discards. */
  confirmExit: (exit: () => void) => void
  /** Runs `exit` without asking, for exits that keep the changes (e.g. after a successful save). */
  exitWithoutPrompt: (exit: () => void) => void
  /** Props for the confirmation dialog the caller renders. */
  dialogProps: {
    open: boolean
    onConfirm: () => void
    onCancel: () => void
  }
}

export function useUnsavedChangesPrompt(
  isDirty: boolean,
): UnsavedChangesPrompt {
  const [pendingExit, setPendingExit] = useState<(() => void) | null>(null)

  const { setIsEditing } = useGlobalIsEditingContext()
  useEffect(() => {
    setIsEditing(isDirty)
    return () => setIsEditing(false)
  }, [isDirty, setIsEditing])

  const exitWithoutPrompt = useCallback(
    (exit: () => void) => {
      // The host reads the editing state when the navigation starts, so clear it first.
      setIsEditing(false)
      exit()
    },
    [setIsEditing],
  )

  const confirmExit = (exit: () => void) => {
    if (isDirty) {
      setPendingExit(() => exit)
    } else {
      exit()
    }
  }

  const onConfirm = () => {
    if (pendingExit) {
      setPendingExit(null)
      exitWithoutPrompt(pendingExit)
    }
  }

  const onCancel = () => {
    setPendingExit(null)
  }

  return {
    confirmExit,
    exitWithoutPrompt,
    dialogProps: {
      open: pendingExit !== null,
      onConfirm,
      onCancel,
    },
  }
}
