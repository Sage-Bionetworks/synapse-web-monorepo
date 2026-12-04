import {
  EntityType,
  GridSourceStatusChangesEnum,
} from '@sage-bionetworks/synapse-client'
import {
  getPrompt,
  hasImportableChanges,
  isPullSupported,
} from './gridSourceStatus'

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

describe('getPrompt', () => {
  it('opens the dialog when the source has changes and the dialog has not been closed', () => {
    expect(
      getPrompt({
        canPrompt: true,
        hasImportableChanges: true,
        isDialogClosed: false,
      }),
    ).toBe('dialog')
  })

  it('shows the banner once the dialog has been closed', () => {
    expect(
      getPrompt({
        canPrompt: true,
        hasImportableChanges: true,
        isDialogClosed: true,
      }),
    ).toBe('banner')
  })

  test.each([true, false])(
    'shows nothing when the source has no changes, whether or not the dialog was closed (%s)',
    isDialogClosed => {
      expect(
        getPrompt({
          canPrompt: true,
          hasImportableChanges: false,
          isDialogClosed,
        }),
      ).toBe('hidden')
    },
  )

  test.each([true, false])(
    'shows nothing before prompting is allowed, whether or not the dialog was closed (%s)',
    isDialogClosed => {
      expect(
        getPrompt({
          canPrompt: false,
          hasImportableChanges: true,
          isDialogClosed,
        }),
      ).toBe('hidden')
    },
  )
})
