import MarkdownSynapse from '@/components/Markdown/MarkdownSynapse'
import { getOldAccessRequirementInstructions } from '@/components/SetBasicAccessRequirementFields/GovernanceUtils'
import { useGetAccessRequirementWikiPageKey } from '@/synapse-queries/dataaccess/useAccessRequirements'
import { AccessRequirement } from '@sage-bionetworks/synapse-types'

export type AccessRequirementTermsProps = {
  accessRequirement: AccessRequirement
}

/**
 * The terms of an access requirement, without the controls a user would use to meet it.
 */
export default function AccessRequirementTerms(
  props: AccessRequirementTermsProps,
) {
  const { accessRequirement } = props
  const inlineTerms = getOldAccessRequirementInstructions(accessRequirement)

  const { data: wikiPageKey } = useGetAccessRequirementWikiPageKey(
    String(accessRequirement.id),
    { enabled: !inlineTerms },
  )

  if (inlineTerms) {
    return <MarkdownSynapse markdown={inlineTerms} />
  }
  if (wikiPageKey) {
    return (
      <MarkdownSynapse
        wikiId={wikiPageKey.wikiPageId}
        ownerId={wikiPageKey.ownerObjectId}
        objectType={wikiPageKey.ownerObjectType}
      />
    )
  }
  return null
}
