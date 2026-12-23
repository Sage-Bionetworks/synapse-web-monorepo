import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import ReferenceWidgetDialog, {
  REFERENCE_REQUIRED_MESSAGE,
} from './ReferenceWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(ReferenceWidgetDialog, props)

describe('ReferenceWidgetDialog', () => {
  it('writes an inline reference widget', async () => {
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Reference' })).toBeVisible()
    await user.type(
      screen.getByRole('textbox', { name: 'Reference' }),
      'Smith et al. 2019',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${reference?inlineWidget=true&text=Smith et al%2E 2019}',
    )
  })

  it('edits a reference, keeping its other params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { text: 'Old', inlineWidget: 'true', legacy: 'x' },
    })
    const field = screen.getByRole('textbox', { name: 'Reference' })
    expect(field).toHaveValue('Old')
    await user.clear(field)
    await user.type(field, 'New')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${reference?text=New&inlineWidget=true&legacy=x}',
    )
  })

  it('requires a reference', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByRole('textbox', { name: 'Reference' }), '   ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      REFERENCE_REQUIRED_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
