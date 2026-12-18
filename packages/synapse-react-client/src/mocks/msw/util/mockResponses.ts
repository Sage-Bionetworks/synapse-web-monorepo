import { HttpResponse } from 'msw'
import { SynapseApiResponse } from '../handlers'

/** A Synapse 404 error response with the reason */
export function notFound(reason: string) {
  const response: SynapseApiResponse<never> = {
    concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
    reason,
  }
  return HttpResponse.json(response, { status: 404 })
}

/** The page of `items` that a request's `offset` and `limit` ask for, as Synapse's offset-paged services answer */
export function getPage<T>(
  items: readonly T[],
  searchParams: URLSearchParams,
  defaultLimit = 10,
) {
  const offset = Number(searchParams.get('offset') ?? 0)
  const limit = Number(searchParams.get('limit') ?? defaultLimit)
  return {
    results: items.slice(offset, offset + limit),
    totalNumberOfResults: items.length,
  }
}
