import {
  DiscussionLocation,
  getDiscussionPath,
  getDiscussionToken,
  getSynapseForumPath,
  parseDiscussionToken,
  SYNAPSE_FORUM_PROJECT_ID,
  withLegacyReplyId,
} from './DiscussionPlaceToken'

describe('parseDiscussionToken', () => {
  it.each([undefined, '', 'default'])('names the thread list for %j', token => {
    expect(parseDiscussionToken(token)).toEqual({})
  })

  it.each<[string, DiscussionLocation]>([
    ['threadId=1', { threadId: '1' }],
    ['threadId=1&replyId=2', { threadId: '1', replyId: '2' }],
    ['replyId=2&threadId=1', { threadId: '1', replyId: '2' }],
    ['threadId=1&other=x', { threadId: '1' }],
    ['threadId=1&replyId=', { threadId: '1' }],
    ['threadId=1&replyId', { threadId: '1' }],
    ['threadId=1&replyId=2=3', { threadId: '1' }],
    ['threadId=&replyId=2', { replyId: '2' }],
    ['garbage', {}],
    ['=1', {}],
  ])('parses %j', (token, expected) => {
    expect(parseDiscussionToken(token)).toEqual(expected)
  })
})

describe('withLegacyReplyId', () => {
  it.each<[string, DiscussionLocation, DiscussionLocation]>([
    ['replyid=9', { threadId: '5' }, { threadId: '5', replyId: '9' }],
    ['replyId=9', { threadId: '5' }, { threadId: '5', replyId: '9' }],
    ['replyid=9&replyId=8', { threadId: '5' }, { threadId: '5', replyId: '9' }],
    ['replyid=&replyId=8', { threadId: '5' }, { threadId: '5', replyId: '8' }],
    [
      'replyid=9',
      { threadId: '5', replyId: '1' },
      { threadId: '5', replyId: '9' },
    ],
  ])('adds the reply of ?%s', (search, location, expected) => {
    expect(withLegacyReplyId(location, new URLSearchParams(search))).toEqual(
      expected,
    )
  })

  it.each<[string, DiscussionLocation]>([
    ['', { threadId: '5' }],
    ['replyid=', { threadId: '5' }],
    ['replyid=9', {}],
  ])('returns the location itself for ?%s and %j', (search, location) => {
    expect(withLegacyReplyId(location, new URLSearchParams(search))).toBe(
      location,
    )
  })
})

describe('getDiscussionToken', () => {
  it.each<[DiscussionLocation, string]>([
    [{}, ''],
    [{ threadId: '1' }, 'threadId=1'],
    [{ replyId: '2', threadId: '1' }, 'threadId=1&replyId=2'],
    [{ replyId: '2' }, ''],
  ])('emits %j as %j', (location, expected) => {
    expect(getDiscussionToken(location)).toBe(expected)
  })

  it('round-trips through parseDiscussionToken', () => {
    const location = { threadId: '1', replyId: '2' }
    expect(parseDiscussionToken(getDiscussionToken(location))).toEqual(location)
  })
})

describe('getDiscussionPath', () => {
  it.each<[DiscussionLocation | undefined, string]>([
    [undefined, '/Synapse:syn1/discussion/'],
    [{}, '/Synapse:syn1/discussion/'],
    [{ threadId: '7' }, '/Synapse:syn1/discussion/threadId=7'],
    [
      { threadId: '7', replyId: '8' },
      '/Synapse:syn1/discussion/threadId=7&replyId=8',
    ],
  ])('names %j in the Discussion tab', (location, expected) => {
    expect(getDiscussionPath('syn1', location)).toBe(expected)
  })

  it('names the Synapse help forum project at SynapseForum:', () => {
    expect(getDiscussionPath(SYNAPSE_FORUM_PROJECT_ID)).toBe(
      '/SynapseForum:default',
    )
    expect(
      getDiscussionPath(SYNAPSE_FORUM_PROJECT_ID, {
        threadId: '7',
        replyId: '8',
      }),
    ).toBe('/SynapseForum:threadId=7&replyId=8')
  })
})

describe('getSynapseForumPath', () => {
  it.each<[DiscussionLocation | undefined, string]>([
    [undefined, '/SynapseForum:default'],
    [{}, '/SynapseForum:default'],
    [{ threadId: '7' }, '/SynapseForum:threadId=7'],
  ])('names %j', (location, expected) => {
    expect(getSynapseForumPath(location)).toBe(expected)
  })
})
