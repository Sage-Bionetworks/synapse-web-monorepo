import { removeTrailingUndefinedElements } from '@/utils/functions/ArrayUtils'
import { parseEntityIdFromSqlStatement } from '@/utils/functions/index'
import { hashCode, normalizeNumericId } from '@/utils/functions/StringUtils'
import {
  USER_BUNDLE_MASK_IDENTITY_PROVIDERS,
  USER_BUNDLE_MASK_IS_ACT_MEMBER,
  USER_BUNDLE_MASK_IS_AR_REVIEWER,
  USER_BUNDLE_MASK_IS_CERTIFIED,
  USER_BUNDLE_MASK_IS_VERIFIED,
  USER_BUNDLE_MASK_ORCID,
  USER_BUNDLE_MASK_USER_PROFILE,
  USER_BUNDLE_MASK_VERIFICATION_SUBMISSION,
} from '@/utils/SynapseConstants'
import {
  type AccessApprovalNotificationRequest,
  AccessRequestListRequest,
  type AccessorGroupRequest,
  AddToDownloadListStatsRequest,
  type GetRepoV1VerificationSubmissionRequest,
  type RestrictableObjectType,
  type SubmissionPageRequest,
  DiscussionFilter as DiscussionFilterGenerated,
  DiscussionSearchRequest,
  DiscussionThreadOrder as DiscussionThreadOrderGenerated,
  EDucTemplateListRequest,
  EntityLookupRequest,
  FormTemplateSearchRequest,
  GetRepoV1DoiAssociationRequest,
  GetRepoV1DoiRequest,
  ListCurationTaskRequest,
  ListGridSessionsRequest,
  SuggestionQuery,
  UploadToTablePreviewRequest,
  type UserSubmissionSearchRequest,
  type TypeFilter,
  ViewEntityType,
} from '@sage-bionetworks/synapse-client'
import { OIDCAuthorizationRequest } from '@sage-bionetworks/synapse-client/generated/models/OIDCAuthorizationRequest'
import { PrincipalAliasRequest } from '@sage-bionetworks/synapse-client/generated/models/PrincipalAliasRequest'
import {
  AccessApprovalSearchRequest,
  AccessRequirementSearchRequest,
  AvailableFilesRequest,
  BatchFileRequest,
  DiscussionFilter,
  DiscussionReplyOrder,
  DiscussionThreadOrder,
  EntityBundleRequest,
  EntityChildrenRequest,
  FavoriteSortBy,
  FavoriteSortDirection,
  FileHandle,
  FileHandleAssociation,
  GetEvaluationParameters,
  GetProjectsParameters,
  ObjectType,
  QueryBundleRequest,
  ReferenceList,
  RestrictionInformationBatchRequest,
  RestrictionInformationRequest,
  SearchQuery,
  SessionHistoryRequest,
  SubmissionSearchRequest,
  SubscriptionObjectType,
  SubscriptionQuery,
  TraceEventsRequest,
  TYPE_FILTER,
  ViewColumnModelRequest,
  WikiPageKey,
} from '@sage-bionetworks/synapse-types'
import type { GetDockerTagsParams } from './docker/useGetDockerTag'
import type { WikiOwnerType, WikiPageReference } from './wiki/WikiPageReference'
import { SearchIndexQuery } from '@sage-bionetworks/synapse-client'
import { QueryKey } from '@tanstack/react-query'

const entityQueryKeyObjects = {
  /* Query key for all entities */
  all: { objectType: 'entity' },
  // Data for an entity
  entity: (id?: string, versionNumber?: string | number) => {
    const key: Record<string, unknown> = {
      ...entityQueryKeyObjects.all,
      id: id,
    }
    if (versionNumber) {
      key['version'] = versionNumber
    }
    return key
  },
  // List of Entity Versions
  versions: (id: string) => [entityQueryKeyObjects.entity(id), 'versions'],
  versionsQuery: (id: string, limit: number, offset: number) => [
    ...entityQueryKeyObjects.versions(id),
    {
      limit: limit,
      offset: offset,
    },
  ],
  // JSON Representation of an entity
  json: (id: string, versionNumber?: number) => [
    entityQueryKeyObjects.entity(id, versionNumber),
    'json',
  ],
  // actions required for all entities
  allActionsRequired: () => [entityQueryKeyObjects.all, 'actionsRequired'],
  // entity actions required
  actionsRequired: (id: string) => [
    entityQueryKeyObjects.entity(id),
    'actionsRequired',
  ],
  entityForum: (id: string) => [
    entityQueryKeyObjects.entity(id),
    'entityForum',
  ],
  entityChallenge: (id: string) => [
    entityQueryKeyObjects.entity(id),
    'entityChallenge',
  ],
  activity: (id: string, versionNumber?: number) => [
    entityQueryKeyObjects.entity(id, versionNumber),
    'activity',
  ],
  // Entity path
  path: (id: string) => [entityQueryKeyObjects.entity(id), 'path'],
  // Entity bundle
  bundle: (
    id: string | undefined,
    versionNumber: string | number | undefined,
    bundleRequest: EntityBundleRequest,
  ) => [
    entityQueryKeyObjects.entity(id, versionNumber),
    'entityBundle',
    bundleRequest,
  ],
  children: (request: EntityChildrenRequest, infinite: boolean) => [
    entityQueryKeyObjects.entity(request.parentId ?? 'root'),
    'children',
    { isInfinite: infinite, entityChildrenRequest: request },
  ],

  tableQueryResult: (
    queryBundleRequest: QueryBundleRequest,
    infinite: boolean,
  ) => [
    entityQueryKeyObjects.entity(queryBundleRequest.entityId),
    { type: 'tableQueryResult' },
    {
      isInfinite: infinite,
      tableQueryBundleRequest: queryBundleRequest,
    },
  ],

  tableQueryResultWithAsyncStatus: (
    queryBundleRequest: QueryBundleRequest,
    infinite: boolean,
  ) => [
    entityQueryKeyObjects.entity(queryBundleRequest.entityId),
    { type: 'tableQueryResult', withAsyncStatus: true },
    {
      isInfinite: infinite,
      tableQueryBundleRequest: queryBundleRequest,
    },
  ],

  fullTableQueryResult: (queryBundleRequest: QueryBundleRequest) => [
    entityQueryKeyObjects.entity(queryBundleRequest.entityId),
    { type: 'tableQueryResult', allResults: true },
    { tableQueryBundleRequest: queryBundleRequest },
  ],

  boundJSONSchema: (id: string) => [
    entityQueryKeyObjects.entity(id),
    'boundJSONSchema',
  ],

  schemaValidationResults: (id: string) => [
    entityQueryKeyObjects.entity(id),
    'schemaValidationResults',
  ],
  header: (id: string, versionNumber?: number) => [
    entityQueryKeyObjects.entity(id, versionNumber),
    'entityHeaders',
  ],
  headers: (references: ReferenceList) => [
    entityQueryKeyObjects.all,
    'entityHeaders',
    references,
  ],
  accessRequirements: (id: string) => [
    entityQueryKeyObjects.entity(id),
    'accessRequirements',
  ],
}

