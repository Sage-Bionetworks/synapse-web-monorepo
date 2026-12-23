import { CopyToClipboardIcon } from '@/components/CopyToClipboardIcon'
import {
  getEntityArea,
  getEntityAreaPath,
} from '@/components/entity/page/entityPageAreas'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import { SynapseSpinner } from '@/components/LoadingScreen/LoadingScreen'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { useGetDOIAssociation } from '@/synapse-queries/doi/useDOI'
import { useGetVersionsInfinite } from '@/synapse-queries/entity/useEntity'
import { calculateFriendlyFileSize } from '@/utils/functions/calculateFriendlyFileSize'
import { formatDate } from '@/utils/functions/DateFormatter'
import { isTableType } from '@/utils/functions/EntityTypeUtils'
import Close from '@mui/icons-material/Close'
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
import { VersionableEntity, VersionInfo } from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { useMemo } from 'react'
import { Link as RouterLink } from 'react-router'

export const VERSION_HISTORY_TITLE = 'Version History'
export const CLOSE_VERSION_HISTORY_LABEL = 'Close version history'
export const GO_TO_CURRENT_VERSION = 'Go to the current version'
export const GO_TO_DRAFT_VERSION = 'Go to the draft version'
export const NO_VERSIONS_FOUND = 'No versions found'
/** Versions fetched per page; each row fetches its own DOI, so pages stay small */
export const VERSION_HISTORY_PAGE_SIZE = 100
export const MORE_VERSIONS_BUTTON_TEXT = 'More...'
export const DOI_ORG = 'https://doi.org/'

export type EntityVersionHistoryProps = {
  /** The version the page shows */
  entity: VersionableEntity
  entityType: EntityType
  /** The version the page shows; undefined when it shows the current version */
  versionNumber?: number
  /** Whether the page shows the entity's current version */
  isCurrentVersion: boolean
  /** Hides the panel; without it the panel has no close button */
  onClose?: () => void
}

/**
 * The versions of an entity, newest first, each linking to its page, with the version the page shows highlighted.
 */
export default function EntityVersionHistory(props: EntityVersionHistoryProps) {
  const { entity, entityType, versionNumber, isCurrentVersion, onClose } = props
  const entityId = entity.id!
  const isTable = isTableType(entityType)
  const area = getEntityArea(entityType)
  // A dataset's current version is its draft
  const isDataset = entityType === EntityType.dataset
  const currentVersionPath = getEntityAreaPath({
    entityId,
    entityType,
    area,
    isDraft: isDataset,
  })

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
      {isShowingOlderVersion && (
        <Link component={RouterLink} to={currentVersionPath}>
          {isDataset ? GO_TO_DRAFT_VERSION : GO_TO_CURRENT_VERSION}
        </Link>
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
}

function VersionRow(props: VersionRowProps) {
  const { version, path, isSelected, showsFileColumns } = props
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
