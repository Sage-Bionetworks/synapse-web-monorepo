import {
  MOCK_FILE_ENTITY_ID,
  MOCK_FILE_NAME,
} from '@/mocks/entity/mockFileEntity'
import { MOCK_FILE_VIEW_ENTITY_ID } from '@/mocks/entity/mockFileView'
import { MOCK_TABLE_ENTITY_ID } from '@/mocks/entity/mockTableEntity'
import defaultFileViewColumnModels from '@/mocks/query/defaultFileViewColumnModels'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import {
  ColumnModel,
  ColumnTypeEnum,
  QueryResultBundle,
  Row,
} from '@sage-bionetworks/synapse-types'

const SAMPLE_VALUES: Record<ColumnTypeEnum, string | null> = {
  [ColumnTypeEnum.STRING]: 'Homo sapiens',
  [ColumnTypeEnum.DOUBLE]: '1.5',
  [ColumnTypeEnum.BOOLEAN]: 'true',
  [ColumnTypeEnum.INTEGER]: '42',
  [ColumnTypeEnum.DATE]: '1700000000000',
  [ColumnTypeEnum.FILEHANDLEID]: '1234',
  [ColumnTypeEnum.ENTITYID]: 'syn123',
  [ColumnTypeEnum.LINK]: 'https://www.synapse.org',
  [ColumnTypeEnum.MEDIUMTEXT]: 'Some medium text',
  [ColumnTypeEnum.LARGETEXT]: 'Some large text',
  [ColumnTypeEnum.USERID]: String(MOCK_USER_ID),
  [ColumnTypeEnum.STRING_LIST]: '["a","b"]',
  [ColumnTypeEnum.INTEGER_LIST]: '[1,2]',
  [ColumnTypeEnum.BOOLEAN_LIST]: '[true]',
  [ColumnTypeEnum.DATE_LIST]: '[1700000000000]',
  [ColumnTypeEnum.USERID_LIST]: `[${MOCK_USER_ID}]`,
  [ColumnTypeEnum.ENTITYID_LIST]: '["syn123"]',
  [ColumnTypeEnum.EVALUATIONID]: '9614112',
  [ColumnTypeEnum.SUBMISSIONID]: '9700001',
  [ColumnTypeEnum.JSON]: '{"a":1}',
}

/** A column of every type, named by its type, and an enumerated column */
export const mockEditableTableColumns: ColumnModel[] = [
  ...Object.values(ColumnTypeEnum).map((columnType, index) => ({
    id: String(100 + index),
    name: columnType,
    columnType,
    ...(columnType === ColumnTypeEnum.STRING && { maximumSize: 50 }),
  })),
  {
    id: '200',
    name: 'tissue',
    columnType: ColumnTypeEnum.STRING,
    enumValues: ['brain', 'liver'],
  },
]

const tableRows: Row[] = [1, 2].map(rowId => ({
  rowId,
  versionNumber: 1,
  values: mockEditableTableColumns.map(column =>
    column.enumValues
      ? column.enumValues[0]
      : SAMPLE_VALUES[column.columnType as ColumnTypeEnum],
  ),
}))

function getQueryResultBundle(
  tableId: string,
  columnModels: ColumnModel[],
  rows: Row[],
): QueryResultBundle {
  return {
    concreteType: 'org.sagebionetworks.repo.model.table.QueryResultBundle',
    queryResult: {
      concreteType: 'org.sagebionetworks.repo.model.table.QueryResult',
      queryResults: {
        concreteType: 'org.sagebionetworks.repo.model.table.RowSet',
        tableId,
        etag: 'rowset-etag',
        headers: columnModels.map(({ id, name, columnType }) => ({
          id,
          name,
          columnType,
        })),
        rows,
      },
    },
    selectColumns: columnModels.map(({ id, name, columnType }) => ({
      id,
      name,
      columnType,
    })),
    columnModels,
    queryCount: rows.length,
    lastUpdatedOn: '2024-01-02T03:04:05.000Z',
  }
}

/** A page of a table's results with a column of every type */
export const mockEditableTableQueryResultBundle = getQueryResultBundle(
  MOCK_TABLE_ENTITY_ID,
  mockEditableTableColumns,
  tableRows,
)

/** A STRING column of at most 5 characters */
export const mockNameColumn: ColumnModel = {
  id: '1',
  name: 'name',
  columnType: ColumnTypeEnum.STRING,
  maximumSize: 5,
}
/** An INTEGER column whose default value is 0 */
export const mockCountColumn: ColumnModel = {
  id: '2',
  name: 'count',
  columnType: ColumnTypeEnum.INTEGER,
  defaultValue: '0',
}
/** A page of a table's results with two rows of a name and a count */
export const getMockNameCountTableQueryResultBundle = (tableId: string) =>
  getQueryResultBundle(
    tableId,
    [mockNameColumn, mockCountColumn],
    [
      { rowId: 1, versionNumber: 1, values: ['ant', '1'] },
      { rowId: 2, versionNumber: 1, values: ['bee', '2'] },
    ],
  )
/** A page of {@link MOCK_TABLE_ENTITY_ID}'s results with two rows of a name and a count */
export const mockNameCountTableQueryResultBundle =
  getMockNameCountTableQueryResultBundle(MOCK_TABLE_ENTITY_ID)

const fileViewIdColumn = defaultFileViewColumnModels.find(c => c.name === 'id')!
const fileViewNameColumn = defaultFileViewColumnModels.find(
  c => c.name === 'name',
)!
/** A column of a file view that is not one of its default columns */
export const mockFileViewAnnotationColumn: ColumnModel = {
  id: '300',
  name: 'species',
  columnType: ColumnTypeEnum.STRING,
}
export const mockFileViewRowEtag = 'file-etag-1'

/** A page of a file view's results: its default `id` and `name` columns, and an annotation column */
export const mockEditableFileViewQueryResultBundle = getQueryResultBundle(
  MOCK_FILE_VIEW_ENTITY_ID,
  [fileViewIdColumn, fileViewNameColumn, mockFileViewAnnotationColumn],
  [
    {
      rowId: 7,
      versionNumber: 2,
      etag: mockFileViewRowEtag,
      values: [MOCK_FILE_ENTITY_ID, MOCK_FILE_NAME, 'mouse'],
    },
  ],
)
