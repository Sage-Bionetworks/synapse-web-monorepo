import EditCurationTaskPage from '@/features/entity/metadata-task/create-task/EditCurationTaskPage'
import { getTaskRunRoutes } from '@/features/entity/metadata-task/runs/taskRunRoutes'
import SWCPageLayout from '@/components/layout/SWCPageLayout'
import { Outlet, RouteObject } from 'react-router'
import CuratorDashboardContent from './CuratorDashboard'

/** The Curator Dashboard's routes. SWC mounts them at `/CuratorDashboard:0`. */
export const curatorDashboardRoutes: RouteObject[] = [
  {
    element: (
      <SWCPageLayout header={{ title: 'Curator Dashboard' }}>
        <div className="pageContent" style={{ marginTop: '2rem' }}>
          <Outlet />
        </div>
      </SWCPageLayout>
    ),
    children: [
      { index: true, element: <CuratorDashboardContent /> },
      { path: 'edit/:taskId', element: <EditCurationTaskPage /> },
      ...getTaskRunRoutes(),
    ],
  },
]
