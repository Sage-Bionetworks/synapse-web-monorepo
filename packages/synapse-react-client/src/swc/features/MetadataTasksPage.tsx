import { getMetadataTasksRoutes } from '@/features/entity/metadata-task/components/metadataTasksRoutes'
import { useMemo } from 'react'
import { GwtHostedRoutes } from '../GwtHostedRoutes'

/** What SWC renders as `SRC.SynapseComponents.MetadataTasksPage`: a project's task routes, at the path GWT shows them. */
export default function MetadataTasksPage(props: {
  projectId: string
  routerBaseName?: string
}) {
  const { projectId } = props
  const routes = useMemo(() => getMetadataTasksRoutes(projectId), [projectId])
  return (
    <GwtHostedRoutes
      basePath={props.routerBaseName ?? `/Synapse:${projectId}/metadata`}
      routes={routes}
    />
  )
}
