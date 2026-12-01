import { useIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import { createContext, useContext, useEffect } from 'react'
// oxlint-disable-next-line no-restricted-imports -- this is the app's one blocker
import { useBlocker } from 'react-router'

export const DISCARD_CHANGES_MESSAGE =
  'You have unsaved changes. If you leave now, they will be lost.'

/** What the app that owns the router adds to guarding unsaved changes. */
export type NavigationGuardHost = {
  /** Asks the user whether to discard unsaved changes. */
  confirmDiscard: () => boolean
  /** True while the app itself is navigating after it already asked (e.g. GWT's mayStop). */
  isBypassed: () => boolean
}

export const NavigationGuardHostContext =
  createContext<NavigationGuardHost | null>(null)

function confirmDiscardInBrowser() {
  return window.confirm(DISCARD_CHANGES_MESSAGE)
}

/**
 * The router's one blocker: asks before leaving a page while the global editing state says there are unsaved changes.
 * react-router consults only the last blocker registered, so features must not call `useBlocker` themselves; they
 * report unsaved changes with `useGlobalIsEditingContext().setIsEditing` instead.
 */
export function UnsavedChangesBlocker() {
  const store = useIsEditingStore()
  const host = useContext(NavigationGuardHostContext)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    // Read now, not as of the last render: an exit that keeps the changes clears this just before it navigates.
    const hasUnsavedChanges = store?.getSnapshot() === true
    const isLeavingPage = currentLocation.pathname !== nextLocation.pathname
    return hasUnsavedChanges && isLeavingPage && !host?.isBypassed()
  })
  useEffect(() => {
    if (blocker.state !== 'blocked' || store == null) {
      return
    }
    const confirmDiscard = host?.confirmDiscard ?? confirmDiscardInBrowser
    if (confirmDiscard()) {
      store.setIsEditing(false)
      blocker.proceed()
    } else {
      blocker.reset()
    }
  }, [blocker, host, store])
  return null
}
