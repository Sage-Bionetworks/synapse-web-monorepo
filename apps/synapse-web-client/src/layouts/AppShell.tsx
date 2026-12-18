import { Outlet, useLocation, useNavigate } from 'react-router'
import { SynapseFooter } from 'synapse-react-client/components/SynapseFooter/SynapseFooter'
import { SynapseNavDrawer } from 'synapse-react-client/components/SynapseNavDrawer/SynapseNavDrawer'
import { findPlaceView } from '../placeRoutes'
import styles from './AppShell.module.scss'
import { ShellHandle, useShowsNavDrawer } from './useShowsNavDrawer'

export const handle: ShellHandle = { showsNavDrawer: true }

/** The frame around every page: the Synapse navigation drawer and the footer (unless the page hides them), and the page. */
export default function AppShell() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const showsNavDrawer = useShowsNavDrawer()
  const showsFooter = !findPlaceView(pathname)?.view.hidesFooter

  return (
    <div className={styles.shell}>
      {showsNavDrawer && (
        <SynapseNavDrawer gotoPlace={href => void navigate(href)} />
      )}
      <main className={styles.page}>
        <Outlet />
      </main>
      {showsFooter && (
        <SynapseFooter
          portalVersion={__SYNAPSE_WEB_CLIENT_VERSION__}
          srcVersion={__SRC_VERSION__}
          gotoPlace={href => void navigate(href)}
          // The Synapse context reads the user's Experimental Features choices when the app loads
          onExperimentalFeaturesSaved={() => window.location.reload()}
        />
      )}
    </div>
  )
}
