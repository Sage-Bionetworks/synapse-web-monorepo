import { V2WikiHistorySnapshot } from '@sage-bionetworks/synapse-client'
import dayjs from 'dayjs'
import { MOCK_USER_ID } from './user/mock_user_profile'

export const MOCK_WIKI_HISTORY_START = '2024-01-01T12:00:00.000Z'

/**
 * `count` snapshots of a wiki page's history, newest first. Version N was modified N days after
 * {@link MOCK_WIKI_HISTORY_START} by `modifiedByIds[N % modifiedByIds.length]`.
 */
export function createMockWikiHistorySnapshots(
  count: number,
  modifiedByIds: string[] = [String(MOCK_USER_ID)],
): V2WikiHistorySnapshot[] {
  return Array.from({ length: count }, (_, index) => {
    const version = count - 1 - index
    return {
      version: String(version),
      modifiedBy: modifiedByIds[version % modifiedByIds.length],
      modifiedOn: dayjs(MOCK_WIKI_HISTORY_START)
        .add(version, 'day')
        .toISOString(),
    }
  })
}
