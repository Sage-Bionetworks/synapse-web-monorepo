import { ContextType, useMemo } from 'react'
import {
  createPath,
  matchPath,
  Navigator,
  parsePath,
  RouteObject,
  Router,
  To,
  UNSAFE_DataRouterContext as DataRouterContext,
  UNSAFE_DataRouterStateContext as DataRouterStateContext,
  UNSAFE_LocationContext as LocationContext,
  UNSAFE_RouteContext as RouteContext,
  useLocation,
  useNavigate,
  useRoutes,
} from 'react-router'
import NotFoundPage from '../pages/NotFoundPage'

export type HostedRoutesProps = {
  /** Where the feature is mounted, e.g. `/CuratorDashboard:0` */
  basename: string
  /** The feature's routes, with paths written from its root (`/Submissions`) */
  routes: RouteObject[]
}

const NO_LOCATION = null as unknown as ContextType<typeof LocationContext>
const NO_ROUTE: ContextType<typeof RouteContext> = {
  outlet: null,
  matches: [],
  isDataRoute: false,
}

function getPathname(to: To) {
  return (typeof to === 'string' ? parsePath(to) : to).pathname
}

function FeatureRoutes({ routes }: { routes: RouteObject[] }) {
  return useRoutes(routes) ?? <NotFoundPage />
}

/**
 * Mounts the routes of a synapse-react-client feature with several pages at `basename`, as SynapseWebClient mounted
 * them, inside the app's router. The feature sees `basename` as its router's basename, so its absolute paths stay
 * inside it; its navigations are the app's, so the app asks about unsaved changes, and a new page of the feature
 * starts at the top while a change of only the search parameters, or a replace, keeps the scroll position. A path
 * under `basename` that matches none of its routes, or a URL outside `basename`, shows the not-found page.
 */
export default function HostedRoutes({ basename, routes }: HostedRoutesProps) {
  const location = useLocation()
  const navigate = useNavigate()

  const navigator = useMemo<Navigator>(
    () => ({
      createHref: to => (typeof to === 'string' ? to : createPath(to)),
      go: delta => void navigate(delta),
      push: (to, state: unknown, options) => {
        const staysOnPage =
          (getPathname(to) ?? location.pathname) === location.pathname
        void navigate(to, {
          ...options,
          state,
          preventScrollReset: options?.preventScrollReset ?? staysOnPage,
        })
      },
      replace: (to, state: unknown, options) =>
        void navigate(to, {
          ...options,
          state,
          replace: true,
          preventScrollReset: options?.preventScrollReset ?? true,
        }),
    }),
    [navigate, location.pathname],
  )

  if (!matchPath({ path: basename, end: false }, location.pathname)) {
    return <NotFoundPage />
  }

  // <Router> refuses to render inside another router, and inside the app's data router the feature's links and
  // navigations would ignore its basename. Hiding the app router's contexts makes the feature's router a root router
  // whose history is the app's.
  return (
    <DataRouterContext.Provider value={null}>
      <DataRouterStateContext.Provider value={null}>
        <LocationContext.Provider value={NO_LOCATION}>
          <RouteContext.Provider value={NO_ROUTE}>
            <Router
              basename={basename}
              location={location}
              navigator={navigator}
            >
              <FeatureRoutes routes={routes} />
            </Router>
          </RouteContext.Provider>
        </LocationContext.Provider>
      </DataRouterStateContext.Provider>
    </DataRouterContext.Provider>
  )
}
