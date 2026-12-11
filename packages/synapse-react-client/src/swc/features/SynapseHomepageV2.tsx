import SynapseHomepageV2 from '@/components/SynapseHomepageV2/SynapseHomepageV2'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.SynapseHomepageV2`: the home page, whose links are GWT place changes. */
export default function GwtSynapseHomepageV2() {
  return (
    <GwtRouter>
      <SynapseHomepageV2 />
    </GwtRouter>
  )
}
