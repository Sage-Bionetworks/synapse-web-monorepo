import {
  EntityType,
  GridSourceStatusChangesEnum,
} from '@sage-bionetworks/synapse-client'
import {
  getPrompt,
  hasImportableChanges,
  ImportDialogEvent,
  importDialogReducer,
  ImportDialogState,
  isPullSupported,
} from './gridSourceStatus'

const DIALOG_STATES: ImportDialogState[] = [
  'awaitingStatus',
  'notRequested',
  'open',
  'closed',
]

describe('isPullSupported', () => {
  test.each(Object.values(EntityType))('for a %s source', entityType => {
    expect(isPullSupported(entityType)).toBe(
      entityType === EntityType.recordset,
    )
  })

  it('returns false before the source entity type is known', () => {
    expect(isPullSupported(undefined)).toBe(false)
  })
})

describe('hasImportableChanges', () => {
  test.each(Object.values(GridSourceStatusChangesEnum))(
    'returns true for a %s change',
    change => {
      expect(hasImportableChanges({ changes: [change] })).toBe(true)
    },
  )

  it('returns false when no changes are reported', () => {
    expect(hasImportableChanges({ changes: [] })).toBe(false)
  })

  it('returns false when the changes are omitted', () => {
    expect(hasImportableChanges({})).toBe(false)
  })
})

describe('importDialogReducer', () => {
  test.each<[boolean, ImportDialogState]>([
    [true, 'open'],
    [false, 'notRequested'],
  ])(
    'when the first status is read with importable changes: %s, moves to %s',
    (hasChanges, expected) => {
      expect(
        importDialogReducer('awaitingStatus', {
          type: 'statusRead',
          hasImportableChanges: hasChanges,
        }),
      ).toBe(expected)
    },
  )

  test.each(DIALOG_STATES.filter(state => state !== 'awaitingStatus'))(
    'ignores statuses read after the first, in the %s state',
    state => {
      const statusRead: ImportDialogEvent = {
        type: 'statusRead',
        hasImportableChanges: true,
      }
      expect(importDialogReducer(state, statusRead)).toBe(state)
    },
  )

  test.each(DIALOG_STATES)('opens on a blocked submit from %s', state => {
    expect(importDialogReducer(state, { type: 'submitBlocked' })).toBe('open')
  })

  test.each(DIALOG_STATES)('closes from %s', state => {
    expect(importDialogReducer(state, { type: 'closed' })).toBe('closed')
  })
})

describe('getPrompt', () => {
  it('shows the dialog while it is open and the source has changes', () => {
    expect(
      getPrompt({
        canPrompt: true,
        hasImportableChanges: true,
        dialogState: 'open',
      }),
    ).toBe('dialog')
  })

  test.each(DIALOG_STATES.filter(state => state !== 'open'))(
    'shows the banner when the source has changes and the dialog is %s',
    dialogState => {
      expect(
        getPrompt({ canPrompt: true, hasImportableChanges: true, dialogState }),
      ).toBe('banner')
    },
  )

  test.each(DIALOG_STATES)(
    'shows nothing when the source has no changes, with the dialog %s',
    dialogState => {
      expect(
        getPrompt({
          canPrompt: true,
          hasImportableChanges: false,
          dialogState,
        }),
      ).toBe('hidden')
    },
  )

  test.each(DIALOG_STATES)(
    'shows nothing before prompting is allowed, with the dialog %s',
    dialogState => {
      expect(
        getPrompt({
          canPrompt: false,
          hasImportableChanges: true,
          dialogState,
        }),
      ).toBe('hidden')
    },
  )
})
