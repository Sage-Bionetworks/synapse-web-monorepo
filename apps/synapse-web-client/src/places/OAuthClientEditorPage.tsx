import SWCHeader from 'synapse-react-client/components/layout/SWCHeader'
import OAuthManagement from 'synapse-react-client/components/OAuthClientManagement/OAuthManagement'
import styles from './PlacePageLayout.module.scss'

export default function OAuthClientEditorPage() {
  return (
    <>
      <SWCHeader title="OAuth Client Manager" />
      <div className={styles.content}>
        <OAuthManagement />
      </div>
    </>
  )
}
