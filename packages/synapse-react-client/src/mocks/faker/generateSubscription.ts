import { SetRequired } from 'type-fest'
import { Subscription } from '@sage-bionetworks/synapse-types'
import { faker } from '@faker-js/faker'
import { MOCK_USER_ID } from '../user/mock_user_profile'

// Sequential, so mock subscriptions can be looked up by ID without two sharing one
let nextSubscriptionId = 1000

export function generateSubscription(
  overrides: SetRequired<Partial<Subscription>, 'objectId' | 'objectType'>,
): Subscription {
  return {
    subscriptionId: String(nextSubscriptionId++),
    subscriberId: String(MOCK_USER_ID),
    createdOn: faker.date.anytime().toISOString(),
    ...overrides,
  }
}
