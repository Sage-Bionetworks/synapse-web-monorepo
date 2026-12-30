/*
 * Hooks to access Entity Services in Synapse
 */

import SynapseClient from '@/synapse-client'
import { allowNotFoundError } from '@/synapse-client/SynapseClientUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import { entityJsonKeys } from '@/utils/functions/EntityTypeUtils'
import { createTableUpdateTransactionRequest } from '@/utils/functions/TableColumnSchemaUtils'
import {
  DataTypeResponse,
  EntityLookupRequest,
  PutRepoV1EntityIdDatatypeRequest,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import {
  AccessControlList,
  ColumnModel,
  Entity,
  EntityBundle,
  EntityHeader,
  EntityId,
  EntityJson,
  EntityPath,
  Evaluation,
  GetEvaluationParameters,
  PaginatedResults,
  UserEntityPermissions,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryClient,
  QueryKey,
  queryOptions,
  skipToken,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQueries,
  useQuery,
  useQueryClient,
  UseQueryOptions,
  useSuspenseQuery,
  UseSuspenseQueryOptions,
} from '@tanstack/react-query'
import { omit, pick } from 'lodash-es'
import { useMemo } from 'react'
import { SetOptional } from 'type-fest'
import { getNextPageParamForPaginatedResults } from '../InfiniteQueryUtils'
import { KeyFactory } from '../KeyFactory'
import { invalidateAllQueriesForEntity } from '../QueryFilterUtils'
import { useGetEntityBundleSuspenseQueryOptions } from './useEntityBundle'

export function useGetEntityQueryOptions<T extends Entity>() {
  const { keyFactory, accessToken } = useSynapseContext()
  return (
    entityId?: string,
    versionNumber?: string | number,
  ): UseQueryOptions<T, SynapseClientError> =>
    queryOptions<T, SynapseClientError>({
      queryKey: keyFactory.getEntityVersionQueryKey(entityId, versionNumber),
      queryFn: entityId
        ? () =>
            SynapseClient.getEntity<T>(
              accessToken,
              entityId,
              versionNumber?.toString(),
            )
        : skipToken,
    })
}

export function useGetEntity<T extends Entity>(
  entityId?: string,
  versionNumber?: string | number,
  options?: Partial<UseQueryOptions<T, SynapseClientError>>,
) {
  const getEntityQueryOptions = useGetEntityQueryOptions<T>()
  return useQuery({
    ...options,
    ...getEntityQueryOptions(entityId, versionNumber),
  })
}

export function useGetEntities(
  entityHeaders: Pick<EntityHeader, 'id' | 'versionNumber'>[],
  options?: Partial<UseQueryOptions<Entity[], SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  const queries = useMemo(
    () => ({
      queries: entityHeaders.map(header => {
        return {
          queryKey: keyFactory.getEntityVersionQueryKey(
            header.id,
            header.versionNumber,
          ),
          queryFn: () =>
            SynapseClient.getEntity(
              accessToken,
              header.id,
              header.versionNumber,
            ),
          options,
        }
      }),
    }),
    [accessToken, entityHeaders, keyFactory, options],
  )
  return useQueries(queries)
}

export function useCreateEntity(
  options?: UseMutationOptions<Entity, SynapseClientError, Entity>,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<Entity, SynapseClientError, Entity>({
    mutationFn: (entity: Entity) =>
      SynapseClient.createEntity(entity, accessToken),
    onSuccess: async (newEntity, variables, ctx, ...rest) => {
      const entityDataQueryKey = keyFactory.getEntityQueryKey(newEntity.id!)
      queryClient.setQueryData(entityDataQueryKey, newEntity)
      queryClient.setQueryData<EntityLookupQueryData>(
        keyFactory.getEntityLookupQueryKey({
          parentId: newEntity.parentId,
          entityName: newEntity.name,
        }),
        newEntity.id,
      )
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        newEntity.id!,
        entityDataQueryKey,
      )

      if (options?.onSuccess) {
        await options.onSuccess(newEntity, variables, ctx, ...rest)
      }
    },
  })
}

export function useUpdateEntity<T extends Entity>(
  options?: Partial<UseMutationOptions<T, SynapseClientError, T>>,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<T, SynapseClientError, T>({
    ...options,
    mutationFn: (entity: T) =>
      SynapseClient.updateEntity<T>(entity, accessToken),
    onSuccess: async (updatedEntity, variables, ctx, ...rest) => {
      const entityDataQueryKey = keyFactory.getEntityQueryKey(updatedEntity.id!)
      queryClient.setQueryData(entityDataQueryKey, updatedEntity)
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        updatedEntity.id!,
        entityDataQueryKey,
      )

      if (options?.onSuccess) {
        await options.onSuccess(updatedEntity, variables, ctx, ...rest)
      }
    },
  })
}

