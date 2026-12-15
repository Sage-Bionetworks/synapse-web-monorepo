import { Outlet, useNavigate } from 'react-router'
import { SynapseFooter } from 'synapse-react-client/components/SynapseFooter/SynapseFooter'
import { SynapseNavDrawer } from 'synapse-react-client/components/SynapseNavDrawer/SynapseNavDrawer'
import styles from './AppShell.module.scss'

/** Route handle of a layout that shows the Synapse navigation drawer; the document makes room for the drawer. */
export type ShellHandle = { showsNavDrawer: true }

export const handle: ShellHandle = { showsNavDrawer: true }

/** The frame around every page that shows the Synapse navigation drawer: the drawer, the page, and the footer. */
export default function AppShell() {
  const navigate = useNavigate()

  return (
    <div className={styles.shell}>
      <SynapseNavDrawer gotoPlace={href => void navigate(href)} />
      <main className={styles.page}>
        <Outlet />
      </main>
      <SynapseFooter
        portalVersion={__SYNAPSE_WEB_CLIENT_VERSION__}
        srcVersion={__SRC_VERSION__}
        gotoPlace={href => void navigate(href)}
        // The Synapse context reads the user's Experimental Features choices when the app loads
        onExperimentalFeaturesSaved={() => window.location.reload()}
      />
    </div>
  )
}
