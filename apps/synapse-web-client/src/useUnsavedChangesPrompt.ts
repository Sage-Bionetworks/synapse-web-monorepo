import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import {
  type IsEditingStore,
  NAVIGATE_AWAY_CONFIRMATION_MESSAGE,
} from 'synapse-react-client/utils/context/GlobalIsEditingContext'

/**
 * While a page reports unsaved changes (`useGlobalIsEditingContext().setIsEditing`), asks before the user leaves it:
 * a confirmation before navigating within the app, and the browser's own prompt before leaving or reloading the site.
 *
 * @param isEditingStore the store behind the app's `GlobalIsEditingContextProvider`
 */
export function useUnsavedChangesPrompt(isEditingStore: IsEditingStore) {
  // The store is read when a navigation starts, not when this hook last rendered: a page that saves clears its
  // unsaved changes and navigates in the same event
  const blocker = useBlocker(isEditingStore.getSnapshot)

  // The blocker reports a blocked navigation through its state, so the answer is collected when the state changes
  useEffect(() => {
    if (blocker.state !== 'blocked') {
      return
    }
    if (window.confirm(NAVIGATE_AWAY_CONFIRMATION_MESSAGE)) {
      blocker.proceed()
    } else {
      blocker.reset()
    }
  }, [blocker])

  useEffect(() => {
    const promptBeforeUnload = (event: BeforeUnloadEvent) => {
      if (isEditingStore.getSnapshot()) {
        event.preventDefault()
      }
    }
    window.addEventListener('beforeunload', promptBeforeUnload)
    return () => window.removeEventListener('beforeunload', promptBeforeUnload)
  }, [isEditingStore])
}
