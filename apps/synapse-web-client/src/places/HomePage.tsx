import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { SynapseSpinner } from 'synapse-react-client/components/LoadingScreen/LoadingScreen'
import {
  DASHBOARD_LINK,
  HOMEPAGE_LINK,
} from 'synapse-react-client/components/SynapseHomepageV2/SynapseHomepageNavBar'
import SynapseHomepageV2 from 'synapse-react-client/components/SynapseHomepageV2/SynapseHomepageV2'
import { useApplicationSessionContext } from 'synapse-react-client/utils/AppUtils/session/ApplicationSessionContext'
import { useSynapseContext } from 'synapse-react-client/utils/context/SynapseContext'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import type { PlaceViewProps } from '../placeRoutes'

export default function HomePage({ token }: PlaceViewProps) {
  const navigate = useNavigate()
  const { isAuthenticated } = useSynapseContext()
  const { hasInitializedSession } = useApplicationSessionContext()
  const sendsSignedInUserToProjects =
    getPlacePath('Home', token) !== HOMEPAGE_LINK
  const isLeaving = isAuthenticated && sendsSignedInUserToProjects

  useEffect(() => {
    if (hasInitializedSession && isLeaving) {
      // Replacing the entry keeps Back from returning to a page that forwards again
      void navigate(DASHBOARD_LINK, { replace: true })
    }
  }, [hasInitializedSession, isLeaving, navigate])

  // Like SynapseWebClient, the home page waits for the session, so a user it sends to their projects never sees it
  if (sendsSignedInUserToProjects && (!hasInitializedSession || isLeaving)) {
    return <SynapseSpinner />
  }
  return <SynapseHomepageV2 gotoPlace={href => void navigate(href)} />
}
