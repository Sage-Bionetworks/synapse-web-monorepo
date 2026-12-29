import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import LinkWidgetDialog from './LinkWidgetDialog'
import { renderWikiWidgetDialog } from './wikiWidgetDialogTestUtils'

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(LinkWidgetDialog, props)

describe('LinkWidgetDialog', () => {
  it('writes a markdown link to a URL', async () => {
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Link' })).toBeVisible()
    await user.type(
      screen.getByLabelText('URL or Synapse ID'),
      'https://example.com/a?b=c',
    )
    await user.type(screen.getByLabelText('Link Text'), 'Example (site)')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '[Example (site)](https://example.com/a?b=c)',
    )
  })

  it('writes a markdown link to a Synapse ID', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('URL or Synapse ID'), 'syn123.4')
    await user.type(screen.getByLabelText('Link Text'), 'My file')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('[My file](syn123.4)')
  })

  it.each([
    ['', 'Invalid URL or Synapse ID:'],
    ['example.com', 'Invalid URL or Synapse ID: example.com'],
  ])('rejects the URL %j', async (url, message) => {
    const { onApply, user } = renderDialog()
    if (url) await user.type(screen.getByLabelText('URL or Synapse ID'), url)
    await user.type(screen.getByLabelText('Link Text'), 'Text')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(onApply).not.toHaveBeenCalled()
  })

  it('rejects link text with characters a widget name may not have', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('URL or Synapse ID'), '/Home')
    await user.type(screen.getByLabelText('Link Text'), "Bob's page")
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Invalid name: Bob's page",
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
    expect(onApply).not.toHaveBeenCalled()
  })
})
