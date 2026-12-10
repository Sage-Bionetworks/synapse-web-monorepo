import { SectionLayout } from '@sage-bionetworks/synapse-portal-framework/components/SectionLayout'
import { createStaticMeta } from '@sage-bionetworks/synapse-portal-framework/utils/detailPageRouteUtils'
import { MarkdownSynapse } from 'synapse-react-client/components/Markdown/MarkdownSynapse'
import { portalMetadata } from '@/config/portalMetadata'
import { SUBMIT_MODEL_WIKI } from '@/config/resources'

const TITLE = 'Submit a Model'

export const meta = createStaticMeta({ title: TITLE }, portalMetadata)

export default function SubmitModel() {
  return (
    <SectionLayout title={TITLE}>
      <MarkdownSynapse
        ownerId={SUBMIT_MODEL_WIKI.ownerId}
        wikiId={SUBMIT_MODEL_WIKI.wikiId}
        loadingSkeletonRowCount={15}
      />
    </SectionLayout>
  )
}
