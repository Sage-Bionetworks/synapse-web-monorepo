import type { ActionFunctionArgs, AppLoadContext } from 'react-router'
import {
  handleClientLogPost,
  MAX_LOG_BODY_BYTES,
  readClientLogRecord,
} from '../../server/clientLog.server'

export { clientLogLoader as loader } from '../../server/clientLog.server'

/** Writes a browser's log record to the client log: 204, or 400 for a record that isn't accepted, 413 if too large */
export function action(args: ActionFunctionArgs<AppLoadContext>) {
  return handleClientLogPost(args, MAX_LOG_BODY_BYTES, readClientLogRecord)
}
