import { createSynapseClient } from './synapseApi'

export const teamPlace = 'Team'

/** The team ID of a `Team:<id>` URL or pathname; undefined for any other place */
export function getTeamIdFromPathname(pathname: string) {
  if (!pathname.includes(teamPlace)) {
    return undefined
  }

  return pathname.replace(new RegExp(`.*${teamPlace}:`), '')
}

export async function deleteTeam(teamId: string, accessToken: string) {
  await createSynapseClient(accessToken).teamServicesClient.deleteRepoV1TeamId({
    id: teamId,
  })
}
