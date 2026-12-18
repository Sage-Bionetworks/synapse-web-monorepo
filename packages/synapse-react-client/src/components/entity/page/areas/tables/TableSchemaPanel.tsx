import { HelpPopover } from '@/components/HelpPopover/HelpPopover'
import {
  FACET_SORT_NAMES,
  getColumnTypeFriendlyName,
  getFacetTypeFriendlyName,
  TABLES_HELP_URL,
} from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditorUtils'
import CloseIcon from '@mui/icons-material/Close'
import SettingsIcon from '@mui/icons-material/Settings'
import {
  Box,
  Button,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ColumnModel,
  FacetColumnSortConfig,
} from '@sage-bionetworks/synapse-types'
import styles from '../EntityAreas.module.scss'

export const TABLE_SCHEMA_TITLE = 'Schema'
export const TABLE_SCHEMA_HELP_TEXT =
  'Every table has a schema that describes the columns and types of data stored in each column.'
export const EDIT_SCHEMA_BUTTON_TEXT = 'Edit Schema'
export const HIDE_SCHEMA_TEXT = 'Hide Schema'

export const TABLE_SCHEMA_COLUMN_HEADERS = [
  'Column ID',
  'Column Name',
  'Column Type',
  'Size',
  'Max List Length',
  'Default Value',
  'Restrict Values',
  'Facet',
  'Sort Facet Values',
] as const

/** How the schema names the order of a column's facet values; blank when the column sets none */
export function getFacetSortName(config?: FacetColumnSortConfig): string {
  if (!config?.property && !config?.direction) {
    return ''
  }
  // A config that sets only one of the two takes the server's default for the other
  const property = config.property ?? 'FREQUENCY'
  const direction = config.direction ?? 'DESC'
  return FACET_SORT_NAMES[`${property}_${direction}`]
}

function getColumnCells(column: ColumnModel): string[] {
  return [
    column.id,
    column.name,
    getColumnTypeFriendlyName(column.columnType),
    column.maximumSize?.toString() ?? '',
    column.maximumListLength?.toString() ?? '',
    column.defaultValue ?? '',
    column.enumValues?.join(', ') ?? '',
    column.facetType ? getFacetTypeFriendlyName(column.facetType) : '',
    getFacetSortName(column.facetSortConfig),
  ]
}

export type TableSchemaPanelProps = {
  columnModels: ColumnModel[]
  /** Called by Edit Schema; when undefined, the schema can't be edited here and the button is hidden */
  onEditSchema?: () => void
  onClose: () => void
}

/** The columns of a table or view, read-only, with a button that opens the schema's editor */
export default function TableSchemaPanel({
  columnModels,
  onEditSchema,
  onClose,
}: TableSchemaPanelProps) {
  return (
    <section className={styles.section} aria-label={TABLE_SCHEMA_TITLE}>
      <Box className={styles.sectionHeader}>
        <Typography component="h4" className={styles.sectionTitle}>
          {TABLE_SCHEMA_TITLE}
        </Typography>
        <HelpPopover
          markdownText={TABLE_SCHEMA_HELP_TEXT}
          helpUrl={TABLES_HELP_URL}
        />
        <Box sx={{ flexGrow: 1 }} />
        <Tooltip title={HIDE_SCHEMA_TEXT}>
          <IconButton aria-label={HIDE_SCHEMA_TEXT} onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </Tooltip>
      </Box>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {TABLE_SCHEMA_COLUMN_HEADERS.map(header => (
                <TableCell key={header}>{header}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {columnModels.map(column => (
              <TableRow key={column.id} hover>
                {getColumnCells(column).map((value, index) => (
                  <TableCell key={TABLE_SCHEMA_COLUMN_HEADERS[index]}>
                    {value}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {onEditSchema && (
        <Box>
          <Button
            variant="contained"
            startIcon={<SettingsIcon />}
            onClick={onEditSchema}
          >
            {EDIT_SCHEMA_BUTTON_TEXT}
          </Button>
        </Box>
      )}
    </section>
  )
}
