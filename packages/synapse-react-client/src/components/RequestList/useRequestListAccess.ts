import SynapseClient from '@/synapse-client'
import {
  useGetAccessRequirementStatuses,
  useGetEntityHeaders,
  useGetRestrictionInformationBatch,
} from '@/synapse-queries'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AccessRequirement,
  AccessRequirementStatus,
  Dataset,
  DATASET_CONCRETE_TYPE_VALUE,
  EntityHeader,
  MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  ManagedACTAccessRequirement,
  ManagedACTAccessRequirementStatus,
  RestrictableObjectType,
  SELF_SIGN_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  SubmissionState,
  TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'
import { RequestListItem } from './RequestListStore'

/**
 * How a requirement is completed:
 *  - terms: click-through terms the person accepts themself (SelfSign, TermsOfUse)
 *  - committee: a data access request a committee reviews (ManagedACT without e-signature)
 *  - other: everything the Request List wizard does not cover itself (ACT out of band, Lock,
 *    form-driven requirements, e-signed data use certificates); the standard per-requirement
 *    flow is offered for these
 */
export type RequirementKind = 'terms' | 'committee' | 'other'

export type RequirementGroup = {
  /** The access requirement id, as a string */
  id: string
  accessRequirement: AccessRequirement
  kind: RequirementKind
  /** The collected items this requirement covers, in list order */
  items: RequestListItem[]
  /** Every entity (collected, or expanded from a collected dataset) under this requirement */
  objectIds: string[]
  /** Whether the person already meets the requirement (approval or exemption) */
  isMet: boolean
  status?: AccessRequirementStatus | ManagedACTAccessRequirementStatus
}

export type RequestListAccess = {
  isLoading: boolean
  error?: Error
  /** Entity headers by id, for every collected item that could be read */
  headers: Record<string, EntityHeader>
  /** Collected items whose header could not be fetched: deleted, or not visible to this person */
  unreadableItems: RequestListItem[]
  /** One group per distinct access requirement, however many items it covers */
  groups: RequirementGroup[]
  /** Collected items under no requirement at all */
  openItems: RequestListItem[]
  refetch: () => void
}

export function classifyRequirement(ar: AccessRequirement): RequirementKind {
  switch (ar.concreteType) {
    case SELF_SIGN_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
    case TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
      return 'terms'
    case MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE:
      return (ar as ManagedACTAccessRequirement).eDucTemplateId
        ? 'other'
        : 'committee'
    default:
      return 'other'
  }
}

/** A committee requirement needs a (new) request unless it is approved or a submission is under review. */
export function committeeNeedsRequest(
  status?: AccessRequirementStatus | ManagedACTAccessRequirementStatus,
): boolean {
  if (!status) {
    return false
  }
  if (status.isApproved) {
    return false
  }
  const state = (status as ManagedACTAccessRequirementStatus)
    .currentSubmissionStatus?.state
  return state !== SubmissionState.SUBMITTED
}

const KIND_ORDER: Record<RequirementKind, number> = {
  terms: 0,
  committee: 1,
  other: 2,
}

function isDefined<T>(value: T | undefined): value is T {
  return value !== undefined
}

/**
 * Resolves what the collected items ask of the person: the entity headers, the datasets expanded to
 * their files, the restriction information of every object (one batch), then each distinct access
 * requirement with the items it covers and the person's status on it.
 */
