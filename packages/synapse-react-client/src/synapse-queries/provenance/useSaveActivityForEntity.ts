import { invalidateAllQueriesForEntity } from '@/synapse-queries/QueryFilterUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Activity } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'
import { useRef } from 'react'

export type SaveActivityForEntityRequest = {
  /** The entity whose current version the activity generated */
  entityId: string
  /** An activity with an `id` is updated; one without is created and set as the entity's `generatedBy` */
  activity: Activity
}

/** Saves the activity that generated the current version of an entity. */
export function useSaveActivityForEntity(
  options?: Omit<
    UseMutationOptions<
      Activity,
      SynapseClientError,
      SaveActivityForEntityRequest
    >,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()
  // An activity created for an entity whose link step then failed; a retry reuses it rather than
  // leaving another unlinked activity behind.
  const unlinkedActivity = useRef<{ entityId: string; activity: Activity }>(
    undefined,
  )

  return useMutation<
    Activity,
    SynapseClientError,
    SaveActivityForEntityRequest
  >({
    ...options,
    mutationFn: async ({ entityId, activity }) => {
      if (activity.id) {
        return synapseClient.activityServicesClient.putRepoV1ActivityId({
          id: activity.id,
          activity,
        })
      }
      const pending =
        unlinkedActivity.current?.entityId === entityId
          ? unlinkedActivity.current.activity
          : undefined
      const created = pending
        ? await synapseClient.activityServicesClient.putRepoV1ActivityId({
            id: pending.id!,
            activity: { ...activity, id: pending.id, etag: pending.etag },
          })
        : await synapseClient.activityServicesClient.postRepoV1Activity({
            activity,
          })
      unlinkedActivity.current = { entityId, activity: created }
      const linked =
        await synapseClient.entityServicesClient.putRepoV1EntityIdGeneratedBy({
          id: entityId,
          generatedBy: created.id!,
        })
      unlinkedActivity.current = undefined
      return linked
    },
    onSuccess: async (data, variables, ...rest) => {
      // Linking an activity changes the entity's etag, and either change alters its provenance.
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        variables.entityId,
      )
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