const downloadListQueryKeys = {
  /* Key used to invalidate all download list queries */
  base: 'downloadList',
  availableFiles: (request: AvailableFilesRequest) => [
    downloadListQueryKeys.base,
    'availableFiles',
    request,
  ],
  availableFilesInfinite: (request: AvailableFilesRequest) => [
    ...downloadListQueryKeys.availableFiles(request),
    'infinite',
  ],
  getActionsRequired: () => [downloadListQueryKeys.base, 'actionsRequired'],
  getActionsRequiredInfinite: () => [
    ...downloadListQueryKeys.getActionsRequired(),
    'infinite',
  ],
  getStatistics: () => [downloadListQueryKeys.base, 'statistics'],
}

const ACCESS_REQUIREMENT_QUERY_KEY = 'accessRequirement'
const ROOT_WIKI_PAGE_KEY_QUERY_KEY = 'rootWikiPageKey'
const WIKI_PAGE_QUERY_KEY = 'wikiPage'
const DATA_ACCESS_SUBMISSION_QUERY_KEY = 'dataAccessSubmission'
const DATA_ACCESS_REQUEST_QUERY_KEY = 'dataAccessRequest'
const EDUC_TEMPLATE_QUERY_KEY = 'eDucTemplate'
const FORM_TEMPLATE_QUERY_KEY = 'formTemplate'

/**
 * Returns a react-query Query Key.
 *
 * Co-location of react-query keys for queries related to Synapse data. Two objectives of this strategy are
 * - minimize the risk of inappropriate cache key collisions
 * - simplify clearing the appropriate query caches when the entity data is updated
 *
 * For more information, see https://tkdodo.eu/blog/leveraging-the-query-function-context
 */

/** The userId value used in query keys for data scoped to the signed-in user (e.g. the current user's bundle). */
export const CURRENT_USER_ID = 'current'

export class KeyFactory {
  accessToken: string | undefined = undefined
  constructor(accessToken: string | undefined) {
    this.accessToken = accessToken
  }

  /**
   * Returns a react-query Query Key. Prepends the key with the access token, so that the key is unique per-session.
   * Also removes trailing undefined elements from the passed args, so a key can be generated for query invalidation.
   * @param args
   * @private
   */
  private getKey(...args: unknown[]): QueryKey {
    return [
      this.accessToken == null
        ? 'anonymous'
        : btoa(String(hashCode(this.accessToken))),
      ...removeTrailingUndefinedElements(args),
    ]
  }

  private getKeyAnonymous(...args: unknown[]): QueryKey {
    return ['anonymous', ...removeTrailingUndefinedElements(args)]
  }

  public getFeatureFlagQueryKey() {
    return this.getKey('featureflag')
  }

  public getSynapseVersionQueryKey() {
    return this.getKeyAnonymous('synapseVersion')
  }

  public getAllEntityDataQueryKey() {
    return this.getKey(entityQueryKeyObjects.all)
  }

  /**
   * Polls of whether an entity's etag is still `etag`. Outside the entity's own keys, so the page reloading the
   * entity (after the user's own change) does not check it at the same time and find it changed before the page
   * shows the change.
   */
  public getEntityEtagPollQueryKey(entityId: string, etag: string) {
    return this.getKey(entityQueryKeyObjects.all, 'etagPoll', entityId, etag)
  }

  public getEntityQueryKey(id: string) {
    return this.getKey(entityQueryKeyObjects.entity(id))
  }

  public getEntityActivityQueryKey(id: string, versionNumber?: number) {
    return this.getKey(...entityQueryKeyObjects.activity(id, versionNumber))
  }

  public getAllEntityActionsRequiredQueryKey() {
    return this.getKey(...entityQueryKeyObjects.allActionsRequired())
  }

