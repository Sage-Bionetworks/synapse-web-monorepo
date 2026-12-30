import { SubscriptionObjectType, Topic } from '@sage-bionetworks/synapse-types'
import {
  buildParameterizedToken,
  findIgnoringCase,
  getPlacePath,
  parseDecodedPlaceTokenParameters,
  parseNumericIdParameter,
} from './PlaceUrl'

/** The parameter names SynapseWebClient and the links in Synapse notification emails use */
export const SUBSCRIPTION_ID_PARAMETER = 'subscriptionID'
export const OBJECT_ID_PARAMETER = 'objectID'
export const OBJECT_TYPE_PARAMETER = 'objectType'

const OBJECT_TYPES: readonly SubscriptionObjectType[] = Object.values(
  SubscriptionObjectType,
)

/** What a `Subscription:` place names: the user's subscription, or a topic they may follow */
export type SubscriptionPlace = { subscriptionId: string } | { topic: Topic }

/** A topic as named by an object ID and type, which may be a type Synapse doesn't have */
export type ParsedSubscriptionTopic =
  | { topic: Topic }
  | { unknownObjectType: string }

/** What a `Subscription:` place token names, including a topic of a type Synapse doesn't have */
export type ParsedSubscriptionPlace =
  | { subscriptionId: string }
  | ParsedSubscriptionTopic

/**
 * The topic of a numeric object ID and an object type, which ignores case as in SynapseWebClient; `null` when either
 * is missing or the ID is not numeric.
 */
export function parseSubscriptionTopic(
  objectId: string | undefined,
  typeName: string | undefined,
): ParsedSubscriptionTopic | null {
  const numericObjectId = parseNumericIdParameter(objectId)
  if (!numericObjectId || !typeName) {
    return null
  }
  const objectType = findIgnoringCase(OBJECT_TYPES, typeName)
  return objectType
    ? { topic: { objectId: numericObjectId, objectType } }
    : { unknownObjectType: typeName }
}

/**
 * Parses a `Subscription:` token, `subscriptionID=<id>` or `objectID=<id>&objectType=<type>`, still URL-encoded. As in
 * SynapseWebClient, a subscription ID wins over a topic. `null` when the token names neither; IDs must be numeric.
 */
export function parseSubscriptionPlaceToken(
  token: string,
): ParsedSubscriptionPlace | null {
  const parameters = parseDecodedPlaceTokenParameters(token)
  const subscriptionId = parseNumericIdParameter(
    parameters[SUBSCRIPTION_ID_PARAMETER],
  )
  if (subscriptionId) {
    return { subscriptionId }
  }
  return parseSubscriptionTopic(
    parameters[OBJECT_ID_PARAMETER],
    parameters[OBJECT_TYPE_PARAMETER],
  )
}

/** `/Subscription:subscriptionID=<id>` or `/Subscription:objectID=<id>&objectType=<TYPE>` */
export function getSubscriptionPath(place: SubscriptionPlace): string {
  const pairs: [string, string][] =
    'subscriptionId' in place
      ? [[SUBSCRIPTION_ID_PARAMETER, place.subscriptionId]]
      : [
          [OBJECT_ID_PARAMETER, place.topic.objectId],
          [OBJECT_TYPE_PARAMETER, place.topic.objectType],
        ]
  return getPlacePath('Subscription', buildParameterizedToken(pairs))
}
