import SynapsePlansPage from '@/components/SynapseHomepageV2/SynapsePlansPage'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.SynapsePlansPage`: the plans page, whose links are GWT place changes. */
export default function GwtSynapsePlansPage() {
  return (
    <GwtRouter>
      <SynapsePlansPage />
    </GwtRouter>
  )
}
