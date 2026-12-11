import { createStaticMeta } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import ComingSoon from '@/components/ComingSoon'
import { portalMetadata } from '@/config/portalMetadata'

const TITLE = 'DigiTwin Trials'

export const meta = createStaticMeta({ title: TITLE }, portalMetadata)

export default function DigiTwinTrials() {
  return <ComingSoon title={TITLE} />
}
