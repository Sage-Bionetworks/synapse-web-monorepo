import { createStaticMeta } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import ComingSoon from '@/components/ComingSoon'
import { portalMetadata } from '@/config/portalMetadata'

const TITLE = 'Model Compliance'

export const meta = createStaticMeta({ title: TITLE }, portalMetadata)

export default function ModelCompliance() {
  return <ComingSoon title={TITLE} />
}
