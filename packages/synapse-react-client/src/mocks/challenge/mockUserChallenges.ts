import { Challenge } from '@sage-bionetworks/synapse-types'
import { mockProjects } from '../entity'
import { MOCK_CHALLENGE_PARTICIPANT_TEAM_ID } from '../team/mockTeam'

/** The challenges any user is registered for by default: one per mock project, so their project headers resolve */
export const mockUserChallenges: Challenge[] = mockProjects.map(
  (project, index) => ({
    id: String(5000 + index),
    etag: `user-challenge-etag-${index}`,
    projectId: project.id!,
    participantTeamId: String(MOCK_CHALLENGE_PARTICIPANT_TEAM_ID),
  }),
)
