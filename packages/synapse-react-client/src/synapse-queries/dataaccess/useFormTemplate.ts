/*
 * Hooks for authoring and retrieving FormTemplates, which define how a JSON Schema is rendered
 * to a requester as a multi-step form.
 */
import { useSynapseContext } from '@/utils'
import {
  FormTemplate,
  FormTemplateSearchRequest,
  FormTemplateSearchResponse,
  ListFormTemplateVersionsResponse,
} from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  InfiniteData,
  QueryKey,
  queryOptions,
  skipToken,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { SynapseQueriesContext } from '../types'

/**
 * Retrieve the latest version of a FormTemplate by its ID. Disabled while templateId is undefined.
 * @see GET /repo/v1/accessRequirement/formTemplate/{templateId}
 */
export function useGetFormTemplate(
  templateId: string | undefined,
  options?: Partial<UseQueryOptions<FormTemplate, SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()

  return useQuery({
    ...options,
    queryKey: keyFactory.getFormTemplateByIdQueryKey(templateId ?? ''),
    queryFn: templateId
      ? () =>
          synapseClient.accessRequirementServicesClient.getRepoV1AccessRequirementFormTemplateTemplateId(
            { templateId },
          )
      : skipToken,
  })
}

/** The query for a specific version of a FormTemplate. */
export function getFormTemplateVersionQuery(
  templateId: string,
  versionNumber: number,
  context: Pick<SynapseQueriesContext, 'keyFactory' | 'synapseClient'>,
) {
  const { keyFactory, synapseClient } = context
  return queryOptions<FormTemplate, SynapseClientError>({
    queryKey: keyFactory.getFormTemplateVersionQueryKey(
      templateId,
      versionNumber,
    ),
    queryFn: () =>
      synapseClient.accessRequirementServicesClient.getRepoV1AccessRequirementFormTemplateTemplateIdVersionVersionNumber(
        { templateId, versionNumber },
      ),
  })
}

/**
 * Retrieve a specific version of a FormTemplate. Disabled while templateId or versionNumber is
 * undefined.
 * @see GET /repo/v1/accessRequirement/formTemplate/{templateId}/version/{versionNumber}
 */
export function useGetFormTemplateVersion(
  templateId: string | undefined,
  versionNumber: number | undefined,
  options?: Partial<UseQueryOptions<FormTemplate, SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()

  return useQuery({
    ...options,
    ...(templateId != null && versionNumber != null
      ? getFormTemplateVersionQuery(templateId, versionNumber, {
          keyFactory,
          synapseClient,
        })
      : {
          queryKey: keyFactory.getFormTemplateVersionQueryKey('', 0),
          queryFn: skipToken,
        }),
  })
}

/**
 * List every version of a FormTemplate, newest first (all pages, fetched in sequence). Each entry
 * carries only the version number and whether it is deprecated; use useGetFormTemplateVersion for
 * the full template. `latestVersion` is the template's actual latest version, which is on the first
 * page. Disabled while templateId is undefined.
 * @see POST /repo/v1/accessRequirement/formTemplate/{templateId}/version/list
 */
export function useGetFormTemplateVersions(templateId: string | undefined) {
  const { keyFactory, synapseClient } = useSynapseContext()

  const query = useInfiniteQuery<
    ListFormTemplateVersionsResponse,
    SynapseClientError,
    InfiniteData<ListFormTemplateVersionsResponse>,
    QueryKey,
    ListFormTemplateVersionsResponse['nextPageToken']
  >({
    queryKey: keyFactory.getFormTemplateVersionsQueryKey(templateId ?? ''),
    queryFn: templateId
      ? context =>
          synapseClient.accessRequirementServicesClient.postRepoV1AccessRequirementFormTemplateTemplateIdVersionList(
            {
              templateId,
              listFormTemplateVersionsRequest: {
                nextPageToken: context.pageParam,
              },
            },
          )
      : skipToken,
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })

  const { hasNextPage, isFetchingNextPage, error, fetchNextPage } = query
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !error) {
      void fetchNextPage()
    }
  }, [hasNextPage, isFetchingNextPage, error, fetchNextPage])

  const versions = useMemo(
    () => query.data?.pages.flatMap(page => page.results ?? []) ?? [],
    [query.data],
  )

  return {
    latestVersion: versions[0],
    versions,
    isLoading: !error && (query.isLoading || hasNextPage),
    error,
  }
}

