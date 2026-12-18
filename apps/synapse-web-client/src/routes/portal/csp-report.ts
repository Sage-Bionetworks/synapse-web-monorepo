import type { ActionFunctionArgs, AppLoadContext } from 'react-router'
import { handleClientLogPost } from '../../server/clientLog.server'
import {
  MAX_CSP_REPORT_BODY_BYTES,
  readCspReports,
} from '../../server/cspReport.server'

export { clientLogLoader as loader } from '../../server/clientLog.server'

/** Writes each CSP violation in a browser's report to the client log: 204, or 400 for a malformed report, 413 if too large */
export function action(args: ActionFunctionArgs<AppLoadContext>) {
  const contentType = args.request.headers.get('Content-Type')
  return handleClientLogPost(
    args,
    MAX_CSP_REPORT_BODY_BYTES,
    (body, client, receivedAt) =>
      readCspReports(contentType, body, client, receivedAt),
  )
}
