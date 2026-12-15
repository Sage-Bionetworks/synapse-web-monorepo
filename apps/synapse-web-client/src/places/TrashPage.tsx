import SWCHeader from 'synapse-react-client/components/layout/SWCHeader'
import OrientationBanner from 'synapse-react-client/components/OrientationBanner/OrientationBanner'
import TrashCanList from 'synapse-react-client/components/trash/TrashCanList'
import styles from './PlacePageLayout.module.scss'

export default function TrashPage() {
  return (
    <>
      <SWCHeader title="Trash Can" />
      <OrientationBanner
        name="TrashCan"
        title="Getting Started With Trash Can"
        text="The trash can stores recently deleted items. Click 'Restore' to recover deleted items from the trash can. Items remain in the trash can for 30 days before automatic purging."
      />
      <div className={styles.content}>
        <TrashCanList />
      </div>
    </>
  )
}
