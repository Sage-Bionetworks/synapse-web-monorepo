import { REPO } from '@/utils/APIConstants'
import { DoiAssociation } from '@sage-bionetworks/synapse-client'
import { Doi } from '@sage-bionetworks/synapse-types'
import { http, HttpResponse } from 'msw'
import { MOCK_DOI } from '../../doi/MockDoi'

export function getDoiHandler(
  backendOrigin: string,
  doiResponse: Doi = MOCK_DOI,
) {
  return [
    http.get(`${backendOrigin}${REPO}/doi`, () => {
      return HttpResponse.json(doiResponse, { status: 201 })
    }),
    getDoiAssociationHandler(backendOrigin),
  ]
}

/**
 * Serves `GET /doi/association` from `associations`, matched by object ID and version; 404 (no DOI) for any other
 * object.
 */
export function getDoiAssociationHandler(
  backendOrigin: string,
  associations: DoiAssociation[] = [],
) {
  return http.get(`${backendOrigin}${REPO}/doi/association`, ({ request }) => {
    const params = new URL(request.url).searchParams
    const version = params.get('version')
    const association = associations.find(
      a =>
        a.objectId === params.get('id') &&
        String(a.objectVersion ?? '') === (version ?? ''),
    )
    return association
      ? HttpResponse.json(association)
      : HttpResponse.json(
          { reason: 'No DOI association for the object' },
          { status: 404 },
        )
  })
}
