import { EntityType } from '@sage-bionetworks/synapse-client'
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SYNAPSE_FORM_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import SynapseFormWidgetDialog, {
  INVALID_SELECTION_MESSAGE,
} from './SynapseFormWidgetDialog'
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
  renderWikiWidgetDialog(SynapseFormWidgetDialog, props)

describe('SynapseFormWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
  })

  it('writes a form for the table found', async () => {
    fakeEntityFinder.selection = [{ targetId: 'syn30', targetVersionNumber: 2 }]
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: SYNAPSE_FORM_WIDGET_LABEL }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Find Table' }))
    expect(fakeEntityFinder.props).toMatchObject({
      title: 'Find Table',
      selectableTypes: [EntityType.table],
    })
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(screen.getByLabelText('Table ID')).toHaveValue('syn30')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${synapseForm?tableId=syn30}')
  })

  it('edits a form, replacing its other params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { tableId: 'syn5', legacy: 'x' },
    })
    const field = screen.getByLabelText('Table ID')
    expect(field).toHaveValue('syn5')
    await user.clear(field)
    await user.type(field, 'syn6')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${synapseForm?tableId=syn6}')
  })

  it('requires a table', async () => {
    const { onApply, user } = renderDialog()
    await user.type(screen.getByLabelText('Table ID'), '  ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      INVALID_SELECTION_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
