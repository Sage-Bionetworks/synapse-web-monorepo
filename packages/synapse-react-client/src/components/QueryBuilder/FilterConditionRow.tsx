import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined'
import { useSortable } from '@dnd-kit/react/sortable'
import {
  Autocomplete,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from '@mui/material'
import { FacetColumnResult } from '@sage-bionetworks/synapse-types'
import { useCallback, useMemo, useState } from 'react'
import { getEnumerationFacet } from '../../utils/functions/enumerationFacet'
import { sortNumericIntervalValues } from '../../utils/functions/numericIntervalValueSort'
import { splitAndTrim } from '../../utils/functions/StringUtils'
import { useQueryBuilderInternalContext } from './QueryBuilderInternalContext'
import {
  availableOpsForKind,
  classifyColumn,
  facetValueMatchesFilter,
  labelForOp,
  QBColumnKind,
} from './queryBuilderMetadata'
import styles from './FilterConditionRow.module.scss'
import { QBDragHandle } from './QBDragHandle'
import dragStyles from './queryBuilderDrag.module.scss'
import { defaultOpForColumnType } from './queryBuilderOperations'
import { QBCondition, QBConditionOp } from './QueryBuilderTypes'

export type FilterConditionRowProps = {
  condition: QBCondition
  parentGroupId: string
  index: number
}

export function FilterConditionRow(props: FilterConditionRowProps) {
  const { condition, parentGroupId, index } = props
  const {
    columnModels,
    facetResults,
    onlyFacetedColumns,
    getColumnDisplayName,
    updateConditionAt,
    removeConditionAt,
  } = useQueryBuilderInternalContext()

  // A condition is a drag source only. Dropping onto a condition has no
  // meaning in a boolean tree — a node joins a group, not another leaf — so
  // groups own every drop zone and this row never becomes a target.
  const {
    ref: sortableRef,
    handleRef,
    isDragSource,
  } = useSortable({
    id: condition.id,
    index,
    group: parentGroupId,
    disabled: { droppable: true },
  })

  const facetColumnNames = useMemo(
    () =>
      new Set(
        facetResults
          .filter(f => getEnumerationFacet(f) !== undefined)
          .map(f => f.columnName),
      ),
    [facetResults],
  )

  const propertyOptions = useMemo(() => {
    const source = onlyFacetedColumns
      ? columnModels.filter(cm => facetColumnNames.has(cm.name))
      : columnModels
    return source.map(cm => ({
      name: cm.name,
      columnType: cm.columnType as string,
      label: getColumnDisplayName(cm.name),
    }))
  }, [columnModels, facetColumnNames, onlyFacetedColumns, getColumnDisplayName])

  const selectedOption =
    propertyOptions.find(opt => opt.name === condition.columnName) ?? null

  const hasFacet =
    condition.columnName != null && facetColumnNames.has(condition.columnName)
  const columnKind = classifyColumn(condition.columnType, hasFacet)
  const availableOps = availableOpsForKind(columnKind)

  const operatorLabelId = `qb-op-label-${condition.id}`

  return (
    <div
      ref={sortableRef}
      className={`${styles.row}${isDragSource ? ` ${dragStyles.dragSource}` : ''}`}
      role="group"
      aria-label={`Filter condition${condition.columnName ? ` on ${condition.columnName}` : ''}`}
      data-qb-node-id={condition.id}
    >
      <QBDragHandle
        handleRef={handleRef}
        label="Drag condition into a condition group"
      />

      <Tooltip title="Remove condition">
        <IconButton
          size="small"
          className={styles.remove}
          aria-label="Remove condition"
          onClick={() => removeConditionAt(condition.id)}
        >
          <DeleteOutlineOutlinedIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <Autocomplete
        className={styles.propertyPicker}
        size="small"
        options={propertyOptions}
        getOptionLabel={opt => opt.label}
        isOptionEqualToValue={(a, b) => a.name === b.name}
        value={selectedOption}
        renderInput={params => (
          <TextField
            {...params}
            variant="outlined"
            placeholder="Select property…"
            slotProps={{
              ...params.slotProps,
              htmlInput: {
                ...params.slotProps.htmlInput,
                'aria-label': 'Property',
              },
            }}
          />
        )}
        onChange={(_event, value) => {
          if (value == null) return
          // Pick a default op that matches the new column's kind (so a
          // faceted column shifts the row into pill-picker mode, a numeric
          // column into range mode, etc.). Fall back to the raw columnType
          // default if the kind has no ops.
          const nextKind = classifyColumn(
            value.columnType,
            hasFacetForColumnName(facetResults, value.name),
          )
          const opsForKind = availableOpsForKind(nextKind)
          const nextOp =
            opsForKind.length > 0
              ? opsForKind[0]
              : defaultOpForColumnType(value.columnType)
          updateConditionAt(condition.id, {
            columnName: value.name,
            columnType: value.columnType,
            op: nextOp,
            values: [],
            rangeMin: null,
            rangeMax: null,
            text: null,
          })
        }}
      />

      {availableOps.length > 0 && (
        <>
          <InputLabel id={operatorLabelId} sx={{ display: 'none' }}>
            Operator
          </InputLabel>
          <Select
            className={styles.operatorPicker}
            size="small"
            labelId={operatorLabelId}
            variant="outlined"
            value={
              availableOps.includes(condition.op)
                ? condition.op
                : availableOps[0]
            }
            onChange={event => {
              const nextOp = event.target.value as QBConditionOp
              updateConditionAt(condition.id, { op: nextOp })
            }}
            aria-label="Operator"
          >
            {availableOps.map(op => (
              <MenuItem key={op} value={op}>
                {labelForOp(op)}
              </MenuItem>
            ))}
          </Select>
        </>
      )}

      <ValueInput
        condition={condition}
        columnKind={columnKind}
        hasFacet={hasFacet}
        facetValues={
          hasFacet && condition.columnName != null
            ? findFacetValues(facetResults, condition.columnName)
            : []
        }
        onChange={patch => updateConditionAt(condition.id, patch)}
      />
    </div>
  )
}

type ValueInputProps = {
  condition: QBCondition
  columnKind: QBColumnKind
  hasFacet: boolean
  facetValues: string[]
  onChange: (patch: Partial<Omit<QBCondition, 'kind' | 'id'>>) => void
}

function ValueInput(props: ValueInputProps) {
  const { condition, columnKind, hasFacet, facetValues, onChange } = props
  const { op } = condition

  // Presence operators have no input at all.
  if (op === 'has_value' || op === 'no_value') return null

  switch (op) {
    case 'is_any_of':
    case 'is_all_of':
      if ((columnKind === 'enum' || columnKind === 'list') && hasFacet) {
        return (
          <FacetPillGroup
            columnName={condition.columnName}
            facetValues={facetValues}
            selectedValues={condition.values}
            onChange={next => onChange({ values: next })}
          />
        )
      }
      return (
        <TextField
          className={styles.textInput}
          size="small"
          variant="outlined"
          placeholder="Comma-separated values"
          value={condition.values.join(', ')}
          slotProps={{ htmlInput: { 'aria-label': 'Values' } }}
          onChange={event =>
            onChange({ values: splitAndTrim(event.target.value) })
          }
        />
      )
    case 'between':
      return (
        <>
          <TextField
            className={styles.rangeInput}
            size="small"
            variant="outlined"
            type="text"
            placeholder="Min"
            value={condition.rangeMin ?? ''}
            slotProps={{ htmlInput: { 'aria-label': 'Minimum' } }}
            onChange={event => onChange({ rangeMin: event.target.value })}
          />
          <span aria-hidden="true">to</span>
          <TextField
            className={styles.rangeInput}
            size="small"
            variant="outlined"
            type="text"
            placeholder="Max"
            value={condition.rangeMax ?? ''}
            slotProps={{ htmlInput: { 'aria-label': 'Maximum' } }}
            onChange={event => onChange({ rangeMax: event.target.value })}
          />
        </>
      )
    case 'gt':
    case 'gte':
      return (
        <TextField
          className={styles.rangeInput}
          size="small"
          variant="outlined"
          type="text"
          value={condition.rangeMin ?? ''}
          slotProps={{ htmlInput: { 'aria-label': 'Value' } }}
          onChange={event => onChange({ rangeMin: event.target.value })}
        />
      )
    case 'lt':
    case 'lte':
      return (
        <TextField
          className={styles.rangeInput}
          size="small"
          variant="outlined"
          type="text"
          value={condition.rangeMax ?? ''}
          slotProps={{ htmlInput: { 'aria-label': 'Value' } }}
          onChange={event => onChange({ rangeMax: event.target.value })}
        />
      )
    case 'equal':
    case 'not_equal':
      if (columnKind === 'boolean') {
        return (
          <ToggleButtonGroup
            className={styles.pillGroup}
            exclusive
            value={condition.values[0] ?? null}
            onChange={(_event, next: string | null) => {
              onChange({ values: next == null ? [] : [next] })
            }}
            aria-label="Boolean value"
          >
            <ToggleButton value="true">Yes</ToggleButton>
            <ToggleButton value="false">No</ToggleButton>
          </ToggleButtonGroup>
        )
      }
      return (
        <TextField
          className={styles.textInput}
          size="small"
          variant="outlined"
          value={condition.values[0] ?? ''}
          slotProps={{ htmlInput: { 'aria-label': 'Value' } }}
          onChange={event => onChange({ values: [event.target.value] })}
        />
      )
    case 'contains':
    case 'starts_with':
    case 'ends_with':
    case 'is_exactly':
      return (
        <TextField
          className={styles.textInput}
          size="small"
          variant="outlined"
          value={condition.text ?? ''}
          slotProps={{ htmlInput: { 'aria-label': 'Value' } }}
          onChange={event => onChange({ text: event.target.value })}
        />
      )
    default:
      op satisfies never
      return null
  }
}

type FacetPillGroupProps = {
  columnName: string | null
  facetValues: string[]
  selectedValues: string[]
  onChange: (next: string[]) => void
}

// Above this many pills we show a text filter above the group.
export const PILL_FILTER_THRESHOLD = 40

function FacetPillGroup(props: FacetPillGroupProps) {
  const { columnName, facetValues, selectedValues, onChange } = props
  const { getValueDisplayName } = useQueryBuilderInternalContext()
  const [filter, setFilter] = useState('')
  const showFilter = facetValues.length > PILL_FILTER_THRESHOLD

  const labelForValue = useCallback(
    (value: string) => getValueDisplayName(columnName, value),
    [getValueDisplayName, columnName],
  )

  // Numeric interval values ("0-5", "6-10") sort numerically; everything else sorts
  // alphabetically by the user-facing label so the pill order is predictable
  // regardless of the backend's facet-result ordering.
  const sortedValues = useMemo(() => {
    return (
      sortNumericIntervalValues(facetValues, value => value) ??
      [...facetValues].toSorted((a, b) =>
        labelForValue(a).localeCompare(labelForValue(b), undefined, {
          sensitivity: 'base',
        }),
      )
    )
  }, [facetValues, labelForValue])

  const visibleValues = useMemo(() => {
    if (!showFilter) return sortedValues
    return sortedValues.filter(v =>
      facetValueMatchesFilter(v, labelForValue(v), filter),
    )
  }, [sortedValues, filter, showFilter, labelForValue])

  return (
    <div className={styles.pillGroupContainer}>
      {showFilter && (
        <TextField
          className={styles.pillFilter}
          size="small"
          variant="outlined"
          placeholder={`Filter ${facetValues.length} values…`}
          value={filter}
          onChange={event => setFilter(event.target.value)}
          slotProps={{ htmlInput: { 'aria-label': 'Filter values' } }}
        />
      )}
      <div className={styles.pillGroupScroll}>
        <ToggleButtonGroup
          className={styles.pillGroup}
          value={selectedValues}
          onChange={(_event, next: string[]) => onChange(next)}
          aria-label="Selected values"
        >
          {visibleValues.map(value => (
            <ToggleButton key={value} value={value}>
              {labelForValue(value)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>
    </div>
  )
}

function findFacetValues(
  facetResults: readonly FacetColumnResult[],
  columnName: string,
): string[] {
  const match = facetResults.find(f => f.columnName === columnName)
  const enumerationFacet = match && getEnumerationFacet(match)
  return enumerationFacet?.facetValues.map(v => v.value) ?? []
}

function hasFacetForColumnName(
  facetResults: readonly FacetColumnResult[],
  columnName: string,
): boolean {
  return facetResults.some(
    f => f.columnName === columnName && getEnumerationFacet(f) !== undefined,
  )
}
