import { useGetDockerTags } from '@/synapse-queries/docker'
import { formatDate } from '@/utils/functions/DateFormatter'
import { Box, Radio, Typography } from '@mui/material'
import { DataGrid, GridColDef } from '@mui/x-data-grid'
import { DockerCommit as GeneratedDockerCommit } from '@sage-bionetworks/synapse-client'
import { DockerCommit } from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import { useState } from 'react'
import { EntityItem } from './ChallengeSubmission'

export const COMMITS_PER_PAGE = 10
export const TAG_HEADER = 'Tag'
export const DIGEST_HEADER = 'Digest'
export const CREATED_ON_HEADER = 'Created On'
export const LAST_UPDATED_HEADER = 'Last Updated'

type SubmissionCommitListProps = {
  repository: EntityItem
  /**
   * The heading above the list; null for none
   * @default `Available commits for <repositoryName>`
   */
  title?: string | null
} & (
  | {
      /** The chosen commit; with `onCommitChanged`, each row has a radio button to choose it */
      selectedCommit: DockerCommit | undefined
      onCommitChanged: (value: DockerCommit) => void
    }
  | { selectedCommit?: never; onCommitChanged?: never }
)

const DATA_GRID_COLUMN_DEFAULTS = {
  filterable: false,
  hideable: false,
  disableColumnMenu: true,
} satisfies Partial<GridColDef>

function toCommit(commit: GeneratedDockerCommit): DockerCommit {
  return {
    tag: commit.tag ?? '',
    digest: commit.digest ?? '',
    createdOn: commit.createdOn ?? '',
  }
}

const TAG_COLUMN: GridColDef<DockerCommit> = {
  ...DATA_GRID_COLUMN_DEFAULTS,
  field: 'tag',
  headerName: TAG_HEADER,
  flex: 1,
}

/** The chooser's columns, after its radio button column */
const SELECTABLE_COLUMNS: GridColDef<DockerCommit>[] = [
  TAG_COLUMN,
  {
    ...DATA_GRID_COLUMN_DEFAULTS,
    field: 'createdOn',
    headerName: CREATED_ON_HEADER,
    width: 100,
    valueFormatter: (value: string) => formatDate(dayjs(value), 'MM/DD/YY'),
  },
  {
    ...DATA_GRID_COLUMN_DEFAULTS,
    field: 'digest',
    headerName: DIGEST_HEADER,
    width: 200,
  },
]

/** The read-only list's columns, in GWT's order */
const READ_ONLY_COLUMNS: GridColDef<DockerCommit>[] = [
  TAG_COLUMN,
  {
    ...DATA_GRID_COLUMN_DEFAULTS,
    field: 'digest',
    headerName: DIGEST_HEADER,
    flex: 2,
    minWidth: 200,
  },
  {
    ...DATA_GRID_COLUMN_DEFAULTS,
    field: 'createdOn',
    headerName: LAST_UPDATED_HEADER,
    width: 180,
    valueFormatter: (value: string) => formatDate(dayjs(value)),
  },
]

/**
 * The commits (tags) of a Docker repository, newest first, a page at a time. With `onCommitChanged` the user chooses
 * one; without it the list is read-only.
 */
function SubmissionCommitList({
  repository,
  title = `Available commits for ${repository.repositoryName}`,
  selectedCommit,
  onCommitChanged,
}: SubmissionCommitListProps) {
  const [page, setPage] = useState<number>(0)

  const { isLoading, data: commitResults } = useGetDockerTags({
    entityId: repository.id!,
    offset: page * COMMITS_PER_PAGE,
    limit: COMMITS_PER_PAGE,
    sort: 'CREATED_ON',
    ascending: false,
  })
  const rows = (commitResults?.results ?? []).map(toCommit)

  const commitChangeHandler = (tag: string) => {
    const commit = rows.find(row => row.tag === tag)
    if (commit && onCommitChanged) {
      onCommitChanged(commit)
    }
  }

  const radioColumn: GridColDef<DockerCommit> = {
    ...DATA_GRID_COLUMN_DEFAULTS,
    field: 'radiobutton',
    headerName: '',
    width: 25,
    sortable: false,
    renderCell: params => (
      <Radio
        value={params.row.tag}
        checked={
          params.row.tag === selectedCommit?.tag &&
          params.row.digest === selectedCommit.digest
        }
        onChange={event => commitChangeHandler(event.target.value)}
      />
    ),
  }
  const columns = onCommitChanged
    ? [radioColumn, ...SELECTABLE_COLUMNS]
    : READ_ONLY_COLUMNS

  return (
    <Box>
      {title != null && (
        <Box
          sx={{
            display: 'flex',
            backgroundColor: '#FBFBFC',
            padding: '10px',
            justifyContent: 'space-between',
          }}
        >
          <Typography
            variant="h6"
            sx={{ fontSize: '18px', lineHeight: '20px', fontWeight: 700 }}
          >
            {title}
          </Typography>
        </Box>
      )}
      <Box>
        <DataGrid
          loading={isLoading}
          columns={columns}
          rows={rows}
          // A repository lists each tag once, with its latest digest, while a digest can carry several tags
          getRowId={row => row.tag}
          rowCount={commitResults?.totalNumberOfResults ?? 0}
          pagination
          paginationMode="server"
          paginationModel={{ page, pageSize: COMMITS_PER_PAGE }}
          onPaginationModelChange={({ page }) => setPage(page)}
          pageSizeOptions={[COMMITS_PER_PAGE]}
          density="compact"
          autoHeight
          sx={{
            fontSize: '14px',
            border: 'none',
            height: '100%',
            '& .MuiDataGrid-columnHeader': {
              backgroundColor: '#F1F3F5',
            },
            '& .Mui-odd': {
              backgroundColor: '#FBFBFC',
            },
            '.MuiDataGrid-columnHeaderTitleContainer': {
              justifyContent: 'space-between',
            },
            '.radio': {
              display: 'flex',
              alignItems: 'center',
              height: '100%',
            },
          }}
          getRowClassName={params =>
            params.indexRelativeToCurrentPage % 2 === 0 ? 'Mui-even' : 'Mui-odd'
          }
        />
      </Box>
    </Box>
  )
}

export default SubmissionCommitList
