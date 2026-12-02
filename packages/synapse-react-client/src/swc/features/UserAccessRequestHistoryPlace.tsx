import { userAccessRequestHistoryRoutes } from '@/components/dataaccess/UserAccessRequestHistory/UserAccessRequestHistoryPlace'
import { GwtHostedRoutes } from '../GwtHostedRoutes'

/** What SWC renders as `SRC.SynapseComponents.UserAccessRequestHistoryPlace`: the feature's routes, at the path GWT shows them. */
export default function UserAccessRequestHistoryPlace(props: {
  routerBaseName?: string
}) {
  return (
    <GwtHostedRoutes
      basePath={props.routerBaseName ?? '/RequestHistory:default'}
      routes={userAccessRequestHistoryRoutes}
    />
  )
}
