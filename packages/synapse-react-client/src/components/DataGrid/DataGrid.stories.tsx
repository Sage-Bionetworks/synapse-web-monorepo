import { Meta, StoryObj } from '@storybook/react-vite'
import { JSONSchema7 } from 'json-schema'
import { useRef, useState, useCallback, useMemo } from 'react'
import { DataSheetGridRef } from '@sage-bionetworks/react-datasheet-grid'
import { SelectionWithId } from '@sage-bionetworks/react-datasheet-grid'
import DataGrid from './DataGrid'
import { DataGridRow, Operation } from './DataGridTypes'
import { GRID_ROW_REACT_KEY_PROPERTY } from './utils/DataGridUtils'
import { getGridSize, GRID_CELL_LIMIT } from './utils/gridCellUsage'
import {
  getSchemaPropertiesInfo,
  SchemaPropertiesMap,
} from '@/utils/jsonschema/getSchemaPropertyInfo'
import dayjs from 'dayjs'

const meta = {
  title: 'Components/DataGrid',
  component: DataGrid,
  parameters: {
    chromatic: { viewports: [1200] },
  },
} satisfies Meta

export default meta

type Story = StoryObj

// Sample data for various column types
const sampleColumnNames = [
  'category',
  'name',
  'age',
  'email',
  'status',
  'isActive',
  'created_date',
  'score',
  'description',
]

const sampleColumnOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8]

const sampleSchemaPropertiesInfo: SchemaPropertiesMap = {
  category: {
    type: { type: 'string', isArray: false },
    isRequired: true,
    enumeratedValues: ['Option A', 'Option B', 'Option C', 'Option D'],
  },
  name: {
    type: { type: 'string', isArray: false },
    isRequired: true,
    enumeratedValues: null,
  },
  age: {
    type: { type: 'integer', isArray: false },
    isRequired: false,
    enumeratedValues: null,
  },
  email: {
    type: { type: 'string', isArray: false },
    isRequired: false,
    enumeratedValues: null,
  },
  status: {
    type: { type: 'string', isArray: false },
    isRequired: false,
    enumeratedValues: ['Active', 'Inactive', 'Pending', 'Archived'],
  },
  isActive: {
    type: { type: 'boolean', isArray: false },
    isRequired: false,
    enumeratedValues: null,
  },
  created_date: {
    type: { type: 'string', format: 'date-time', isArray: false },
    isRequired: false,
    enumeratedValues: null,
  },
  score: {
    type: { type: 'number', isArray: false },
    isRequired: false,
    enumeratedValues: null,
  },
  description: {
    type: { type: 'string', isArray: false },
    isRequired: false,
    enumeratedValues: null,
  },
}

