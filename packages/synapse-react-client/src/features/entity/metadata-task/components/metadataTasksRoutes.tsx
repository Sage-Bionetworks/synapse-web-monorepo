import { getCurationTaskFlowRoutes } from '@/features/entity/metadata-task/create-task/curationTaskFlowRoutes'
import EditCurationTaskPage from '@/features/entity/metadata-task/create-task/EditCurationTaskPage'
import { featureRoutes } from '@/utils/navigation/FeatureRoutes'
import { Outlet, RouteObject, ScrollRestoration } from 'react-router'
import { MetadataTasksPageInternal } from './MetadataTasksPage'

/**
 * A project's Metadata Tasks routes: the task list, and page-based create/edit flows for curation tasks. SWC mounts
 * them at `/Synapse:syn123/metadata` (with the project's ID).
 */
export function getMetadataTasksRoutes(projectId: string): RouteObject[] {
  return featureRoutes([
    {
      element: (
        <>
          <Outlet />
          <ScrollRestoration getKey={location => location.pathname} />
        </>
      ),
      children: [
        {
          index: true,
          element: <MetadataTasksPageInternal projectId={projectId} />,
        },
        {
          path: 'create',
          children: getCurationTaskFlowRoutes({ projectId, exitPath: '/' }),
        },
        {
          path: 'edit/:taskId',
          element: <EditCurationTaskPage />,
        },
      ],
    },
  ])
}
