import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import DetailsSummaryWidgetDialog from './DetailsSummaryWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(DetailsSummaryWidgetDialog, props)

describe('DetailsSummaryWidgetDialog', () => {
  it('writes a details/summary HTML section', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', {
        name: 'Collapsible Section (Details/Summary)',
      }),
    ).toBeVisible()
    await user.type(screen.getByLabelText('Label'), 'More info')
    await user.type(screen.getByLabelText('Details'), 'Line 1{Enter}Line 2')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '\n<details>\n\n<summary>More info</summary>\n\nLine 1\nLine 2\n\n</details>\n',
    )
  })

  it.each([
    ['details, when empty', 'Label', 'Details', ''],
    ['summary, when empty', 'Details', 'Label', ''],
    ['details, when only whitespace', 'Label', 'Details', '   '],
    ['summary, when only whitespace', 'Details', 'Label', '   '],
  ])('requires the %s', async (_name, filledLabel, otherLabel, otherText) => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText(filledLabel), 'Text')
    if (otherText) {
      await user.type(screen.getByLabelText(otherLabel), otherText)
    }
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please specify both a summary and details.',
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
