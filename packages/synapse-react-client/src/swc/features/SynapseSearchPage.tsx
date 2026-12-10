import SynapseSearchPage from '@/components/SynapseSearchPageResults/SynapseSearchPage'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.SynapseSearchPage`: search, keeping its query in GWT's history. */
export default function GwtSynapseSearchPage() {
  return (
    <GwtRouter>
      <SynapseSearchPage />
    </GwtRouter>
  )
}
