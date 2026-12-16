import { AccessRequirementActionCard } from './AccessRequirementActionCard'

export type DownloadViaDelegatedClientCardProps = {
  accessRequirementId: number
  /* The IDs of the OAuth clients the access requirement delegates to, as reported by the backend */
  delegatedClientIds: string[]
  count?: number
}

export function getDownloadViaDelegatedClientCardTitle(
  delegatedClientIds: string[],
) {
  if (delegatedClientIds.length === 0) {
    return 'Requires Download Through an Approved Client'
  }
  const clients = delegatedClientIds
    .map(clientId => `OAuth Client ${clientId}`)
    .join(' or ')
  return `Requires Download Through ${clients}`
}

export function DownloadViaDelegatedClientCard(
  props: DownloadViaDelegatedClientCardProps,
) {
  const { delegatedClientIds, ...cardProps } = props
  return (
    <AccessRequirementActionCard
      {...cardProps}
      title={getDownloadViaDelegatedClientCardTitle(delegatedClientIds)}
    />
  )
}