const sampleRowData: DataGridRow[] = [
  {
    __reactKey: '1',
    category: 'Option A',
    name: 'John Doe',
    age: 28,
    email: 'john.doe@example.com',
    status: 'Active',
    isActive: true,
    created_date: dayjs('2024-01-15').toISOString(),
    score: 95,
    description: 'Senior software engineer with 5 years experience',
    __validationStatus: 'valid',
  },
  {
    __reactKey: '2',
    category: 'Option B',
    name: 'Jane Smith',
    age: 34,
    email: 'jane.smith@example.com',
    status: 'Active',
    isActive: true,
    created_date: dayjs('2024-02-20').toISOString(),
    score: 88,
    description: 'Product manager focusing on data analytics',
    __validationStatus: 'valid',
  },
  {
    __reactKey: '3',
    category: 'Option A',
    name: 'Bob Johnson',
    age: 45,
    email: 'bob.johnson@example.com',
    status: 'Inactive',
    isActive: false,
    created_date: dayjs('2023-11-10').toISOString(),
    score: 72,
    description: 'System architect with cloud infrastructure expertise',
    __validationStatus: 'valid',
  },
  {
    __reactKey: '4',
    category: 'Option C',
    name: 'Alice Williams',
    age: 29,
    email: 'alice.williams@example.com',
    status: 'Pending',
    isActive: true,
    created_date: dayjs('2024-03-05').toISOString(),
    score: 91,
    description: 'UX designer specializing in healthcare applications',
    __validationStatus: 'pending',
  },
  {
    __reactKey: '5',
    category: 'Option D',
    name: 'Charlie Brown',
    age: 52,
    email: 'charlie.brown@example.com',
    status: 'Archived',
    isActive: false,
    created_date: dayjs('2023-08-22').toISOString(),
    score: 65,
    description: 'Former tech lead, retired',
    __validationStatus: 'valid',
  },
  {
    __reactKey: '6',
    category: 'Option B',
    name: 'Diana Martinez',
    age: 31,
    email: 'diana.martinez@example.com',
    status: 'Active',
    isActive: true,
    created_date: dayjs('2024-01-30').toISOString(),
    score: 94,
    description: 'Data scientist working on machine learning models',
    __validationStatus: 'valid',
  },
  {
    __reactKey: '7',
    category: 'Option A',
    name: 'Ethan Davis',
    age: 26,
    email: 'ethan.davis@example.com',
    status: 'Active',
    isActive: true,
    created_date: dayjs('2024-04-12').toISOString(),
    score: 87,
    description: 'Full-stack developer with React and Node.js skills',
    __validationStatus: 'invalid',
  },
  {
    __reactKey: '8',
    category: 'Option C',
    name: 'Fiona Garcia',
    age: 38,
    email: 'fiona.garcia@example.com',
    status: 'Active',
    isActive: true,
    created_date: dayjs('2023-12-18').toISOString(),
    score: 89,
    description: 'DevOps engineer managing CI/CD pipelines',
    __validationStatus: 'valid',
  },
  {
    __reactKey: '9',
    category: 'Option B',
    name: 'George Wilson',
    age: 42,
    email: 'george.wilson@example.com',
    status: 'Pending',
    isActive: false,
    created_date: dayjs('2024-02-08').toISOString(),
    score: 78,
    description: 'Security analyst with penetration testing background',
    __validationStatus: 'pending',
  },
  {
    __reactKey: '10',
    category: 'Option D',
    name: 'Hannah Lee',
    age: 27,
    email: 'hannah.lee@example.com',
    status: 'Active',
    isActive: true,
    created_date: dayjs('2024-03-25').toISOString(),
    score: 92,
    description: 'Frontend developer specializing in accessibility',
    __validationStatus: 'valid',
  },
]

// Configuration type for stories
type DataGridStoryConfig = {
  initialRowData: DataGridRow[]
  columnNames: string[]
  columnOrder: number[]
  schemaPropertiesInfo: SchemaPropertiesMap
  entityIsView?: boolean
  jsonSchema?: JSONSchema7
  containerStyle?: React.CSSProperties
  enableEditing?: boolean
}

// Single configurable wrapper component
function DataGridStoryWrapper({
  initialRowData,
  columnNames,
  columnOrder,
  schemaPropertiesInfo,
  entityIsView = false,
  jsonSchema,
  enableEditing = true,
}: DataGridStoryConfig) {
  const gridRef = useRef<DataSheetGridRef | null>(null)
  const [rowValues, setRowValues] = useState<DataGridRow[]>(initialRowData)
  const [lastSelection, setLastSelection] = useState<SelectionWithId | null>(
    null,
  )

  const handleChange = useCallback(
    (newValue: DataGridRow[], _operations: Operation[]) => {
      if (enableEditing) {
        setRowValues(newValue)
      }
    },
    [enableEditing],
  )

  const handleSelectionChange = useCallback(
    (opts: { selection: SelectionWithId | null }) => {
      setLastSelection(opts.selection)
    },
    [],
  )

  return (
    <DataGrid
      gridRef={gridRef}
      rowValues={rowValues}
      columnNames={columnNames}
      columnOrder={columnOrder}
      gridSize={getGridSize(rowValues.length, columnNames)}
      schemaPropertiesInfo={schemaPropertiesInfo}
      entityIsView={entityIsView}
      jsonSchema={jsonSchema}
      lastSelection={lastSelection}
      handleChange={handleChange}
      handleSelectionChange={handleSelectionChange}
    />
  )
}

