import { RouteErrorPage } from '@/components/error/RouteErrorBoundary'
import { ComponentProps, createContext, useCallback, useContext } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import {
  Link,
  NavigateOptions,
  Outlet,
  RouteObject,
  useLocation,
  useNavigate,
  useResolvedPath,
} from 'react-router'

const FeatureBasePathContext = createContext('')

/**
 * The root of a feature's routes. Wherever a host app mounts the routes, it works out the path they are mounted at,
 * so paths inside the feature can be built from it, and it catches the feature's errors.
 */
function FeatureRoot() {
  // A pathless route resolves '.' to the path its parent matched: where the host mounted the feature.
  const { pathname } = useResolvedPath('.')
  const basePath = pathname.replace(/\/+$/, '')
  const location = useLocation()
  return (
    <FeatureBasePathContext.Provider value={basePath}>
      {/* Routes a host mounts inside another route's element ignore errorElement, so the feature catches its own. */}
      <ErrorBoundary
        resetKeys={[location.pathname]}
        FallbackComponent={RouteErrorPage}
      >
        <Outlet />
      </ErrorBoundary>
    </FeatureBasePathContext.Provider>
  )
}

/**
 * Wraps a feature's routes so they can be mounted at any path by the host app's router. Links inside the feature are
 * built with {@link useFeaturePath}, {@link useFeatureNavigate} or {@link FeatureLink}.
 */
export function featureRoutes(routes: RouteObject[]): RouteObject[] {
  return [{ element: <FeatureRoot />, children: routes }]
}

/** Turns a path inside the feature (e.g. `/Submissions`) into the path where the host app shows it. */
export function useFeaturePath() {
  const basePath = useContext(FeatureBasePathContext)
  return useCallback(
    // The feature's root is the base path itself, without a trailing slash.
    (path: string) =>
      path === '/' && basePath ? basePath : `${basePath}${path}`,
    [basePath],
  )
}

/** `navigate` for paths inside the feature (e.g. `/Submissions`). */
export function useFeatureNavigate() {
  const navigate = useNavigate()
  const toPath = useFeaturePath()
  return useCallback(
    (path: string, options?: NavigateOptions) =>
      navigate(toPath(path), options),
    [navigate, toPath],
  )
}

/** A router `Link` to a path inside the feature (e.g. `/Submissions`). */
export function FeatureLink(
  props: Omit<ComponentProps<typeof Link>, 'to'> & { to: string },
) {
  const toPath = useFeaturePath()
  return <Link {...props} to={toPath(props.to)} />
}
