import { useGetVersions } from '@/synapse-queries/entity/useEntity'
import { useGetEntityBundle } from '@/synapse-queries/entity/useEntityBundle'
import {
  convertToEntityType,
  isDataset,
  isVersionableEntity,
} from '@/utils/functions/EntityTypeUtils'
import {
  EntityArea,
  getSynapsePlacePath,
  SynapsePlace,
} from '@/utils/places/SynapsePlaceToken'
import { isLink } from '@/utils/types/IsType'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  ALL_ENTITY_BUNDLE_FIELDS,
  EntityBundle,
  PaginatedResults,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import { getEntityArea, getEntityAreaPath } from './entityPageAreas'

export const ERROR_NO_LINK_DEFINED =
  'Warning: No target reference is defined for this link.'
export const ERROR_GENERIC_RELOAD =
  'An error occurred. Please try reloading the page.'

const ENTITY_ID_PATTERN = /^syn\d+$/i

export type EntityPageProject = {
  id: string
  name: string
  bundle?: EntityBundle
  /** Set when the project's bundle could not be loaded; the page still shows the target */
  error?: SynapseClientError
}

export type EntityPageTarget =
  | { status: 'loading' }
  /** Navigate here, replacing the current history entry */
  | { status: 'redirect'; path: string }
  | { status: 'error'; error: SynapseClientError | Error }
  | {
      status: 'ready'
      bundle: EntityBundle
      /** When `bundle` was loaded, in milliseconds since the epoch */
      bundleUpdatedAt?: number
      /** The version shown, or undefined for the current version */
      versionNumber?: number
      isCurrentVersion: boolean
      project: EntityPageProject
      /** Undefined for a project without an area in the URL: the page picks its default tab once tab visibility is known */
      area?: EntityArea
      areaToken?: string
    }

/** What has been loaded for a place so far; an error is only shown while its data is missing */
export type EntityPageTargetInputs = {
  bundle?: EntityBundle
  /** When `bundle` was loaded, in milliseconds since the epoch */
  bundleUpdatedAt?: number
  bundleError?: SynapseClientError | null
  /** The first page of the entity's versions, newest first */
  latestVersions?: PaginatedResults<VersionInfo>
  latestVersionsError?: SynapseClientError | null
  projectBundle?: EntityBundle
  projectBundleError?: SynapseClientError | null
}

/** The further requests the target depends on, given the place and its bundle */
type EntityPageTargetRequests = {
  latestVersions: boolean
  projectId?: string
}