// Story with comprehensive data
export const BasicGrid: Story = {
  render: () => (
    <DataGridStoryWrapper
      initialRowData={sampleRowData}
      columnNames={sampleColumnNames}
      columnOrder={sampleColumnOrder}
      schemaPropertiesInfo={sampleSchemaPropertiesInfo}
    />
  ),
}

// Story showing view-only mode
export const ViewOnlyGrid: Story = {
  render: () => (
    <DataGridStoryWrapper
      initialRowData={sampleRowData.slice(0, 5)}
      columnNames={sampleColumnNames}
      columnOrder={sampleColumnOrder}
      schemaPropertiesInfo={sampleSchemaPropertiesInfo}
      entityIsView={true}
      enableEditing={false}
    />
  ),
}

// Story with minimal columns
export const MinimalGrid: Story = {
  render: () => (
    <DataGridStoryWrapper
      initialRowData={[
        {
          __reactKey: '1',
          id: '1',
          title: 'Task 1',
          completed: 'Yes',
        },
        {
          __reactKey: '2',
          id: '2',
          title: 'Task 2',
          completed: 'No',
        },
        {
          __reactKey: '3',
          id: '3',
          title: 'Task 3',
          completed: 'Yes',
        },
      ]}
      columnNames={['id', 'title', 'completed']}
      columnOrder={[0, 1, 2]}
      schemaPropertiesInfo={{
        id: {
          type: { type: 'string', isArray: false },
          isRequired: false,
          enumeratedValues: null,
        },
        title: {
          type: { type: 'string', isArray: false },
          isRequired: true,
          enumeratedValues: null,
        },
        completed: {
          type: { type: 'string', isArray: false },
          isRequired: false,
          enumeratedValues: ['Yes', 'No'],
        },
      }}
    />
  ),
}

// Story with validation states
export const WithValidationStates: Story = {
  render: () => (
    <DataGridStoryWrapper
      initialRowData={[
        {
          __reactKey: '1',
          name: 'Valid Row',
          value: '100',
          __validationStatus: 'valid',
        },
        {
          __reactKey: '2',
          name: 'Invalid Row',
          value: 'abc',
          __validationStatus: 'invalid',
        },
        {
          __reactKey: '3',
          name: 'Pending Row',
          value: '50',
          __validationStatus: 'pending',
        },
        {
          __reactKey: '4',
          name: 'Another Valid Row',
          value: '200',
          __validationStatus: 'valid',
        },
      ]}
      columnNames={['name', 'value']}
      columnOrder={[0, 1]}
      schemaPropertiesInfo={{
        name: {
          type: { type: 'string', isArray: false },
          isRequired: true,
          enumeratedValues: null,
        },
        value: {
          type: { type: 'string', isArray: false },
          isRequired: true,
          enumeratedValues: null,
        },
      }}
      jsonSchema={{ type: 'object', properties: {} }}
    />
  ),
}

/**
 * Columns whose schema format is `date` collect a calendar date with no time of
 * day. A string column stores the RFC 3339 full-date the user picked; an integer
 * column stores the equivalent UTC-midnight epoch. Both render the same day
 * regardless of the browser's timezone.
 */
export const WithDateOnlyColumns: Story = {
  render: () => (
    <DataGridStoryWrapper
      initialRowData={[
        {
          __reactKey: '1',
          name: 'Stored as a full-date string',
          due_date: '2026-12-25',
          due_date_epoch: Date.UTC(2026, 11, 25),
          __validationStatus: 'valid',
        },
        {
          __reactKey: '2',
          name: 'Stored as a UTC-midnight ISO string',
          due_date: '2027-01-01T00:00:00.000Z',
          due_date_epoch: Date.UTC(2027, 0, 1),
          __validationStatus: 'valid',
        },
        {
          __reactKey: '3',
          name: 'Not a date',
          due_date: 'next Tuesday',
          due_date_epoch: 'next Tuesday',
          __validationStatus: 'invalid',
        },
      ]}
      columnNames={['name', 'due_date', 'due_date_epoch']}
      columnOrder={[0, 1, 2]}
      schemaPropertiesInfo={{
        name: {
          type: { type: 'string', isArray: false },
          isRequired: true,
          enumeratedValues: null,
        },
        due_date: {
          type: { type: 'string', format: 'date', isArray: false },
          isRequired: false,
          enumeratedValues: null,
        },
        due_date_epoch: {
          type: { type: 'integer', format: 'date', isArray: false },
          isRequired: false,
          enumeratedValues: null,
        },
      }}
    />
  ),
}