export function useDeleteEntity(
  options?: Partial<
    UseMutationOptions<string | undefined, SynapseClientError, string>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<string | undefined, SynapseClientError, string>({
    ...options,
    mutationFn: async (entityId: string) => {
      const entity = await SynapseClient.getEntity<Entity>(
        accessToken,
        entityId,
      )
      await SynapseClient.deleteEntity(accessToken, entityId)
      return entity.parentId
    },
    onSuccess: async (parentId, entityId, ctx, ...rest) => {
      await invalidateAllQueriesForEntity(queryClient, keyFactory, entityId)
      if (parentId) {
        await invalidateAllQueriesForEntity(queryClient, keyFactory, parentId)
      }
      // The deleted entity is now in the user's trash can
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getTrashCanItemsQueryKey(),
      })
      // A deleted project leaves the user's project lists
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getAllMyProjectsQueryKey(),
      })
      if (options?.onSuccess) {
        await options.onSuccess(parentId, entityId, ctx, ...rest)
      }
    },
  })
}

export type UpdateCurrentEntityVariables<T extends Entity> = {
  entityId: string
  /** Returns the entity to save, given its current version */
  change: (current: T) => T
}
export type UpdateCurrentEntityResult<T extends Entity> = {
  previousEntity: T
  updatedEntity: T
}

/**
 * Saves a change to the current version of an entity, which may not be the version a page shows, and refreshes the
 * entity and, when the change moves it, both parents.
 */
export function useUpdateCurrentEntity<T extends Entity>(
  options?: Partial<
    UseMutationOptions<
      UpdateCurrentEntityResult<T>,
      SynapseClientError,
      UpdateCurrentEntityVariables<T>
    >
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<
    UpdateCurrentEntityResult<T>,
    SynapseClientError,
    UpdateCurrentEntityVariables<T>
  >({
    ...options,
    mutationFn: async ({ entityId, change }) => {
      const previousEntity = await SynapseClient.getEntity<T>(
        accessToken,
        entityId,
      )
      const updatedEntity = await SynapseClient.updateEntity<T>(
        change(previousEntity),
        accessToken,
      )
      return { previousEntity, updatedEntity }
    },
    onSuccess: async (result, variables, ctx, ...rest) => {
      const entityDataQueryKey = keyFactory.getEntityQueryKey(
        variables.entityId,
      )
      queryClient.setQueryData(entityDataQueryKey, result.updatedEntity)
      const parentIds = new Set(
        [result.previousEntity.parentId, result.updatedEntity.parentId].filter(
          id => id != null,
        ),
      )
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        variables.entityId,
        entityDataQueryKey,
      )
      if (parentIds.size > 1) {
        await Promise.all(
          [...parentIds].map(id =>
            invalidateAllQueriesForEntity(queryClient, keyFactory, id),
          ),
        )
      }
      await options?.onSuccess?.(result, variables, ctx, ...rest)
    },
  })
}

export function useGetVersions(
  entityId: string,
  offset: number = 0,
  limit: number = 200,
  options?: Partial<
    UseQueryOptions<PaginatedResults<VersionInfo>, SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getPaginatedEntityVersionsQueryKey(
      entityId,
      limit,
      offset,
    ),
    queryFn: () =>
      SynapseClient.getEntityVersions(entityId, accessToken, offset, limit),
  })
}

export function useGetVersionsInfinite<
  TData = InfiniteData<PaginatedResults<VersionInfo>>,
>(
  entityId: string,
  options: Partial<
    UseInfiniteQueryOptions<
      PaginatedResults<VersionInfo>,
      SynapseClientError,
      TData,
      QueryKey,
      number | undefined
    >
  >,
  /** The number of versions each page fetches */
  pageSize = 200,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    PaginatedResults<VersionInfo>,
    SynapseClientError,
    TData,
    QueryKey,
    number | undefined
  >({
    ...options,
    queryKey: keyFactory.getEntityVersionsQueryKey(entityId),
    queryFn: async context => {
      return await SynapseClient.getEntityVersions(
        entityId,
        accessToken,
        context.pageParam,
        pageSize,
      )
    },
    initialPageParam: undefined,
    getNextPageParam: getNextPageParamForPaginatedResults,
  })
}

export function getStandardEntityFields(json: EntityJson): EntityJson {
  return pick(json, entityJsonKeys[json.concreteType]) as EntityJson
}

export function removeStandardEntityFields(
  json: EntityJson,
): Record<
  string,
  string | number | boolean | string[] | number[] | boolean[] | undefined
> {
  return omit(json, entityJsonKeys[json.concreteType])
}

/**
 * This hook automatically transforms the data to include these objects:
 * - `entity`: the unmodified Entity data object
 * - `entityMetadata`: the standard entity fields contained in the JSON response
 * - `annotations`: the annotations contained in the JSON response
 *
 * The union of these objects would be equal in value to the `data` object.
 */
