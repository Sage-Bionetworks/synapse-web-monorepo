import {
  ENTITY,
  ENTITY_BUNDLE_V2,
  ENTITY_HEADERS,
  ENTITY_ID,
  ENTITY_ID_VERSION,
  ENTITY_ID_VERSIONS,
  ENTITY_JSON,
  ENTITY_PERMISSIONS,
  ENTITY_SCHEMA_BINDING,
  ENTITY_SCHEMA_VALIDATION,
} from '@/utils/APIConstants'
import { normalizeSynPrefix } from '@/utils/functions/EntityTypeUtils'
import { normalizeNumericId } from '@/utils/functions/StringUtils'
import {
  EntityId,
  ErrorResponse,
  UploadDestination,
} from '@sage-bionetworks/synapse-client'
import {
  AccessControlList,
  Entity,
  EntityBundle,
  EntityHeader,
  EntityJson,
  EntityPath,
  PaginatedResults,
  ProjectHeaderList,
  Reference,
  RestrictionInformationBatchRequest,
  RestrictionInformationBatchResponse,
  UserEntityPermissions,
  VersionableEntity,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import { uniqueId } from 'lodash-es'
import { http, HttpResponse } from 'msw'
import mockEntities from '../../entity'
import {
  getMockProjectsPage,
  MockListedProject,
  mockListedProjects,
} from '../../entity/mockListedProjects'
import { MOCK_INVALID_PROJECT_NAME } from '../../entity/mockEntity'
import { MockEntityData } from '../../entity/MockEntityData'
import {
  mockSynapseStorageUploadDestination,
  mockUploadDestinations,
} from '../../mock_upload_destination'
import { mockOpenRestrictionInformation } from '../../mock_has_access_data'
import {
  mockSchemaBinding,
  mockSchemaValidationResults,
} from '../../mockSchema'
import { MOCK_USER_ID } from '../../user/mock_user_profile'
import { SynapseApiResponse } from '../handlers'

function getMatchingMockEntities(entityIds: string[]): MockEntityData[] {
  const normalizedPassedIds = new Set(entityIds.map(normalizeSynPrefix))
  return mockEntities.filter(entity =>
    normalizedPassedIds.has(normalizeSynPrefix(entity.id)),
  )
}
function getMatchingMockEntity(entityId: string): MockEntityData | undefined {
  const matches = getMatchingMockEntities([entityId])
  if (matches.length == 0) {
    return undefined
  }
  return matches[0]
}

/**
 * Serves the headers a `POST /entity/header` request references, from `headers` when given and otherwise from the
 * mock entities. Unknown references are left out; each header keeps the ID as the request wrote it (with or without
 * the syn prefix).
 */
export function getEntityHeadersHandler(
  backendOrigin: string,
  headers?: EntityHeader[],
) {
  return http.post<never, { references: Reference[] }>(
    `${backendOrigin}${ENTITY_HEADERS}`,
    async ({ request }) => {
      const { references } = await request.json()
      const results = references.flatMap(ref => {
        const header = headers
          ? headers.find(
              candidate =>
                normalizeSynPrefix(candidate.id) ===
                normalizeSynPrefix(ref.targetId),
            )
          : getMatchingMockEntity(ref.targetId)?.entityHeader
        return header ? [{ ...header, id: ref.targetId }] : []
      })
      return HttpResponse.json<PaginatedResults<EntityHeader>>({
        results,
        totalNumberOfResults: results.length,
      })
    },
  )
}

/** Serves `permissions` for any entity's `GET /entity/:id/permissions`. */
export function getEntityPermissionsHandler(
  backendOrigin: string,
  permissions: Partial<UserEntityPermissions>,
) {
  return http.get(`${backendOrigin}${ENTITY_PERMISSIONS(':entityId')}`, () =>
    HttpResponse.json(permissions),
  )
}

export function getEntityBundleHandler(
  backendOrigin: string,
  bundle?: Partial<EntityBundle>,
) {
  return http.post(
    `${backendOrigin}${ENTITY_BUNDLE_V2(':entityId')}`,
    ({ params }) => {
      let status = 404
      let response: SynapseApiResponse<EntityBundle> = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find a mock entity bundle with ID ${params.entityId}`,
      }
      if (bundle) {
        response = bundle as EntityBundle
        status = 200
      } else {
        const entityData = getMatchingMockEntity(params.entityId as string)
        if (entityData?.bundle) {
          response = entityData.bundle
          status = 200
        }
      }
      return HttpResponse.json(response, { status })
    },
  )
}

export function getEntityJsonHandler(
  backendOrigin: string,
  entityJson?: Partial<EntityJson>,
) {
  return http.get(
    `${backendOrigin}${ENTITY_JSON(':entityId')}`,

    () => {
      const response = entityJson
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

export function getVersionedEntityBundleHandler(
  backendOrigin: string,
  bundle?: Partial<EntityBundle>,
) {
  return http.post(
    `${backendOrigin}${ENTITY_BUNDLE_V2(':entityId', ':versionNumber')}`,
    ({ params }) => {
      const entityId = params.entityId as string
      const versionNumber = Number.parseInt(params.versionNumber as string)
      let status = 404
      let response: SynapseApiResponse<EntityBundle> = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find a mock entity bundle with ID ${entityId}`,
      }
      if (bundle) {
        response = bundle as EntityBundle
        status = 200
      } else {
        const entityData = getMatchingMockEntity(entityId)
        if (entityData) {
          const bundle = entityData.bundle
          if (entityData.versions?.[versionNumber]) {
            response = {
              ...bundle,
              entity: entityData.versions[versionNumber],
            } as EntityBundle
          } else {
            response = bundle as EntityBundle
          }
          status = 200
        }
      }
      return HttpResponse.json(response, { status })
    },
  )
}

