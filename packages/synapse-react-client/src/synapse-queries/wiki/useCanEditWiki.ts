import { useGetEntityPermissions } from '@/synapse-queries/entity/useEntity'
import { useGetEvaluationAccess } from '@/synapse-queries/evaluation/useEvaluation'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { ACCESS_TYPE } from '@sage-bionetworks/synapse-client'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import type { WikiPageReference } from './WikiPageReference'

export type WikiOwner = Pick<
  WikiPageReference,
  'ownerObjectType' | 'ownerObjectId'
>

/**
 * Whether the caller may edit the owner's wiki: whether they have UPDATE access to the owner. It is false until
 * that is known, when the check fails, and for an access requirement's wiki, which the repository has no access
 * check for.
 */
export function useCanEditWiki(owner: WikiOwner): boolean {
  const { ownerObjectType, ownerObjectId } = owner
  const { accessToken } = useSynapseContext()
  // Only a signed-in user can have UPDATE access
  const isSignedIn = Boolean(accessToken)
  const { data: entityPermissions } = useGetEntityPermissions(ownerObjectId, {
    enabled: isSignedIn && ownerObjectType === ObjectType.ENTITY,
  })
  const { data: canUpdateEvaluation } = useGetEvaluationAccess(
    ownerObjectId,
    ACCESS_TYPE.UPDATE,
    { enabled: isSignedIn && ownerObjectType === ObjectType.EVALUATION },
  )

  switch (ownerObjectType) {
    case ObjectType.ENTITY:
      return entityPermissions?.canEdit ?? false
    case ObjectType.EVALUATION:
      return canUpdateEvaluation ?? false
    case ObjectType.ACCESS_REQUIREMENT:
      return false
  }
}
