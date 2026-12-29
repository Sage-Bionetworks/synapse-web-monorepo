import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PreviewWidgetDialog, {
  PREVIEW_ENTITY_ID_REQUIRED,
} from './PreviewWidgetDialog'
import { FILE_ENTITY_TYPES } from './WikiWidgetEntityFinder'
import {
  FAKE_FINDER_CONFIRM_BUTTON_NAME,
  fakeEntityFinder,
  renderWikiWidgetDialog,
} from './wikiWidgetDialogTestUtils'

vi.mock(import('./WikiWidgetEntityFinder'), async importOriginal => ({
  ...(await importOriginal()),
  WikiWidgetEntityFinder: (await import('./wikiWidgetDialogTestUtils'))
    .FakeWikiWidgetEntityFinder,
}))

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(PreviewWidgetDialog, props)

describe('PreviewWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
  })

  it('writes a preview widget for the file found', async () => {
    fakeEntityFinder.selection = [{ targetId: 'syn30', targetVersionNumber: 2 }]
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Preview' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Find Entity' }))
    expect(fakeEntityFinder.props).toMatchObject({
      title: 'Insert File Preview',
      confirmButtonCopy: 'Insert',
      selectMultiple: false,
      selectableTypes: FILE_ENTITY_TYPES,
    })
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(screen.getByRole('textbox', { name: 'Entity ID' })).toHaveValue(
      'syn30',
    )
    expect(
      screen.getByRole('textbox', { name: 'Version (Optional)' }),
    ).toHaveValue('2')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${preview?entityId=syn30&version=2}')
  })

  it('clears the version when the file found has none', async () => {
    fakeEntityFinder.selection = [{ targetId: 'syn31' }]
    const { onApply, user } = renderDialog({
      initialParams: { entityId: 'syn30', version: '2' },
    })
    await user.click(screen.getByRole('button', { name: 'Find Entity' }))
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${preview?entityId=syn31}')
  })

  it('edits a preview widget, keeping other params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { version: '4', entityId: 'syn30', legacy: 'x' },
    })
    expect(screen.getByRole('textbox', { name: 'Entity ID' })).toHaveValue(
      'syn30',
    )
    const version = screen.getByRole('textbox', { name: 'Version (Optional)' })
    expect(version).toHaveValue('4')
    await user.clear(version)
    await user.type(version, '5')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${preview?version=5&entityId=syn30&legacy=x}',
    )
  })

  it.each([
    { field: 'Entity ID', value: ' ', message: PREVIEW_ENTITY_ID_REQUIRED },
    {
      field: 'Version (Optional)',
      value: 'v2',
      message: 'For input string: "v2"',
    },
  ])(
    'does not save when $field is "$value"',
    async ({ field, value, message }) => {
      const { onApply, user } = renderDialog({
        initialParams: { entityId: 'syn30' },
      })
      const input = screen.getByRole('textbox', { name: field })
      await user.clear(input)
      await user.type(input, value)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getByRole('alert')).toHaveTextContent(message)
      expect(onApply).not.toHaveBeenCalled()
    },
  )

  it('cancels', async () => {
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
    expect(onApply).not.toHaveBeenCalled()
  })
})
