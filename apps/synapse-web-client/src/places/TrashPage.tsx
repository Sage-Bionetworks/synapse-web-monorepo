import OrientationBanner from 'synapse-react-client/components/OrientationBanner/OrientationBanner'
import TrashCanList from 'synapse-react-client/components/trash/TrashCanList'
import PlacePageLayout from 'synapse-react-client/components/layout/PlacePageLayout'

export default function TrashPage() {
  return (
    <PlacePageLayout
      header={{ title: 'Trash Can' }}
      banner={
        <OrientationBanner
          name="TrashCan"
          title="Getting Started With Trash Can"
          text="The trash can stores recently deleted items. Click 'Restore' to recover deleted items from the trash can. Items remain in the trash can for 30 days before automatic purging."
        />
      }
    >
      <TrashCanList />
    </PlacePageLayout>
  )
}
