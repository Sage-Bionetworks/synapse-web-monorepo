import { CopyToClipboardIcon } from '@/components/CopyToClipboardIcon'
import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import {
  CONFIRM_DELETE_ENTITY_TITLE,
  DELETE_ENTITY_BUTTON_TEXT,
} from '@/components/entity/actions/dialogs/DeleteEntityDialog'
import { useEntityActionPreflight } from '@/components/entity/actions/useEntityActionPreflight'
import {
  getEntityArea,
  getEntityAreaPath,
} from '@/components/entity/page/entityPageAreas'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useGetDOIAssociation } from '@/synapse-queries/doi/useDOI'
import { useDeleteEntityVersion } from '@/synapse-queries/entity/useDeleteEntityVersion'
import { useGetVersionsInfinite } from '@/synapse-queries/entity/useEntity'
import { calculateFriendlyFileSize } from '@/utils/functions/calculateFriendlyFileSize'
import { formatDate } from '@/utils/functions/DateFormatter'
import { isTableType } from '@/utils/functions/EntityTypeUtils'
import Close from '@mui/icons-material/Close'
import Delete from '@mui/icons-material/Delete'
import Edit from '@mui/icons-material/Edit'
import {
  Button,
  IconButton,
  Link,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import { DoiObjectType, EntityType } from '@sage-bionetworks/synapse-client'
import {
  UserEntityPermissions,
  VersionableEntity,
  VersionInfo,
} from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import EditVersionInfoDialog, {
  EDIT_VERSION_INFO_TITLE,
} from './EditVersionInfoDialog'

export const VERSION_HISTORY_TITLE = 'Version History'
export const CLOSE_VERSION_HISTORY_LABEL = 'Close version history'
export const GO_TO_CURRENT_VERSION = 'Go to the current version'
export const GO_TO_DRAFT_VERSION = 'Go to the draft version'
export const EDIT_VERSION_INFO_TOOLTIP =
  'Edit the current version label and comment'
export const NO_VERSIONS_FOUND = 'No versions found'
/** Versions fetched per page; each row fetches its own DOI, so pages stay small */
export const VERSION_HISTORY_PAGE_SIZE = 100
export const MORE_VERSIONS_BUTTON_TEXT = 'More...'
export const CONFIRM_DELETE_VERSION_MESSAGE =
  'Are you sure you want to delete this version?'
export const DOI_ORG = 'https://doi.org/'
export const getDeleteVersionLabel = (versionNumber: number) =>
  `Delete version ${versionNumber}`
export const getVersionDeletedMessage = (
  versionNumber: number,
  entityId: string,
) => `Version ${versionNumber} of ${entityId} deleted`

export type EntityVersionHistoryProps = {
  /** The version the page shows */
  entity: VersionableEntity
  entityType: EntityType
  /** The version the page shows; undefined when it shows the current version */
  versionNumber?: number
  /** Whether the page shows the entity's current version */
  isCurrentVersion: boolean
  permissions: UserEntityPermissions
  /** Hides the panel; without it the panel has no close button */
  onClose?: () => void
}

/**
 * The versions of an entity, newest first, each linking to its page, with the version the page shows highlighted.
 * Editors may delete versions and edit the label and comment of the current version.
 */
export default function EntityVersionHistory(props: EntityVersionHistoryProps) {
  const {
    entity,
    entityType,
    versionNumber,
    isCurrentVersion,
    permissions,
    onClose,
  } = props
  const entityId = entity.id!
  const navigate = useNavigate()
  const isTable = isTableType(entityType)
  const canEdit = permissions.canCertifiedUserEdit
  const area = getEntityArea(entityType)
  // A dataset's current version is its draft
  const isDataset = entityType === EntityType.dataset
  const currentVersionPath = getEntityAreaPath({
    entityId,
    entityType,
    area,
    isDraft: isDataset,
  })

  const [isEditingVersionInfo, setIsEditingVersionInfo] = useState(false)
  const [versionToDelete, setVersionToDelete] = useState<number>()
  const preflight = useEntityActionPreflight(permissions)

  const {
    data,
    isLoading,
    error: versionsError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useGetVersionsInfinite(entityId, {}, VERSION_HISTORY_PAGE_SIZE)
  const versions = data?.pages.flatMap(page => page.results) ?? []

  // The newest version of a table is a snapshot, not the current version the page shows without a version number
  const selectedVersionNumber =
    versionNumber ?? (isTable ? undefined : versions[0]?.versionNumber)
  const isShowingOlderVersion = !isCurrentVersion
  const canEditVersionInfo = isCurrentVersion && canEdit && !isTable

  const {
    mutate: deleteVersion,
    isPending: isDeleting,
    error: deleteError,
  } = useDeleteEntityVersion({
    onSuccess: (_data, deleted) => {
      displayToast(
        getVersionDeletedMessage(deleted.versionNumber, entityId),
        'info',
      )
      // SWC-4002: the page cannot keep showing a version that no longer exists
      if (deleted.versionNumber === selectedVersionNumber) {
        void navigate(currentVersionPath)
      }
    },
  })

  return (
    <Stack spacing={1}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Typography variant="headline3" component="h2">
          {VERSION_HISTORY_TITLE}
        </Typography>
        {onClose && (
          <IconButton
            aria-label={CLOSE_VERSION_HISTORY_LABEL}
            onClick={onClose}
          >
            <Close />
          </IconButton>
        )}
      </Stack>
      {deleteError && <ErrorBanner error={deleteError} />}
      {isShowingOlderVersion && (
        <Link component={RouterLink} to={currentVersionPath}>
          {isDataset ? GO_TO_DRAFT_VERSION : GO_TO_CURRENT_VERSION}
        </Link>
      )}
      {canEditVersionInfo && (
        <div>
          <Tooltip title={EDIT_VERSION_INFO_TOOLTIP} describeChild>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Edit />}
              onClick={() =>
                preflight.runChecked('upload', () =>
                  setIsEditingVersionInfo(true),
                )
              }
            >
              {EDIT_VERSION_INFO_TITLE}
            </Button>
          </Tooltip>
        </div>
      )}
      {isLoading && <SynapseSpinner />}
      {versionsError && <ErrorBanner error={versionsError} />}
      {data && versions.length === 0 && (
        <Typography variant="body1">{NO_VERSIONS_FOUND}</Typography>
      )}
      {versions.length > 0 && (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Version</TableCell>
              <TableCell>Label</TableCell>
              <TableCell>Modified By</TableCell>
              <TableCell>Modified On</TableCell>
              {!isTable && <TableCell>Size</TableCell>}
              {!isTable && <TableCell>md5</TableCell>}
              <TableCell>Comment</TableCell>
              <TableCell>DOI</TableCell>
              {canEdit && <TableCell />}
            </TableRow>
          </TableHead>
          <TableBody>
            {versions.map(version => (
              <VersionRow
                key={version.versionNumber}
                version={version}
                path={getEntityAreaPath({
                  entityId,
                  entityType,
                  area,
                  versionNumber: version.versionNumber,
                })}
                isSelected={version.versionNumber === selectedVersionNumber}
                showsFileColumns={!isTable}
                onDelete={
                  canEdit
                    ? () => setVersionToDelete(version.versionNumber)
                    : undefined
                }
                isDeleting={isDeleting}
              />
            ))}
          </TableBody>
        </Table>
      )}
      {hasNextPage && (
        <div>
          <Button
            variant="outlined"
            size="small"
            loading={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            {MORE_VERSIONS_BUTTON_TEXT}
          </Button>
        </div>
      )}
      {isEditingVersionInfo && (
        <EditVersionInfoDialog
          entity={entity}
          onClose={() => setIsEditingVersionInfo(false)}
        />
      )}
      <ConfirmationDialog
        open={versionToDelete != null}
        title={CONFIRM_DELETE_ENTITY_TITLE}
        hasCloseButton={false}
        onCancel={() => setVersionToDelete(undefined)}
        onConfirm={() => {
          deleteVersion({ entityId, versionNumber: versionToDelete! })
          setVersionToDelete(undefined)
        }}
        confirmButtonProps={{
          children: DELETE_ENTITY_BUTTON_TEXT,
          color: 'error',
        }}
        content={
          <Typography variant="body1">
            {CONFIRM_DELETE_VERSION_MESSAGE}
          </Typography>
        }
      />
      {preflight.dialog}
    </Stack>
  )
}

type VersionRowProps = {
  version: VersionInfo
  /** The page of this version */
  path: string
  /** Whether the page shows this version, which is then not a link */
  isSelected: boolean
  showsFileColumns: boolean
  /** Asks to delete the version; without it the row has no delete button */
  onDelete?: () => void
  isDeleting: boolean
}

function VersionRow(props: VersionRowProps) {
  const { version, path, isSelected, showsFileColumns, onDelete, isDeleting } =
    props
  const linkOrText = (text: string) =>
    isSelected ? (
      text
    ) : (
      <Link component={RouterLink} to={path}>
        {text}
      </Link>
    )
  const contentSize = Number(version.contentSize)

  return (
    <TableRow
      selected={isSelected}
      aria-current={isSelected ? 'true' : undefined}
    >
      <TableCell sx={{ fontWeight: isSelected ? 'bold' : undefined }}>
        {linkOrText(String(version.versionNumber))}
      </TableCell>
      <TableCell sx={{ fontWeight: isSelected ? 'bold' : undefined }}>
        {linkOrText(version.versionLabel)}
      </TableCell>
      <TableCell>
        <UserBadge userId={version.modifiedByPrincipalId} />
      </TableCell>
      <TableCell>{formatDate(dayjs(version.modifiedOn), 'l')}</TableCell>
      {showsFileColumns && (
        <TableCell>
          {version.contentSize != null && Number.isFinite(contentSize)
            ? calculateFriendlyFileSize(contentSize)
            : ''}
        </TableCell>
      )}
      {showsFileColumns && (
        <TableCell>
          {version.contentMd5 && (
            <Stack direction="row" sx={{ alignItems: 'center' }}>
              <Tooltip title={version.contentMd5}>
                <Typography
                  variant="body2"
                  component="span"
                  sx={{ fontStyle: 'italic' }}
                >
                  md5
                </Typography>
              </Tooltip>
              <CopyToClipboardIcon value={version.contentMd5} sizePx={14} />
            </Stack>
          )}
        </TableCell>
      )}
      <TableCell>{version.versionComment}</TableCell>
      <TableCell>
        <VersionDoi
          entityId={version.id}
          versionNumber={version.versionNumber}
        />
      </TableCell>
      {onDelete && (
        <TableCell>
          <Tooltip title={getDeleteVersionLabel(version.versionNumber)}>
            <IconButton
              size="small"
              aria-label={getDeleteVersionLabel(version.versionNumber)}
              disabled={isDeleting}
              onClick={onDelete}
            >
              <Delete fontSize="small" />
            </IconButton>
          </Tooltip>
        </TableCell>
      )}
    </TableRow>
  )
}

function VersionDoi(props: { entityId: string; versionNumber: number }) {
  const { entityId, versionNumber } = props
  const request = useMemo(
    () => ({
      id: entityId,
      version: versionNumber,
      type: DoiObjectType.ENTITY,
    }),
    [entityId, versionNumber],
  )
  const { data: doiAssociation } = useGetDOIAssociation(request)
  if (!doiAssociation?.doiUri) {
    return null
  }
  // SWC-5979: a full URL the user can copy
  const doiUrl = DOI_ORG + doiAssociation.doiUri
  return (
    <Link href={doiUrl} target="_blank" rel="noopener noreferrer">
      {doiUrl}
    </Link>
  )
}
