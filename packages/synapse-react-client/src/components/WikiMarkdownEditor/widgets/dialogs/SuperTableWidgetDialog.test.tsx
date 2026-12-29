import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { API_TABLE_COLUMN_RENDERERS } from './apiTableColumnConfigs'
import SuperTableWidgetDialog, {
  SUPER_TABLE_WIDGET_TITLE,
} from './SuperTableWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(SuperTableWidgetDialog, props)

function getColumnRows() {
  // The first row is the header.
  return screen.getAllByRole('row').slice(1)
}

async function chooseOption(
  user: UserEvent,
  row: HTMLElement,
  selectName: string,
  option: string,
) {
  await user.click(within(row).getByRole('combobox', { name: selectName }))
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('SuperTableWidgetDialog', () => {
  it('writes a new table with its defaults and a column', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: SUPER_TABLE_WIDGET_TITLE }),
    ).toBeVisible()
    expect(screen.getByText('No Columns.')).toBeVisible()
    expect(
      screen.getByRole('checkbox', { name: 'Support pagination' }),
    ).toBeChecked()
    expect(screen.getByLabelText('Page size')).toHaveValue('10')
    expect(screen.getByLabelText("JSON 'results' key name")).toHaveValue(
      'results',
    )

    await user.type(screen.getByLabelText('URL'), '/teamMembers/123')
    await user.click(screen.getByRole('button', { name: 'Add Column' }))
    const [row] = getColumnRows()
    await user.type(within(row).getByLabelText('Column Name'), 'createdBy')
    await user.type(within(row).getByLabelText('Display Name'), 'Created By')
    await chooseOption(user, row, 'Renderer', 'userid')
    await chooseOption(user, row, 'Sort', 'ASC')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(onApply).toHaveBeenCalledWith(
      '${supertable?path=/teamMembers/123&paging=true&queryTableResults=false&showIfLoggedInOnly=false&pageSize=10&jsonResultsKeyName=results&columnConfig0=userid%2CCreated By%2CcreatedBy%3B%2CASC}',
    )
  })

  it('encodes a column display name twice', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('URL'), '/x')
    await user.click(screen.getByRole('button', { name: 'Add Column' }))
    const [row] = getColumnRows()
    await user.type(within(row).getByLabelText('Column Name'), 'a, b')
    await user.type(within(row).getByLabelText('Display Name'), ' v1.0 ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply.mock.calls[0][0]).toContain(
      'columnConfig0=none%2Cv1%252E0%2Ca%3Bb%3B%2CNONE}',
    )
  })

  it('edits a table, pre-filling the fields and dropping unknown params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        path: '/x',
        paging: 'false',
        pageSize: '5',
        cssStyle: 'my-style',
        legacy: '1',
        columnConfig0: 'synapseid,ID,entityId;,DESC,2',
      },
    })
    expect(screen.getByLabelText('URL')).toHaveValue('/x')
    expect(
      screen.getByRole('checkbox', { name: 'Support pagination' }),
    ).not.toBeChecked()
    expect(screen.getByLabelText('Page size')).toHaveValue('5')
    expect(screen.getByLabelText('CSS style name')).toHaveValue('my-style')
    const [row] = getColumnRows()
    expect(within(row).getByLabelText('Column Name')).toHaveValue('entityId')
    expect(within(row).getByLabelText('Display Name')).toHaveValue('ID')
    expect(
      within(row).getByRole('combobox', { name: 'Renderer' }),
    ).toHaveTextContent('synapseid')
    expect(
      within(row).getByRole('combobox', { name: 'Sort' }),
    ).toHaveTextContent('DESC')

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${supertable?path=/x&paging=false&queryTableResults=false&showIfLoggedInOnly=false&pageSize=5&jsonResultsKeyName=results&cssStyle=my%2Dstyle&columnConfig0=synapseid%2CID%2CentityId%3B%2CDESC}',
    )
  })

  it('omits blank text fields', async () => {
    const { onApply, user } = renderDialog()
    await user.clear(screen.getByLabelText('Page size'))
    await user.clear(screen.getByLabelText("JSON 'results' key name"))
    await user.click(
      screen.getByRole('checkbox', { name: 'Show if logged in only?' }),
    )
    await user.click(
      screen.getByRole('checkbox', { name: 'Query table results?' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${supertable?paging=true&queryTableResults=true&showIfLoggedInOnly=true}',
    )
  })

  it('reorders, selects and deletes columns', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        path: '/x',
        columnConfig0: 'none,A,a;,NONE',
        columnConfig1: 'none,B,b;,NONE',
        columnConfig2: 'none,C,c;,NONE',
      },
    })
    const moveUp = screen.getByRole('button', { name: 'Move up' })
    const moveDown = screen.getByRole('button', { name: 'Move down' })
    const deleteSelected = screen.getByRole('button', {
      name: 'Delete selected columns',
    })
    expect(deleteSelected).toBeDisabled()

    await user.click(within(getColumnRows()[0]).getByRole('checkbox'))
    expect(moveUp).toBeDisabled()
    await user.click(moveDown)
    expect(
      getColumnRows().map(row => within(row).getByLabelText('Column Name')),
    ).toEqual([
      expect.objectContaining({ value: 'b' }),
      expect.objectContaining({ value: 'a' }),
      expect.objectContaining({ value: 'c' }),
    ])
    await user.click(moveUp)
    expect(
      getColumnRows().map(row => within(row).getByLabelText('Column Name')),
    ).toEqual([
      expect.objectContaining({ value: 'a' }),
      expect.objectContaining({ value: 'b' }),
      expect.objectContaining({ value: 'c' }),
    ])

    await user.click(within(getColumnRows()[2]).getByRole('checkbox'))
    expect(moveUp).toBeDisabled()
    expect(moveDown).toBeDisabled()
    await user.click(deleteSelected)
    expect(getColumnRows()).toHaveLength(1)

    await user.click(
      screen.getByRole('checkbox', { name: 'Select all columns' }),
    )
    await user.click(deleteSelected)
    expect(screen.getByText('No Columns.')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply.mock.calls[0][0]).not.toContain('columnConfig')
  })

  it('reports a column config it cannot read and refuses to save without it', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { path: '/x', columnConfig0: 'none,A' },
    })
    const parseError =
      'columnConfig0: Invalid configuration due to missing fields.'
    expect(screen.getByRole('alert')).toHaveTextContent(parseError)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getAllByRole('alert')[1]).toHaveTextContent(parseError)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('decodes a display name once more when editing, so saving does not encode it again', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { path: '/x', columnConfig0: 'none,v1%2E0,a;,NONE' },
    })
    expect(
      within(getColumnRows()[0]).getByLabelText('Display Name'),
    ).toHaveValue('v1.0')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply.mock.calls[0][0]).toContain(
      'columnConfig0=none%2Cv1%252E0%2Ca%3B%2CNONE}',
    )
  })

  it('keeps a renderer the menu does not list', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { path: '/x', columnConfig0: 'custom,A,a;,NONE' },
    })
    const [row] = getColumnRows()
    const renderer = within(row).getByRole('combobox', { name: 'Renderer' })
    expect(renderer).toHaveTextContent('custom')
    await user.click(renderer)
    expect(
      screen.getAllByRole('option').map(option => option.textContent),
    ).toEqual([...API_TABLE_COLUMN_RENDERERS, 'custom'])
    await user.click(screen.getByRole('option', { name: 'custom' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply.mock.calls[0][0]).toContain('columnConfig0=custom%2CA%2C')
  })

  it('checks the boxes of params written as true, in any case', () => {
    renderDialog({
      initialParams: {
        path: '/x',
        queryTableResults: 'TRUE',
        showIfLoggedInOnly: 'true',
      },
    })
    expect(
      screen.getByRole('checkbox', { name: 'Query table results?' }),
    ).toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Show if logged in only?' }),
    ).toBeChecked()
  })

  it('shows the defaults for a table without a path, ignoring its other params', () => {
    renderDialog({
      initialParams: {
        paging: 'false',
        pageSize: '5',
        cssStyle: 'my-style',
        queryTableResults: 'true',
      },
    })
    expect(
      screen.getByRole('checkbox', { name: 'Support pagination' }),
    ).toBeChecked()
    expect(screen.getByLabelText('Page size')).toHaveValue('10')
    expect(screen.getByLabelText('CSS style name')).toHaveValue('')
    expect(
      screen.getByRole('checkbox', { name: 'Query table results?' }),
    ).not.toBeChecked()
  })

  it('calls onCancel', async () => {
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
    expect(onApply).not.toHaveBeenCalled()
  })
})
