import { getCurationTaskFlowRoutes } from '@/features/entity/metadata-task/create-task/curationTaskFlowRoutes'
import EditCurationTaskPage from '@/features/entity/metadata-task/create-task/EditCurationTaskPage'
import { getTaskRunRoutes } from '@/features/entity/metadata-task/runs/taskRunRoutes'
import { RouteObject } from 'react-router'
import { MetadataTasksPage } from './MetadataTasksPage'

/**
 * A project's Metadata Tasks routes: the task list, page-based create/edit flows for curation tasks, and each task's
 * runs. SWC mounts them at `/Synapse:syn123/metadata` (with the project's ID).
 */
export function getMetadataTasksRoutes(projectId: string): RouteObject[] {
  return [
    {
      index: true,
      element: <MetadataTasksPage projectId={projectId} />,
    },
    {
      path: 'create',
      children: getCurationTaskFlowRoutes({ projectId, exitPath: '/' }),
    },
    {
      path: 'edit/:taskId',
      element: <EditCurationTaskPage />,
    },
    ...getTaskRunRoutes(),
  ]
}