function planEntityPageTarget(
  place: SynapsePlace,
  inputs: EntityPageTargetInputs,
): { target: EntityPageTarget; requests: EntityPageTargetRequests } {
  const requests: EntityPageTargetRequests = { latestVersions: false }
  const done = (target: EntityPageTarget) => ({ target, requests })
  const { entityId, versionNumber, isDraft, area, areaToken } = place
  const { bundle } = inputs

  if (!ENTITY_ID_PATTERN.test(entityId)) {
    return done({
      status: 'error',
      error: new SynapseClientError(
        404,
        `The entity ${entityId} was not found.`,
        '',
      ),
    })
  }
  if (!bundle) {
    return done(
      inputs.bundleError
        ? { status: 'error', error: inputs.bundleError }
        : { status: 'loading' },
    )
  }

  // A link to the current version opens the editable current entity; on the Datasets tab, a dataset's draft
  if (
    versionNumber != null &&
    isVersionableEntity(bundle.entity) &&
    bundle.entity.isLatestVersion
  ) {
    return done({
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId,
        isDraft: isDataset(bundle.entity) && area === 'datasets',
        area,
        areaToken,
      }),
    })
  }

  // SWC-6932: a dataset opens its latest stable version unless its draft was asked for on the Datasets tab
  if (
    isDataset(bundle.entity) &&
    versionNumber == null &&
    !(isDraft && area === 'datasets')
  ) {
    requests.latestVersions = true
    const { latestVersions, latestVersionsError } = inputs
    if (!latestVersions) {
      return done(
        latestVersionsError
          ? { status: 'error', error: latestVersionsError }
          : { status: 'loading' },
      )
    }
    const latestStableVersion = latestVersions.results[0]
    return done({
      status: 'redirect',
      path: latestStableVersion
        ? getEntityAreaPath({
            entityId,
            entityType: EntityType.dataset,
            versionNumber: latestStableVersion.versionNumber,
            area: 'datasets',
            areaToken: area === 'datasets' ? areaToken : undefined,
          })
        : getSynapsePlacePath({ entityId, isDraft: true, area: 'datasets' }),
    })
  }

  if (isLink(bundle.entity)) {
    const linkTarget = bundle.entity.linksTo
    if (!linkTarget?.targetId) {
      return done({ status: 'error', error: new Error(ERROR_NO_LINK_DEFINED) })
    }
    return done({
      status: 'redirect',
      path: getSynapsePlacePath({
        entityId: linkTarget.targetId,
        versionNumber: linkTarget.targetVersionNumber,
      }),
    })
  }

  const projectHeader = bundle.path.path.find(
    header => convertToEntityType(header.type) === EntityType.project,
  )
  if (!projectHeader) {
    return done({ status: 'error', error: new Error(ERROR_GENERIC_RELOAD) })
  }

  const entityType = convertToEntityType(bundle.entity.concreteType)
  // An entity that is not a project is always shown on its own tab, whatever tab the URL names
  const entityArea =
    entityType === EntityType.project ? undefined : getEntityArea(entityType)
  if (entityArea) {
    const entityAreaPath = getEntityAreaPath({
      entityId,
      entityType,
      versionNumber,
      isDraft: isDraft && entityArea === 'datasets',
      area: entityArea,
      areaToken: area === entityArea ? areaToken : undefined,
    })
    if (entityAreaPath !== getSynapsePlacePath(place)) {
      return done({ status: 'redirect', path: entityAreaPath })
    }
  }

  const { id, name } = projectHeader
  let project: EntityPageProject
  if (id === bundle.entity.id) {
    project = { id, name, bundle }
  } else {
    requests.projectId = id
    if (inputs.projectBundle) {
      project = { id, name, bundle: inputs.projectBundle }
    } else if (inputs.projectBundleError) {
      project = { id, name, error: inputs.projectBundleError }
    } else {
      return done({ status: 'loading' })
    }
  }

  return done({
    status: 'ready',
    bundle,
    bundleUpdatedAt: inputs.bundleUpdatedAt,
    versionNumber,
    isCurrentVersion: isVersionableEntity(bundle.entity)
      ? (bundle.entity.isLatestVersion ?? true)
      : true,
    project,
    area: entityArea ?? area,
    areaToken,
  })
}

/**
 * Resolves what the entity page of a `Synapse:` place shows: an
 * invalid ID is not found, a request for the current version, a Link, and a dataset without an explicit version
 * redirect, an entity that is not a project redirects to its own tab's path, and an entity outside a project is an
 * error. `loading` until every input the place needs is given.
 */
export function resolveEntityPageTarget(
  place: SynapsePlace,
  inputs: EntityPageTargetInputs,
): EntityPageTarget {
  return planEntityPageTarget(place, inputs).target
}

/** Loads what {@link resolveEntityPageTarget} needs for `place` and resolves it. */
export function useEntityPageTarget(place: SynapsePlace): EntityPageTarget {
  const { entityId, versionNumber } = place
  const bundleQuery = useGetEntityBundle(
    entityId,
    versionNumber,
    ALL_ENTITY_BUNDLE_FIELDS,
    { enabled: ENTITY_ID_PATTERN.test(entityId) },
  )
  const bundle = bundleQuery.data
  const { requests } = planEntityPageTarget(place, { bundle })
  const latestVersionsQuery = useGetVersions(entityId, 0, 1, {
    enabled: requests.latestVersions,
  })
  const projectBundleQuery = useGetEntityBundle(
    requests.projectId,
    undefined,
    ALL_ENTITY_BUNDLE_FIELDS,
    { enabled: requests.projectId != null },
  )

  return resolveEntityPageTarget(place, {
    bundle,
    bundleUpdatedAt: bundleQuery.dataUpdatedAt,
    bundleError: bundleQuery.error,
    latestVersions: latestVersionsQuery.data,
    latestVersionsError: latestVersionsQuery.error,
    projectBundle: projectBundleQuery.data,
    projectBundleError: projectBundleQuery.error,
  })
}
