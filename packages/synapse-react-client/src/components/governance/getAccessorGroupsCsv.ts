import { formatDate } from '@/utils/functions/DateFormatter'
import { AccessorGroup } from '@sage-bionetworks/synapse-client'
import dayjs from 'dayjs'
import papaparseLib from 'papaparse'

// papaparse is CJS-only; pull named values from the default export.
const { unparse } = papaparseLib

export const ACCESSOR_GROUPS_CSV_FIELDS = [
  'Submitter',
  'Accessors',
  'Expires On',
]

/** `<userName>@synapse.org`, or the principal ID when the user name is unknown */
function getSynapseEmail(
  principalId: string,
  userNames: Map<string, string>,
): string {
  const userName = userNames.get(principalId)
  return userName ? `${userName}@synapse.org` : principalId
}

/** The expiration as the page shows it; empty when the approval never expires */
export function getAccessorGroupExpiresOnText(expiredOn?: string): string {
  if (!expiredOn) {
    return ''
  }
  const time = dayjs(expiredOn)
  // Synapse reports a group that never expires with the epoch
  return time.valueOf() > 0 ? formatDate(time) : ''
}

/** Every distinct submitter and accessor ID of the groups, in first-seen order */
export function getAccessorGroupPrincipalIds(
  groups: AccessorGroup[],
): string[] {
  const ids = groups.flatMap(group => [
    group.submitterId ?? '',
    ...(group.accessorIds ?? []),
  ])
  return [...new Set(ids)].filter(Boolean)
}

/**
 * The accessor groups as the ACT exports them: one row per group with the submitter's and accessors' Synapse emails
 * (space-separated) and the expiration.
 * @param userNames user name by principal ID
 */
export function getAccessorGroupsCsv(
  groups: AccessorGroup[],
  userNames: Map<string, string>,
): string {
  const rows = groups.map(group => [
    getSynapseEmail(group.submitterId ?? '', userNames),
    (group.accessorIds ?? [])
      .map(id => getSynapseEmail(id, userNames))
      .join(' '),
    getAccessorGroupExpiresOnText(group.expiredOn),
  ])
  return (
    unparse([ACCESSOR_GROUPS_CSV_FIELDS, ...rows], { newline: '\n' }) + '\n'
  )
}
