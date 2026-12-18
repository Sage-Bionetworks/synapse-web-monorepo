import type { ResourceAccessAccessTypeEnum } from '@sage-bionetworks/synapse-client/generated/models/ResourceAccess'
import { createSynapseClient } from './synapseApi'

/**
 * Grants the user the access types on the entity's ACL (the entity's own, not an inherited one). The caller needs
 * CHANGE_PERMISSIONS on the entity.
 * https://rest-docs.synapse.org/rest/PUT/entity/id/acl.html
 */
export async function addUserToEntityACL(
  entityId: string,
  userId: number,
  accessToken: string,
  accessType: ResourceAccessAccessTypeEnum[] = ['DOWNLOAD', 'READ'],
) {
  const { entityServicesClient } = createSynapseClient(accessToken)
  const acl = await entityServicesClient.getRepoV1EntityIdAcl({ id: entityId })
  await entityServicesClient.putRepoV1EntityIdAcl({
    id: entityId,
    accessControlList: {
      ...acl,
      resourceAccess: new Set([
        ...(acl.resourceAccess ?? []),
        { principalId: userId, accessType: new Set(accessType) },
      ]),
    },
  })
}