/**
 * Values that do not match the column's schema type, as written by server-side
 * CSV import. Numeric and date-time cells display the stored value rather than
 * appearing empty, so the user can see what made the row invalid.
 */
export const WithSchemaMismatchedValues: Story = {
  render: () => (
    <DataGridStoryWrapper
      initialRowData={[
        {
          __reactKey: '1',
          name: 'Matches the schema',
          age: 28,
          score: 95.5,
          created_date: dayjs('2024-01-15').toISOString(),
          timestamp: dayjs('2024-01-15').valueOf(),
          __validationStatus: 'valid',
        },
        {
          __reactKey: '2',
          name: 'Text where a number is expected',
          age: 'N/A',
          score: 'unknown',
          created_date: 'not-a-date',
          timestamp: 'sometime',
          __validationStatus: 'invalid',
        },
        {
          __reactKey: '3',
          name: 'Numbers stored as strings',
          age: '34',
          score: '88.25',
          created_date: '2024-02-20T00:00:00.000Z',
          timestamp: '1705314600000',
          __validationStatus: 'invalid',
        },
        {
          __reactKey: '4',
          name: 'Partially parseable',
          age: '42 years',
          score: '1e5',
          created_date: '2024-13-45',
          timestamp: -1,
          __validationStatus: 'invalid',
        },
      ]}
      columnNames={['name', 'age', 'score', 'created_date', 'timestamp']}
      columnOrder={[0, 1, 2, 3, 4]}
      schemaPropertiesInfo={{
        name: {
          type: { type: 'string', isArray: false },
          isRequired: true,
          enumeratedValues: null,
        },
        age: {
          type: { type: 'integer', isArray: false },
          isRequired: false,
          enumeratedValues: null,
        },
        score: {
          type: { type: 'number', isArray: false },
          isRequired: false,
          enumeratedValues: null,
        },
        created_date: {
          type: { type: 'string', format: 'date-time', isArray: false },
          isRequired: false,
          enumeratedValues: null,
        },
        // Epoch milliseconds; exercises the numeric date-time storage format.
        timestamp: {
          type: { type: 'integer', format: 'date-time', isArray: false },
          isRequired: false,
          enumeratedValues: null,
        },
      }}
      jsonSchema={{ type: 'object', properties: {} }}
    />
  ),
}

const numberOrEnumSchema: JSONSchema7 = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: {
      anyOf: [
        { type: 'number', minimum: 0, exclusiveMaximum: 90 },
        { type: 'string', enum: ['>= 90', 'Unknown'] },
      ],
    },
    score: {
      oneOf: [
        { type: 'number' },
        { const: 'N/A', title: 'Not applicable' },
        { const: 'Not run', title: 'Not run' },
      ],
    },
  },
  required: ['name'],
}

/**
 * Properties whose values are either a number or one of a closed set of
 * strings, such as a masked age. The cell offers the strings as options and
 * stores typed or pasted numbers as numbers; the backend rejects out-of-range
 * numbers and numbers stored as text.
 */
export const WithNumberOrEnumColumns: Story = {
  render: () => (
    <DataGridStoryWrapper
      initialRowData={[
        {
          __reactKey: '1',
          name: 'Numbers',
          age: 43,
          score: 7.5,
          __validationStatus: 'valid',
        },
        {
          __reactKey: '2',
          name: 'Allowed strings',
          age: '>= 90',
          score: 'N/A',
          __validationStatus: 'valid',
        },
        {
          __reactKey: '3',
          name: 'Other allowed strings',
          age: 'Unknown',
          score: 'Not run',
          __validationStatus: 'valid',
        },
        {
          __reactKey: '4',
          name: 'Numbers stored as text',
          age: '43',
          score: '7.5',
          __validationStatus: 'invalid',
        },
        {
          __reactKey: '5',
          name: 'Age that should be masked',
          age: 95,
          score: 8,
          __validationStatus: 'invalid',
        },
      ]}
      columnNames={['name', 'age', 'score']}
      columnOrder={[0, 1, 2]}
      schemaPropertiesInfo={getSchemaPropertiesInfo(numberOrEnumSchema)}
      jsonSchema={numberOrEnumSchema}
    />
  ),
}