  public getEntityActionsRequiredQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.actionsRequired(id))
  }

  public getEntityChallengeQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.entityChallenge(id))
  }

  public getForumQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.entityForum(id))
  }

  public getEntityVersionQueryKey(
    id?: string,
    versionNumber?: string | number,
  ) {
    return this.getKey(entityQueryKeyObjects.entity(id, versionNumber))
  }

  public getEntityLookupQueryKey(entityLookupRequest: EntityLookupRequest) {
    return this.getKey(
      entityQueryKeyObjects.all,
      'entityLookup',
      entityLookupRequest,
    )
  }

  public getPaginatedEntityVersionsQueryKey(
    id: string,
    limit: number,
    offset: number,
  ) {
    return this.getKey(
      ...entityQueryKeyObjects.versionsQuery(id, limit, offset),
    )
  }
  public getEntityVersionsQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.versions(id))
  }

  public getEntityChildrenQueryKey(
    request: EntityChildrenRequest,
    infinite: boolean,
  ) {
    return this.getKey(...entityQueryKeyObjects.children(request, infinite))
  }

  public getEntityJsonQueryKey(
    id: string,
    versionNumber: number | undefined,
    includeDerivedAnnotations: boolean,
  ) {
    return this.getKey(...entityQueryKeyObjects.json(id, versionNumber), {
      includeDerivedAnnotations,
    })
  }

  public getEntityBundleQueryKey(
    id: string | undefined,
    version: number | undefined,
    bundleRequest: EntityBundleRequest,
  ) {
    return this.getKey(
      ...entityQueryKeyObjects.bundle(id, version, bundleRequest),
    )
  }

  public getEntityPathQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.path(id))
  }

  public getEntityACLQueryKey(id: string) {
    return this.getKey(entityQueryKeyObjects.entity(id), 'acl')
  }

  public getEntityAliasQueryKey(alias: string) {
    return this.getKey(entityQueryKeyObjects.all, 'alias', alias)
  }

  /** Without parameters, the prefix of the entity's evaluation lists for every set of parameters */
  public getEntityEvaluationsQueryKey(
    id: string,
    params?: GetEvaluationParameters,
  ) {
    return this.getKey(entityQueryKeyObjects.entity(id), 'evaluations', params)
  }

  public getEntityPermissionsQueryKey(id: string) {
    return this.getKey(entityQueryKeyObjects.entity(id), 'permissions')
  }

  public getEntityBoundJsonSchemaQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.boundJSONSchema(id))
  }

  public getEntitySchemaValidationResultsQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.schemaValidationResults(id))
  }

  public getEntityHeaderQueryKey(id: string, versionNumber?: number) {
    return this.getKey(...entityQueryKeyObjects.header(id, versionNumber))
  }

  public getEntityAccessRequirementsQueryKey(id: string) {
    return this.getKey(...entityQueryKeyObjects.accessRequirements(id))
  }

  public getEntityHeadersQueryKey(references: ReferenceList) {
    // TODO: invalidations should check all references
    return this.getKey(...entityQueryKeyObjects.headers(references))
  }

  public getAllTableQueryResultsKey() {
    return this.getKey(entityQueryKeyObjects.all, {
      type: 'tableQueryResult',
    })
  }

  /** Every table query result of the entity, keyed by the unversioned entity whatever version its SQL names */
  public getEntityTableQueryResultsKey(entityId: string) {
    return this.getKey(entityQueryKeyObjects.entity(entityId), {
      type: 'tableQueryResult',
    })
  }

  public getEntityTableQueryResultQueryKey(
    queryBundleRequest: QueryBundleRequest,
    infinite: boolean,
  ) {
    return this.getKey(
      ...entityQueryKeyObjects.tableQueryResult(queryBundleRequest, infinite),
    )
  }

  public getEntityTableQueryResultWithAsyncStatusQueryKey(
    queryBundleRequest: QueryBundleRequest,
    infinite: boolean,
  ) {
    return this.getKey(
      ...entityQueryKeyObjects.tableQueryResultWithAsyncStatus(
        queryBundleRequest,
        infinite,
      ),
    )
  }

  public getSearchQueryResultWithAsyncStatusQueryKey(
    request: SearchIndexQuery,
    infinite: boolean,
  ) {
    return this.getKey('searchQueryResult', infinite, request)
  }

  public getRootWikiPageKeyQueryKey(
    ownerObjectType: ObjectType,
    ownerObjectId: string,
  ) {
    return this.getKey(
      ROOT_WIKI_PAGE_KEY_QUERY_KEY,
      ownerObjectType,
      ownerObjectId,
    )
  }

  public getWikiPageQueryKey(wikiPageKey: WikiPageKey) {
    return this.getKey(
      WIKI_PAGE_QUERY_KEY,
      wikiPageKey.ownerObjectType,
      wikiPageKey.ownerObjectId,
      wikiPageKey.wikiPageId,
    )
  }

  public getWikiPageKey(ownerId: string, wikiPageId: string) {
    return this.getKey('ownerId', ownerId, 'wikiPageId', wikiPageId)
  }

  public getWikiAttachmentsQueryKey(wikiPageKey: WikiPageKey) {
    return this.getKey(
      WIKI_PAGE_QUERY_KEY,
      wikiPageKey.ownerObjectType,
      wikiPageKey.ownerObjectId,
      wikiPageKey.wikiPageId,
      'attachments',
    )
  }

  public getWikiHeaderTreeQueryKey(
    ownerObjectType: WikiOwnerType,
    ownerObjectId: string,
  ) {
    return this.getKey(
      WIKI_PAGE_QUERY_KEY,
      ownerObjectType,
      ownerObjectId,
      'headerTree',
    )
  }

  public getWikiOrderHintQueryKey(entityId: string) {
    return this.getKey(
      WIKI_PAGE_QUERY_KEY,
      ObjectType.ENTITY,
      entityId,
      'orderHint',
    )
  }

  public getWikiHistoryQueryKey(wikiPage: WikiPageReference) {
    return this.getKey(
      WIKI_PAGE_QUERY_KEY,
      wikiPage.ownerObjectType,
      wikiPage.ownerObjectId,
      wikiPage.wikiPageId,
      'history',
    )
  }

  public getWikiPageVersionQueryKey(
    wikiPage: WikiPageReference,
    wikiVersion: number,
  ) {
    return this.getKey(
      WIKI_PAGE_QUERY_KEY,
      wikiPage.ownerObjectType,
      wikiPage.ownerObjectId,
      wikiPage.wikiPageId,
      'version',
      wikiVersion,
    )
  }

  public getFullTableQueryResultQueryKey(
    queryBundleRequest: QueryBundleRequest,
    forceAnonymous: boolean,
  ) {
    if (forceAnonymous) {
      return this.getKeyAnonymous(
        ...entityQueryKeyObjects.fullTableQueryResult(queryBundleRequest),
      )
    } else {
      return this.getKey(
        ...entityQueryKeyObjects.fullTableQueryResult(queryBundleRequest),
      )
    }
  }

  public getDownloadListBaseQueryKey() {
    return this.getKey(downloadListQueryKeys.base)
  }

  public getDownloadListAvailableFilesQueryKey(request: AvailableFilesRequest) {
    return this.getKey(...downloadListQueryKeys.availableFiles(request))
  }

  public getDownloadListAvailableFilesInfiniteQueryKey(
    request: AvailableFilesRequest,
  ) {
    return this.getKey(...downloadListQueryKeys.availableFilesInfinite(request))
  }

  public getDownloadListActionsRequiredQueryKey() {
    return this.getKey(...downloadListQueryKeys.getActionsRequired())
  }
  public getDownloadListActionsRequiredInfiniteQueryKey() {
    return this.getKey(...downloadListQueryKeys.getActionsRequiredInfinite())
  }

  public getDownloadListStatisticsQueryKey() {
    return this.getKey(...downloadListQueryKeys.getStatistics())
  }

  public searchAccessApprovalsQueryKey(params?: AccessApprovalSearchRequest) {
    return this.getKey('accessApprovalSearch', params)
  }

  public getUserAccessApprovalQueryKey(submissionId: string) {
    return this.getKey('accessApproval', submissionId)
  }

  public getAccessRequirementQueryKey(id?: string) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, id)
  }

  public getAccessRequirementAclQueryKey(id: string) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, id, 'acl')
  }

  public searchAccessRequirementsQueryKey(
    params?: AccessRequirementSearchRequest,
  ) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, 'search', params)
  }

  public getAccessRequirementWikiPageKey(id: string) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, id, 'wikiPageKey')
  }

  /** One access requirement as the generated client types it; under the AR's key so its invalidations refresh it */
  public getGeneratedAccessRequirementQueryKey(id: string) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, id, 'generated')
  }

  public getAccessRequirementPermissionsQueryKey(id: string) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, id, 'permissions')
  }

  /** A team's access requirements; under the AR namespace so its invalidations refresh it */
  public getTeamAccessRequirementsQueryKey(teamId: string) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, 'team', teamId)
  }

  public getSubjectAccessRequirementsQueryKey(subject: {
    id: string
    type: RestrictableObjectType
  }) {
    return this.getKey(
      ACCESS_REQUIREMENT_QUERY_KEY,
      'subject',
      subject.type,
      subject.id,
    )
  }

  /** Under the statuses' key, so refreshing every AR status refreshes it too */
  public getAllAccessApprovalInfoQueryKey() {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, 'status', 'approvalInfo')
  }

  public getAccessApprovalInfoQueryKey(
    userId: string,
    accessRequirementIds: string[],
  ) {
    return this.getKey(
      ACCESS_REQUIREMENT_QUERY_KEY,
      'status',
      'approvalInfo',
      userId,
      accessRequirementIds,
    )
  }

  public getAllAccessorGroupsQueryKey() {
    return this.getKey('accessorGroups')
  }

  public getAccessorGroupsQueryKey(
    request: Omit<AccessorGroupRequest, 'nextPageToken'>,
  ) {
    return this.getKey('accessorGroups', request)
  }

  public getAccessApprovalNotificationsQueryKey(
    request: AccessApprovalNotificationRequest,
  ) {
    return this.getKey('accessApprovalNotifications', request)
  }

  public getAllVerificationSubmissionsQueryKey() {
    return this.getKey('verificationSubmissions')
  }

  public getVerificationSubmissionsQueryKey(
    request: Omit<GetRepoV1VerificationSubmissionRequest, 'limit' | 'offset'>,
  ) {
    return this.getKey('verificationSubmissions', request)
  }

  public getRestrictionInformationQueryKey(
    request: RestrictionInformationRequest,
  ) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, 'restrictionInformation', {
      ...request,
      // The ID may be a number, or a stringified number, or a synID. Transform to just a number to normalize the cache.
      objectId: normalizeNumericId(request.objectId),
    })
  }

  public getRestrictionInformationBatchQueryKey(
    request: RestrictionInformationBatchRequest,
  ) {
    const normalizedRequest: RestrictionInformationBatchRequest = {
      ...request,
      // The IDs may be number, or stringified numbers, or synIDs. Transform to normalize the cache.
      objectIds: request.objectIds.map(normalizeNumericId).map(String),
    }
    return this.getKey(
      ACCESS_REQUIREMENT_QUERY_KEY,
      'restrictionInformationBatch',
      normalizedRequest,
    )
  }

  public getAllAccessRequirementStatusesQueryKey() {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, 'status')
  }

  public getAccessRequirementStatusQueryKey(id: string) {
    return this.getKey(ACCESS_REQUIREMENT_QUERY_KEY, 'status', id)
  }

  public getDataAccessRequestForUpdateQueryKey(accessRequirementId: string) {
    return this.getKey(
      ACCESS_REQUIREMENT_QUERY_KEY,
      accessRequirementId,
      'dataAccessRequestForUpdate',
    )
  }

  public getAccessRequirementResearchProjectQueryKey(
    accessRequirementId: string,
  ) {
    return this.getKey(
      ACCESS_REQUIREMENT_QUERY_KEY,
      accessRequirementId,
      'researchProject',
    )
  }

  public getSortedAccessRequirementsAndStatusQueryKey(
    accessRequirementIds?: string[],
  ) {
    return this.getKey(
      ACCESS_REQUIREMENT_QUERY_KEY,
      'sortedByStatus',
      accessRequirementIds,
    )
  }

  // Returns key that can be used to invalidate all data access submission queries
  public getDataAccessSubmissionQueryKey() {
    return this.getKey(DATA_ACCESS_SUBMISSION_QUERY_KEY)
  }

  public getDataAccessSubmissionByIdQueryKey(id: string) {
    return this.getKey(DATA_ACCESS_SUBMISSION_QUERY_KEY, 'byId', id)
  }

  public searchDataAccessSubmissionQueryKey(params?: SubmissionSearchRequest) {
    return this.getKey(
      DATA_ACCESS_SUBMISSION_QUERY_KEY,
      'search',
      'reviewer',
      params,
    )
  }

  public searchDataAccessSubmissionUserRequestsQueryKey(
    params?: UserSubmissionSearchRequest,
  ) {
    return this.getKey(
      DATA_ACCESS_SUBMISSION_QUERY_KEY,
      'search',
      'user',
      params,
    )
  }

  public getPublicSubmissionInfoQueryKey(accessRequirementId: string) {
    return this.getKey('publicSubmissionInfo', accessRequirementId)
  }

  /** Under the reviewer search key, so submission state changes refresh it */
  public getAccessRequirementSubmissionsQueryKey(
    request: Omit<SubmissionPageRequest, 'nextPageToken'>,
  ) {
    return this.getKey(
      DATA_ACCESS_SUBMISSION_QUERY_KEY,
      'search',
      'reviewer',
      'accessRequirementSubmissions',
      request,
    )
  }

  /** Under the reviewer search key, so submission state changes refresh it */
  public getOpenSubmissionsQueryKey() {
    return this.getKey(
      DATA_ACCESS_SUBMISSION_QUERY_KEY,
      'search',
      'reviewer',
      'openSubmissions',
    )
  }

  public getDataAccessSubmissionForThreadQueryKey(threadId: string) {
    return this.getKey(DATA_ACCESS_SUBMISSION_QUERY_KEY, 'thread', threadId)
  }

  /**
   * Returns key that can be used to invalidate all data access request queries.
   *
   * Prefer a narrower key where one fits: this one also matches the eDUC preview, whose refetch
   * costs a server-side PDF render.
   */
  public getDataAccessRequestQueryKey() {
    return this.getKey(DATA_ACCESS_REQUEST_QUERY_KEY)
  }

  // Returns key that can be used to invalidate every data access request listing
  public getDataAccessRequestListQueryKey() {
    return this.getKey(DATA_ACCESS_REQUEST_QUERY_KEY, 'list')
  }

  public listDataAccessRequestsQueryKey(params?: AccessRequestListRequest) {
    return this.getKey(DATA_ACCESS_REQUEST_QUERY_KEY, 'list', params)
  }

  public listAllDataAccessRequestsQueryKey(
    params?: Omit<AccessRequestListRequest, 'nextPageToken'>,
  ) {
    return this.getKey(DATA_ACCESS_REQUEST_QUERY_KEY, 'list', 'all', params)
  }

  /**
   * The preview renders the request's own content, so it is deliberately a sibling of the
   * signature keys rather than a child: signature mutations must not invalidate it.
   */
  public getDataAccessRequestPreviewQueryKey(requestId: string) {
    return this.getKey(DATA_ACCESS_REQUEST_QUERY_KEY, requestId, 'preview')
  }

  public getDataAccessRequestSignatureQueryKey(requestId: string) {
    return this.getKey(DATA_ACCESS_REQUEST_QUERY_KEY, requestId, 'signature')
  }

  public getDataAccessRequestSignatureStatusQueryKey(requestId: string) {
    return this.getKey(
      DATA_ACCESS_REQUEST_QUERY_KEY,
      requestId,
      'signature',
      'status',
    )
  }

  public getDataAccessRequestSignatureFileHandleIdQueryKey(requestId: string) {
    return this.getKey(
      DATA_ACCESS_REQUEST_QUERY_KEY,
      requestId,
      'signature',
      'filehandleId',
    )
  }

  public getDataAccessRequestSignatureQuotaQueryKey(requestId: string) {
    return this.getKey(
      DATA_ACCESS_REQUEST_QUERY_KEY,
      requestId,
      'signature',
      'quota',
    )
  }

  public getDataAccessRequestSignaturePrecheckQueryKey(requestId: string) {
    return this.getKey(
      DATA_ACCESS_REQUEST_QUERY_KEY,
      requestId,
      'signature',
      'precheck',
    )
  }

  // Returns key that can be used to invalidate all eDUC template queries
  public getEDucTemplateQueryKey() {
    return this.getKey(EDUC_TEMPLATE_QUERY_KEY)
  }

  public listEDucTemplatesQueryKey(params?: EDucTemplateListRequest) {
    return this.getKey(EDUC_TEMPLATE_QUERY_KEY, 'list', params)
  }

  public getEDucTemplateValidationQueryKey(templateId: string) {
    return this.getKey(EDUC_TEMPLATE_QUERY_KEY, templateId, 'validation')
  }

  // Returns key that can be used to invalidate all form template queries, e.g. after a create/update
  public getFormTemplateQueryKey() {
    return this.getKey(FORM_TEMPLATE_QUERY_KEY)
  }

  public getFormTemplateByIdQueryKey(templateId: string) {
    return this.getKey(FORM_TEMPLATE_QUERY_KEY, templateId)
  }

  public getFormTemplateVersionQueryKey(
    templateId: string,
    versionNumber: number,
  ) {
    return this.getKey(
      FORM_TEMPLATE_QUERY_KEY,
      templateId,
      'version',
      versionNumber,
    )
  }

  public getFormTemplateVersionsQueryKey(templateId: string) {
    return this.getKey(FORM_TEMPLATE_QUERY_KEY, templateId, 'versions')
  }

  public searchFormTemplatesQueryKey(params?: FormTemplateSearchRequest) {
    return this.getKey(FORM_TEMPLATE_QUERY_KEY, 'search', params)
  }

  public getValidationSchemaQueryKey(schema$id: string) {
    return this.getKey('validationSchema', schema$id)
  }

  public getRegisteredSchemaQueryKey(schema$id: string) {
    return this.getKey('registeredSchema', schema$id)
  }

  public getPresignedUrlContentQueryKey(
    fileHandle: FileHandle,
    request: BatchFileRequest,
    maxSizeBytes?: number,
  ) {
    return this.getKey('presignedUrlContent', fileHandle, request, maxSizeBytes)
  }

  public getPresignedUrlFromFHAContentQueryKey(
    fileHandleAssociation: FileHandleAssociation,
    forceAnonymous: boolean,
  ) {
    if (forceAnonymous) {
      return this.getKeyAnonymous(
        'presignedUrlContentFromFHA',
        fileHandleAssociation,
      )
    } else {
      return this.getKey('presignedUrlContentFromFHA', fileHandleAssociation)
    }
  }

  public getPreviewTextQueryKey(fileHandleAssociation: FileHandleAssociation) {
    return this.getKey('previewText', fileHandleAssociation)
  }

  public getNotebookPreviewHtmlQueryKey(
    fileHandleAssociation: FileHandleAssociation,
  ) {
    return this.getKey('notebookPreviewHtml', fileHandleAssociation)
  }

  public getTiffPreviewPngQueryKey(
    fileHandleAssociation: FileHandleAssociation,
  ) {
    return this.getKey('tiffPreviewPng', fileHandleAssociation)
  }

  public getPresignedFileUrlQueryKey(
    fileHandleAssociation: FileHandleAssociation,
  ) {
    return this.getKey('presignedFileUrl', fileHandleAssociation)
  }

  public getPresignedUrlFromFHAJsonContentQueryKey(
    fileHandleAssociation: FileHandleAssociation,
    forceAnonymous: boolean,
  ) {
    if (forceAnonymous) {
      return this.getKeyAnonymous(
        'presignedUrlJsonContentFromFHA',
        fileHandleAssociation,
      )
    } else {
      return this.getKey(
        'presignedUrlJsonContentFromFHA',
        fileHandleAssociation,
      )
    }
  }

  public getStablePresignedUrlFromFHAQueryKey(
    fileHandleAssociation: FileHandleAssociation,
    forceAnonymous: boolean,
  ) {
    if (forceAnonymous) {
      return this.getKeyAnonymous(
        'stablePresignedUrlFromFHA',
        fileHandleAssociation,
      )
    } else {
      return this.getKey('stablePresignedUrlFromFHA', fileHandleAssociation)
    }
  }

  public getProfileImageQueryKey(userId: string) {
    return this.getKey('profileImageData', userId)
  }

  public getDefaultUploadDestinationQueryKey(containerEntityId: string) {
    return this.getKey('uploadDestination', 'default', containerEntityId)
  }

  public getUploadDestinationForStorageLocationQueryKey(
    parentId: string,
    storageLocationId: number,
  ) {
    return this.getKey('uploadDestination', parentId, storageLocationId)
  }

  public getForumModeratorsQueryKey(forumId: string) {
    return this.getKey('moderators', forumId)
  }

  public getForumMetadataQueryKey(forumId: string) {
    return this.getKey('forumThread', forumId, 'metadata')
  }

  public getAllForumThreadsQueryKey(forumId: string) {
    return this.getKey('forumthread', forumId)
  }

  public getForumThreadsQueryKey(
    forumId: string,
    limit: number,
    sort: DiscussionThreadOrder,
    ascending: boolean,
    filter?: DiscussionFilter,
  ) {
    return this.getKey('forumthread', forumId, {
      limit,
      filter,
      sort,
      ascending,
    })
  }

  public getForumThreadCountQueryKey(
    forumId: string,
    filter: DiscussionFilterGenerated,
  ) {
    return this.getKey('forumthread', forumId, 'count', filter)
  }

  public getThreadReplyCountQueryKey(
    threadId: string,
    filter: DiscussionFilterGenerated,
  ) {
    return this.getKey('reply', threadId, 'count', filter)
  }

  public getReplyBundleQueryKey(threadId: string, replyId: string) {
    return this.getKey('reply', threadId, 'bundle', replyId)
  }

  public getSubscriberCountQueryKey(
    objectId: string,
    objectType: SubscriptionObjectType,
  ) {
    return this.getKey('subscribers', objectId, objectType, 'count')
  }

  public getSubscribersInfiniteQueryKey(
    objectId: string,
    objectType: SubscriptionObjectType,
  ) {
    return this.getKey('subscribers', objectId, objectType, 'infinite')
  }

  public getEntityThreadsQueryKey(
    entityId: string,
    limit: number,
    sort: DiscussionThreadOrderGenerated,
    ascending: boolean,
  ) {
    return this.getKey('entitythread', entityId, {
      limit,
      sort,
      ascending,
    })
  }

  public getForumSearchQueryKey(
    forumId: string,
    discussionSearchRequest: DiscussionSearchRequest,
  ) {
    return this.getKey(
      'forumthread',
      'search',
      forumId,
      discussionSearchRequest,
    )
  }

  public getAllRepliesQueryKey(threadId: string) {
    return this.getKey('reply', threadId)
  }

  public getRepliesQueryKey(
    threadId: string,
    ascending?: boolean,
    limit?: number,
    sort?: DiscussionReplyOrder,
    filter?: DiscussionFilter,
  ) {
    return this.getKey('reply', threadId, { limit, filter, sort, ascending })
  }

  public getReplyQueryKey(
    threadId: string,
    replyId: string,
    messageKey: string,
  ) {
    return this.getKey('reply', threadId, { replyId, messageKey })
  }

  public getThreadQueryKey(threadId: string) {
    return this.getKey('thread', threadId)
  }

  public getThreadForSubmissionQueryKey(submissionId: string | number) {
    return this.getKey('thread', 'submission', submissionId)
  }

  public getThreadBodyQueryKey(threadId: string, messageKey: string) {
    return this.getKey('thread', threadId, messageKey)
  }

  public getMyOAuthClientsQueryKey() {
    return this.getKey('oauthClient')
  }

  public getOAuthClientQueryKey(clientId: string) {
    return this.getKey('oauthClient', clientId)
  }

  public getOAuthClientAclQueryKey(clientId: string) {
    return this.getKey('oauthClient', clientId, 'acl')
  }

  public getHasCurrentUserAuthorizedOAuthClientQueryKey(
    request: OIDCAuthorizationRequest,
  ) {
    return this.getKey('currentUserHasAuthorizedClient', request)
  }

  public getDOIAssociationQueryKey(request: GetRepoV1DoiAssociationRequest) {
    return this.getKey(['doi', request, 'association'])
  }

  public getDOIQueryKey(request: GetRepoV1DoiRequest) {
    return this.getKey(['doi', request])
  }

  public getAllSubscribersQueryKey() {
    return this.getKey('subscribers')
  }

  public getSubscribersQueryKey(
    objectId: string,
    objectType: SubscriptionObjectType,
  ) {
    return this.getKey('subscribers', objectId, objectType)
  }

  public getBaseSubscriptionQueryKey() {
    return this.getKey('subscription')
  }

  public getAllSubscriptionsQueryKey(query?: SubscriptionQuery) {
    return this.getKey('subscription', 'all', query)
  }

  public getSubscriptionQueryKey(
    objectId: string,
    objectType: SubscriptionObjectType,
  ) {
    return this.getKey('subscription', objectId, objectType)
  }

  public getSubscriptionByIdQueryKey(subscriptionId: string) {
    return this.getKey('subscription', 'id', subscriptionId)
  }

  public getSearchEntitiesQueryKey(query: SearchQuery) {
    return this.getKey('searchEntities', query)
  }

  public getSuggestionQueryKey(query: SuggestionQuery) {
    return this.getKey('suggestion', query)
  }

  public getTeamQueryKey(teamId: string) {
    return this.getKey('team', teamId)
  }

  public getTeamListQueryKey(teamIds: string) {
    return this.getKey('team', teamIds, 'teamList')
  }

  public getChallengeTeamListQueryKey(challengeId: string) {
    return this.getKey('challenge', challengeId, 'teamList')
  }

  public getTeamMembersQueryKey(teamId: string) {
    return this.getKey('team', teamId, 'membersList')
  }
  /** A team's members of one type matching a fragment, paged; within {@link getTeamMembersQueryKey} */
  public getTeamMembersInfiniteQueryKey(
    teamId: string,
    params: { memberType: string; fragment?: string },
  ) {
    return this.getKey('team', teamId, 'membersList', params)
  }

  public getTeamAclQueryKey(teamId: string) {
    return this.getKey('team', teamId, 'acl')
  }

  public getTeamOpenRequestsQueryKey(teamId: string) {
    return this.getKey('team', teamId, 'openRequests')
  }

  public getTeamOpenInvitationsQueryKey(teamId: string) {
    return this.getKey('team', teamId, 'openInvitations')
  }

  /** Every team search */
  public getAllTeamSearchQueryKey() {
    return this.getKey('teamSearch')
  }

  public getTeamSearchQueryKey(fragment: string, start: number) {
    return this.getKey('teamSearch', fragment, start)
  }

  public getTeamMemberCountQueryKey(teamId: string) {
    return this.getKey('team', teamId, 'memberCount')
  }

  public getTeamOpenRequestCountQueryKey(teamId: string) {
    return this.getKey('team', teamId, 'openRequestCount')
  }

  /** The signed-in user's open requests to join the teams they administer */
  public getOpenMembershipRequestCountQueryKey() {
    return this.getKey('openMembershipRequestCount')
  }

  public getIsUserMemberOfTeamQueryKey(teamId: string, userId: string) {
    return this.getKey('team', teamId, 'member', userId)
  }

  public getIsPrincipalIdSelfOrTeamMemberQueryKey(
    principalId: string,
    userId: string,
  ) {
    return this.getKey('principal', userId, principalId, 'isSelfOrTeamMember')
  }

  public getMembershipStatusQueryKey(teamId: string, userId?: string) {
    return this.getKey('team', teamId, 'membershipStatus', userId)
  }

  public getAllOpenMembershipInvitationsQueryKey() {
    return this.getKey('openMembershipInvitations')
  }

  public getAllOpenMembershipInvitationsForUserQueryKey(userId: string) {
    return this.getKey('openMembershipInvitations', userId)
  }

  public getFavoritesQueryKey() {
    return this.getKey('favorites')
  }

  public getUserFavoritesQueryKey(
    sort: FavoriteSortBy,
    sortDirection: FavoriteSortDirection,
  ) {
    return this.getKey('favorites', sort, sortDirection)
  }

  public getUserFavoritesInfiniteQueryKey(
    sort: FavoriteSortBy,
    sortDirection: FavoriteSortDirection,
  ) {
    return this.getKey('favorites', 'infinite', sort, sortDirection)
  }
  public getTrashCanItemsQueryKey() {
    return this.getKey('trashCan', 'list')
  }

  public getUserChallengesQueryKey(userId: string) {
    return this.getKey('userChallenges', userId)
  }
  public getPassingRecordQueryKey(userId: string) {
    return this.getKey('passingRecord', userId)
  }

  public getAllSubmissionTeamsQueryKeys() {
    return this.getKey('submissionTeams')
  }

  public getSubmissionTeamsQueryKey(
    challengeId: string,
    limit?: number,
    offset?: number,
  ) {
    return this.getKey('submissionTeams', challengeId, { limit, offset })
  }

  public getUserProjectsQueryKey(
    userId: string,
    projectParams: GetProjectsParameters,
  ) {
    return this.getKey('userProjects', userId, projectParams)
  }

  public getAllUserTeamsQueryKey() {
    return this.getKey('userTeams')
  }

  public getUserTeamsQueryKey(userId: string) {
    return this.getKey('userTeams', userId)
  }

  public getUserTeamsByNameQueryKey(userId: string) {
    return this.getKey('userTeams', userId, 'byName')
  }

  public getPersonalAccessTokensQueryKey() {
    return this.getKey('personalAccessTokens')
  }

  /** Prefix matching every page of the signed-in user's projects, whatever the parameters */
  public getAllMyProjectsQueryKey() {
    return this.getKey('myProjects')
  }

  public getMyProjectsQueryKey(params?: GetProjectsParameters) {
    return this.getKey('myProjects', params)
  }

  public getNotificationEmailQueryKey() {
    return this.getKey('notificationEmail')
  }

  public getCurrentUserProfileQueryKey() {
    return this.getKey('user', 'current', 'profile')
  }

  /** Prefix matching every user bundle query for the user, regardless of the requested mask. */
  public getAllUserBundleQueryKey(userId: string) {
    return this.getKey('user', userId, 'bundle')
  }

  public getUserBundleQueryKey(userId: string, mask: number) {
    // Convert the mask into an object, where the field is only included (with value true) iff the bit in the mask is set
    const maskObject = {
      ...((mask & USER_BUNDLE_MASK_USER_PROFILE) !== 0
        ? { isUserProfile: true }
        : undefined),
      ...((mask & USER_BUNDLE_MASK_ORCID) !== 0
        ? { isOrcId: true }
        : undefined),
      ...((mask & USER_BUNDLE_MASK_VERIFICATION_SUBMISSION) !== 0
        ? { isVerificationSubmission: true }
        : undefined),
      ...((mask & USER_BUNDLE_MASK_IS_CERTIFIED) !== 0
        ? { isCertified: true }
        : undefined),
      ...((mask & USER_BUNDLE_MASK_IS_VERIFIED) !== 0
        ? { isVerified: true }
        : undefined),
      ...((mask & USER_BUNDLE_MASK_IS_ACT_MEMBER) !== 0
        ? { isACT: true }
        : undefined),
      ...((mask & USER_BUNDLE_MASK_IS_AR_REVIEWER) !== 0
        ? { isARReviewer: true }
        : undefined),
      ...((mask & USER_BUNDLE_MASK_IDENTITY_PROVIDERS) !== 0
        ? { isIdentityProviders: true }
        : undefined),
    }
    return [...this.getAllUserBundleQueryKey(userId), maskObject]
  }

  public getUserProfileQueryKey(userId: string) {
    return this.getKey('user', userId, 'profile')
  }

  public getUserProfilesWithProfilePicAttachedQueryKey(principalIds: string[]) {
    return this.getKey('userProfilesWithProfilePicAttached', principalIds)
  }

  public getPrincipalAliasQueryKey(request: PrincipalAliasRequest) {
    return this.getKey('principalAlias', request)
  }

  public getUserGroupHeaderQueryKey(id: string) {
    return this.getKey('userGroupHeader', id)
  }

  public getUserGroupHeaderBatchQueryKey(id: string[]) {
    return this.getKey('userGroupHeaderBatch', id)
  }
  public getUserGroupHeaderWithAliasQueryKey(aliases: string[]) {
    return this.getKey('userGroupHeader', aliases)
  }

  public getUserGroupHeaderSearchQueryKey(
    prefix: string,
    filter?: TYPE_FILTER,
  ) {
    return this.getKey('userGroupHeader', 'search', prefix, filter)
  }

  public getTwoFactorAuthStatusQueryKey() {
    return this.getKey('twoFactorAuthStatus')
  }

  public getBatchOfFiles(request: BatchFileRequest) {
    return this.getKey('fileBatch', request)
  }

  public getFileHandleQueryKey(fileHandleId: string) {
    return this.getKey('fileHandle', fileHandleId)
  }

  public getChatAgentTraceKey(request: TraceEventsRequest) {
    return this.getKey('chatbotTraceEvents', request)
  }

  public getTermsOfServiceInfoKey() {
    return this.getKey('termsOfServiceInfo')
  }

  public getTermsOfServiceStatus() {
    return this.getKey('termsOfServiceStatus')
  }

  public getRealmPrincipalsQueryKey() {
    return this.getKey('realmPrincipals')
  }

  public getCurrentRealmQueryKey() {
    return this.getKey('currentRealm')
  }

  public getRealmByIdQueryKey(realmId: string) {
    return this.getKey('realm', realmId)
  }

  public getProjectStorageUsageKey(projectId: string) {
    return this.getKey('projectstorageusage', projectId)
  }
  /** Prefix of every page of a Docker repository's tags */
  public getDockerTagsQueryKey(id: string) {
    return this.getKey('dockerTag', id)
  }
  public getPaginatedDockerTagQueryKey(
    id: string,
    params: Required<Omit<GetDockerTagsParams, 'entityId'>>,
  ) {
    return this.getKey('dockerTag', id, params)
  }

  public getDefaultColumnModelsQueryKey(
    viewEntityType?: ViewEntityType,
    viewTypeMask?: number,
  ) {
    return this.getKey('defaultColumnModels', viewEntityType, viewTypeMask)
  }

  public getAnnotationColumnModelsQueryKey(
    request: Omit<ViewColumnModelRequest, 'nextPageToken'>,
  ) {
    return this.getKey('annotationColumnModels', request)
  }

  public getEvaluationByIdQueryKey(evalId: string) {
    return this.getKey('evaluation', evalId)
  }
  public getEvaluationsQueryKey(request: GetEvaluationParameters) {
    return this.getKey('evaluation', 'paginated', request)
  }

  public getEvaluationRoundsQueryKey(evaluationId: string) {
    return this.getKey('evaluation', evaluationId, 'rounds')
  }

  public getEvaluationAccessQueryKey(evalId: string, accessType: string) {
    return this.getKey('evaluation', evalId, 'access', accessType)
  }

  public getEvaluationAclQueryKey(evalId: string) {
    return this.getKey('evaluation', evalId, 'acl')
  }

  public getUserEvaluationPermissionsQueryKey(evalId: string) {
    return this.getKey('evaluation', evalId, 'permissions')
  }

  /** Prefix of every evaluation query */
  public getAllEvaluationsQueryKey() {
    return this.getKey('evaluation')
  }

  public chatAgentSessionHistoryQueryKey(params?: SessionHistoryRequest) {
    return this.getKey('chatHistory', params)
  }

  public getWebhooksQueryKey() {
    return this.getKey('webhooks')
  }

  public getGithubLatestTagKey(repoOwner: string, repoName: string) {
    return this.getKey('githubLatestTag', repoOwner, repoName)
  }

  public getFileContentKey(fileURL?: string) {
    return this.getKey('fileContent', fileURL)
  }

  public getPortalKey(portalId: string) {
    return this.getKey('portal', portalId)
  }

  public getPortalPermissionsKey(portalId: string) {
    return this.getKey('portal', portalId, 'permissions')
  }

  public getPortalAclQueryKey(portalId: string) {
    return this.getKey('portal', portalId, 'acl')
  }

  public getListPortalsQueryKey() {
    return this.getKey('portal', 'list')
  }

  public getGridSessionKey(sessionId: string) {
    return this.getKey('gridSession', sessionId)
  }

  public getGridSessionListKey(request?: ListGridSessionsRequest) {
    return this.getKey('gridSession', 'list', request)
  }

  public getGridReplicaListKey(sessionId: string) {
    return this.getKey('gridSession', sessionId, 'replicas')
  }

  public getGridSourceStatusKey(sessionId: string) {
    return this.getKey('gridSession', sessionId, 'sourceStatus')
  }

  public getCurationTaskIdKey(taskId: number) {
    return this.getKey('curationTask', taskId)
  }

  public getCurationTaskIdTaskKey(taskId: number) {
    return this.getKey('curationTask', taskId, 'task')
  }

  public getCurationTaskIdStatusKey(taskId: number) {
    return this.getKey('curationTask', taskId, 'status')
  }

  public getCurationTaskListKey(request: ListCurationTaskRequest) {
    return this.getKey('curationTask', 'list', request)
  }

  public getAllCurationTaskListKey() {
    return this.getKey('curationTask', 'list')
  }

  public getCsvPreviewQueryKey(request: UploadToTablePreviewRequest) {
    return this.getKey('csvPreview', request)
  }

  public getAddToDownloadListStatsQueryKey(
    addToDownloadListStatsRequest: AddToDownloadListStatsRequest,
  ) {
    // Retrieve the entityId from the request so that changes to the entity can invalidate this query
    const entityId =
      addToDownloadListStatsRequest.request?.parentId ??
      parseEntityIdFromSqlStatement(
        addToDownloadListStatsRequest?.request?.query?.sql ?? '',
      )
    return this.getKey(
      entityQueryKeyObjects.entity(entityId),
      'addToDownloadListStats',
      addToDownloadListStatsRequest,
    )
  }

  public getAsyncJobStatusQueryKey(jobId: string) {
    return this.getKey('asyncJobStatus', jobId)
  }

  public getListOrganizationsQueryKey() {
    return this.getKey('jsonSchema', 'organization', 'list')
  }

  public getListJsonSchemasQueryKey(organizationName: string) {
    return this.getKey('jsonSchema', 'list', organizationName)
  }

  public getListJsonSchemaVersionsQueryKey(
    organizationName: string,
    schemaName: string,
  ) {
    return this.getKey(
      'jsonSchema',
      'version',
      'list',
      organizationName,
      schemaName,
    )
  }

  public getAllUploadDestinationsQueryKey() {
    return this.getKey('uploadDestination')
  }

  public getMyStorageLocationSettingsQueryKey() {
    return this.getKey('storageLocation', 'mine')
  }

  public getChallengeRegistratableTeamsQueryKey(challengeId: string) {
    return this.getKey('challenge', challengeId, 'registratableTeams')
  }

  public getAvailableEvaluationsQueryKey(evaluationIds?: string[]) {
    return this.getKey('evaluation', 'available', { evaluationIds })
  }

  /** Without a team ID, the key of every team's eligibility for the evaluation */
  public getTeamSubmissionEligibilityQueryKey(
    evaluationId: string,
    teamId?: string,
  ) {
    return this.getKey(
      'evaluation',
      evaluationId,
      'teamSubmissionEligibility',
      teamId,
    )
  }

  /**
   * Evaluations whose content source is the entity and whose permissions the user can change.
   * Also the prefix of {@link getAllEntityShareableEvaluationsQueryKey}.
   */
  public getEntityShareableEvaluationsQueryKey(entityId: string) {
    return this.getKey(
      entityQueryKeyObjects.entity(entityId),
      'shareableEvaluations',
    )
  }

  /** Every page of the evaluations of {@link getEntityShareableEvaluationsQueryKey} */
  public getAllEntityShareableEvaluationsQueryKey(entityId: string) {
    return this.getKey(
      entityQueryKeyObjects.entity(entityId),
      'shareableEvaluations',
      'all',
    )
  }

  /** Every page of a search of user and team headers by name prefix, from the result offset `start` */
  public getUserGroupHeaderSearchInfiniteQueryKey(
    prefix: string,
    typeFilter: TypeFilter,
    start: number,
  ) {
    return this.getKey(
      'userGroupHeader',
      'searchInfinite',
      prefix,
      typeFilter,
      start,
    )
  }
}
