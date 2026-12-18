import {
  NotificationSettingsSignedToken,
  ResponseMessage,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import { useMutation, UseMutationOptions } from '@tanstack/react-query'
import { createAnonymousSynapseClient } from './createAnonymousSynapseClient'

/**
 * Stops the Synapse emails of the user a NotificationSettingsSignedToken names, as the token's unsubscribe link asks.
 * The token authorizes the change on its own, so the call is sent without the session: an expired session can't stop
 * it.
 */
export function useUnsubscribeWithSignedToken(
  options?: Partial<
    UseMutationOptions<
      ResponseMessage,
      SynapseClientError,
      NotificationSettingsSignedToken
    >
  >,
) {
  return useMutation<
    ResponseMessage,
    SynapseClientError,
    NotificationSettingsSignedToken
  >({
    ...options,
    mutationFn: token =>
      createAnonymousSynapseClient().userProfileServicesClient.putRepoV1NotificationSettings(
        { notificationSettingsSignedToken: token },
      ),
  })
}