const LARGE_GRID_COLUMN_COUNT = 50
const LARGE_GRID_ROW_COUNT = GRID_CELL_LIMIT / LARGE_GRID_COLUMN_COUNT

const largeGridColumnTemplates: SchemaPropertiesMap = {
  ...sampleSchemaPropertiesInfo,
  tags: {
    type: { type: 'string', isArray: true },
    isRequired: false,
    enumeratedValues: ['alpha', 'beta', 'gamma', 'delta'],
  },
  due_date: {
    type: { type: 'string', format: 'date', isArray: false },
    isRequired: false,
    enumeratedValues: null,
  },
}
const largeGridTemplateNames = Object.keys(largeGridColumnTemplates)
const largeGridTags = [
  ['alpha'],
  ['beta', 'gamma'],
  ['alpha', 'gamma', 'delta'],
]
const largeGridDueDates = ['2026-12-25', '2027-01-15', '2027-03-01']

function largeGridCellValue(
  templateName: string,
  rowIndex: number,
): DataGridRow[string] {
  switch (templateName) {
    case 'tags':
      // The model holds a multiple-value cell as an array, which DataGridRow's
      // value type does not include
      return largeGridTags[
        rowIndex % largeGridTags.length
      ] as unknown as DataGridRow[string]
    case 'due_date':
      return largeGridDueDates[rowIndex % largeGridDueDates.length]
    default:
      return sampleRowData[rowIndex % sampleRowData.length][templateName]
  }
}

function createLargeGrid() {
  const templateNameFor = (columnIndex: number) =>
    largeGridTemplateNames[columnIndex % largeGridTemplateNames.length]
  const columnNames = Array.from(
    { length: LARGE_GRID_COLUMN_COUNT },
    (_, columnIndex) => `${templateNameFor(columnIndex)}_${columnIndex}`,
  )
  const schemaPropertiesInfo: SchemaPropertiesMap = Object.fromEntries(
    columnNames.map((columnName, columnIndex) => [
      columnName,
      largeGridColumnTemplates[templateNameFor(columnIndex)],
    ]),
  )
  const rows = Array.from(
    { length: LARGE_GRID_ROW_COUNT },
    (_, rowIndex): DataGridRow => {
      const sampleRow = sampleRowData[rowIndex % sampleRowData.length]
      const row: DataGridRow = {
        [GRID_ROW_REACT_KEY_PROPERTY]: String(rowIndex),
        __validationStatus: sampleRow.__validationStatus,
      }
      columnNames.forEach((columnName, columnIndex) => {
        row[columnName] = largeGridCellValue(
          templateNameFor(columnIndex),
          rowIndex,
        )
      })
      return row
    },
  )
  return {
    columnNames,
    columnOrder: columnNames.map((_, columnIndex) => columnIndex),
    schemaPropertiesInfo,
    rows,
  }
}

function LargeGridStory() {
  const { columnNames, columnOrder, schemaPropertiesInfo, rows } = useMemo(
    createLargeGrid,
    [],
  )
  return (
    <DataGridStoryWrapper
      initialRowData={rows}
      columnNames={columnNames}
      columnOrder={columnOrder}
      schemaPropertiesInfo={schemaPropertiesInfo}
      jsonSchema={{ type: 'object', properties: {} }}
    />
  )
}

/**
 * 20,000 rows by 50 columns of every column type, at the cell limit
 * (1,000,000 cells), for checking that scrolling stays smooth on a grid this
 * large.
 */
export const LargeGrid: Story = {
  render: () => <LargeGridStory />,
}
