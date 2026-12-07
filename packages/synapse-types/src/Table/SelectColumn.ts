import { ColumnType } from './ColumnType'

// https://rest-docs.synapse.org/rest/org/sagebionetworks/repo/model/table/SelectColumn.html
export type SelectColumn = {
  name: string // The required display name of the column
  columnType: ColumnType
  // The column type determines the type of data that can be stored in a co
  id?: string // The optional ID of the select column, if this is a direct column selected
  isPostProcessed?: boolean // True when every value of this column is a count protected by an aggregate-only read or an aggregate data preview: a non-zero count below the suppression threshold is masked as -1 or its row is excluded, and every other count is post-processed as described by the QueryResultBundle's aggregateResultSummary. Absent otherwise.
}
