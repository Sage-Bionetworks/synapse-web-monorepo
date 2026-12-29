import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProvenanceWidgetDialog, {
  PROVENANCE_DEPTH_REQUIRED,
  PROVENANCE_ENTITY_LIST_REQUIRED,
} from './ProvenanceWidgetDialog'
import { ALL_ENTITY_TYPES_BUT_LINK } from './WikiWidgetEntityFinder'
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
  renderWikiWidgetDialog(ProvenanceWidgetDialog, props)

describe('ProvenanceWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
  })

  it('writes a provenance widget for the entities found, after any typed in', async () => {
    fakeEntityFinder.selection = [
      { targetId: 'syn10' },
      { targetId: 'syn20', targetVersionNumber: 3 },
    ]
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: 'Provenance Graph' }),
    ).toBeVisible()
    const entityList = screen.getByRole('textbox', { name: 'Entity List' })
    expect(screen.getByRole('textbox', { name: 'Depth' })).toHaveValue('1')
    await user.type(entityList, 'syn5')
    await user.click(screen.getByRole('button', { name: 'Find Entities' }))
    expect(fakeEntityFinder.props).toMatchObject({
      selectMultiple: true,
      selectableTypes: ALL_ENTITY_TYPES_BUT_LINK,
      promptCopy: 'Find items to insert a Provenance Graph',
    })
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(entityList).toHaveValue('syn5,syn10,syn20/version/3')
    await user.type(
      screen.getByRole('textbox', { name: 'Display Height (px)' }),
      '300',
    )
    await user.click(screen.getByRole('checkbox', { name: 'Show Expand' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${provenance?entityList=syn5%2Csyn10%2Csyn20/version/3&depth=1&showExpand=true&displayHeightPx=300}',
    )
  })

  it('fills an empty entity list from the finder without a leading comma', async () => {
    fakeEntityFinder.selection = [
      { targetId: 'syn10' },
      { targetId: 'syn20', targetVersionNumber: 3 },
    ]
    const { user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Find Entities' }))
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(screen.getByRole('textbox', { name: 'Entity List' })).toHaveValue(
      'syn10,syn20/version/3',
    )
  })

  it('edits a provenance widget, keeping other params and removing a cleared display height', async () => {
    const { onApply, user } = renderDialog({
      initialParams: {
        entityId: 'syn5',
        entityList: 'syn5',
        depth: '2',
        displayHeightPx: '400',
        showExpand: 'true',
      },
    })
    expect(screen.getByRole('textbox', { name: 'Entity List' })).toHaveValue(
      'syn5',
    )
    expect(screen.getByRole('textbox', { name: 'Depth' })).toHaveValue('2')
    expect(screen.getByRole('checkbox', { name: 'Show Expand' })).toBeChecked()
    await user.clear(
      screen.getByRole('textbox', { name: 'Display Height (px)' }),
    )
    await user.click(screen.getByRole('checkbox', { name: 'Show Expand' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${provenance?entityId=syn5&entityList=syn5&depth=2&showExpand=false}',
    )
  })

  it.each([
    {
      field: 'Entity List',
      value: ' ',
      message: PROVENANCE_ENTITY_LIST_REQUIRED,
    },
    { field: 'Depth', value: ' ', message: PROVENANCE_DEPTH_REQUIRED },
    { field: 'Depth', value: 'two', message: 'For input string: "two"' },
    {
      field: 'Display Height (px)',
      value: '1.5',
      message: 'For input string: "1.5"',
    },
  ])(
    'does not save when $field is "$value"',
    async ({ field, value, message }) => {
      const { onApply, user } = renderDialog({
        initialParams: { entityList: 'syn5', depth: '1' },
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
