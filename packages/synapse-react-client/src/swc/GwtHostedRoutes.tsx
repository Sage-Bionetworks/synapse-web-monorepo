import { createContext, useContext, useEffect, useMemo } from 'react'
import { RouteObject, useRoutes } from 'react-router'

/** Tells SWC's router which paths a mounted feature shows. Returns a function that unregisters it. */
export type RegisterFeatureMount = (basePath: string) => () => void

export const FeatureMountContext = createContext<RegisterFeatureMount | null>(
  null,
)

/**
 * Mounts a feature's routes where GWT shows the feature, at the path GWT chose for it (e.g. `/Synapse:syn123/metadata`),
 * and tells SWC's router that paths under it are the feature's, so GWT leaves navigation between them to the feature.
 *
 * GWT's place URLs can't be written as route patterns, so SWC's route table can't list these routes ahead of time.
 * Once GWT is gone, the app's routes include each feature's routes and this goes away.
 */
export function GwtHostedRoutes(props: {
  basePath: string
  routes: RouteObject[]
}) {
  const { routes } = props
  const basePath =
    props.basePath.length > 1
      ? props.basePath.replace(/\/+$/, '')
      : props.basePath
  const registerMount = useContext(FeatureMountContext)
  useEffect(() => registerMount?.(basePath), [registerMount, basePath])
  return useRoutes(
    useMemo(() => [{ path: basePath, children: routes }], [basePath, routes]),
  )
}
