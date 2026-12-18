import {
  mockProjectStorageUsageOverLimit,
  mockProjectStorageUsageUnderLimit,
  OVER_LIMIT_PROJECT_ID,
  UNDER_LIMIT_PROJECT_ID,
} from '@/mocks/projectStorage/mockProjectStorageLimits'
import {
  getMockUploadProjectSetting,
  MOCK_CREATED_STORAGE_LOCATION_ID,
  mockMyStorageLocationSettings,
} from '@/mocks/projectStorage/mockStorageLocationSettings'
import { MY_STORAGE_LOCATION_SETTINGS_PATH } from '@/synapse-queries/file/useStorageLocationSettings'
import {
  StorageLocationSetting,
  UploadDestinationListSetting,
} from '@sage-bionetworks/synapse-client'
import { PROJECT_STORAGE_USAGE } from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { http, HttpResponse } from 'msw'

export const getProjectStorageHandlers = (
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
) => [
  http.get(
    `${backendOrigin}${PROJECT_STORAGE_USAGE(OVER_LIMIT_PROJECT_ID)}`,
    () => {
      return HttpResponse.json(mockProjectStorageUsageOverLimit, {
        status: 201,
      })
    },
  ),
  http.get(
    `${backendOrigin}${PROJECT_STORAGE_USAGE(UNDER_LIMIT_PROJECT_ID)}`,
    () => {
      return HttpResponse.json(mockProjectStorageUsageUnderLimit, {
        status: 201,
      })
    },
  ),
]

/**
 * Storage location and upload project setting endpoints. `projectIdsWithUploadSetting` are the containers that already
 * have an upload project setting; others have none.
 */
export const getStorageLocationSettingHandlers = (
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  projectIdsWithUploadSetting: string[] = [],
) => [
  http.get(`${backendOrigin}${MY_STORAGE_LOCATION_SETTINGS_PATH}`, () =>
    HttpResponse.json({ list: mockMyStorageLocationSettings }),
  ),
  http.post<never, StorageLocationSetting>(
    `${backendOrigin}/repo/v1/storageLocation`,
    async ({ request }) =>
      HttpResponse.json(
        {
          ...(await request.json()),
          storageLocationId: MOCK_CREATED_STORAGE_LOCATION_ID,
        },
        { status: 201 },
      ),
  ),
  http.get<{ projectId: string }>(
    `${backendOrigin}/repo/v1/projectSettings/:projectId/type/upload`,
    ({ params }) =>
      projectIdsWithUploadSetting.includes(params.projectId)
        ? HttpResponse.json(getMockUploadProjectSetting(params.projectId))
        : // Synapse answers with an empty body when the container has no setting
          new HttpResponse(null, { status: 200 }),
  ),
  http.post<never, UploadDestinationListSetting>(
    `${backendOrigin}/repo/v1/projectSettings`,
    async ({ request }) =>
      HttpResponse.json(
        { ...(await request.json()), id: '988', etag: 'new-etag' },
        { status: 201 },
      ),
  ),
  http.put(
    `${backendOrigin}/repo/v1/projectSettings`,
    () => new HttpResponse(null, { status: 200 }),
  ),
]
