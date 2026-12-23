import { SynapseVersionInfo } from '@sage-bionetworks/synapse-client/generated/models/SynapseVersionInfo'
import { http, HttpResponse } from 'msw'

export const MOCK_SYNAPSE_VERSION: SynapseVersionInfo = {
  version: '600.0',
  stackInstance: '600',
}

// GET /repo/v1/version is served by the repository but absent from its OpenAPI spec:
// https://rest-docs.synapse.org/rest/GET/version.html
export const getVersionHandlers = (backendOrigin: string) => [
  http.get(`${backendOrigin}/repo/v1/version`, () =>
    HttpResponse.json(MOCK_SYNAPSE_VERSION),
  ),
]
