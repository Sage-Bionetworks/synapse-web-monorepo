import { useAridhiaEndpoints } from '@sage-bionetworks/synapse-portal-framework/components/useAridhiaEndpoints'
import { Row } from '@sage-bionetworks/synapse-types/src/Table/QueryResult'
import { CellContext, ColumnDef } from '@tanstack/react-table'
import AccessIcon, {
  RestrictionUiType,
} from 'synapse-react-client/components/HasAccess/AccessIcon'
import HasAccessV2 from 'synapse-react-client/components/HasAccess/HasAccessV2'
import AridhiaAccessStatus from 'synapse-react-client/components/Aridhia/AridhiaAccessStatus'
import { getColumnIndex } from 'synapse-react-client/utils/functions/index'
import {
  DATASET_CODE_COLUMN_NAME,
  DATASET_ID_COLUMN_NAME,
  DATASET_SOURCE_COLUMN_NAME,
  getDatasetAccessRoute,
} from './datasetSource'

function AccessBySource(props: {
  source: string | null
  id: string
  datasetCode: string
}) {
  const { source, id, datasetCode } = props
  const { fairPortalUrl } = useAridhiaEndpoints()

  switch (getDatasetAccessRoute(source)) {
    case 'open':
      return <AccessIcon restrictionUiType={RestrictionUiType.Accessible} />
    case 'cpath':
      return (
        <AridhiaAccessStatus
          fairPortalUrl={fairPortalUrl}
          datasetCode={datasetCode}
        />
      )
    case 'synapse':
      return <HasAccessV2 entityId={id} showButtonText={false} />
  }
}

/**
 * Given the (tanstack react) Table CellContext, return an access column that changes based on the value of the 'source' column.
 */
function AmpAlsAccessColumnCell<TValue = unknown>(
  props: CellContext<Row, TValue>,
) {
  const { row, table } = props

  const selectColumns = table.options.meta?.rowSet?.headers ?? []

  const idColumnIndex = getColumnIndex(DATASET_ID_COLUMN_NAME, selectColumns)
  const sourceColumnIndex = getColumnIndex(
    DATASET_SOURCE_COLUMN_NAME,
    selectColumns,
  )
  const datasetCodeColumnIndex = getColumnIndex(
    DATASET_CODE_COLUMN_NAME,
    selectColumns,
  )
  if (
    idColumnIndex == null ||
    sourceColumnIndex == null ||
    datasetCodeColumnIndex == null
  ) {
    console.warn(
      "AmpAlsAccessColumn: 'id', 'source' or 'dataset_code' column not found",
    )
    return null
  }

  const id = row.original.values[idColumnIndex]!
  const sourceValue = row.original.values[sourceColumnIndex]
  const datasetCode = row.original.values[datasetCodeColumnIndex]!

  return (
    <AccessBySource source={sourceValue} id={id} datasetCode={datasetCode} />
  )
}

const ampAlsAccessColumn: ColumnDef<Row, any> = {
  id: 'ampAlsAccess',
  cell: AmpAlsAccessColumnCell,
  enableResizing: false,
  maxSize: 50,
  meta: {
    textAlign: 'center',
  },
}

export default ampAlsAccessColumn