export function useRequestListAccess(
  items: RequestListItem[],
): RequestListAccess {
  const { accessToken, keyFactory } = useSynapseContext()
  const ids = useMemo(() => items.map(item => item.id), [items])

  const headersQuery = useGetEntityHeaders(
    ids.map(id => ({ targetId: id })),
    { enabled: ids.length > 0 },
  )
  const headers = useMemo(() => {
    const byId: Record<string, EntityHeader> = {}
    headersQuery.data?.results.forEach(header => {
      byId[header.id] = header
    })
    return byId
  }, [headersQuery.data])

  // A dataset is a list of file references; its files carry the restrictions.
  const datasetIds = useMemo(
    () =>
      ids.filter(id => headers[id]?.type === DATASET_CONCRETE_TYPE_VALUE),
    [ids, headers],
  )
  const datasetQueries = useQueries({
    queries: datasetIds.map(id => ({
      queryKey: keyFactory.getEntityQueryKey(id),
      queryFn: () => SynapseClient.getEntity<Dataset>(accessToken, id),
    })),
  })
  const datasetItems = datasetQueries.map(query => query.data?.items)

  // objectId -> the collected items that bring it in (itself, or the dataset that lists it)
  const { objectIds, owners } = useMemo(() => {
    const owners = new Map<string, Set<string>>()
    const addOwner = (objectId: string, itemId: string) => {
      const set = owners.get(objectId) ?? new Set<string>()
      set.add(itemId)
      owners.set(objectId, set)
    }
    ids.forEach(id => addOwner(id, id))
    datasetItems.forEach((refs, index) => {
      refs?.forEach(ref => addOwner(ref.entityId, datasetIds[index]))
    })
    return { objectIds: Array.from(owners.keys()), owners }
    // datasetItems is rebuilt every render; its contents are what matters here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, datasetIds, JSON.stringify(datasetItems)])

  const restrictionQuery = useGetRestrictionInformationBatch(
    { restrictableObjectType: RestrictableObjectType.ENTITY, objectIds },
    { enabled: objectIds.length > 0 },
  )

  // accessRequirementId -> the objects it applies to, and whether the person meets it
  const requirementIndex = useMemo(() => {
    const byAr = new Map<string, { objectIds: string[]; isMet: boolean }>()
    restrictionQuery.data?.restrictionInformation.forEach(info => {
      const objectId = `syn${info.objectId}`
      info.restrictionDetails.forEach(detail => {
        const key = String(detail.accessRequirementId)
        const entry = byAr.get(key) ?? { objectIds: [], isMet: true }
        if (!entry.objectIds.includes(objectId)) {
          entry.objectIds.push(objectId)
        }
        entry.isMet = entry.isMet && detail.isMet
        byAr.set(key, entry)
      })
    })
    return byAr
  }, [restrictionQuery.data])
  const requirementIds = useMemo(
    () => Array.from(requirementIndex.keys()),
    [requirementIndex],
  )

  const requirementQueries = useQueries({
    queries: requirementIds.map(id => ({
      queryKey: keyFactory.getAccessRequirementQueryKey(id),
      queryFn: () =>
        SynapseClient.getAccessRequirementById<AccessRequirement>(
          accessToken,
          id,
        ),
    })),
  })
  const statusQueries = useGetAccessRequirementStatuses<
    AccessRequirementStatus | ManagedACTAccessRequirementStatus
  >(requirementIds)

  const requirements = requirementQueries.map(query => query.data)
  const statuses = statusQueries.map(query => query.data)

  const groups = useMemo<RequirementGroup[]>(() => {
    const result = requirementIds
      .map((id, index): RequirementGroup | undefined => {
        const accessRequirement = requirements[index]
        const entry = requirementIndex.get(id)
        if (!accessRequirement || !entry) {
          return undefined
        }
        const itemIds = new Set<string>()
        entry.objectIds.forEach(objectId =>
          owners.get(objectId)?.forEach(itemId => itemIds.add(itemId)),
        )
        return {
          id,
          accessRequirement,
          kind: classifyRequirement(accessRequirement),
          items: items.filter(item => itemIds.has(item.id)),
          objectIds: entry.objectIds,
          isMet: entry.isMet,
          status: statuses[index],
        }
      })
      .filter(isDefined)
    result.sort((a, b) => {
      const byKind = KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
      if (byKind !== 0) {
        return byKind
      }
      return a.accessRequirement.name.localeCompare(b.accessRequirement.name)
    })
    return result
    // requirements and statuses are rebuilt every render; their contents are what matters here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    requirementIds,
    requirementIndex,
    owners,
    items,
    JSON.stringify(requirements),
    JSON.stringify(statuses),
  ])

  const isLoading =
    headersQuery.isLoading ||
    datasetQueries.some(query => query.isLoading) ||
    restrictionQuery.isLoading ||
    requirementQueries.some(query => query.isLoading) ||
    statusQueries.some(query => query.isLoading)

  const unreadableItems = useMemo(
    () =>
      headersQuery.data ? items.filter(item => !headers[item.id]) : [],
    [headersQuery.data, items, headers],
  )

  const openItems = useMemo(() => {
    if (isLoading || !restrictionQuery.data) {
      return []
    }
    const covered = new Set<string>()
    groups.forEach(group => group.items.forEach(item => covered.add(item.id)))
    return items.filter(item => !covered.has(item.id) && headers[item.id])
  }, [isLoading, restrictionQuery.data, groups, items, headers])

  const error =
    headersQuery.error ??
    restrictionQuery.error ??
    requirementQueries.find(query => query.error)?.error ??
    statusQueries.find(query => query.error)?.error ??
    undefined

  const refetch = () => {
    void restrictionQuery.refetch()
    statusQueries.forEach(query => void query.refetch())
  }

  return {
    isLoading,
    error: error ?? undefined,
    headers,
    unreadableItems,
    groups,
    openItems,
    refetch,
  }
}
