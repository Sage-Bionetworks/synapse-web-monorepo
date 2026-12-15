import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import SynapseHomepageV2 from 'synapse-react-client/components/SynapseHomepageV2/SynapseHomepageV2'
import { useApplicationSessionContext } from 'synapse-react-client/utils/AppUtils/session/ApplicationSessionContext'
import { useSynapseContext } from 'synapse-react-client/utils/context/SynapseContext'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import type { PlaceViewProps } from '../placeRoutes'

/** The Home token that shows a signed-in user the home page instead of their projects. */
export const HOME_WITHOUT_REDIRECT_TOKEN = 'x'

export const SIGNED_IN_HOME_PATH = getPlacePath('Profile', 'v/projects/all')

export default function HomePage({ token }: PlaceViewProps) {
  const navigate = useNavigate()
  const { isAuthenticated } = useSynapseContext()
  const { hasInitializedSession } = useApplicationSessionContext()
  const sendsSignedInUserToProjects = token !== HOME_WITHOUT_REDIRECT_TOKEN

  useEffect(() => {
    if (
      hasInitializedSession &&
      isAuthenticated &&
      sendsSignedInUserToProjects
    ) {
      // Replacing the entry keeps Back from returning to a page that forwards again
      void navigate(SIGNED_IN_HOME_PATH, { replace: true })
    }
  }, [
    hasInitializedSession,
    isAuthenticated,
    sendsSignedInUserToProjects,
    navigate,
  ])

  return <SynapseHomepageV2 gotoPlace={href => void navigate(href)} />
}
