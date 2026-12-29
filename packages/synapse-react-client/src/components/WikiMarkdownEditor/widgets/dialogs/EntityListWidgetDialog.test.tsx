import '@/mocks/msw/server'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { parseWidgetMarkup } from '../wikiWidgetMarkup'
import {
  MOCK_FILE_ENTITY_ID,
  MOCK_FILE_NAME,
} from '@/mocks/entity/mockFileEntity'
import {
  screen,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EntityListWidgetDialog, {
  entityListRecordsToString,
  parseEntityListRecords,
} from './EntityListWidgetDialog'
import { ALL_ENTITY_TYPES } from './WikiWidgetEntityFinder'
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

const PINNED = `${MOCK_FILE_ENTITY_ID}/version/2`

const renderDialog = (props?: Partial<WikiWidgetDialogProps>) =>
  renderWikiWidgetDialog(EntityListWidgetDialog, props)

function rowCheckbox(entityVersion: string) {
  return screen.getByRole('checkbox', { name: `Select ${entityVersion}` })
}

describe('EntityListWidgetDialog', () => {
  beforeEach(() => {
    fakeEntityFinder.reset()
  })

  it('writes the entities found, with their notes encoded twice', async () => {
    fakeEntityFinder.selection = [
      { targetId: MOCK_FILE_ENTITY_ID, targetVersionNumber: 2 },
      { targetId: MOCK_FILE_ENTITY_ID },
    ]
    const { onApply, user } = renderDialog()
    expect(screen.getByRole('dialog', { name: 'Entity List' })).toBeVisible()
    expect(
      screen.queryByRole('checkbox', { name: 'Select all' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add Entities' }))
    expect(fakeEntityFinder.props).toMatchObject({
      title: 'Insert Item List',
      selectMultiple: true,
      selectableTypes: ALL_ENTITY_TYPES,
    })
    await user.click(
      screen.getByRole('button', { name: FAKE_FINDER_CONFIRM_BUTTON_NAME }),
    )
    expect(await screen.findAllByText(MOCK_FILE_NAME)).toHaveLength(2)
    expect(screen.getByText('Version 2')).toBeVisible()

    const editNote = screen.getByRole('button', { name: 'Edit Note' })
    expect(editNote).toBeDisabled()
    await user.click(rowCheckbox(PINNED))
    await user.click(editNote)
    const noteDialog = screen.getByRole('dialog', { name: 'Note' })
    await user.type(
      within(noteDialog).getByRole('textbox', { name: 'Enter note' }),
      'a note, with a comma.',
    )
    await user.click(within(noteDialog).getByRole('button', { name: 'OK' }))
    await waitForElementToBeRemoved(noteDialog)
    expect(screen.getByText('a note, with a comma.')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${entitylist?desc=false&list=${MOCK_FILE_ENTITY_ID}/version/2%2Ca note%252C with a comma%252E%3B${MOCK_FILE_ENTITY_ID}}`,
    )
  })

  it('writes an empty list', async () => {
    const { onApply, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith('${entitylist?desc=false&list=}')
  })

  it('edits an entity list: reorders, deletes, keeps other params and forces desc=false', async () => {
    const initialParams = parseWidgetMarkup(
      `\${entitylist?list=${MOCK_FILE_ENTITY_ID}%2Cfirst%3B${MOCK_FILE_ENTITY_ID}.2%3Bsyn99/version/1&desc=true&legacy=x}`,
    )!.params
    const { onApply, user } = renderDialog({ initialParams })
    expect(await screen.findByText('first')).toBeVisible()
    expect(screen.getAllByRole('row')).toHaveLength(3)

    await user.click(rowCheckbox(MOCK_FILE_ENTITY_ID))
    expect(screen.getByRole('button', { name: 'Move up' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Move down' }))

    await user.click(rowCheckbox(MOCK_FILE_ENTITY_ID))
    await user.click(rowCheckbox('syn99/version/1'))
    await user.click(screen.getByRole('button', { name: 'Delete selected' }))
    expect(screen.getAllByRole('row')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${entitylist?list=${PINNED}%3B${MOCK_FILE_ENTITY_ID}%2Cfirst&desc=false&legacy=x}`,
    )
  })

  it('moves a selected row up', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { list: `${MOCK_FILE_ENTITY_ID},first;${PINNED}` },
    })
    expect(await screen.findByText('first')).toBeVisible()
    await user.click(rowCheckbox(PINNED))
    await user.click(screen.getByRole('button', { name: 'Move up' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${entitylist?list=${PINNED}%3B${MOCK_FILE_ENTITY_ID}%2Cfirst&desc=false}`,
    )
  })

  it('discards a note typed into the note dialog when it is cancelled', async () => {
    const { onApply, user } = renderDialog({
      initialParams: { list: MOCK_FILE_ENTITY_ID },
    })
    await user.click(rowCheckbox(MOCK_FILE_ENTITY_ID))
    await user.click(screen.getByRole('button', { name: 'Edit Note' }))
    const noteDialog = screen.getByRole('dialog', { name: 'Note' })
    await user.type(
      within(noteDialog).getByRole('textbox', { name: 'Enter note' }),
      'discarded',
    )
    await user.click(within(noteDialog).getByRole('button', { name: 'Cancel' }))
    await waitForElementToBeRemoved(noteDialog)
    expect(screen.queryByText('discarded')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onApply).toHaveBeenCalledWith(
      `\${entitylist?list=${MOCK_FILE_ENTITY_ID}&desc=false}`,
    )
  })

  it('selects all rows and then none', async () => {
    const { user } = renderDialog({
      initialParams: { list: `${MOCK_FILE_ENTITY_ID};${PINNED}` },
    })
    const selectAll = screen.getByRole('checkbox', { name: 'Select all' })
    await user.click(rowCheckbox(PINNED))
    expect(selectAll).toHaveAttribute('data-indeterminate', 'true')
    await user.click(selectAll)
    expect(rowCheckbox(MOCK_FILE_ENTITY_ID)).toBeChecked()
    expect(screen.getByRole('button', { name: 'Edit Note' })).toBeDisabled()
    await user.click(selectAll)
    expect(rowCheckbox(MOCK_FILE_ENTITY_ID)).not.toBeChecked()
    expect(rowCheckbox(PINNED)).not.toBeChecked()
  })

  it('cancels', async () => {
    const { onApply, onCancel, user } = renderDialog()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalled()
    expect(onApply).not.toHaveBeenCalled()
  })
})

describe('entity list records', () => {
  it('reads versions written with either delimiter, and skips entries without an entity', () => {
    expect(
      parseEntityListRecords('syn1/version/2;syn3.4,a%2Cnote;;,orphan;syn5'),
    ).toEqual([
      { reference: { targetId: 'syn1', targetVersionNumber: 2 } },
      {
        reference: { targetId: 'syn3', targetVersionNumber: 4 },
        note: 'a,note',
      },
      { reference: { targetId: 'syn5' } },
    ])
  })

  it('writes records without empty notes', () => {
    expect(
      entityListRecordsToString([
        { reference: { targetId: 'syn1', targetVersionNumber: 2 }, note: '' },
        { reference: { targetId: 'syn3' }, note: 'a;b' },
      ]),
    ).toBe('syn1/version/2;syn3,a%3Bb')
  })
})
