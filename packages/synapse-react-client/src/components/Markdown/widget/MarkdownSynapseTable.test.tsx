import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { DEFAULT_PAGE_SIZE } from '@/utils/SynapseConstants'
import { render } from '@testing-library/react'
import QueryWrapperPlotNav from '../../QueryWrapperPlotNav/QueryWrapperPlotNav'
import StandaloneQueryWrapper from '../../StandaloneQueryWrapper/StandaloneQueryWrapper'
import MarkdownSynapseTable, {
  getSynapseTableWidgetQuery,
  MarkdownSynapseTableProps,
} from './MarkdownSynapseTable'

vi.mock('../../QueryWrapperPlotNav/QueryWrapperPlotNav')
vi.mock('../../StandaloneQueryWrapper/StandaloneQueryWrapper')

const mockQueryWrapperPlotNav = vi
  .mocked(QueryWrapperPlotNav)
  .mockReturnValue(<div />)
const mockStandaloneQueryWrapper = vi
  .mocked(StandaloneQueryWrapper)
  .mockReturnValue(<div />)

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

describe('MarkdownSynapseTable', () => {
  function renderWidget(
    props: Partial<MarkdownSynapseTableProps>,
    wikiTablesShowQueryByDefault = false,
  ) {
    render(
      <MarkdownSynapseTable query={QUERY} tableonly="false" {...props} />,
      {
        wrapper: createWrapper({ wikiTablesShowQueryByDefault }),
      },
    )
  }

  it.each([
    { showquery: undefined, wikiTablesShowQueryByDefault: false, shown: false },
    { showquery: undefined, wikiTablesShowQueryByDefault: true, shown: true },
    { showquery: 'false', wikiTablesShowQueryByDefault: true, shown: false },
    { showquery: 'true', wikiTablesShowQueryByDefault: false, shown: true },
  ])(
    'shows the query: $shown, given showquery=$showquery and an app default of $wikiTablesShowQueryByDefault',
    ({ showquery, wikiTablesShowQueryByDefault, shown }) => {
      renderWidget({ showquery }, wikiTablesShowQueryByDefault)

      expect(mockQueryWrapperPlotNav).toHaveBeenRenderedWithProps(
        expect.objectContaining({ hideSqlEditorControl: !shown }),
      )
    },
  )

  it.each([
    ['true', mockStandaloneQueryWrapper],
    ['false', mockQueryWrapperPlotNav],
  ])(
    'shows the rows the limit and offset name, with tableonly=%s',
    (tableonly, mockTable) => {
      renderWidget({ tableonly, limit: '5', offset: '10' })

      expect(mockTable).toHaveBeenRenderedWithProps(
        expect.objectContaining({
          query: { sql: QUERY, limit: 5, offset: 10 },
        }),
      )
    },
  )
})
