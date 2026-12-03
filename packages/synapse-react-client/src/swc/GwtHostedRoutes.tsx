import { useMemo } from 'react'
import { RouteObject, useRoutes } from 'react-router'
import { GwtRouter } from './GwtRouter'

function Routes(props: { basePath: string; routes: RouteObject[] }) {
  const { basePath, routes } = props
  return useRoutes(
    useMemo(() => [{ path: basePath, children: routes }], [basePath, routes]),
  )
}

/**
 * Mounts a feature's routes where GWT shows the feature, at the path GWT chose for it (e.g. `/Synapse:syn123/metadata`),
 * in a router whose history is GWT's.
 */
export function GwtHostedRoutes(props: {
  basePath: string
  routes: RouteObject[]
}) {
  const basePath =
    props.basePath.length > 1
      ? props.basePath.replace(/\/+$/, '')
      : props.basePath
  return (
    <GwtRouter>
      <Routes basePath={basePath} routes={props.routes} />
    </GwtRouter>
  )
}
