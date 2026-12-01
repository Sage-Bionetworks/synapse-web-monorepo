import { FeatureMountContext } from './GwtHostedRoutes'
import {
  GlobalIsEditingContextProvider,
  IsEditingStore,
} from '@/utils/context/GlobalIsEditingContext'
import {
  NavigationGuardHost,
  NavigationGuardHostContext,
  UnsavedChangesBlocker,
} from '@/utils/navigation/UnsavedChangesBlocker'
import { EmptyFallbackComponent } from '@/components/error/ErrorBanner'
import { ReactNode, useSyncExternalStore } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  parsePath,
  RouteObject,
  RouterProvider,
} from 'react-router'

/*
 * SWC's one React root and one router. GWT widgets render into it through portals, so every React element in SWC
 * shares the router. GWT pages are its catch-all route; React features mount their own routes where GWT shows them.
 */

type PortalEntry = { container: Element; element: ReactNode }

const portals = new Map<number, PortalEntry>()
let portalsSnapshot: [number, PortalEntry][] = []
const portalListeners = new Set<() => void>()
let nextPortalId = 1

function setPortal(id: number, entry: PortalEntry | null) {
  if (entry) {
    portals.set(id, entry)
  } else {
    portals.delete(id)
  }
  portalsSnapshot = Array.from(portals.entries())
  portalListeners.forEach(listener => listener())
}

/** Same shape as a React root (`render`, `unmount`), so GWT's React widgets can use it in place of `createRoot`. */
export function createPortalRoot(container: Element) {
  const id = nextPortalId++
  return {
    render: (element: ReactNode) => setPortal(id, { container, element }),
    unmount: () => setPortal(id, null),
  }
}

function Portals() {
  const entries = useSyncExternalStore(
    listener => {
      portalListeners.add(listener)
      return () => portalListeners.delete(listener)
    },
    () => portalsSnapshot,
  )
  return entries.map(([id, { container, element }]) =>
    createPortal(
      // A widget that throws shows nothing until GWT renders it again, and does not take down the other widgets.
      <ErrorBoundary
        FallbackComponent={EmptyFallbackComponent}
        resetKeys={[element]}
      >
        {element}
      </ErrorBoundary>,
      container,
      String(id),
    ),
  )
}

function AppRoot(props: {
  isEditingStore: IsEditingStore
  host: NavigationGuardHost
}) {
  return (
    <GlobalIsEditingContextProvider {...props.isEditingStore}>
      <NavigationGuardHostContext.Provider value={props.host}>
        <FeatureMountContext.Provider value={registerFeatureMount}>
          <UnsavedChangesBlocker />
          <Portals />
        </FeatureMountContext.Provider>
      </NavigationGuardHostContext.Provider>
    </GlobalIsEditingContextProvider>
  )
}

const GWT_OWNER = 'gwt'

/** Base paths of the React features on screen, with how many times each is mounted. */
const featureMounts = new Map<string, number>()

function registerFeatureMount(basePath: string): () => void {
  featureMounts.set(basePath, (featureMounts.get(basePath) ?? 0) + 1)
  return () => {
    const count = (featureMounts.get(basePath) ?? 1) - 1
    if (count > 0) {
      featureMounts.set(basePath, count)
    } else {
      featureMounts.delete(basePath)
    }
  }
}

/** The mounted feature that shows a path, or GWT. */
function getOwner(pathname: string): string {
  let owner = GWT_OWNER
  for (const basePath of featureMounts.keys()) {
    const isWithin =
      pathname === basePath || pathname.startsWith(`${basePath}/`)
    if (isWithin && (owner === GWT_OWNER || basePath.length > owner.length)) {
      owner = basePath
    }
  }
  return owner
}

export type SWCHistoryListener = (path: string, isNewOwner: boolean) => void

export type SWCHistory = {
  getPath: () => string
  /** For GWT, which has already asked about unsaved changes (mayStop) before it navigates. */
  push: (path: string) => void
  replace: (path: string) => void
  /**
   * Called when the URL changes. `isNewOwner` is false when the URL stays within the same React feature, whose router
   * shows it; GWT then must not change its place.
   */
  listen: (listener: SWCHistoryListener) => void
}

export type SWCAppOptions = {
  /** SWC's editing state, the same store SWC gives each component's context */
  isEditingStore: IsEditingStore
  /** Asks the user whether to discard unsaved changes, as GWT asks before it leaves a page */
  confirmDiscard: () => boolean
}

export function startSWCApp(
  container: Element,
  options: SWCAppOptions,
): SWCHistory {
  const { isEditingStore, confirmDiscard } = options
  let isBypassed = false
  // GWT already knows about the URLs it navigates to, so listeners are not told about them.
  let gwtNavigationPath: string | null = null
  const host: NavigationGuardHost = {
    confirmDiscard,
    isBypassed: () => isBypassed,
  }

  const routes: RouteObject[] = [
    {
      path: '/',
      element: <AppRoot isEditingStore={isEditingStore} host={host} />,
      // Features mount their routes where GWT shows them (GwtHostedRoutes), so the app's routes match any path.
      children: [{ path: '*', element: null }],
    },
  ]
  const router = createBrowserRouter(routes)
  createRoot(container).render(<RouterProvider router={router} />)

  const navigateBypassingBlocker = (path: string, replace: boolean) => {
    // The blocker is evaluated synchronously when navigate() starts.
    isBypassed = true
    // Compared with the router's location, which holds the path percent-encoded.
    const { pathname } = router.encodeLocation(parsePath(path))
    // Listeners only hear about pathname changes, so a fragment-only change must not leave this set.
    gwtNavigationPath =
      pathname && pathname !== router.state.location.pathname ? pathname : null
    try {
      void router.navigate(path, { replace })
    } finally {
      isBypassed = false
    }
  }

  return {
    getPath: () => router.state.location.pathname,
    push: path => navigateBypassingBlocker(path, false),
    replace: path => navigateBypassingBlocker(path, true),
    listen: listener => {
      let { pathname } = router.state.location
      router.subscribe(state => {
        const next = state.location.pathname
        if (next === pathname) {
          return
        }
        const previousOwner = getOwner(pathname)
        const nextOwner = getOwner(next)
        pathname = next
        if (next === gwtNavigationPath) {
          gwtNavigationPath = null
          return
        }
        listener(next, nextOwner === GWT_OWNER || nextOwner !== previousOwner)
      })
    },
  }
}

export const SWCApp = { startSWCApp, createPortalRoot }
