import SWCHeader from 'synapse-react-client/components/layout/SWCHeader'
import OrientationBanner from 'synapse-react-client/components/OrientationBanner/OrientationBanner'
import SubscriptionPage from 'synapse-react-client/components/SubscriptionPage/SubscriptionPage'
import styles from './PlacePageLayout.module.scss'

export default function FollowingPage() {
  return (
    <>
      <SWCHeader
        title="Following"
        description="These are discussion threads and forums that you are subscribed to. You will receive an email when someone responds or creates a thread."
      />
      <OrientationBanner
        name="Following"
        title="All The Discussions You're Following"
        text="When you click the “follow” button on any forum or thread in Synapse, a link to that discussion will show up here. From here, it's easy to return to discussions you care about, or stop following the ones you don't."
      />
      <div className={styles.contentAfterBanner}>
        <SubscriptionPage />
      </div>
    </>
  )
}