export function useGetJson(
  entityId: string,
  versionNumber: number | undefined,
  includeDerivedAnnotations: boolean,
  options?: Partial<UseQueryOptions<EntityJson, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityJsonQueryKey(
      entityId,
      versionNumber,
      includeDerivedAnnotations,
    ),
    queryFn: () =>
      SynapseClient.getEntityJson(
        entityId,
        versionNumber,
        includeDerivedAnnotations,
        accessToken,
      ),

    select: data => {
      // Separate the standard fields and annotations.
      const entityMetadata = getStandardEntityFields(data)

      const annotations = removeStandardEntityFields(data)

      return {
        entity: data,
        entityMetadata,
        annotations,
      }
    },
  })
}

export function useUpdateViaJson(
  options?: Partial<
    UseMutationOptions<EntityJson, SynapseClientError, EntityJson>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()
  return useMutation<EntityJson, SynapseClientError, EntityJson>({
    ...options,
    mutationFn: (json: EntityJson) => {
      const entityId = json.id
      return SynapseClient.updateEntityJson(entityId, json, accessToken)
    },
    onSuccess: async (data, variables, ctx, ...rest) => {
      const entityId = data.id
      // This annotation data will never include derived annotations, which are calculated by the backend asynchronously
      const entityJsonQueryKey = keyFactory.getEntityJsonQueryKey(
        entityId,
        undefined,
        false,
      )
      queryClient.setQueryData(entityJsonQueryKey, data)
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        entityId,
        entityJsonQueryKey,
      )

      if (options?.onSuccess) {
        await options.onSuccess(data, variables, ctx, ...rest)
      }
    },
  })
}

export function useGetEntityPath(
  entityId: string,
  options?: Partial<UseQueryOptions<EntityPath, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityPathQueryKey(entityId),
    queryFn: () => SynapseClient.getEntityPath(entityId, accessToken),
  })
}

export function useGetEntityACL(
  entityId: string,
  options?: Partial<UseQueryOptions<AccessControlList, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityPathQueryKey(entityId),
    queryFn: () => SynapseClient.getEntityACL(entityId, accessToken),
  })
}

export function useGetEntityAlias(
  alias: string,
  options?: Partial<UseQueryOptions<EntityId | null, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityAliasQueryKey(alias),
    queryFn: () => SynapseClient.getEntityAlias(alias, accessToken),
  })
}

export function useGetEntityEvaluations(
  entityId: string,
  params?: GetEvaluationParameters,
  options?: Partial<UseQueryOptions<Evaluation[] | null, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityEvaluationsQueryKey(entityId, params),
    queryFn: () =>
      SynapseClient.getAllEntityEvaluations(entityId, params, accessToken),
  })
}

export function useGetEntityPermissions(
  entityId: string,
  options?: Partial<
    UseQueryOptions<UserEntityPermissions | null, SynapseClientError>
  >,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEntityPermissionsQueryKey(entityId),
    queryFn: () => SynapseClient.getEntityPermissions(entityId, accessToken),
  })
}

const onMutateEntityAclSuccess = async (
  entityId: string,
  updatedACL: AccessControlList | null,
  queryClient: QueryClient,
  keyFactory: KeyFactory,
) => {
  const entityAclQueryKey = keyFactory.getEntityACLQueryKey(entityId)
  if (updatedACL) {
    queryClient.setQueryData(entityAclQueryKey, updatedACL)
  }
  await invalidateAllQueriesForEntity(
    queryClient,
    keyFactory,
    entityId,
    entityAclQueryKey,
  )
}

export function useCreateEntityACL(
  options?: Partial<
    UseMutationOptions<AccessControlList, SynapseClientError, AccessControlList>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<AccessControlList, SynapseClientError, AccessControlList>({
    ...options,
    mutationFn: (acl: AccessControlList) =>
      SynapseClient.createEntityACL(acl, accessToken),
    onSuccess: async (
      updatedACL: AccessControlList,
      variables,
      ctx,
      ...rest
    ) => {
      await onMutateEntityAclSuccess(
        updatedACL.id,
        updatedACL,
        queryClient,
        keyFactory,
      )

      if (options?.onSuccess) {
        await options.onSuccess(updatedACL, variables, ctx, ...rest)
      }
    },
  })
}

export function useUpdateEntityACL(
  options?: Partial<
    UseMutationOptions<AccessControlList, SynapseClientError, AccessControlList>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<AccessControlList, SynapseClientError, AccessControlList>({
    ...options,
    mutationFn: (acl: AccessControlList) =>
      SynapseClient.updateEntityACL(acl, accessToken),
    onSuccess: async (
      updatedACL: AccessControlList,
      variables,
      ctx,
      ...rest
    ) => {
      await onMutateEntityAclSuccess(
        updatedACL.id,
        updatedACL,
        queryClient,
        keyFactory,
      )

      if (options?.onSuccess) {
        await options.onSuccess(updatedACL, variables, ctx, ...rest)
      }
    },
  })
}

