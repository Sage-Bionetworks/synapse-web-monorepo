import SubscriptionSettingsPage from 'synapse-react-client/components/SubscriptionPage/SubscriptionSettingsPage'
import { parseSubscriptionPlaceToken } from 'synapse-react-client/utils/places/SubscriptionPlaceToken'
import type { PlaceViewProps } from '../placeRoutes'

/** The notification settings of a topic at a `Subscription:` place, where notification emails link */
export default function SubscriptionPlacePage({ token }: PlaceViewProps) {
  return (
    <SubscriptionSettingsPage
      key={token}
      place={parseSubscriptionPlaceToken(token)}
    />
  )
}
