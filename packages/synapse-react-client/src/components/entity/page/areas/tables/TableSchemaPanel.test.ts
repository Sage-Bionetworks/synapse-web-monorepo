import { FACET_SORT_NAMES } from '@/components/TableColumnSchemaEditor/TableColumnSchemaEditorUtils'
import { getFacetSortName } from './TableSchemaPanel'

describe('getFacetSortName', () => {
  it('names the order a column sets', () => {
    expect(getFacetSortName({ property: 'VALUE', direction: 'ASC' })).toBe(
      FACET_SORT_NAMES.VALUE_ASC,
    )
  })

  it('is blank when the column sets no order', () => {
    expect(getFacetSortName()).toBe('')
    expect(getFacetSortName({})).toBe('')
  })

  it("takes the server's default for the half a column leaves out", () => {
    expect(getFacetSortName({ property: 'VALUE' })).toBe(
      FACET_SORT_NAMES.VALUE_DESC,
    )
    expect(getFacetSortName({ direction: 'ASC' })).toBe(
      FACET_SORT_NAMES.FREQUENCY_ASC,
    )
  })
})