/**
 * Search FormTemplates by name (all pages, via useInfiniteQuery). Only the latest version of each
 * matching template is returned.
 * @see POST /repo/v1/accessRequirement/formTemplate/search
 */
export function useSearchFormTemplatesInfinite<
  TData = InfiniteData<FormTemplateSearchResponse>,
>(
  request: Omit<FormTemplateSearchRequest, 'nextPageToken'> = {},
  options?: Partial<
    UseInfiniteQueryOptions<
      FormTemplateSearchResponse,
      SynapseClientError,
      TData,
      QueryKey,
      FormTemplateSearchResponse['nextPageToken']
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()

  return useInfiniteQuery<
    FormTemplateSearchResponse,
    SynapseClientError,
    TData,
    QueryKey,
    FormTemplateSearchResponse['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.searchFormTemplatesQueryKey(request),
    queryFn: context =>
      synapseClient.accessRequirementServicesClient.postRepoV1AccessRequirementFormTemplateSearch(
        {
          formTemplateSearchRequest: {
            ...request,
            nextPageToken: context.pageParam,
          },
        },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

/**
 * Create a new FormTemplate. Creating a template issues its first version.
 * @see POST /repo/v1/accessRequirement/formTemplate
 */
export function useCreateFormTemplate(
  options?: Omit<
    UseMutationOptions<FormTemplate, SynapseClientError, FormTemplate>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient()
  const { keyFactory, synapseClient } = useSynapseContext()

  return useMutation<FormTemplate, SynapseClientError, FormTemplate>({
    ...options,
    mutationFn: formTemplate =>
      synapseClient.accessRequirementServicesClient.postRepoV1AccessRequirementFormTemplate(
        { formTemplate },
      ),
    onSuccess: async (createdTemplate, variables, ctx, ...rest) => {
      queryClient.setQueryData(
        keyFactory.getFormTemplateByIdQueryKey(createdTemplate.id!),
        createdTemplate,
      )
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getFormTemplateQueryKey(),
      })
      if (options?.onSuccess) {
        await options.onSuccess(createdTemplate, variables, ctx, ...rest)
      }
    },
  })
}

export type UpdateFormTemplateRequest = {
  templateId: string
  /**
   * The new version's content. Must carry the `etag` of the version this update was based on so
   * the server can reject the write if the template was concurrently modified.
   */
  formTemplate: FormTemplate
}

/**
 * Add a new version to an existing FormTemplate. The server uses the `etag` on `formTemplate` to
 * detect concurrent modification; if the template has since changed, the mutation's error will
 * reflect the conflict rather than silently overwriting the newer version.
 * @see POST /repo/v1/accessRequirement/formTemplate/{templateId}
 */
export function useUpdateFormTemplate(
  options?: Omit<
    UseMutationOptions<
      FormTemplate,
      SynapseClientError,
      UpdateFormTemplateRequest
    >,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient()
  const { keyFactory, synapseClient } = useSynapseContext()

  return useMutation<
    FormTemplate,
    SynapseClientError,
    UpdateFormTemplateRequest
  >({
    ...options,
    mutationFn: ({ templateId, formTemplate }) =>
      synapseClient.accessRequirementServicesClient.postRepoV1AccessRequirementFormTemplateTemplateId(
        { templateId, formTemplate },
      ),
    onSuccess: async (updatedTemplate, variables, ctx, ...rest) => {
      queryClient.setQueryData(
        keyFactory.getFormTemplateByIdQueryKey(variables.templateId),
        updatedTemplate,
      )
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getFormTemplateQueryKey(),
      })
      if (options?.onSuccess) {
        await options.onSuccess(updatedTemplate, variables, ctx, ...rest)
      }
    },
  })
}
