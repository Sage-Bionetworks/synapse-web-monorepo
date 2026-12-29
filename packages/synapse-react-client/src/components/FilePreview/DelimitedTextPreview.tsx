import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableRow,
} from '@mui/material'
import papaparseLib from 'papaparse'
import { useMemo } from 'react'
import { FilePreviewRendererProps } from './FilePreviewRendererProps'
import PreviewTextLoader from './PreviewTextLoader'

// papaparse is CJS-only; pull named values from the default export.
const { parse } = papaparseLib

export type DelimitedTextPreviewProps = FilePreviewRendererProps & {
  delimiter: ',' | '\t'
}

/** A table of every row of delimited text; the first row is shown like the others, since it may not be a header. */
function DelimitedTextTable(props: { text: string; delimiter: string }) {
  const { text, delimiter } = props
  const rows = useMemo(
    () => parse<string[]>(text, { delimiter, skipEmptyLines: true }).data,
    [text, delimiter],
  )
  return (
    <TableContainer>
      <Table size="small">
        <TableBody>
          {rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <TableCell key={cellIndex}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

/** Shows the start of a CSV or TSV file as a table. */
export default function DelimitedTextPreview(props: DelimitedTextPreviewProps) {
  const { delimiter, ...rendererProps } = props
  return (
    <PreviewTextLoader {...rendererProps}>
      {text => <DelimitedTextTable text={text} delimiter={delimiter} />}
    </PreviewTextLoader>
  )
}
