import { DEFAULT_PLACE_TOKEN, getPlacePath } from '@/utils/places/PlaceUrl'

/** Where SynapseWebClient mounts the reviewer dashboard's routes */
export const DATA_ACCESS_MANAGEMENT_PATH = getPlacePath(
  'DataAccessManagement',
  DEFAULT_PLACE_TOKEN,
)

export const SUBMISSIONS_ROUTE = 'Submissions'
export const SUBMISSION_ROUTE = `${SUBMISSIONS_ROUTE}/:id`
/** The search parameter of the submissions list that filters it to one access requirement */
export const ACCESS_REQUIREMENT_ID_SEARCH_PARAM = 'accessRequirementId'

/** The reviewer's page of one data access submission in the Data Access Management dashboard */
export function getDataAccessManagementSubmissionPath(
  submissionId: string,
): string {
  return `${DATA_ACCESS_MANAGEMENT_PATH}/${SUBMISSIONS_ROUTE}/${encodeURIComponent(submissionId)}`
}

/** The Data Access Management dashboard's submissions list, filtered to one access requirement when given */
export function getDataAccessManagementSubmissionsPath(
  accessRequirementId?: string,
): string {
  const path = `${DATA_ACCESS_MANAGEMENT_PATH}/${SUBMISSIONS_ROUTE}`
  if (accessRequirementId === undefined) {
    return path
  }
  const search = new URLSearchParams({
    [ACCESS_REQUIREMENT_ID_SEARCH_PARAM]: accessRequirementId,
  })
  return `${path}?${search.toString()}`
}
