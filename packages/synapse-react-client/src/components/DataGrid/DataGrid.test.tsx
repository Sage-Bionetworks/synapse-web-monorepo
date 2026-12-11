import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps, createRef } from 'react'
import DataGrid from './DataGrid'
import { DataGridRow } from './DataGridTypes'
import { GRID_ROW_REACT_KEY_PROPERTY } from './utils/DataGridUtils'

const COLUMN_NAMES = ['name', 'age', 'species']

function createRows(count: number): DataGridRow[] {
  return Array.from({ length: count }, (_, index) => ({
    [GRID_ROW_REACT_KEY_PROPERTY]: `row-${index}`,
    name: `Row ${index}`,
  }))
}

type DataGridProps = ComponentProps<typeof DataGrid>

function createProps(overrides: Partial<DataGridProps> = {}): DataGridProps {
  return {
    gridRef: createRef(),
    columnNames: COLUMN_NAMES,
    columnOrder: COLUMN_NAMES.map((_name, index) => index),
    schemaPropertiesInfo: {},
    rowValues: createRows(2),
    entityIsView: false,
    jsonSchema: undefined,
    lastSelection: null,
    handleChange: vi.fn(),
    handleSelectionChange: vi.fn(),
    ...overrides,
  }
}

describe('DataGrid', () => {
  describe('footer', () => {
    it('shows the size of the grid', async () => {
      const user = userEvent.setup()
      render(<DataGrid {...createProps({ rowValues: createRows(4) })} />)

      expect(screen.getByText('Rows: 4')).toBeInTheDocument()
      await user.hover(screen.getByRole('button', { name: /^Cells Used/ }))
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        `Columns: ${COLUMN_NAMES.length}`,
      )
    })

    it('counts removed columns, whose cells stay in every row', async () => {
      const user = userEvent.setup()
      render(<DataGrid {...createProps({ columnOrder: [2, 0] })} />)

      await user.hover(screen.getByRole('button', { name: /^Cells Used/ }))
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        `Columns: ${COLUMN_NAMES.length}`,
      )
    })

    it('leaves out column slots that have no name', async () => {
      const user = userEvent.setup()
      // The model reports a column slot whose name has not arrived, or was unset, without a name
      render(
        <DataGrid {...createProps({ columnNames: [...COLUMN_NAMES, ''] })} />,
      )

      await user.hover(screen.getByRole('button', { name: /^Cells Used/ }))
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        `Columns: ${COLUMN_NAMES.length}`,
      )
    })

    it('follows the grid size without resetting the number of rows to add', async () => {
      const user = userEvent.setup()
      const props = createProps()
      const { rerender } = render(<DataGrid {...props} />)
      const rowsToAdd = screen.getByRole('spinbutton')
      await user.clear(rowsToAdd)
      await user.type(rowsToAdd, '25')

      rerender(<DataGrid {...props} rowValues={createRows(27)} />)

      expect(screen.getByText('Rows: 27')).toBeInTheDocument()
      expect(screen.getByRole('spinbutton')).toHaveValue(25)
    })

    it('shows the size of a view, with no control to add rows', () => {
      render(<DataGrid {...createProps({ entityIsView: true })} />)

      expect(screen.getByText('Rows: 2')).toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: 'Add' }),
      ).not.toBeInTheDocument()
    })
  })
})
