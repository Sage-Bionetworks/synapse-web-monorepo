import { doGet } from '@/synapse-client/HttpClient'
import { SYNAPSE_STORAGE_LOCATION_ID } from '@/synapse-client/SynapseClient'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { BackendDestinationEnum } from '@/utils/functions/getEndpoint'
import {
  ProjectSettingsType,
  StorageLocationSetting,
  StorageLocationSettingFromJSON,
  UploadDestinationListSetting,
  UploadDestinationListSettingConcreteTypeEnum,
  UploadDestinationListSettingFromJSON,
} from '@sage-bionetworks/synapse-client'
import { SynapseClient } from '@sage-bionetworks/synapse-client/SynapseClient'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'

export const MY_STORAGE_LOCATION_SETTINGS_PATH = '/repo/v1/storageLocation'

/**
 * The storage location settings the current user created (the last 100).
 *
 * The endpoint is deprecated and absent from the OpenAPI spec, so it is called directly; it is still the only way to
 * list a user's settings, which SynapseWebClient uses to suggest banners.
 */
export function useGetMyStorageLocationSettings(
  options?: Partial<
    UseQueryOptions<StorageLocationSetting[], SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getMyStorageLocationSettingsQueryKey(),
    queryFn: async () => {
      const response = await doGet<{ list?: unknown[] }>(
        MY_STORAGE_LOCATION_SETTINGS_PATH,
        accessToken,
        BackendDestinationEnum.REPO_ENDPOINT,
      )
      return (response.list ?? []).map(StorageLocationSettingFromJSON)
    },
  })
}

/** The upload project setting of a project or folder, or null when it has none (the API answers with an empty body). */
async function getUploadProjectSetting(
  synapseClient: SynapseClient,
  entityId: string,
): Promise<UploadDestinationListSetting | null> {
  const response =
    await synapseClient.projectSettingsServicesClient.getRepoV1ProjectSettingsProjectIdTypeTypeRaw(
      { projectId: entityId, type: ProjectSettingsType.upload },
    )
  const body = await response.raw.text()
  return body ? UploadDestinationListSettingFromJSON(JSON.parse(body)) : null
}

async function createStorageLocation(
  synapseClient: SynapseClient,
  storageLocationSetting: StorageLocationSetting,
): Promise<number> {
  const { storageLocationId } =
    await synapseClient.projectSettingsServicesClient.postRepoV1StorageLocation(
      { storageLocationSetting },
    )
  if (storageLocationId == null) {
    throw new Error('Synapse did not return an ID for the storage location.')
  }
  return storageLocationId
}

export type SetUploadStorageLocationVariables = {
  /** The project or folder whose uploads go to the storage location */
  entityId: string
  /** The storage location to create and upload to; undefined uploads to Synapse storage */
  storageLocationSetting?: StorageLocationSetting
}

/**
 * Makes a storage location the only upload destination of a project or folder: creates the storage location (unless
 * it is Synapse storage), then replaces the locations of the container's upload project setting, creating the setting
 * if the container has none.
 */
export function useSetUploadStorageLocation(
  options?: Partial<
    UseMutationOptions<
      void,
      SynapseClientError,
      SetUploadStorageLocationVariables
    >
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<
    void,
    SynapseClientError,
    SetUploadStorageLocationVariables
  >({
    ...options,
    mutationFn: async ({ entityId, storageLocationSetting }) => {
      const storageLocationId = storageLocationSetting
        ? await createStorageLocation(synapseClient, storageLocationSetting)
        : SYNAPSE_STORAGE_LOCATION_ID
      const locations = [storageLocationId]
      const projectSetting = await getUploadProjectSetting(
        synapseClient,
        entityId,
      )
      if (projectSetting) {
        await synapseClient.projectSettingsServicesClient.putRepoV1ProjectSettings(
          { body: { ...projectSetting, locations } },
        )
      } else {
        await synapseClient.projectSettingsServicesClient.postRepoV1ProjectSettings(
          {
            body: {
              concreteType:
                UploadDestinationListSettingConcreteTypeEnum.org_sagebionetworks_repo_model_project_UploadDestinationListSetting,
              projectId: entityId,
              settingsType: ProjectSettingsType.upload,
              locations,
            },
          },
        )
      }
    },
    onSuccess: async (data, variables, ...rest) => {
      // Containers below the entity inherit its upload destination, so every cached destination may be stale
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllUploadDestinationsQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getMyStorageLocationSettingsQueryKey(),
        }),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
