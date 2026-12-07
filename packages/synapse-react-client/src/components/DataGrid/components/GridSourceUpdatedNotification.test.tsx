import { GridSourceSyncPrompt } from '@/components/DataGrid/utils/gridSourceStatus'
import { GridSourceStatusChangesEnum } from '@sage-bionetworks/synapse-client'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GridSourceUpdatedNotification, {
  describeSourceChanges,
  IMPORT_LATEST_CHANGES_TEXT,
  SOURCE_UPDATED_TITLE,
} from './GridSourceUpdatedNotification'

const DATA_CHANGED = 'The data has changed.'

function renderNotification(prompt: GridSourceSyncPrompt) {
  const onImport = vi.fn()
  const onDismiss = vi.fn()
  render(
    <GridSourceUpdatedNotification
      prompt={prompt}
      changes={['DATA']}
      isPending={false}
      onImport={onImport}
      onDismiss={onDismiss}
    />,
  )
  return { onImport, onDismiss }
}

describe('describeSourceChanges', () => {
  test.each<[GridSourceStatusChangesEnum[], string]>([
    [['JSON_SCHEMA'], 'The data model has changed.'],
    [['DATA'], DATA_CHANGED],
    [['CSV_DESCRIPTOR'], DATA_CHANGED],
    [['UPSERT_KEY'], DATA_CHANGED],
    [['JSON_SCHEMA', 'DATA'], 'The data model and the data have changed.'],
    [
      ['NO_BASELINE'],
      'The source may have changed since this session last imported it.',
    ],
    [
      ['BASELINE_MISSING'],
      'The source may have changed since this session last imported it.',
    ],
    [['JSON_SCHEMA', 'BASELINE_MISSING'], 'The data model has changed.'],
  ])('describes %j as "%s"', (changes, description) => {
    expect(describeSourceChanges(changes)).toBe(description)
  })
})

describe('GridSourceUpdatedNotification', () => {
  it('shows a dialog that imports the changes when confirmed', async () => {
    const { onImport, onDismiss } = renderNotification('dialog')

    const dialog = screen.getByRole('dialog', { name: SOURCE_UPDATED_TITLE })
    expect(within(dialog).getByText(/The data has changed\./)).toBeVisible()
    await userEvent.click(
      within(dialog).getByRole('button', { name: IMPORT_LATEST_CHANGES_TEXT }),
    )

    expect(onImport).toHaveBeenCalledTimes(1)
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('calls onDismiss when the dialog is cancelled', async () => {
    const { onImport, onDismiss } = renderNotification('dialog')

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(onImport).not.toHaveBeenCalled()
  })

  it('shows a banner that imports the changes', async () => {
    const { onImport } = renderNotification('banner')

    const banner = screen.getByRole('alert')
    expect(banner).toHaveTextContent(
      `${DATA_CHANGED} Import the latest changes before submitting.`,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(
      within(banner).getByRole('button', { name: IMPORT_LATEST_CHANGES_TEXT }),
    )

    expect(onImport).toHaveBeenCalledTimes(1)
  })

  it('shows nothing when hidden', () => {
    renderNotification('hidden')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
