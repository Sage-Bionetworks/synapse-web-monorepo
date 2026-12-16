import { describe, expect, it } from 'vitest'
import {
  getForumSearchPath,
  parseForumSearch,
  REPLY_ID_SEARCH_PARAM_KEY,
  THREAD_ID_SEARCH_PARAM_KEY,
} from './ProjectDiscussionForum'

const PATHNAME = '/community'

function search(params: Record<string, string>) {
  return `?${new URLSearchParams(params).toString()}`
}

describe('parseForumSearch', () => {
  it('reads the thread and reply from the search parameters', () => {
    expect(
      parseForumSearch(
        search({
          id: 'syn1',
          [THREAD_ID_SEARCH_PARAM_KEY]: '5',
          [REPLY_ID_SEARCH_PARAM_KEY]: '9',
        }),
      ),
    ).toEqual({ threadId: '5', replyId: '9' })
  })

  it('reads the list when no thread is named', () => {
    expect(parseForumSearch(search({ id: 'syn1' }))).toEqual({
      threadId: undefined,
      replyId: undefined,
    })
  })
})

describe('getForumSearchPath', () => {
  const onReply = search({
    id: 'syn1',
    [THREAD_ID_SEARCH_PARAM_KEY]: '5',
    [REPLY_ID_SEARCH_PARAM_KEY]: '9',
  })

  it('keeps the other search parameters and drops the reply when going to the thread', () => {
    expect(getForumSearchPath(PATHNAME, onReply, { threadId: '5' })).toBe(
      PATHNAME + search({ id: 'syn1', [THREAD_ID_SEARCH_PARAM_KEY]: '5' }),
    )
  })

  it('removes both forum parameters when going to the list', () => {
    expect(getForumSearchPath(PATHNAME, onReply, {})).toBe(
      PATHNAME + search({ id: 'syn1' }),
    )
  })

  it('round-trips a location through the search parameters', () => {
    const location = { threadId: '7', replyId: '3' }
    const path = getForumSearchPath(PATHNAME, search({ id: 'syn1' }), location)

    expect(parseForumSearch(new URL(path, 'https://portal').search)).toEqual(
      location,
    )
  })
})
