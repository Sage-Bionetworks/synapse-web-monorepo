import OAuthManagement from 'synapse-react-client/components/OAuthClientManagement/OAuthManagement'
import PlacePageLayout from './PlacePageLayout'

export default function OAuthClientEditorPage() {
  return (
    <PlacePageLayout header={{ title: 'OAuth Client Manager' }}>
      <OAuthManagement />
    </PlacePageLayout>
  )
}
