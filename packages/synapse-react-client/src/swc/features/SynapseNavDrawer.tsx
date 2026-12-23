import SynapseNavDrawer, {
  SynapseNavDrawerProps,
} from '@/components/SynapseNavDrawer/SynapseNavDrawer'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.SynapseNavDrawer`: the navigation drawer, whose links are GWT place changes. */
export default function GwtSynapseNavDrawer(props: SynapseNavDrawerProps) {
  return (
    <GwtRouter>
      <SynapseNavDrawer {...props} />
    </GwtRouter>
  )
}
