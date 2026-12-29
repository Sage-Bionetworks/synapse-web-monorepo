import type { SynapseClient } from '@sage-bionetworks/synapse-client'
import { queryTableRows } from './queryTableRows'

/** A table mapping each dataset entity ID, in its `dataset` column, to the S3 URL of the dataset's Croissant file */
export type CroissantTable = {
  tableId: string
  /** The column holding the URL of the dataset's Croissant (JSON-LD) file */
  fileUrlColumn: string
}

/** Each dataset entity ID in a Croissant table, and the URL of its Croissant file. */
export async function fetchCroissantUrlIndex(
  client: SynapseClient,
  { tableId, fileUrlColumn }: CroissantTable,
  options: { signal?: AbortSignal } = {},
): Promise<Map<string, string>> {
  const { columnNames, rows } = await queryTableRows(
    client,
    tableId,
    `SELECT dataset, ${fileUrlColumn} FROM ${tableId}`,
    options,
  )
  const lowerCaseNames = columnNames.map(name => name.toLowerCase())
  const datasetIndex = lowerCaseNames.indexOf('dataset')
  const urlIndex = lowerCaseNames.indexOf(fileUrlColumn.toLowerCase())
  const index = new Map<string, string>()
  if (datasetIndex < 0 || urlIndex < 0) {
    return index
  }
  for (const values of rows) {
    const datasetId = values[datasetIndex]
    const fileUrl = values[urlIndex]
    if (datasetId && fileUrl) {
      index.set(datasetId, fileUrl)
    }
  }
  return index
}

/** The Croissant (Schema.org Dataset) JSON-LD at a URL, or `null` when it can't be read or parsed. */
export async function fetchCroissantFile(
  url: string,
  options: { signal?: AbortSignal } = {},
): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetch(url, { signal: options.signal })
    if (!response.ok) {
      return null
    }
    return JSON.parse(await response.text()) as Record<string, unknown>
  } catch {
    return null
  }
}
