import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CYTOSCAPE_WIDGET_LABEL } from '../registry/advanced'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import CytoscapeWidgetDialog, {
  MISSING_NETWORK_FILE_MESSAGE,
} from './CytoscapeWidgetDialog'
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
  renderWikiWidgetDialog(CytoscapeWidgetDialog, props)

describe('CytoscapeWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
  })

  it('writes a graph from the network and style files found', async () => {
    const { onApply, user } = renderDialog()
    expect(
      screen.getByRole('dialog', { name: CYTOSCAPE_WIDGET_LABEL }),
    ).toBeVisible()

    fakeEntityFinder.selection = [{ targetId: 'syn10' }]
    await user.click(screen.getByRole('button', { name: 'Find cyjs file' }))
    expect(fakeEntityFinder.props).toMatchObject({
      selectableTypes: FILE_ENTITY_TYPES,
      versionSelection: VersionSelectionType.DISALLOWED,
      opensInProject: false,
    })
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )

    fakeEntityFinder.selection = [{ targetId: 'syn11' }]
    await user.click(screen.getByRole('button', { name: 'Find json file' }))
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )

    expect(screen.getByLabelText('Cytoscape JS network file')).toHaveValue(
      'syn10',
    )
    expect(screen.getByLabelText('Cytoscape JS style file')).toHaveValue(
      'syn11',
    )
    await user.type(screen.getByLabelText('Display height (px)'), '700')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${cytoscapeJs25?synapseId=syn10&styleSynapseId=syn11&height=700}',
    )
  })

  it('edits a graph without a style, keeping its other params', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { synapseId: 'syn10', height: '300', legacy: 'x' },
    })
    expect(screen.getByLabelText('Cytoscape JS network file')).toHaveValue(
      'syn10',
    )
    expect(screen.getByLabelText('Display height (px)')).toHaveValue('300')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${cytoscapeJs25?synapseId=syn10&height=300&legacy=x}',
    )
  })

  it('keeps the old height of an edited graph when the field is cleared', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { synapseId: 'syn10', height: '300' },
    })
    await user.clear(screen.getByLabelText('Display height (px)'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      '${cytoscapeJs25?synapseId=syn10&height=300}',
    )
  })

  it('requires a network file', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      MISSING_NETWORK_FILE_MESSAGE,
    )
    expect(onApply).not.toHaveBeenCalled()
  })

  it('calls onCancel on Cancel', async () => {
    const { onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
