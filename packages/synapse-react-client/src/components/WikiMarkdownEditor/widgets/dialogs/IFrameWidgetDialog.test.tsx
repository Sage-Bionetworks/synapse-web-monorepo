import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { IFRAME_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import IFrameWidgetDialog, {
  getInvalidSiteMessage,
  INVALID_URL_MESSAGE,
} from './IFrameWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(IFrameWidgetDialog, props)

describe('IFrameWidgetDialog', () => {
  it('writes an iframe widget', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: IFRAME_WIDGET_LABEL }),
    ).toBeVisible()
    await user.type(
      screen.getByLabelText('Site URL'),
      'https://sagebio.shinyapps.io/app',
    )
    await user.type(screen.getByLabelText('Display height (px)'), '600')
    await user.click(
      screen.getByRole('checkbox', { name: /Pass the user's ID/ }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${iframe?site=https://sagebio%2Eshinyapps%2Eio/app&includePrincipalId=true&height=600}',
    )
  })

  it('leaves out a height that is not an integer', async () => {
    const { onApply, user } = renderDialog()
    await user.type(
      screen.getByLabelText('Site URL'),
      'https://www.synapse.org/page',
    )
    await user.type(screen.getByLabelText('Display height (px)'), 'tall')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${iframe?site=https://www%2Esynapse%2Eorg/page&includePrincipalId=false}',
    )
  })

  it('edits a widget, showing the default height and keeping other params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        site: 'https://www.synapse.org/page',
        includePrincipalId: 'TRUE',
        legacy: 'x',
      },
    })
    expect(screen.getByLabelText('Site URL')).toHaveValue(
      'https://www.synapse.org/page',
    )
    expect(screen.getByLabelText('Display height (px)')).toHaveValue('400')
    expect(
      screen.getByRole('checkbox', { name: /Pass the user's ID/ }),
    ).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${iframe?site=https://www%2Esynapse%2Eorg/page&includePrincipalId=true&legacy=x&height=400}',
    )
  })

  it('keeps the old height of an edited widget when the field is cleared', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { site: 'https://www.synapse.org/page', height: '600' },
    })
    const height = screen.getByLabelText('Display height (px)')
    expect(height).toHaveValue('600')
    await user.clear(height)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${iframe?site=https://www%2Esynapse%2Eorg/page&height=600&includePrincipalId=false}',
    )
  })

  it('requires a valid URL', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('Site URL'), 'not a url')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(INVALID_URL_MESSAGE)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('refuses a site that is not allowed', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('Site URL'), 'https://example.com/')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      getInvalidSiteMessage('https://example.com/'),
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
