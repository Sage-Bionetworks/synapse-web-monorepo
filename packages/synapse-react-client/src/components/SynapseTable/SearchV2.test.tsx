import { mockQueryResultBundle } from '@/mocks/mockFileViewQuery'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  ColumnSingleValueFilterOperator,
  QueryBundleRequest,
} from '@sage-bionetworks/synapse-types'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  QueryContextProvider,
  QueryContextType,
} from '../QueryContext/QueryContext'
import { QueryVisualizationContextType } from '../QueryVisualizationWrapper'
import Search from './SearchV2'

const executeQueryRequest = vi.fn()

const queryContext = {
  executeQueryRequest,
  getCurrentQueryRequest: (): QueryBundleRequest =>
    ({ query: { sql: 'SELECT * FROM syn123' } }) as QueryBundleRequest,
  queryMetadataQueryOptions: {
    queryKey: ['SearchV2.test'],
    queryFn: () => Promise.resolve(mockQueryResultBundle),
  },
} as unknown as QueryContextType

const queryVisualizationContext = {
  showSearchBar: true,
  getColumnDisplayName: (columnName: string) => `${columnName} field`,
} as unknown as QueryVisualizationContextType

function renderSearch() {
  return render(
    <QueryContextProvider queryContext={queryContext}>
      <Search
        queryContext={queryContext}
        queryVisualizationContext={queryVisualizationContext}
        searchable={['organ', 'name']}
      />
    </QueryContextProvider>,
    { wrapper: createWrapper() },
  )
}

function expectSearchIn(columnName: string) {
  expect(executeQueryRequest).toHaveBeenCalledWith(
    expect.objectContaining({
      query: expect.objectContaining({
        additionalFilters: [
          expect.objectContaining({
            columnName,
            operator: ColumnSingleValueFilterOperator.LIKE,
            values: ['%brain%'],
          }),
        ],
      }),
    }),
  )
}

describe('SearchV2', () => {
  beforeEach(() => {
    executeQueryRequest.mockClear()
  })

  it('searches the first configured field when the user picks none', async () => {
    renderSearch()
    expect(
      await screen.findByRole('radio', { name: 'organ field' }),
    ).toBeChecked()

    await userEvent.type(screen.getByRole('textbox'), 'brain{enter}')

    expectSearchIn('organ')
  })

  it('searches the field the user picks, returning them to the search box', async () => {
    renderSearch()
    await screen.findByRole('radio', { name: 'name field' })

    await userEvent.click(screen.getByText('name field'))
    expect(screen.getByRole('radio', { name: 'name field' })).toBeChecked()
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveFocus())
    await userEvent.keyboard('brain{enter}')

    expectSearchIn('name')
  })

  it('keeps keyboard focus in the field list while choosing with arrow keys', async () => {
    renderSearch()
    ;(await screen.findByRole('radio', { name: 'organ field' })).focus()

    await userEvent.keyboard('{ArrowDown}')

    const nameField = screen.getByRole('radio', { name: 'name field' })
    expect(nameField).toBeChecked()
    expect(nameField).toHaveFocus()
  })
})
