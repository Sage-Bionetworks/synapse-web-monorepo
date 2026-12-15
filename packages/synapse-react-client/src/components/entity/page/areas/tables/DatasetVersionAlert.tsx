import FullWidthAlert from '@/components/FullWidthAlert/FullWidthAlert'
import { getEntityAreaPath } from '@/components/entity/page/entityPageAreas'
import { useGetVersions } from '@/synapse-queries/entity/useEntity'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import {
  EntityBundle,
  VersionableEntity,
} from '@sage-bionetworks/synapse-types'
import { useNavigate } from 'react-router'

export const DRAFT_DATASET_TITLE = 'This is a Draft Version of the Dataset'
export const DRAFT_DATASET_MESSAGE =
  'Administrators and Editors can edit this version and create a Stable Version for distribution. You can view Stable Versions in the Version History.'
export const STABLE_DATASET_TITLE =
  'This is the latest Stable Version of the Dataset'
export const STABLE_DATASET_MESSAGE =
  'Administrators and Editors can edit the Draft Version and update the latest Stable Version for distribution.'
export const OLD_STABLE_DATASET_TITLE =
  'There is a newer Stable Version of this Dataset'
export const OLD_STABLE_DATASET_MESSAGE =
  'Go to the latest Stable Version, or view the Version History for all versions.'
export const GO_TO_LATEST_STABLE_VERSION = 'Go to Latest Stable Version'
export const NO_STABLE_VERSIONS =
  'There are currently no Stable Versions of this Dataset'
export const GO_TO_DRAFT_VERSION = 'Go to the draft version'

export function getVersionHistoryButtonText(
  isVersionHistoryShown: boolean,
): string {
  return `${isVersionHistoryShown ? 'Hide' : 'Show'} Version History`
}

export type DatasetVersionAlertProps = {
  bundle: EntityBundle
  /** The version shown; undefined for the draft */
  versionNumber?: number
  isVersionHistoryShown: boolean
  onToggleVersionHistory: () => void
}

/**
 * Which version of a dataset is shown: its draft, which editors change and publish as stable versions, its latest
 * stable version (told only to editors), or an older stable version. Other entities get no alert.
 */
export default function DatasetVersionAlert({
  bundle,
  versionNumber,
  isVersionHistoryShown,
  onToggleVersionHistory,
}: DatasetVersionAlertProps) {
  const navigate = useNavigate()
  const isDataset = bundle.entityType === EntityType.dataset
  const entityId = bundle.entity.id!
  // The versions of a dataset, newest first, are its stable versions
  const { data: latestVersions } = useGetVersions(entityId, 0, 1, {
    enabled: isDataset,
  })
  if (!isDataset || !latestVersions) {
    return null
  }
  const latestStableVersion = latestVersions.results[0]?.versionNumber
  const versionHistoryButton = {
    text: getVersionHistoryButtonText(isVersionHistoryShown),
    onClick: onToggleVersionHistory,
  }

  if ((bundle.entity as VersionableEntity).isLatestVersion) {
    return (
      <FullWidthAlert
        variant="warning"
        isGlobal={false}
        title={DRAFT_DATASET_TITLE}
        description={DRAFT_DATASET_MESSAGE}
        primaryButtonConfig={versionHistoryButton}
        secondaryButtonConfig={{
          text: GO_TO_LATEST_STABLE_VERSION,
          isDisabled: latestStableVersion == null,
          tooltipText:
            latestStableVersion == null ? NO_STABLE_VERSIONS : undefined,
          onClick: () =>
            void navigate(
              getEntityAreaPath({
                entityId,
                entityType: EntityType.dataset,
                versionNumber: latestStableVersion,
                area: 'datasets',
              }),
            ),
        }}
      />
    )
  }
  if (versionNumber !== latestStableVersion) {
    return (
      <FullWidthAlert
        variant="warning"
        isGlobal={false}
        title={OLD_STABLE_DATASET_TITLE}
        description={OLD_STABLE_DATASET_MESSAGE}
        primaryButtonConfig={versionHistoryButton}
      />
    )
  }
  if (!bundle.permissions.canCertifiedUserEdit) {
    return null
  }
  return (
    <FullWidthAlert
      variant="info"
      isGlobal={false}
      title={STABLE_DATASET_TITLE}
      description={STABLE_DATASET_MESSAGE}
      primaryButtonConfig={versionHistoryButton}
      secondaryButtonConfig={{
        text: GO_TO_DRAFT_VERSION,
        onClick: () =>
          void navigate(
            getSynapsePlacePath({ entityId, isDraft: true, area: 'datasets' }),
          ),
      }}
    />
  )
}
