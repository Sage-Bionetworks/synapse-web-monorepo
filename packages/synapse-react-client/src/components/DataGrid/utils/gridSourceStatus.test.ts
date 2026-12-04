import { GridSourceStatusChangesEnum } from '@sage-bionetworks/synapse-client'
import { hasImportableChanges } from './gridSourceStatus'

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