export function useDeleteEntityACL(
  options?: Partial<UseMutationOptions<void, SynapseClientError, string>>,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, string>({
    ...options,
    mutationFn: (entityId: string) =>
      SynapseClient.deleteEntityACL(entityId, accessToken),
    onSuccess: async (result: void, entityId, ctx, ...rest) => {
      await onMutateEntityAclSuccess(entityId, null, queryClient, keyFactory)

      if (options?.onSuccess) {
        await options.onSuccess(result, entityId, ctx, ...rest)
      }
    },
  })
}

function useGetEntityBenefactorACLQueryOptions(
  entityId: string,
): UseSuspenseQueryOptions<
  EntityBundle<{ includeBenefactorACL: true }>,
  SynapseClientError,
  AccessControlList
> {
  const selectBenefactorACL = (
    data: EntityBundle<{ includeBenefactorACL: true }>,
  ): AccessControlList => data.benefactorAcl
  return useGetEntityBundleSuspenseQueryOptions<
    { includeBenefactorACL: true },
    AccessControlList
  >(
    entityId,
    undefined,
    {
      includeBenefactorACL: true,
    },
    selectBenefactorACL,
  )
}

/**
 * Retrieve the ACL of an entity. This call will succeed even for entities where the caller
 * does not have READ permission.
 * @param entityId
 * @param options
 */
export function useSuspenseGetEntityBenefactorACL(
  entityId: string,
  options?: Partial<
    UseSuspenseQueryOptions<
      EntityBundle<{ includeBenefactorACL: true }>,
      SynapseClientError,
      AccessControlList
    >
  >,
) {
  const queryOptions = useGetEntityBenefactorACLQueryOptions(entityId)
  return useSuspenseQuery({
    ...options,
    ...queryOptions,
  })
}

type UpdateTableMutationRequest = {
  entityId: string
  originalColumnModels: ColumnModel[]
  newColumnModels: SetOptional<ColumnModel, 'id'>[]
}

export function useUpdateTableColumns(
  options?: Partial<
    UseMutationOptions<unknown, SynapseClientError, UpdateTableMutationRequest>
  >,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<unknown, SynapseClientError, UpdateTableMutationRequest>({
    ...options,
    mutationFn: async (request: UpdateTableMutationRequest) => {
      // This call will create new column models as appropriate
      const transactionRequest = await createTableUpdateTransactionRequest(
        accessToken!,
        request.entityId,
        request.originalColumnModels,
        request.newColumnModels,
      )

      return SynapseClient.updateTable(transactionRequest, accessToken)
    },
    onSuccess: async (response, variables, ctx, ...rest) => {
      await invalidateAllQueriesForEntity(
        queryClient,
        keyFactory,
        variables.entityId,
      )

      if (options?.onSuccess) {
        await options.onSuccess(response, variables, ctx, ...rest)
      }
    },
  })
}

/**
 * Changes the DataType of an entity, binding an aggregate data configuration when the type is AGGREGATE_DATA. Only ACT
 * members may set OPEN_DATA or AGGREGATE_DATA.
 */
export function useChangeEntityDataType(
  options?: Partial<
    UseMutationOptions<
      DataTypeResponse,
      SynapseClientError,
      PutRepoV1EntityIdDatatypeRequest
    >
  >,
) {
  const queryClient = useQueryClient()
  const { keyFactory, synapseClient } = useSynapseContext()

  return useMutation<
    DataTypeResponse,
    SynapseClientError,
    PutRepoV1EntityIdDatatypeRequest
  >({
    ...options,
    mutationFn: request =>
      synapseClient.entityServicesClient.putRepoV1EntityIdDatatype(request),
    onSuccess: async (response, variables, ...rest) => {
      // The DataType changes who may download the entity, so its permissions and query results are stale.
      await invalidateAllQueriesForEntity(queryClient, keyFactory, variables.id)
      await options?.onSuccess?.(response, variables, ...rest)
    },
  })
}

type EntityLookupQueryData = string | null
export function useGetEntityLookupQueryOptions() {
  const { keyFactory, synapseClient } = useSynapseContext()
  return (
    entityLookupRequest: EntityLookupRequest,
  ): UseQueryOptions<EntityLookupQueryData, SynapseClientError> =>
    queryOptions<EntityLookupQueryData, SynapseClientError>({
      queryKey: keyFactory.getEntityLookupQueryKey(entityLookupRequest),
      queryFn: async () =>
        (
          await allowNotFoundError(() =>
            synapseClient.entityServicesClient.postRepoV1EntityChild({
              entityLookupRequest: entityLookupRequest,
            }),
          )
        )?.id ?? null,
    })
}
