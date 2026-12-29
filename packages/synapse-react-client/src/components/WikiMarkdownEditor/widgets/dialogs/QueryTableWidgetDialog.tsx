import { ReactNode } from 'react'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import QueryTableConfigDialog from './QueryTableConfigDialog'

export const QUERY_TABLE_WIDGET_TITLE = 'Query Table'
export const QUERY_TABLE_SERVICE_PREFIX = '/query?query='

/** Edits a `querytable`: a table of the results of a Synapse file and folder query. */
export default function QueryTableWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  return (
    <QueryTableConfigDialog
      {...props}
      title={QUERY_TABLE_WIDGET_TITLE}
      widgetType="querytable"
      servicePrefix={QUERY_TABLE_SERVICE_PREFIX}
    />
  )
}
