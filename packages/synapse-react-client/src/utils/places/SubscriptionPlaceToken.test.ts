import { SubscriptionObjectType } from '@sage-bionetworks/synapse-types'
import { parsePlaceUrl } from './PlaceUrl'
import {
  getSubscriptionPath,
  parseSubscriptionPlaceToken,
  SubscriptionPlace,
} from './SubscriptionPlaceToken'

describe('Subscription place token', () => {
  it.each<[SubscriptionPlace, string]>([
    [{ subscriptionId: '123' }, '/Subscription:subscriptionID=123'],
    ...Object.values(SubscriptionObjectType).map(
      (objectType): [SubscriptionPlace, string] => [
        { topic: { objectId: '456', objectType } },
        `/Subscription:objectID=456&objectType=${objectType}`,
      ],
    ),
  ])('builds the path of %j and parses it back', (place, path) => {
    expect(getSubscriptionPath(place)).toBe(path)
    expect(parseSubscriptionPlaceToken(parsePlaceUrl(path)!.token)).toEqual(
      place,
    )
  })

  it('reads the parameters in any order, ignoring the case of the object type', () => {
    expect(
      parseSubscriptionPlaceToken('objectType=thread&objectID=456'),
    ).toEqual({
      topic: { objectId: '456', objectType: SubscriptionObjectType.THREAD },
    })
  })

  it('prefers the subscription ID to a topic, as SynapseWebClient did', () => {
    expect(
      parseSubscriptionPlaceToken(
        'objectID=456&objectType=FORUM&subscriptionID=123',
      ),
    ).toEqual({ subscriptionId: '123' })
  })

  it('names a topic of an unknown type by the type as written', () => {
    expect(
      parseSubscriptionPlaceToken('objectID=456&objectType=Entity%20x'),
    ).toEqual({ unknownObjectType: 'Entity x' })
  })

  it.each([
    'default',
    '',
    'objectID=456',
    'objectType=FORUM',
    'subscriptionID=',
    'subscriptionID=12x',
    'objectID=1%2F..%2Fx&objectType=FORUM',
  ])('names nothing for %j', token => {
    expect(parseSubscriptionPlaceToken(token)).toBeNull()
  })
})