/**
 * Serves `GET /projects` for {@link MOCK_USER_ID}: `projects`, honouring the `filter`, `teamId`, `sort`,
 * `sortDirection`, `limit` and `nextPageToken` parameters
 */
export function getProjectsHandler(
  backendOrigin: string,
  projects: MockListedProject[] = mockListedProjects,
) {
  return http.get(`${backendOrigin}/repo/v1/projects`, ({ request }) => {
    const response: ProjectHeaderList = getMockProjectsPage(
      projects,
      String(MOCK_USER_ID),
      new URL(request.url).searchParams,
    )
    return HttpResponse.json(response, { status: 200 })
  })
}

/** Serves `GET /projects/user/:id` as {@link getProjectsHandler} does, for the given user */
export function getUserProjectsHandler(
  backendOrigin: string,
  projects: MockListedProject[] = mockListedProjects,
) {
  return http.get(
    `${backendOrigin}/repo/v1/projects/user/:userId`,
    ({ params, request }) => {
      const response: ProjectHeaderList = getMockProjectsPage(
        projects,
        params.userId as string,
        new URL(request.url).searchParams,
      )
      return HttpResponse.json(response, { status: 200 })
    },
  )
}

export const getEntityHandlers = (backendOrigin: string) => [
  /**
   * Create a new entity
   */
  http.post<never, Entity>(`${backendOrigin}${ENTITY}`, async ({ request }) => {
    let status = 200
    const requestBody = await request.json()
    let response: SynapseApiResponse<Entity> = {
      concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
      reason: '...',
    }
    if (!requestBody) {
      status = 400
      response = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock service worker received the following malformed body for PUT ${ENTITY} : ${JSON.stringify(
          requestBody,
        )}`,
      }
    } else if (requestBody.name === MOCK_INVALID_PROJECT_NAME) {
      ;(response as ErrorResponse).reason = 'Invalid project name'
      status = 403
    } else {
      response = { id: uniqueId('syn'), ...requestBody }
    }

    return HttpResponse.json(response, { status })
  }),

  /**
   * Get entity by ID
   */
  http.get(`${backendOrigin}${ENTITY_ID(':entityId')}`, ({ params }) => {
    let status = 404
    let response: SynapseApiResponse<Entity> = {
      concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
      reason: `Mock Service worker could not find a mock entity with ID ${params.entityId}`,
    }

    const entityData = getMatchingMockEntity(params.entityId as string)
    if (entityData) {
      response = entityData.entity
      status = 200
    }
    return HttpResponse.json(response, { status })
  }),

  /**
   * Get the ID of the mock project with an alias
   */
  http.get<{ alias: string }>(
    `${backendOrigin}${ENTITY}/alias/:alias`,
    ({ params }) => {
      const match = mockEntities.find(
        ({ entity }) => 'alias' in entity && entity.alias === params.alias,
      )
      if (!match) {
        const response: ErrorResponse = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `No entity has the alias '${params.alias}'`,
        }
        return HttpResponse.json(response, { status: 404 })
      }
      const response: EntityId = { id: match.id }
      return HttpResponse.json(response, { status: 200 })
    },
  ),

  http.get(
    `${backendOrigin}${ENTITY_ID_VERSIONS(':entityId')}`,
    ({ params }) => {
      let status = 404
      let response: SynapseApiResponse<PaginatedResults<VersionInfo>> = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find mock entity versions for ID ${params.entityId}`,
      }

      const entityData = getMatchingMockEntity(params.entityId as string)
      if (entityData?.versionInfo) {
        response = { results: entityData.versionInfo }
        status = 200
      }
      return HttpResponse.json(response, { status })
    },
  ),

  http.get<{ entityId: string; versionNumber: string }>(
    `${backendOrigin}${ENTITY_ID_VERSION(':entityId', ':versionNumber')}`,
    ({ params }) => {
      let status = 404
      const entityId = params.entityId
      const versionNumber = params.versionNumber.toString()
      const requestedVersionNumber = Number.parseInt(versionNumber)

      let response: SynapseApiResponse<VersionableEntity> = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find a mock versioned entity with ID ${entityId}.${versionNumber}`,
      }

      const entityData = getMatchingMockEntity(params.entityId)
      if (entityData?.versions?.[requestedVersionNumber]) {
        response = entityData.versions[
          requestedVersionNumber
        ] as VersionableEntity
        status = 200
      }
      return HttpResponse.json(response, { status })
    },
  ),

  getEntityBundleHandler(backendOrigin),
  getVersionedEntityBundleHandler(backendOrigin),

  http.get(`${backendOrigin}${ENTITY_SCHEMA_BINDING(':entityId')}`, () => {
    return HttpResponse.json(mockSchemaBinding, { status: 200 })
  }),
  http.get(`${backendOrigin}${ENTITY_SCHEMA_VALIDATION(':entityId')}`, () => {
    return HttpResponse.json(mockSchemaValidationResults, { status: 200 })
  }),
  http.post(`${backendOrigin}/repo/v1/restrictionInformation`, () => {
    return HttpResponse.json(mockOpenRestrictionInformation, { status: 200 })
  }),
  http.post<never, RestrictionInformationBatchRequest>(
    `${backendOrigin}/repo/v1/restrictionInformation/batch`,
    async ({ request }) => {
      const { objectIds } = await request.json()
      const response: RestrictionInformationBatchResponse = {
        restrictionInformation: objectIds.map(objectId => ({
          ...mockOpenRestrictionInformation,
          objectId: normalizeNumericId(objectId),
        })),
      }
      return HttpResponse.json(response, { status: 200 })
    },
  ),
  http.get(
    `${backendOrigin}${ENTITY_JSON(':entityId')}`,

    ({ params }) => {
      let status = 404
      let response: SynapseApiResponse<EntityJson> = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find a mock entity bundle with ID ${params.entityId}`,
      }
      const entityData = getMatchingMockEntity(params.entityId as string)
      if (entityData?.json) {
        response = entityData.json
        status = 200
      }

      return HttpResponse.json(response, { status })
    },
  ),

  getEntityHeadersHandler(backendOrigin),

  http.get(
    `${backendOrigin}${ENTITY_ID(':entityId')}/path`,

    ({ params }) => {
      let status = 404
      let response: SynapseApiResponse<EntityPath> = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find a mock entity path using ID ${params.entityId}`,
      }
      const entityData = getMatchingMockEntity(params.entityId as string)

      if (entityData?.path) {
        response = entityData.path
        status = 200
      }

      return HttpResponse.json(response, { status })
    },
  ),

  http.get(`${backendOrigin}/file/v1/entity/:id/uploadDestination`, () => {
    const response: UploadDestination = mockSynapseStorageUploadDestination
    return HttpResponse.json(response, { status: 200 })
  }),

  http.get(
    `${backendOrigin}/file/v1/entity/:id/uploadDestination/:storageLocationId`,
    ({ params }) => {
      let status = 404
      let response: SynapseApiResponse<UploadDestination> = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find an uploadDestination using storageLocationId ${params.storageLocationId}`,
      }
      const uploadDestination = mockUploadDestinations.find(
        e => Number(params.storageLocationId) === e.storageLocationId,
      )

      if (uploadDestination) {
        response = uploadDestination
        status = 200
      }

      return HttpResponse.json(response, { status })
    },
  ),

  getProjectsHandler(backendOrigin),
  getUserProjectsHandler(backendOrigin),

  http.post<{ entityId: string }, AccessControlList>(
    `${backendOrigin}${ENTITY_ID(':entityId')}/acl`,
    async ({ params, request }) => {
      const entityData = getMatchingMockEntity(params.entityId)
      let status: number
      let response: SynapseApiResponse<AccessControlList>
      if (!entityData) {
        status = 404
        response = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `Mock Service worker could not find a mock entity bundle with ID ${params.entityId}`,
        }
      } else if (entityData.bundle?.accessControlList) {
        status = 403
        response = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: 'Resource already has an ACL.',
        }
      } else {
        response = await request.json()
        status = 201
      }

      return HttpResponse.json(response, { status })
    },
  ),

  http.put<{ entityId: string }, AccessControlList>(
    `${backendOrigin}${ENTITY_ID(':entityId')}/acl`,
    async ({ params, request }) => {
      const entityData = getMatchingMockEntity(params.entityId)

      let status: number
      let response: SynapseApiResponse<AccessControlList>

      if (!entityData) {
        status = 404
        response = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `Mock Service worker could not find a mock entity bundle with ID ${params.entityId}`,
        }
      } else if (!entityData?.bundle?.accessControlList) {
        response = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason:
            'Cannot update ACL for a resource which inherits its permissions.',
        }
        status = 403
      } else {
        response = await request.json()
        status = 200
      }

      return HttpResponse.json(response, { status })
    },
  ),

  http.delete(`${backendOrigin}${ENTITY_ID(':entityId')}/acl`, ({ params }) => {
    const entityData = getMatchingMockEntity(params.entityId as string)

    let status: number
    let response: SynapseApiResponse<''>

    if (!entityData) {
      status = 404
      response = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason: `Mock Service worker could not find a mock entity bundle with ID ${params.entityId}`,
      }
    } else if (!entityData?.bundle?.accessControlList) {
      response = {
        concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
        reason:
          'Cannot delete ACL for a resource which inherits its permissions.',
      }
      status = 403
    } else {
      response = ''
      status = 200
    }

    return HttpResponse.json(response, { status })
  }),
]

