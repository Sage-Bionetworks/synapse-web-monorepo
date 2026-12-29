import {
  ENTITY_BUNDLE_V2,
  ENTITY_ID,
  ENTITY_ID_VERSIONS,
} from '@/utils/APIConstants'
import { EntityBundle, VersionInfo } from '@sage-bionetworks/synapse-types'
import { http, HttpResponse } from 'msw'
import { getVersionsPage } from './entityHandlers'

export type MockEntityById = {
  bundle: Partial<EntityBundle>
  /** Bundles of earlier versions; a version not listed is served `bundle` */
  versionBundles?: Record<number, Partial<EntityBundle>>
  /** Versions, newest first, served by `GET /entity/:id/version` */
  versions?: VersionInfo[]
}

function notFound(entityId: string) {
  return HttpResponse.json(
    {
      concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
      reason: `No mock entity with ID ${entityId}`,
    },
    { status: 404 },
  )
}

/**
 * Serves the entity, bundle (current or any version) and versions of each entity in `entitiesById`, and 404 for any
 * other ID, so a test can wire up several related entities such as a file and its project.
 */
export function getEntityByIdHandlers(
  backendOrigin: string,
  entitiesById: Record<string, MockEntityById>,
) {
  const bundleResolver = ({ params }: { params: Record<string, unknown> }) => {
    const entityId = params.entityId as string
    const mock = entitiesById[entityId]
    if (!mock) {
      return notFound(entityId)
    }
    const versionBundle = mock.versionBundles?.[Number(params.versionNumber)]
    return HttpResponse.json(versionBundle ?? mock.bundle)
  }
  return [
    http.get<{ entityId: string }>(
      `${backendOrigin}${ENTITY_ID(':entityId')}`,
      ({ params }) => {
        const mock = entitiesById[params.entityId]
        return mock?.bundle.entity
          ? HttpResponse.json(mock.bundle.entity)
          : notFound(params.entityId)
      },
    ),
    http.post(
      `${backendOrigin}${ENTITY_BUNDLE_V2(':entityId')}`,
      bundleResolver,
    ),
    http.post(
      `${backendOrigin}${ENTITY_BUNDLE_V2(':entityId', ':versionNumber')}`,
      bundleResolver,
    ),
    http.get<{ entityId: string }>(
      `${backendOrigin}${ENTITY_ID_VERSIONS(':entityId')}`,
      ({ params, request }) => {
        const mock = entitiesById[params.entityId]
        if (!mock) {
          return notFound(params.entityId)
        }
        return HttpResponse.json(getVersionsPage(request, mock.versions ?? []))
      },
    ),
  ]
}
