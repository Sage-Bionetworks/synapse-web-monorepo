import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary'
import { logRouterError } from '@/utils/functions/clientLog'
import { PropsWithChildren, useMemo } from 'react'
import {
  createBrowserRouter,
  createMemoryRouter,
  RouteObject,
  RouterProvider,
} from 'react-router'
import { RouterProvider as DOMRouterProvider } from 'react-router/dom'

export type SynapseSearchPageRouterProps = PropsWithChildren<{
  routerBaseName?: string
  useMemoryRouter?: boolean
}>

export default function SynapseSearchPageRouter(
  props: SynapseSearchPageRouterProps,
) {
  const {
    children,
    routerBaseName = '/SearchV2:default',
    useMemoryRouter = false,
  } = props
  const routes: RouteObject[] = useMemo(
    () => [
      {
        path: '/',
        element: <>{children}</>,
        errorElement: <RouteErrorBoundary />,
      },
    ],
    [children, useMemoryRouter],
  )

  const router = useMemo(() => {
    if (useMemoryRouter) {
      return createMemoryRouter(routes, {
        basename: routerBaseName,
      })
    } else {
      return createBrowserRouter(routes, {
        basename: routerBaseName,
      })
    }
  }, [useMemoryRouter, routes, routerBaseName])

  if (useMemoryRouter) {
    return <RouterProvider router={router} onError={logRouterError} />
  }

  return <DOMRouterProvider router={router} onError={logRouterError} />
}