/**
 * The page of `versions` (newest first, as Synapse lists them) that a `GET /entity/:id/version` request asks for,
 * `pageSize` at a time whatever limit the client asks for. Like Synapse, `totalNumberOfResults` exceeds the results
 * so far only while more remain.
 */
export function getVersionsPage(
  request: Request,
  versions: VersionInfo[],
  pageSize?: number,
): PaginatedResults<VersionInfo> {
  const params = new URL(request.url).searchParams
  const offset = Number(params.get('offset') ?? 0)
  const limit = pageSize ?? Number(params.get('limit') ?? versions.length)
  const results = versions.slice(offset, offset + limit)
  const hasMore = offset + results.length < versions.length
  return {
    results,
    totalNumberOfResults: offset + results.length + (hasMore ? 1 : 0),
  }
}

/** Serves `versions` for any entity's `GET /entity/:id/version`, paged by {@link getVersionsPage}. */
export function getEntityVersionsHandler(
  backendOrigin: string,
  versions: VersionInfo[],
  pageSize?: number,
) {
  return http.get(
    `${backendOrigin}${ENTITY_ID_VERSIONS(':entityId')}`,
    ({ request }) =>
      HttpResponse.json(getVersionsPage(request, versions, pageSize)),
  )
}

/** Handles `DELETE /entity/:id/version/:versionNumber`, or fails it with `reason` when `status` is 400 or more. */
export function getDeleteEntityVersionHandler(
  backendOrigin: string,
  options: {
    onRequest?: (entityId: string, versionNumber: number) => void
    status?: number
    reason?: string
  } = {},
) {
  const { onRequest, status = 200, reason } = options
  return http.delete<{ entityId: string; versionNumber: string }>(
    `${backendOrigin}${ENTITY_ID_VERSION(':entityId', ':versionNumber')}`,
    ({ params }) => {
      onRequest?.(params.entityId, Number(params.versionNumber))
      return status >= 400
        ? HttpResponse.json({ reason }, { status })
        : new HttpResponse(null, { status })
    },
  )
}
