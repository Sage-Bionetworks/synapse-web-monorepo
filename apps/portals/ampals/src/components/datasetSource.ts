/** Columns of the ALS KP datasets table that the C-Path card action reads. */
export const DATASET_NAME_COLUMN_NAME = 'name'
export const DATASET_SOURCE_COLUMN_NAME = 'source'
export const DATASET_CODE_COLUMN_NAME = 'dataset_code'

const CPATH_SOURCE_VALUE = 'Critical Path Institute'

/** Whether a dataset is managed by Critical Path Institute's RDCA-DAP, from its `source` column. */
export function isCpathDataset(source: string | null | undefined): boolean {
  return source === CPATH_SOURCE_VALUE
}
