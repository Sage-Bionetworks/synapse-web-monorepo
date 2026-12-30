import {
  mockACTAccessRequirement,
  mockLockAccessRequirement,
  mockManagedACTAccessRequirement,
  mockSelfSignAccessRequirement,
  mockToUAccessRequirement,
} from '@/mocks/accessRequirement/mockAccessRequirements'
import { mockJsonSchemaAR1 } from '@/mocks/accessRequirement/mockJsonSchemaAccessRequirements'
import { MOCK_TEAM_ID } from '@/mocks/team/mockTeam'
import { AccessRequirement } from '@sage-bionetworks/synapse-client'

// The legacy mocks have the shape the generated client gives the same JSON
function asGenerated(accessRequirement: object): AccessRequirement {
  return accessRequirement as AccessRequirement
}

/** An access requirement the AccessRequirementCard can't show */
export const mockPostMessageContentAccessRequirement: AccessRequirement = {
  id: 9900,
  name: 'Post message content requirement',
  concreteType:
    'org.sagebionetworks.repo.model.PostMessageContentAccessRequirement',
  subjectIds: [{ id: 'syn12664802', type: 'ENTITY' }],
}

/** One access requirement of every concrete type, so tests and stories cover each one */
export const mockAccessRequirementsByType: Record<
  AccessRequirement['concreteType'],
  AccessRequirement
> = {
  'org.sagebionetworks.repo.model.ManagedACTAccessRequirement': asGenerated(
    mockManagedACTAccessRequirement,
  ),
  'org.sagebionetworks.repo.model.JsonSchemaAccessRequirement':
    asGenerated(mockJsonSchemaAR1),
  'org.sagebionetworks.repo.model.ACTAccessRequirement': asGenerated(
    mockACTAccessRequirement,
  ),
  'org.sagebionetworks.repo.model.TermsOfUseAccessRequirement': asGenerated(
    mockToUAccessRequirement,
  ),
  'org.sagebionetworks.repo.model.SelfSignAccessRequirement': asGenerated(
    mockSelfSignAccessRequirement,
  ),
  'org.sagebionetworks.repo.model.LockAccessRequirement': asGenerated({
    ...mockLockAccessRequirement,
    subjectIds: [
      ...mockLockAccessRequirement.subjectIds,
      { id: String(MOCK_TEAM_ID), type: 'TEAM' },
    ],
  }),
  'org.sagebionetworks.repo.model.PostMessageContentAccessRequirement':
    mockPostMessageContentAccessRequirement,
}
