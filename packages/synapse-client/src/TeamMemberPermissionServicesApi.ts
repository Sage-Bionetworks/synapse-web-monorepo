import * as runtime from './generated/runtime'

export interface PutRepoV1TeamIdMemberPrincipalIdPermissionRequest {
  id: string
  principalId: string
  isAdmin: boolean
}

/**
 * Team services that are missing from the OpenAPI spec, written by hand in the style of the generated APIs
 * (PLFM-10244). Switch to the generated method once the spec has it, and delete this class.
 */
export class TeamMemberPermissionServicesApi extends runtime.BaseAPI {
  /** Makes a team member a manager (admin) of the team, or a plain member. Only a team manager may call it. */
  async putRepoV1TeamIdMemberPrincipalIdPermission(
    requestParameters: PutRepoV1TeamIdMemberPrincipalIdPermissionRequest,
    initOverrides?: RequestInit | runtime.InitOverrideFunction,
  ): Promise<void> {
    const headerParameters: runtime.HTTPHeaders = {}
    const accessToken = this.configuration?.accessToken
    if (accessToken) {
      const tokenString = await accessToken('bearerAuth', [])
      if (tokenString) {
        headerParameters['Authorization'] = `Bearer ${tokenString}`
      }
    }
    const id = encodeURIComponent(requestParameters.id)
    const principalId = encodeURIComponent(requestParameters.principalId)
    await this.request(
      {
        path: `/repo/v1/team/${id}/member/${principalId}/permission`,
        method: 'PUT',
        headers: headerParameters,
        query: { isAdmin: requestParameters.isAdmin },
      },
      initOverrides,
    )
  }
}
