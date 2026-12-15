import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { useGlobalIsEditingContext } from 'synapse-react-client/utils/context/GlobalIsEditingContext'

export const NAVIGATE_AWAY_CONFIRMATION =
  'Any unsaved changes may be lost. Are you sure that you would like to navigate away from this editor?'

/**
 * While a page reports unsaved changes (`useGlobalIsEditingContext().setIsEditing`), asks before the user leaves it:
 * a confirmation before navigating within the app, and the browser's own prompt before leaving or reloading the site.
 */
export function useUnsavedChangesPrompt() {
  const { isEditing } = useGlobalIsEditingContext()
  const blocker = useBlocker(isEditing)

  // The blocker reports a blocked navigation through its state, so the answer is collected when the state changes
  useEffect(() => {
    if (blocker.state !== 'blocked') {
      return
    }
    if (window.confirm(NAVIGATE_AWAY_CONFIRMATION)) {
      blocker.proceed()
    } else {
      blocker.reset()
    }
  }, [blocker])

  useEffect(() => {
    if (!isEditing) {
      return
    }
    const promptBeforeUnload = (event: BeforeUnloadEvent) =>
      event.preventDefault()
    window.addEventListener('beforeunload', promptBeforeUnload)
    return () => window.removeEventListener('beforeunload', promptBeforeUnload)
  }, [isEditing])
}
