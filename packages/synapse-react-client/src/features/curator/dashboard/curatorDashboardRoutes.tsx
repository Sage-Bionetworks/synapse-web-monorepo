import EditCurationTaskPage from '@/features/entity/metadata-task/create-task/EditCurationTaskPage'
import SWCPageLayout from '@/components/layout/SWCPageLayout'
import { featureRoutes } from '@/utils/navigation/FeatureRoutes'
import { Outlet, RouteObject, ScrollRestoration } from 'react-router'
import CuratorDashboardContent from './CuratorDashboard'

/** The Curator Dashboard's routes. SWC mounts them at `/CuratorDashboard:0`. */
export const curatorDashboardRoutes: RouteObject[] = featureRoutes([
  {
    element: (
      <SWCPageLayout header={{ title: 'Curator Dashboard' }}>
        <div className="pageContent" style={{ marginTop: '2rem' }}>
          <Outlet />
        </div>
        <ScrollRestoration getKey={location => location.pathname} />
      </SWCPageLayout>
    ),
    children: [
      { index: true, element: <CuratorDashboardContent /> },
      { path: 'edit/:taskId', element: <EditCurationTaskPage /> },
    ],
  },
])
