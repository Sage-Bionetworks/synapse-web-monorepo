import { EntityTypeIcon } from '@/components/EntityIcon'
import FavoriteButton from '@/components/favorites/FavoriteButton'
import { UserBadge } from '@/components/UserCard/UserBadge'
import { formatDate } from '@/utils/functions/DateFormatter'
import { getSynapsePlacePath } from '@/utils/places/SynapsePlaceToken'
import {
  Link,
  Stack,
  SxProps,
  TableCell,
  TableRow,
  Tooltip,
} from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import dayjs from 'dayjs'
import { Link as RouterLink } from 'react-router'

/** A project's last activity is shown as its date */
export const LAST_ACTIVITY_DATE_FORMAT = 'MM/DD/YYYY'

/** The Last Activity column is hidden on phones */
export const lastActivityColumnSx = {
  display: { xs: 'none', sm: 'table-cell' },
} satisfies SxProps

export type ProjectRowData = {
  id: string
  name: string
  modifiedBy?: string
  modifiedOn?: string
  lastActivity?: string
}

function ProjectTooltipContent({ project }: { project: ProjectRowData }) {
  return (
    <>
      <div>
        <strong>ID</strong>: {project.id}
      </div>
      {project.modifiedBy && (
        <div>
          <strong>Modified By</strong>:{' '}
          <UserBadge
            userId={project.modifiedBy}
            showFullName
            disableLink
            showCardOnHover={false}
          />
        </div>
      )}
      {project.modifiedOn && (
        <div>
          <strong>Modified On</strong>: {formatDate(dayjs(project.modifiedOn))}
        </div>
      )}
    </>
  )
}

export type ProjectRowProps = {
  project: ProjectRowData
  showLastActivity: boolean
  /** Called when the project's link is followed */
  onProjectClick?: () => void
}

/** A project's name, linking to the project, with its details on hover, a favorite toggle and its last activity */
export function ProjectRow({
  project,
  showLastActivity,
  onProjectClick,
}: ProjectRowProps) {
  return (
    <TableRow>
      <TableCell>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <EntityTypeIcon
            type={EntityType.project}
            includeTooltip={false}
            sx={{ color: 'grey.700' }}
          />
          <Tooltip title={<ProjectTooltipContent project={project} />}>
            <Link
              component={RouterLink}
              to={getSynapsePlacePath({ entityId: project.id })}
              underline="hover"
              onClick={onProjectClick}
            >
              {project.name}
            </Link>
          </Tooltip>
          <FavoriteButton entityId={project.id} />
        </Stack>
      </TableCell>
      {showLastActivity && (
        <TableCell sx={lastActivityColumnSx}>
          {project.lastActivity &&
            formatDate(dayjs(project.lastActivity), LAST_ACTIVITY_DATE_FORMAT)}
        </TableCell>
      )}
    </TableRow>
  )
}
