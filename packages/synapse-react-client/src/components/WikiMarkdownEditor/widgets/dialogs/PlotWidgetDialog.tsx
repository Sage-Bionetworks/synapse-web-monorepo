import { ErrorBanner } from '@/components/error/ErrorBanner'
import { useGetEntityBundle } from '@/synapse-queries/entity/useEntityBundle'
import CloseIcon from '@mui/icons-material/Close'
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  FormLabel,
  IconButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { ReactNode, useMemo, useState } from 'react'
import { PLOT_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import { EntityTypeGroup } from '@/utils/functions/EntityTypeUtils'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import { WikiWidgetEntityFinder } from './WikiWidgetEntityFinder'
import { WikiWidgetEntityIdField } from './WikiWidgetEntityIdField'
import {
  choosePlotColumns,
  PlotColumns,
  readPlotQuery,
  writePlotQuery,
} from './plotWidgetQuery'
import {
  isDefined,
  parseJavaBoolean,
  readJavaBoolean,
} from './wikiWidgetValidators'

const PLOT_WIDGET_TYPE = 'plot'
const PROJECT_ENTITY_TYPES = [EntityType.project]
const TABLE_BUNDLE_REQUEST = {
  includeEntity: true,
  includeTableBundle: true,
} as const

const GRAPH_TYPES = { BAR: 'Bar', SCATTER: 'Line' } as const
const BAR_MODES = { GROUP: 'Grouped', STACK: 'Stacked' } as const
const AXIS_TYPES = {
  AUTO: 'Auto',
  CATEGORY: 'Category',
  LINEAR: 'Linear',
  LOG: 'Log',
} as const

type GraphType = keyof typeof GRAPH_TYPES
type BarMode = keyof typeof BAR_MODES
type AxisType = keyof typeof AXIS_TYPES

export const MISSING_Y_COLUMN_MESSAGE =
  'Please select at least one y data column.'

function parseOption<T extends string>(
  options: Record<T, string>,
  value: string | undefined,
  defaultValue: T,
): T {
  const upperCaseValue = value?.toUpperCase()
  return upperCaseValue !== undefined && upperCaseValue in options
    ? (upperCaseValue as T)
    : defaultValue
}

function OptionsField<T extends string>(props: {
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}): ReactNode {
  const { label, options, value, onChange } = props
  return (
    <TextField
      select
      label={label}
      value={value}
      onChange={e => onChange(e.target.value as T)}
      fullWidth
      margin="normal"
    >
      {(Object.entries(options) as [T, string][]).map(([option, text]) => (
        <MenuItem key={option} value={option}>
          {text}
        </MenuItem>
      ))}
    </TextField>
  )
}

type PlotWidgetFormProps = Pick<
  WikiWidgetDialogProps,
  'initialParams' | 'wikiPage' | 'onApply' | 'onCancel'
>

function PlotWidgetForm(props: PlotWidgetFormProps): ReactNode {
  const { initialParams, wikiPage, onApply, onCancel } = props
  const initialQuery = useMemo(
    () => readPlotQuery(initialParams?.query),
    [initialParams?.query],
  )
  const [graphType, setGraphType] = useState<GraphType>(
    parseOption(GRAPH_TYPES, initialParams?.type, 'BAR'),
  )
  const [barMode, setBarMode] = useState<BarMode>(
    parseOption(BAR_MODES, initialParams?.barmode, 'GROUP'),
  )
  const [title, setTitle] = useState(initialParams?.title ?? '')
  const [xAxisLabel, setXAxisLabel] = useState(initialParams?.xtitle ?? '')
  const [xAxisType, setXAxisType] = useState<AxisType>(
    parseOption(AXIS_TYPES, initialParams?.xaxistype, 'AUTO'),
  )
  const [yAxisLabel, setYAxisLabel] = useState(initialParams?.ytitle ?? '')
  const [yAxisType, setYAxisType] = useState<AxisType>(
    parseOption(AXIS_TYPES, initialParams?.yaxistype, 'AUTO'),
  )
  const [showLegend, setShowLegend] = useState(
    readJavaBoolean(initialParams, 'showlegend', true),
  )
  const [isHorizontal, setIsHorizontal] = useState(
    parseJavaBoolean(initialParams?.horizontal),
  )
  const [advancedClause, setAdvancedClause] = useState(
    initialQuery.advancedClause,
  )
  const [showAdvanced, setShowAdvanced] = useState(isDefined(advancedClause))
  const [tableId, setTableId] = useState(initialQuery.tableId)
  // Undefined until the user picks columns: until then they come from the widget's query.
  const [chosenColumns, setChosenColumns] = useState<PlotColumns>()
  const [showFinder, setShowFinder] = useState(false)

  const { data: tableBundle, error: tableError } = useGetEntityBundle(
    tableId,
    undefined,
    TABLE_BUNDLE_REQUEST,
  )
  const columnNames = tableBundle?.tableBundle?.columnModels.map(
    column => column.name,
  )
  const { x: xColumn, y: yColumns } = columnNames
    ? choosePlotColumns(chosenColumns ?? initialQuery, columnNames)
    : { x: undefined, y: [] }
  const xColumnOptions =
    columnNames?.filter(name => !yColumns.includes(name)) ?? []
  const yColumnOptions = xColumnOptions.filter(name => name !== xColumn)
  const isBar = graphType === 'BAR'

  function save(): string | undefined {
    // The X column is missing only when the table has no columns, so neither has a Y column been chosen.
    if (xColumn === undefined || yColumns.length === 0) {
      return MISSING_Y_COLUMN_MESSAGE
    }
    // SynapseWebClient replaced every param of an edited plot.
    onApply(
      toWidgetMarkup({
        widgetType: PLOT_WIDGET_TYPE,
        params: {
          query: writePlotQuery({
            x: xColumn,
            y: yColumns,
            tableId,
            advancedClause,
          }),
          title,
          ...(isDefined(xAxisLabel) ? { xtitle: xAxisLabel } : {}),
          ...(isDefined(yAxisLabel) ? { ytitle: yAxisLabel } : {}),
          type: graphType,
          ...(isBar
            ? { barmode: barMode, horizontal: String(isHorizontal) }
            : {}),
          showlegend: String(showLegend),
          ...(xAxisType !== 'AUTO' ? { xaxistype: xAxisType } : {}),
          ...(yAxisType !== 'AUTO' ? { yaxistype: yAxisType } : {}),
        },
      }),
    )
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={save}>
      <WikiWidgetEntityFinder
        open={showFinder}
        wikiPage={wikiPage}
        title="Find a Table or View"
        helpMarkdown="Search or Browse Synapse to find a Table or View to display in the Simple Plot"
        promptCopy="Find a Table or View to Display in the Simple Plot"
        selectMultiple={false}
        selectableTypes={EntityTypeGroup.ALL_TABLES}
        visibleTypesInTree={PROJECT_ENTITY_TYPES}
        versionSelection={VersionSelectionType.DISALLOWED}
        onConfirm={selected => {
          setTableId(selected[0].targetId)
          // The new table's columns are matched against the widget's query again, as SynapseWebClient did.
          setChosenColumns(undefined)
          setShowFinder(false)
        }}
        onCancel={() => setShowFinder(false)}
      />
      <OptionsField
        label="Plot Type"
        options={GRAPH_TYPES}
        value={graphType}
        onChange={setGraphType}
      />
      {isBar && (
        <OptionsField
          label="Bar Chart Mode"
          options={BAR_MODES}
          value={barMode}
          onChange={setBarMode}
        />
      )}
      <TextField
        label="Title"
        value={title}
        onChange={e => setTitle(e.target.value)}
        fullWidth
        margin="normal"
      />
      <TextField
        label="X-Axis Label"
        value={xAxisLabel}
        onChange={e => setXAxisLabel(e.target.value)}
        fullWidth
        margin="normal"
      />
      <OptionsField
        label="X-Axis Type"
        options={AXIS_TYPES}
        value={xAxisType}
        onChange={setXAxisType}
      />
      <TextField
        label="Y-Axis Label"
        value={yAxisLabel}
        onChange={e => setYAxisLabel(e.target.value)}
        fullWidth
        margin="normal"
      />
      <OptionsField
        label="Y-Axis Type"
        options={AXIS_TYPES}
        value={yAxisType}
        onChange={setYAxisType}
      />
      <WikiWidgetEntityIdField
        label="Table/View"
        placeholder="Select a Synapse Table/View"
        value={tableBundle?.entity.name ?? ''}
        findButtonLabel="Find a Table or View"
        onFind={() => setShowFinder(true)}
      />
      {tableError && <ErrorBanner error={tableError} />}
      <TextField
        select
        label="Select X Data Column"
        value={xColumn ?? ''}
        onChange={e => setChosenColumns({ x: e.target.value, y: yColumns })}
        fullWidth
        margin="normal"
      >
        {xColumnOptions.map(name => (
          <MenuItem key={name} value={name}>
            {name}
          </MenuItem>
        ))}
      </TextField>
      <FormGroup sx={{ mt: 2 }}>
        <FormLabel>Select Y Data Column(s)</FormLabel>
        {yColumns.map(name => (
          <Box key={name} sx={{ display: 'flex', alignItems: 'center' }}>
            <Typography>{name}</Typography>
            <IconButton
              size="small"
              aria-label={`Remove ${name}`}
              onClick={() =>
                setChosenColumns({
                  x: xColumn,
                  y: yColumns.filter(column => column !== name),
                })
              }
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        ))}
        <TextField
          select
          label="Add a Y data column"
          value=""
          onChange={e =>
            setChosenColumns({ x: xColumn, y: [...yColumns, e.target.value] })
          }
          fullWidth
          margin="dense"
        >
          {yColumnOptions.map(name => (
            <MenuItem key={name} value={name}>
              {name}
            </MenuItem>
          ))}
        </TextField>
      </FormGroup>
      <FormGroup sx={{ mt: 2 }}>
        <FormLabel>Options</FormLabel>
        <FormControlLabel
          control={
            <Checkbox
              checked={showLegend}
              onChange={e => setShowLegend(e.target.checked)}
            />
          }
          label="Show legend"
        />
        {isBar && (
          <FormControlLabel
            control={
              <Checkbox
                checked={isHorizontal}
                onChange={e => setIsHorizontal(e.target.checked)}
              />
            }
            label="Horizontal bar chart"
          />
        )}
      </FormGroup>
      <Button
        size="small"
        onClick={() => setShowAdvanced(!showAdvanced)}
        aria-expanded={showAdvanced}
      >
        {showAdvanced ? 'Hide Advanced' : 'Show Advanced'}
      </Button>
      {showAdvanced && (
        <TextField
          label="WHERE Clause"
          placeholder="where x>2"
          value={advancedClause}
          onChange={e => setAdvancedClause(e.target.value)}
          fullWidth
          margin="normal"
        />
      )}
    </WikiWidgetDialogForm>
  )
}

/** Inserts or edits a `plot` widget, a bar or line chart of columns from a table or view. */
export default function PlotWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const { open, initialParams, wikiPage, onApply, onCancel } = props
  return (
    <WikiWidgetDialogShell
      open={open}
      title={PLOT_WIDGET_LABEL}
      onCancel={onCancel}
    >
      <PlotWidgetForm
        initialParams={initialParams}
        wikiPage={wikiPage}
        onApply={onApply}
        onCancel={onCancel}
      />
    </WikiWidgetDialogShell>
  )
}
