import { ReactNode, useMemo, useSyncExternalStore } from 'react'
import { createPath, Navigator, parsePath, Router, To } from 'react-router'

declare global {
  interface Window {
    /** Set by SWC (GlobalApplicationStateViewImpl.exportReactNavigator). */
    SWC?: { navigate?: (path: string, replace: boolean) => void }
  }
}

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

function getCurrentPath() {
  const { pathname, search, hash } = window.location
  return `${pathname}${search}${hash}`
}

function navigate(to: To, replace: boolean) {
  const path = typeof to === 'string' ? to : createPath(to)
  const pathBefore = getCurrentPath()
  if (window.SWC?.navigate) {
    // A push is a GWT place change, so GWT asks about unsaved changes before it updates the URL.
    window.SWC.navigate(path, replace)
  } else if (replace) {
    window.history.replaceState(null, '', path)
  } else {
    window.history.pushState(null, '', path)
  }
  if (!replace && getCurrentPath() !== pathBefore) {
    // A new page starts at the top. On Back/Forward the browser restores the scroll position.
    window.scrollTo(0, 0)
  }
  listeners.forEach(listener => listener())
}

const gwtNavigator: Navigator = {
  createHref: to => (typeof to === 'string' ? to : createPath(to)),
  go: delta => window.history.go(delta),
  push: to => navigate(to, false),
  replace: to => navigate(to, true),
}

/**
 * A router whose history is GWT's: it shows the browser's current URL, and its navigations go through GWT's place
 * changes. GWT owns Back/Forward and asks about unsaved changes (`mayStop`), so this router has no blocker.
 */
export function GwtRouter(props: { children: ReactNode }) {
  const path = useSyncExternalStore(subscribe, getCurrentPath)
  const location = useMemo(() => parsePath(path), [path])
  return (
    <Router location={location} navigator={gwtNavigator}>
      {props.children}
    </Router>
  )
}
