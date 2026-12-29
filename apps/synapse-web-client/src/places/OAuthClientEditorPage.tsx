import OAuthManagement from 'synapse-react-client/components/OAuthClientManagement/OAuthManagement'
import PlacePageLayout from 'synapse-react-client/components/layout/PlacePageLayout'

export default function OAuthClientEditorPage() {
  return (
    <PlacePageLayout header={{ title: 'OAuth Client Manager' }}>
      <OAuthManagement />
    </PlacePageLayout>
  )
}
