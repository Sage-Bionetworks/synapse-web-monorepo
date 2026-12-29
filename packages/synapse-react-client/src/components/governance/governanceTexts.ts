export const ACT_DASHBOARD_LINK_TEXT = 'ACT data access dashboard'
export const SHOW_AR_TEXT = 'Show Access Requirement'
export const HIDE_AR_TEXT = 'Hide Access Requirement'
export const STATE_FILTER_LABEL = 'State Filter'
export const STATE_FILTER_PLACEHOLDER = 'Filter by submission state...'
export const ACCESSOR_FILTER_LABEL = 'Accessor Filter'
export const USER_FILTER_PLACEHOLDER = 'Filter by user...'
export const LOAD_MORE_TEXT = 'Load more'
export const APPROVE_TEXT = 'Approve'
export const REJECT_TEXT = 'Reject'
export const SUSPEND_TEXT = 'Suspend'
export const INVALID_AR_ID_TEXT = 'Invalid Access Requirement ID'

/** SynapseWebClient's message for an access requirement whose submissions are not reviewed here */
export function getWrongTypeText(concreteType: string): string {
  return `${INVALID_AR_ID_TEXT}: wrong type - ${concreteType}`
}
