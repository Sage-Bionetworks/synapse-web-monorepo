import { reviewerDashboardRoutes } from '@/components/dataaccess/ReviewerDashboard'
import { GwtHostedRoutes } from '../GwtHostedRoutes'

/** What SWC renders as `SRC.SynapseComponents.ReviewerDashboard`: the feature's routes, at the path GWT shows them. */
export default function ReviewerDashboard(props: { routerBaseName?: string }) {
  return (
    <GwtHostedRoutes
      basePath={props.routerBaseName ?? '/DataAccessManagement:default'}
      routes={reviewerDashboardRoutes}
    />
  )
}
