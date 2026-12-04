import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JSONSchema7 } from 'json-schema'
import {
  REORDER_COLUMNS_LABEL,
  useReorderColumnsAction,
  UseReorderColumnsActionOptions,
} from './useReorderColumnsAction'

/** Shows the action as a button, with its dialog */
function ReorderColumnsActionButton(props: UseReorderColumnsActionOptions) {
  const { action, dialog } = useReorderColumnsAction(props)
  return (
    <>
      <button onClick={action.onClick} disabled={action.disabled}>
        {action.label}
      </button>
      {dialog}
    </>
  )
}

describe('useReorderColumnsAction', () => {
  const columnNames = ['a', 'b']
  const columnOrder = [0, 1]
  // 'a' is not part of the schema, so it's the only column removable by default
  const jsonSchema: JSONSchema7 = {
    properties: {
      b: { type: 'string' },
    },
  }

  it('does not show the dialog initially', () => {
    render(
      <ReorderColumnsActionButton
        columnNames={columnNames}
        columnOrder={columnOrder}
        jsonSchema={jsonSchema}
        onReorder={vi.fn()}
      />,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the dialog when the button is clicked', async () => {
    const user = userEvent.setup()
    render(
      <ReorderColumnsActionButton
        columnNames={columnNames}
        columnOrder={columnOrder}
        jsonSchema={jsonSchema}
        onReorder={vi.fn()}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: REORDER_COLUMNS_LABEL }),
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('calls onReorder and closes the dialog when Save is clicked', async () => {
    const user = userEvent.setup()
    const onReorder = vi.fn()
    render(
      <ReorderColumnsActionButton
        columnNames={columnNames}
        columnOrder={columnOrder}
        jsonSchema={jsonSchema}
        onReorder={onReorder}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: REORDER_COLUMNS_LABEL }),
    )
    await user.click(screen.getByRole('button', { name: 'Move a down' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onReorder).toHaveBeenCalledWith([1, 0])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes the dialog without calling onReorder when Cancel is clicked', async () => {
    const user = userEvent.setup()
    const onReorder = vi.fn()
    render(
      <ReorderColumnsActionButton
        columnNames={columnNames}
        columnOrder={columnOrder}
        jsonSchema={jsonSchema}
        onReorder={onReorder}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: REORDER_COLUMNS_LABEL }),
    )
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onReorder).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('disables the button when there are fewer than 2 columns', () => {
    render(
      <ReorderColumnsActionButton
        columnNames={['a']}
        columnOrder={[0]}
        jsonSchema={jsonSchema}
        onReorder={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('button', { name: REORDER_COLUMNS_LABEL }),
    ).toBeDisabled()
  })

  it('does not show remove buttons when canRemoveColumns is not set', async () => {
    const user = userEvent.setup()
    render(
      <ReorderColumnsActionButton
        columnNames={columnNames}
        columnOrder={columnOrder}
        jsonSchema={jsonSchema}
        onReorder={vi.fn()}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: REORDER_COLUMNS_LABEL }),
    )

    expect(
      screen.queryByRole('button', { name: 'Remove a' }),
    ).not.toBeInTheDocument()
  })

  it('shows remove buttons and removes a column when canRemoveColumns is true', async () => {
    const user = userEvent.setup()
    const onReorder = vi.fn()
    render(
      <ReorderColumnsActionButton
        columnNames={columnNames}
        columnOrder={columnOrder}
        jsonSchema={jsonSchema}
        canRemoveColumns
        onReorder={onReorder}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: REORDER_COLUMNS_LABEL }),
    )
    await user.click(screen.getByRole('button', { name: 'Remove a' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onReorder).toHaveBeenCalledWith([1])
  })

  it('offers to remove only the column that is not in the schema', async () => {
    const user = userEvent.setup()
    render(
      <ReorderColumnsActionButton
        columnNames={columnNames}
        columnOrder={columnOrder}
        jsonSchema={jsonSchema}
        canRemoveColumns
        onReorder={vi.fn()}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: REORDER_COLUMNS_LABEL }),
    )

    // 'a' is an outdated column left over after a schema update, so it can be removed
    expect(screen.getByRole('button', { name: 'Remove a' })).toBeInTheDocument()
    // 'b' is still declared in the schema, so it cannot
    expect(
      screen.queryByRole('button', { name: 'Remove b' }),
    ).not.toBeInTheDocument()
  })
})
