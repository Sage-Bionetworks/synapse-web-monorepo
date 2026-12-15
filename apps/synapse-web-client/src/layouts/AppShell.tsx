import { Outlet, useNavigate } from 'react-router'
import { SynapseFooter } from 'synapse-react-client/components/SynapseFooter/SynapseFooter'
import { SynapseNavDrawer } from 'synapse-react-client/components/SynapseNavDrawer/SynapseNavDrawer'
import styles from './AppShell.module.scss'
import { ShellHandle, useShowsNavDrawer } from './useShowsNavDrawer'

export const handle: ShellHandle = { showsNavDrawer: true }

/** The frame around every page: the Synapse navigation drawer (unless the page hides it), the page, and the footer. */
export default function AppShell() {
  const navigate = useNavigate()
  const showsNavDrawer = useShowsNavDrawer()

  return (
    <div className={styles.shell}>
      {showsNavDrawer && (
        <SynapseNavDrawer gotoPlace={href => void navigate(href)} />
      )}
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
