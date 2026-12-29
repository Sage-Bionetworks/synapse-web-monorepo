import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { getPathFromLegacyHashUrl } from 'synapse-react-client/utils/places/LegacyHashUrl'

/**
 * Follows links in SynapseWebClient's legacy hash form (`#!Synapse:syn123`), which wikis are full of, to the path the
 * place now has. A click on one changes only the URL's hash, so the app would otherwise stay on the page.
 */
export function useLegacyHashLinks() {
  const navigate = useNavigate()
  useEffect(() => {
    const followLegacyHashLink = () => {
      const path = getPathFromLegacyHashUrl(window.location)
      if (path) {
        // The hash-only entry the click added is replaced, so Back returns to the page with the link
        void navigate(path, { replace: true })
      }
    }
    window.addEventListener('hashchange', followLegacyHashLink)
    return () => window.removeEventListener('hashchange', followLegacyHashLink)
  }, [navigate])
}
