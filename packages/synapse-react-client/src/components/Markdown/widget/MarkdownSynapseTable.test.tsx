import { DEFAULT_PAGE_SIZE } from '@/utils/SynapseConstants'
import { getSynapseTableWidgetQuery } from './MarkdownSynapseTable'

const QUERY = 'SELECT * FROM syn123'

describe('getSynapseTableWidgetQuery', () => {
  it('shows the first page of the default size when neither limit nor offset is given', () => {
    expect(getSynapseTableWidgetQuery({ query: QUERY })).toEqual({
      sql: QUERY,
      limit: DEFAULT_PAGE_SIZE,
      offset: 0,
    })
  })

  it('shows the rows the limit and offset name', () => {
    expect(
      getSynapseTableWidgetQuery({ query: QUERY, limit: '5', offset: '10' }),
    ).toEqual({ sql: QUERY, limit: 5, offset: 10 })
  })

  it.each(['', 'ten', '-5', '2.5'])(
    'ignores a limit and offset of %j',
    value => {
      expect(
        getSynapseTableWidgetQuery({
          query: QUERY,
          limit: value,
          offset: value,
        }),
      ).toEqual({ sql: QUERY, limit: DEFAULT_PAGE_SIZE, offset: 0 })
    },
  )
})
