import { parseParameterizedPlaceToken } from './PlaceUrl'
import { getSynapsePlacePath } from './SynapsePlaceToken'

export const EVALUATION_ID_PARAMETER = 'evaluationId'
export const NEW_EVALUATION_TOKEN = 'newEvaluation'

/** The Challenge tab's view: the tab, or the editor of a queue (existing or new) */
export type ChallengeAreaLocation =
  | { view: 'challenge' }
  | { view: 'editEvaluation'; evaluationId: string }
  | { view: 'createEvaluation' }

const CHALLENGE_LOCATION: ChallengeAreaLocation = { view: 'challenge' }
/** Evaluation ids are numbers; anything else would change the path of the requests made with it */
const EVALUATION_ID_PATTERN = /^\d+$/

/**
 * Parses the token of a project's Challenge tab: `evaluationId=<numeric id>` names the editor of that queue and
 * `newEvaluation` the editor of a new one. Any other token (empty, `default`, malformed) names the tab itself.
 */
export function parseChallengeToken(
  token: string | undefined,
): ChallengeAreaLocation {
  if (!token) {
    return CHALLENGE_LOCATION
  }
  if (token === NEW_EVALUATION_TOKEN) {
    return { view: 'createEvaluation' }
  }
  const evaluationId =
    parseParameterizedPlaceToken(token)[EVALUATION_ID_PARAMETER]
  return evaluationId && EVALUATION_ID_PATTERN.test(evaluationId)
    ? { view: 'editEvaluation', evaluationId }
    : CHALLENGE_LOCATION
}

function getChallengeToken(location: ChallengeAreaLocation): string {
  switch (location.view) {
    case 'challenge':
      return ''
    case 'createEvaluation':
      return NEW_EVALUATION_TOKEN
    case 'editEvaluation':
      return `${EVALUATION_ID_PARAMETER}=${location.evaluationId}`
  }
}

/** The path of `location` in a project's Challenge tab: `/Synapse:<projectId>/challenge/<token>` */
export function getChallengeAreaPath(
  projectId: string,
  location: ChallengeAreaLocation = CHALLENGE_LOCATION,
): string {
  return getSynapsePlacePath({
    entityId: projectId,
    area: 'challenge',
    areaToken: getChallengeToken(location),
  })
}
