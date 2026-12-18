import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import ButtonLinkWidgetDialog from './ButtonLinkWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(ButtonLinkWidgetDialog, props)

describe('ButtonLinkWidgetDialog', () => {
  it('writes a light, unaligned button by default', async () => {
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Button Link' })).toBeVisible()
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'None' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.type(screen.getByLabelText('URL'), 'https://example.com/join-us')
    await user.type(screen.getByLabelText('Button Text'), 'Join the team')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${buttonlink?text=Join the team&url=https://example%2Ecom/join%2Dus&align=None}',
    )
  })

  it('writes highlight and the chosen alignment, and previews the button in its style', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('URL'), '/Home')
    await user.type(screen.getByLabelText('Button Text'), 'Go')
    const previewButton = within(
      screen.getByRole('region', { name: 'Preview' }),
    ).getByRole('button', { name: 'Go' })
    expect(previewButton).toHaveClass('MuiButton-outlined')
    await user.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(previewButton).toHaveClass('MuiButton-contained')
    await user.click(screen.getByRole('button', { name: 'Center' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${buttonlink?text=Go&url=/Home&highlight=true&align=Center}',
    )
  })

  it('edits a button, pre-filling the fields and dropping unknown params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        url: '/Home',
        text: 'Old',
        highlight: 'TRUE',
        align: 'Right',
        legacy: 'x',
      },
    })
    expect(screen.getByLabelText('URL')).toHaveValue('/Home')
    expect(screen.getByLabelText('Button Text')).toHaveValue('Old')
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Right' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('radio', { name: 'Light' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${buttonlink?text=Old&url=/Home&align=Right}',
    )
  })

  it('keeps an alignment the buttons do not offer', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { url: '/Home', text: 'Go', align: 'justify' },
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${buttonlink?text=Go&url=/Home&align=justify}',
    )
  })

  it('rejects an invalid URL', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('URL'), 'example.com')
    await user.type(screen.getByLabelText('Button Text'), 'Go')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Invalid URL: example.com',
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('rejects invalid button text', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('URL'), '/Home')
    await user.type(screen.getByLabelText('Button Text'), 'Go!')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid name: Go!')
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
