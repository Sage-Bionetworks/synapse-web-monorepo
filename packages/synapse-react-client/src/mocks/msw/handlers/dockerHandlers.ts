import {
  DockerCommit,
  PaginatedResultsOfDockerCommit,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { mockDockerCommits } from '../../docker/mockDockerCommits'
import { SynapseApiResponse } from '../handlers'

/**
 * Serves `GET /entity/{id}/dockerTag` from `commits`, sorted by `createdOn` (newest first unless `ascending`), the
 * request's `limit` of them from its `offset`
 */
export function getDockerTagsHandler(
  backendOrigin: string,
  commits: DockerCommit[] = mockDockerCommits,
) {
  return http.get(
    `${backendOrigin}/repo/v1/entity/:id/dockerTag`,
    ({ request }) => {
      const params = new URL(request.url).searchParams
      const ascending = params.get('ascending') === 'true'
      const offset = Number(params.get('offset') ?? 0)
      const limit = Number(params.get('limit') ?? 20)
      const sorted = commits.toSorted((a, b) => {
        const order = (a.createdOn ?? '').localeCompare(b.createdOn ?? '')
        return ascending ? order : -order
      })
      const results = sorted.slice(offset, offset + limit)
      const response: SynapseApiResponse<PaginatedResultsOfDockerCommit> = {
        results,
        totalNumberOfResults: offset + results.length,
      }
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

export function getAddDockerCommitHandler(backendOrigin: string) {
  return http.post(
    `${backendOrigin}/repo/v1/entity/:id/dockerCommit`,
    () => new HttpResponse(null, { status: 201 }),
  )
}

export function getDockerHandlers(backendOrigin: string) {
  return [
    getDockerTagsHandler(backendOrigin),
    getAddDockerCommitHandler(backendOrigin),
  ]
}
