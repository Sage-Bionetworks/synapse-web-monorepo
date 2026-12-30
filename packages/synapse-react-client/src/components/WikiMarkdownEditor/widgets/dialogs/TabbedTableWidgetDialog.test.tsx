import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import TabbedTableWidgetDialog, {
  TABBED_TABLE_DATA_REQUIRED_MESSAGE,
} from './TabbedTableWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(TabbedTableWidgetDialog, props)

describe('TabbedTableWidgetDialog', () => {
  it('writes the pasted rows with every tab replaced by a pipe', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: 'Table: Paste tabular data' }),
    ).toBeVisible()
    await user.click(screen.getByLabelText('Tab delimited table contents'))
    await user.paste('Name\tAge\nAnn\t30\t\n')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('Name|Age\nAnn|30|\n')
  })

  it('requires table data', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByLabelText('Tab delimited table contents'))
    await user.paste('\t \n')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      TABBED_TABLE_DATA_REQUIRED_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
