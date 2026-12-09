import SynapseFooter, {
  SynapseFooterProps,
} from '@/components/SynapseFooter/SynapseFooter'
import { GwtRouter } from '../GwtRouter'

/** What SWC renders as `SRC.SynapseComponents.SynapseFooter`: the footer, whose links are GWT place changes. */
export default function GwtSynapseFooter(props: SynapseFooterProps) {
  return (
    <GwtRouter>
      <SynapseFooter {...props} />
    </GwtRouter>
  )
}
