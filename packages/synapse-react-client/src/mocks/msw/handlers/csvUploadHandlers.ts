import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  ColumnModel,
  ColumnType,
  GridCsvImportRequest,
  GridCsvImportResponse,
} from '@sage-bionetworks/synapse-client'
import {
  AsyncJobFailure,
  dispatchEntry,
  generateAsyncJobHandlers,
} from './asyncJobHandlers'

export const MOCK_CSV_PREVIEW_COLUMNS: ColumnModel[] = [
  { name: 'name', columnType: ColumnType.STRING },
  { name: 'age', columnType: ColumnType.INTEGER },
]

export const MOCK_GRID_CSV_IMPORT_RESPONSE: GridCsvImportResponse = {
  concreteType: 'org.sagebionetworks.repo.model.grid.GridCsvImportResponse',
  createdCount: 2,
  updatedCount: 4,
}

/** Handlers for the job that previews an uploaded CSV and suggests its columns */
export function getCsvPreviewHandlers(
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  suggestedColumns: ColumnModel[] = MOCK_CSV_PREVIEW_COLUMNS,
) {
  return generateAsyncJobHandlers(
    dispatchEntry(
      'org.sagebionetworks.repo.model.table.UploadToTablePreviewRequest',
      () => ({
        concreteType:
          'org.sagebionetworks.repo.model.table.UploadToTablePreviewResult',
        suggestedColumns,
        sampleRows: [],
        rowsScanned: 0,
      }),
    ),
    {
      backendOrigin,
      asyncTypeServicePaths: {
        requestPath: '/repo/v1/table/upload/csv/preview/async/start',
        responsePath: token =>
          `/repo/v1/table/upload/csv/preview/async/get/${token}`,
      },
    },
  )
}

/**
 * Handlers for the job that imports a CSV into a grid session. The job fails when `respond`
 * returns an AsyncJobFailure.
 */
export function getGridCsvImportHandlers(
  backendOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT),
  respond: (
    request: GridCsvImportRequest,
  ) => GridCsvImportResponse | AsyncJobFailure = () =>
    MOCK_GRID_CSV_IMPORT_RESPONSE,
) {
  return generateAsyncJobHandlers(
    dispatchEntry(
      'org.sagebionetworks.repo.model.grid.GridCsvImportRequest',
      respond,
    ),
    {
      backendOrigin,
      asyncTypeServicePaths: {
        requestPath: '/repo/v1/grid/import/csv/async/start',
        responsePath: token => `/repo/v1/grid/import/csv/async/get/${token}`,
      },
    },
  )
}
