import SynapseClient from '@/synapse-client'
import { allowNotFoundError } from '@/synapse-client/SynapseClientUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AccessControlList,
  OAuthClientTokenExchangePolicy,
} from '@sage-bionetworks/synapse-client'
import { OAuthClient } from '@sage-bionetworks/synapse-client/generated/models/OAuthClient'
import { OAuthClientList } from '@sage-bionetworks/synapse-client/generated/models/OAuthClientList'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'

export function useGetOAuthClientInfinite<
  TData = InfiniteData<OAuthClientList>,
>(
  options?: Partial<
    UseInfiniteQueryOptions<
      OAuthClientList,
      SynapseClientError,
      TData,
      QueryKey,
      OAuthClientList['nextPageToken']
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useInfiniteQuery<
    OAuthClientList,
    SynapseClientError,
    TData,
    QueryKey,
    OAuthClientList['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getMyOAuthClientsQueryKey(),
    queryFn: async context =>
      await synapseClient.openIDConnectServicesClient.getAuthV1Oauth2Client({
        nextPageToken: context.pageParam,
      }),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

export function useDeleteOAuthClient(
  options?: Partial<UseMutationOptions<void, SynapseClientError, string>>,
) {
  const queryClient = useQueryClient()
  const { accessToken, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, string>({
    ...options,
    mutationFn: (clientId: string) =>
      SynapseClient.deleteOAuthClient(clientId, accessToken!),
    onSuccess: async (updatedClient, clientId, ctx, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getMyOAuthClientsQueryKey(),
      })
      if (options?.onSuccess) {
        await options.onSuccess(updatedClient, clientId, ctx, ...rest)
      }
    },
  })
}

export function useUpdateOAuthClient(
  options?: Partial<
    UseMutationOptions<OAuthClient, SynapseClientError, OAuthClient>
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<OAuthClient, SynapseClientError, OAuthClient>({
    ...options,
    mutationFn: (client: OAuthClient) =>
      synapseClient.openIDConnectServicesClient.putAuthV1Oauth2ClientId({
        id: client.client_id!,
        oAuthClient: client,
      }),
    onSuccess: async (updatedClient, client, ctx, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getMyOAuthClientsQueryKey(),
      })
      if (options?.onSuccess) {
        await options.onSuccess(updatedClient, client, ctx, ...rest)
      }
    },
  })
}

export function useCreateOAuthClient(
  options?: Partial<
    UseMutationOptions<OAuthClient, SynapseClientError, OAuthClient>
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<OAuthClient, SynapseClientError, OAuthClient>({
    ...options,
    mutationFn: (client: OAuthClient) =>
      synapseClient.openIDConnectServicesClient.postAuthV1Oauth2Client({
        oAuthClient: client,
      }),
    onSuccess: async (updatedClient, client, ctx, ...rest) => {
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getMyOAuthClientsQueryKey(),
      })
      if (options?.onSuccess) {
        await options.onSuccess(updatedClient, client, ctx, ...rest)
      }
    },
  })
}

export function useGetOAuthClientACL(
  clientId: string,
  options?: Partial<
    UseQueryOptions<AccessControlList | null, SynapseClientError>
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()

  return useQuery({
    ...options,
    queryKey: keyFactory.getOAuthClientAclQueryKey(clientId),

    queryFn: () =>
      synapseClient.openIDConnectServicesClient.getAuthV1Oauth2ClientIdAcl({
        id: clientId,
      }),
  })
}

export function useUpdateOAuthClientACL(
  options?: UseMutationOptions<
    AccessControlList,
    SynapseClientError,
    AccessControlList
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()
  return useMutation<AccessControlList, SynapseClientError, AccessControlList>({
    ...options,
    mutationFn: acl =>
      synapseClient.openIDConnectServicesClient.putAuthV1Oauth2ClientIdAcl({
        id: acl.id!,
        accessControlList: acl,
      }),
    onSuccess: async (newAcl, acl, ctx, ...rest) => {
      const oauthClientAclQueryKey = keyFactory.getOAuthClientAclQueryKey(
        newAcl.id!,
      )
      queryClient.setQueryData(oauthClientAclQueryKey, newAcl)

      if (options?.onSuccess) {
        return await options.onSuccess(newAcl, acl, ctx, ...rest)
      }
      return undefined
    },
  })
}

/**
 * Gets an OAuth client's token exchange policy, or null when it has none. Any signed-in user may read
 * one, so a data manager sees the scopes they consent to.
 */
export function useGetOAuthClientExchangePolicy(
  clientId: string,
  options?: Partial<
    UseQueryOptions<OAuthClientTokenExchangePolicy | null, SynapseClientError>
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()

  return useQuery({
    ...options,
    queryKey: keyFactory.getOAuthClientExchangePolicyQueryKey(clientId),
    queryFn: () =>
      allowNotFoundError(() =>
        synapseClient.openIDConnectServicesClient.getAuthV1Oauth2ClientIdExchangePolicy(
          { id: clientId },
        ),
      ),
  })
}

/**
 * Creates or replaces the token exchange policy of the OAuth client named by its `clientId`. Only the
 * Access and Compliance Team or an administrator may write one.
 */
export function useUpdateOAuthClientExchangePolicy(
  options?: Partial<
    UseMutationOptions<
      OAuthClientTokenExchangePolicy,
      SynapseClientError,
      OAuthClientTokenExchangePolicy
    >
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation({
    ...options,
    mutationFn: policy =>
      synapseClient.openIDConnectServicesClient.putAuthV1Oauth2ClientIdExchangePolicy(
        { id: policy.clientId!, oAuthClientTokenExchangePolicy: policy },
      ),
    onSuccess: async (savedPolicy, policy, ...rest) => {
      queryClient.setQueryData(
        keyFactory.getOAuthClientExchangePolicyQueryKey(policy.clientId!),
        savedPolicy,
      )
      await options?.onSuccess?.(savedPolicy, policy, ...rest)
    },
  })
}

/**
 * Deletes an OAuth client's token exchange policy, after which Synapse invokes none of its runs and
 * refuses its exchange. Only the Access and Compliance Team or an administrator may delete one.
 */
export function useDeleteOAuthClientExchangePolicy(
  options?: Partial<UseMutationOptions<void, SynapseClientError, string>>,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation({
    ...options,
    mutationFn: clientId =>
      synapseClient.openIDConnectServicesClient.deleteAuthV1Oauth2ClientIdExchangePolicy(
        { id: clientId },
      ),
    onSuccess: async (data, clientId, ...rest) => {
      queryClient.setQueryData(
        keyFactory.getOAuthClientExchangePolicyQueryKey(clientId),
        null,
      )
      await options?.onSuccess?.(data, clientId, ...rest)
    },
  })
}
