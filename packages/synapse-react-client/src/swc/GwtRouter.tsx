import ErrorPage, { SynapseErrorType } from '@/components/error/ErrorPage'
import { RouteErrorPage } from '@/components/error/RouteErrorBoundary'
import { logRouterError } from '@/utils/functions/clientLog'
import { ReactNode, useEffect, useMemo, useSyncExternalStore } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import {
  createPath,
  Navigator,
  parsePath,
  RouteObject,
  Router,
  To,
  useRoutes,
} from 'react-router'

declare global {
  interface Window {
    /** Set by SWC (GlobalApplicationStateViewImpl.exportReactNavigator). */
    SWC?: { navigate?: (path: string, replace: boolean) => void }
  }
}

/**
 * Fired on `window` after the URL is pushed or replaced, which fires no `popstate`: by SWC's Html5Historian for every
 * URL GWT writes (including GWT's own place changes, e.g. a link click GWT handles), and here outside SWC.
 */
export const LOCATION_CHANGE_EVENT = 'swc:locationchange'

export type LocationChangeEventDetail = { replace: boolean }

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener)
  window.addEventListener(LOCATION_CHANGE_EVENT, listener)
  return () => {
    window.removeEventListener('popstate', listener)
    window.removeEventListener(LOCATION_CHANGE_EVENT, listener)
  }
}

function getCurrentPath() {
  const { pathname, search, hash } = window.location
  return `${pathname}${search}${hash}`
}

function navigate(to: To, replace: boolean) {
  const path = typeof to === 'string' ? to : createPath(to)
  if (window.SWC?.navigate) {
    // A push is a GWT place change, so GWT asks about unsaved changes before it writes the URL.
    window.SWC.navigate(path, replace)
    return
  }
  if (replace) {
    window.history.replaceState(null, '', path)
  } else {
    window.history.pushState(null, '', path)
  }
  window.dispatchEvent(
    new CustomEvent<LocationChangeEventDetail>(LOCATION_CHANGE_EVENT, {
      detail: { replace },
    }),
  )
}

const gwtNavigator: Navigator = {
  createHref: to => (typeof to === 'string' ? to : createPath(to)),
  go: delta => window.history.go(delta),
  push: to => navigate(to, false),
  replace: to => navigate(to, true),
}

/**
 * The router for one component SWC renders that uses react-router, e.g. a single page that reads and writes its own
 * search params (`useSearchParams`, `useNavigate`, `<Link>`). Paths are full URLs (`/Grid:default?sessionId=abc`).
 * For a feature with several pages, use {@link GwtHostedRoutes}, which mounts its routes in this router.
 *
 * Its history is GWT's: it shows the browser's current URL, and its navigations are GWT place changes, so GWT asks
 * about unsaved changes (`mayStop`) and owns Back/Forward; this router has no blocker. An error thrown while rendering
 * shows {@link RouteErrorPage} and is logged, until the URL's path changes.
 *
 * Mount one per React root, where SWC renders the component, never inside another router. It is a declarative
 * router: data-router APIs (`useBlocker`, `ScrollRestoration`, `useMatches`, loaders, `errorElement`) don't work in it.
 */
export function GwtRouter(props: { basename?: string; children: ReactNode }) {
  const path = useSyncExternalStore(subscribe, getCurrentPath)
  const location = useMemo(() => parsePath(path), [path])
  return (
    <Router
      basename={props.basename}
      location={location}
      navigator={gwtNavigator}
    >
      <ErrorBoundary
        resetKeys={[location.pathname]}
        FallbackComponent={RouteErrorPage}
        onError={logRouterError}
      >
        {props.children}
      </ErrorBoundary>
    </Router>
  )
}

function HostedRoutes(props: { basePath: string; routes: RouteObject[] }) {
  const { basePath, routes } = props
  const element = useRoutes(routes)
  useScrollToTopOnNewPage(basePath)
  return (
    element ?? (
      <ErrorPage
        type={SynapseErrorType.NOT_FOUND}
        gotoPlace={path => navigate(path, false)}
      />
    )
  )
}

function useScrollToTopOnNewPage(basePath: string) {
  useEffect(() => {
    // A new page of the feature starts at the top. A push that changes only the search params or hash (e.g. opening a
    // task's result) stays on the same page, so it keeps the scroll position. On Back/Forward the browser restores it.
    let pathname = window.location.pathname
    function onLocationChange(event: Event) {
      const previousPathname = pathname
      pathname = window.location.pathname
      const isPush =
        event.type === LOCATION_CHANGE_EVENT &&
        !(event as CustomEvent<LocationChangeEventDetail>).detail.replace
      if (
        isPush &&
        pathname !== previousPathname &&
        pathname.startsWith(basePath)
      ) {
        window.scrollTo(0, 0)
      }
    }
    window.addEventListener(LOCATION_CHANGE_EVENT, onLocationChange)
    window.addEventListener('popstate', onLocationChange)
    return () => {
      window.removeEventListener(LOCATION_CHANGE_EVENT, onLocationChange)
      window.removeEventListener('popstate', onLocationChange)
    }
  }, [basePath])
}

/**
 * Mounts the routes of a feature with several pages (a `RouteObject[]` it exports) where GWT shows the feature, at the
 * path GWT chose for it (e.g. `/Synapse:syn123/metadata`), in a {@link GwtRouter}. The path is the router's
 * `basename`, so paths inside the feature are written from its root (`/Submissions`). A push to another page of the
 * feature scrolls to the top; a path that matches none of its routes shows the "not found" {@link ErrorPage}. For a single page with no routes, use {@link GwtRouter} directly.
 */
export function GwtHostedRoutes(props: {
  basePath: string
  routes: RouteObject[]
}) {
  // react-router's basename must not end with a slash; GWT builds some with one (e.g. `/Synapse:syn123/metadata/`).
  const basePath = props.basePath.replace(/\/+$/, '')
  return (
    <GwtRouter basename={basePath}>
      <HostedRoutes basePath={basePath} routes={props.routes} />
    </GwtRouter>
  )
}
