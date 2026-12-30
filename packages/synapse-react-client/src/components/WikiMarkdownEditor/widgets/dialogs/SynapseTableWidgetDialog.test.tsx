import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import SynapseTableWidgetDialog, {
  SYNAPSE_TABLE_QUERY_REQUIRED_MESSAGE,
  SYNAPSE_TABLE_WIDGET_TITLE,
} from './SynapseTableWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(SynapseTableWidgetDialog, props)

describe('SynapseTableWidgetDialog', () => {
  it('writes a query that users may edit by default', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: SYNAPSE_TABLE_WIDGET_TITLE }),
    ).toBeVisible()
    const query = screen.getByRole('textbox', { name: 'Query' })
    expect(query).toHaveAttribute('placeholder', 'SELECT * FROM syn12345')
    await user.type(query, 'SELECT * FROM syn123')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${synapsetable?query=SELECT %2A FROM syn123&showquery=true&tableonly=false}',
    )
  })

  it('disables the option to let users edit the query of a basic table', async () => {
    const { user } = renderDialog()
    const editable = screen.getByRole('checkbox', {
      name: 'Allow user to edit this query in the wiki',
    })
    await user.click(
      screen.getByRole('checkbox', { name: 'Show a basic table only' }),
    )
    expect(editable).toBeDisabled()
  })

  it('edits a table, pre-filling the fields and keeping unknown params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        query: 'select a from syn1',
        tableonly: 'TRUE',
        showquery: 'false',
        foo: 'bar',
      },
    })
    expect(screen.getByRole('textbox', { name: 'Query' })).toHaveValue(
      'select a from syn1',
    )
    expect(
      screen.getByRole('checkbox', { name: 'Show a basic table only' }),
    ).toBeChecked()
    expect(
      screen.getByRole('checkbox', {
        name: 'Allow user to edit this query in the wiki',
      }),
    ).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${synapsetable?query=select a from syn1&tableonly=true&showquery=false&foo=bar}',
    )
  })

  it('requires a query', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByRole('textbox', { name: 'Query' }), '  ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      SYNAPSE_TABLE_QUERY_REQUIRED_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
