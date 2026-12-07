import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useMemo, useRef } from 'react'
import { createBrowserRouter, Outlet, RouteObject } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { logRouterError } from 'synapse-react-client/utils/functions/clientLog'
import { RouteErrorBoundary } from 'synapse-react-client/components/error/RouteErrorBoundary'
import { ThemeProvider } from 'synapse-react-client/theme/ThemeProvider'
import { DocumentMetadataProvider } from 'synapse-react-client/utils/context/DocumentMetadataContext'
import { defaultQueryClientConfig } from 'synapse-react-client/utils/context/FullContextProvider'
import { PortalContextProvider } from './components/PortalContext'
import { PortalProps } from './components/PortalProps'
import { PortalScrollRestoration } from './components/PortalScrollRestoration'
import { useReloadOnPreloadError } from './utils/reloadOnPreloadError'

/**
 * Adds an errorElement to top-level routes that don't already have one
 */
function addErrorBoundaryToRoutes(
  routes: RouteObject[],
  logoIcon?: string,
): RouteObject[] {
  return routes.map(route => ({
    ...route,
    errorElement: route.errorElement ?? <RouteErrorBoundary icon={logoIcon} />,
  }))
}

function Portal(props: PortalProps) {
  const { palette, ...context } = props
  useReloadOnPreloadError()
  // Per-app QueryClient instance (stable via useRef).
  // Prevents cross-render cache leakage during SSR and avoids stale HMR state.
  const queryClientRef = useRef<QueryClient | null>(null)
  if (!queryClientRef.current) {
    queryClientRef.current = new QueryClient(defaultQueryClientConfig)
  }
  const queryClient = queryClientRef.current
  const routesWithErrorBoundary = useMemo(
    () =>
      addErrorBoundaryToRoutes(
        props.routeConfig,
        context.logoHeaderConfig?.icon,
      ),
    [props.routeConfig, context.logoHeaderConfig?.icon],
  )
  const router = useMemo(
    () =>
      createBrowserRouter([
        {
          element: (
            <>
              <PortalScrollRestoration />
              <Outlet />
            </>
          ),
          errorElement: (
            <RouteErrorBoundary icon={context.logoHeaderConfig?.icon} />
          ),
          children: routesWithErrorBoundary,
        },
      ]),
    [routesWithErrorBoundary, context.logoHeaderConfig?.icon],
  )
  const defaultTitle = props.portalName || undefined

  return (
    <PortalContextProvider value={context}>
      <ThemeProvider theme={{ palette }} injectFirst>
        <QueryClientProvider client={queryClient}>
          <DocumentMetadataProvider defaultTitle={defaultTitle}>
            <RouterProvider router={router} onError={logRouterError} />
          </DocumentMetadataProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </PortalContextProvider>
  )
}

export default Portal
