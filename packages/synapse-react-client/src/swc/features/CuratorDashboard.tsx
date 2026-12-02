import { curatorDashboardRoutes } from '@/features/curator/dashboard/curatorDashboardRoutes'
import { GwtHostedRoutes } from '../GwtHostedRoutes'

/** What SWC renders as `SRC.SynapseComponents.CuratorDashboard`: the feature's routes, at the path GWT shows them. */
export default function CuratorDashboard(props: { routerBaseName?: string }) {
  return (
    <GwtHostedRoutes
      basePath={props.routerBaseName ?? '/CuratorDashboard:0'}
      routes={curatorDashboardRoutes}
    />
  )
}
