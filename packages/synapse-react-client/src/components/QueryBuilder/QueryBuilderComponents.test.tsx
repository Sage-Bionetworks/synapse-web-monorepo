import { ColumnModel, FacetColumnResult } from '@sage-bionetworks/synapse-types'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'
import { vi } from 'vitest'
import { FilterConditionRow, PILL_FILTER_THRESHOLD } from './FilterConditionRow'
import { FilterGroupNode } from './FilterGroupNode'
import {
  QueryBuilderInternalContextProvider,
  QueryBuilderInternalContextType,
} from './QueryBuilderInternalContext'
import {
  FILTER_LIMIT_VIOLATION_MESSAGES,
  MAX_FILTER_GROUP_CHILDREN,
  MAX_FILTER_GROUP_DEPTH,
} from './queryBuilderLimits'
import { defaultQBGroup, newBlankCondition } from './queryBuilderOperations'
import { QBGroup } from './QueryBuilderTypes'
import { rawQBValueDisplayName } from './useQBValueDisplayName'

function makeContext(
  overrides: Partial<QueryBuilderInternalContextType> = {},
): QueryBuilderInternalContextType {
  return {
    columnModels: [],
    facetResults: [],
    onlyFacetedColumns: false,
    isAtLeafPredicateLimit: false,
    getColumnDisplayName: (name: string) => name,
    getValueDisplayName: rawQBValueDisplayName,
    addConditionAt: vi.fn(),
    addChildGroupAt: vi.fn(),
    clearGroupAt: vi.fn(),
    updateGroupAt: vi.fn(),
    removeGroupAt: vi.fn(),
    updateConditionAt: vi.fn(),
    removeConditionAt: vi.fn(),
    ...overrides,
  }
}

function renderWithContext(
  ui: ReactNode,
  overrides?: Partial<QueryBuilderInternalContextType>,
) {
  const contextValue = makeContext(overrides)
  const utils = render(
    <QueryBuilderInternalContextProvider value={contextValue}>
      {ui}
    </QueryBuilderInternalContextProvider>,
  )
  return { ...utils, contextValue }
}

const sexColumnModel: ColumnModel = {
  id: '1',
  name: 'Sex',
  columnType: 'STRING',
  facetType: 'enumeration',
}

const ageColumnModel: ColumnModel = {
  id: '2',
  name: 'Age',
  columnType: 'INTEGER',
}

const sexFacetResult: FacetColumnResult = {
  concreteType: 'org.sagebionetworks.repo.model.table.FacetColumnResultValues',
  columnName: 'Sex',
  facetType: 'enumeration',
  facetValues: [
    { value: 'Female', count: 100, isSelected: false },
    { value: 'Male', count: 100, isSelected: false },
    { value: 'Unknown', count: 20, isSelected: false },
  ],
}

const fileColumnModel: ColumnModel = {
  id: '3',
  name: 'File',
  columnType: 'ENTITYID',
  facetType: 'enumeration',
}

const fileFacetResult: FacetColumnResult = {
  concreteType: 'org.sagebionetworks.repo.model.table.FacetColumnResultValues',
  columnName: 'File',
  facetType: 'enumeration',
  facetValues: [
    { value: '123', count: 3, isSelected: false },
    { value: '456', count: 1, isSelected: false },
  ],
}

// Stands in for the ID lookup performed by `useQBValueDisplayName`.
const mockEntityNames: Record<string, string> = {
  '123': 'Zebra Data File',
  '456': 'Aardvark Data File',
}

describe('FilterGroupNode', () => {
  const rootAnd: QBGroup = defaultQBGroup()

  it('renders combinator (AND selected), NOT toggle (unpressed), and action buttons', () => {
    renderWithContext(<FilterGroupNode group={rootAnd} isRoot />)

    // AND / OR combinator (MUI ToggleButtons render as role='button' + aria-pressed)
    const andButton = screen.getByRole('button', { name: 'AND' })
    const orButton = screen.getByRole('button', { name: 'OR' })
    expect(andButton).toHaveAttribute('aria-pressed', 'true')
    expect(orButton).toHaveAttribute('aria-pressed', 'false')

    // NOT toggle (unpressed)
    const notToggle = screen.getByRole('button', {
      name: 'Negate this group',
    })
    expect(notToggle).toHaveAttribute('aria-pressed', 'false')

    // Action row
    expect(
      screen.getByRole('button', { name: /^\+ Condition$/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /^\+ Condition Group$/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Clear$/ })).toBeInTheDocument()
  })

  it('root group does not offer a Delete Condition Group action', () => {
    renderWithContext(<FilterGroupNode group={rootAnd} isRoot />)
    expect(
      screen.queryByRole('button', { name: /Delete Condition Group/ }),
    ).not.toBeInTheDocument()
  })

  it('nested group exposes Delete Condition Group', () => {
    const nested: QBGroup = {
      kind: 'group',
      id: 'nested',
      combinator: 'AND',
      not: false,
      children: [],
    }
    const root: QBGroup = { ...defaultQBGroup(), children: [nested] }
    renderWithContext(<FilterGroupNode group={root} isRoot />)
    // Delete-group button is on the nested group only.
    expect(
      screen.getByRole('button', { name: /Delete Condition Group/ }),
    ).toBeInTheDocument()
  })

  it('renders an empty-state message when a group has no children', () => {
    const empty: QBGroup = {
      kind: 'group',
      id: 'empty-root',
      combinator: 'AND',
      not: false,
      children: [],
    }
    renderWithContext(<FilterGroupNode group={empty} isRoot />)
    expect(
      screen.getByText('No conditions yet, add one above'),
    ).toBeInTheDocument()
  })

  it('dispatches addConditionAt when + Condition is clicked', async () => {
    const user = userEvent.setup()
    const { contextValue } = renderWithContext(
      <FilterGroupNode group={rootAnd} isRoot />,
    )
    await user.click(screen.getByRole('button', { name: /^\+ Condition$/ }))
    expect(contextValue.addConditionAt).toHaveBeenCalledWith(rootAnd.id)
  })

  it('dispatches addChildGroupAt when + Condition Group is clicked', async () => {
    const user = userEvent.setup()
    const { contextValue } = renderWithContext(
      <FilterGroupNode group={rootAnd} isRoot />,
    )
    await user.click(
      screen.getByRole('button', { name: /^\+ Condition Group$/ }),
    )
    expect(contextValue.addChildGroupAt).toHaveBeenCalledWith(rootAnd.id)
  })

  it('disables adding conditions and groups to a group that has the maximum number of children', () => {
    const fullGroup: QBGroup = {
      ...defaultQBGroup(),
      children: Array.from({ length: MAX_FILTER_GROUP_CHILDREN }, () =>
        newBlankCondition(null, null),
      ),
    }
    renderWithContext(<FilterGroupNode group={fullGroup} isRoot />)

    expect(
      screen.getByRole('button', { name: /^\+ Condition$/ }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: /^\+ Condition Group$/ }),
    ).toBeDisabled()
    expect(
      screen.getAllByLabelText(FILTER_LIMIT_VIOLATION_MESSAGES.groupChildren),
    ).toHaveLength(2)
  })

  it('disables adding a group, but not a condition, at the maximum nesting depth', () => {
    // FilterGroupNode depth starts at 0 for the root, which the server counts as depth 1.
    renderWithContext(
      <FilterGroupNode group={rootAnd} depth={MAX_FILTER_GROUP_DEPTH - 1} />,
    )

    expect(screen.getByRole('button', { name: /^\+ Condition$/ })).toBeEnabled()
    expect(
      screen.getByRole('button', { name: /^\+ Condition Group$/ }),
    ).toBeDisabled()
    expect(
      screen.getByLabelText(FILTER_LIMIT_VIOLATION_MESSAGES.depth),
    ).toBeInTheDocument()
  })

  it('allows adding a group one level above the maximum nesting depth', () => {
    renderWithContext(
      <FilterGroupNode group={rootAnd} depth={MAX_FILTER_GROUP_DEPTH - 2} />,
    )
    expect(
      screen.getByRole('button', { name: /^\+ Condition Group$/ }),
    ).toBeEnabled()
  })

  it('disables adding a condition, but not a group, at the leaf predicate limit', () => {
    renderWithContext(<FilterGroupNode group={rootAnd} isRoot />, {
      isAtLeafPredicateLimit: true,
    })

    expect(
      screen.getByRole('button', { name: /^\+ Condition$/ }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: /^\+ Condition Group$/ }),
    ).toBeEnabled()
    expect(
      screen.getByLabelText(FILTER_LIMIT_VIOLATION_MESSAGES.leafPredicates),
    ).toBeInTheDocument()
  })

  it('dispatches updateGroupAt with combinator: "OR" when OR is picked', async () => {
    const user = userEvent.setup()
    const { contextValue } = renderWithContext(
      <FilterGroupNode group={rootAnd} isRoot />,
    )
    await user.click(screen.getByRole('button', { name: 'OR' }))
    expect(contextValue.updateGroupAt).toHaveBeenCalledWith(rootAnd.id, {
      combinator: 'OR',
    })
  })

  it('dispatches updateGroupAt toggling not when Exclude (NOT) is clicked', async () => {
    const user = userEvent.setup()
    const { contextValue } = renderWithContext(
      <FilterGroupNode group={rootAnd} isRoot />,
    )
    await user.click(screen.getByRole('button', { name: 'Negate this group' }))
    expect(contextValue.updateGroupAt).toHaveBeenCalledWith(rootAnd.id, {
      not: true,
    })
  })

  it('renders a Filter condition row for each child condition', () => {
    const c1 = newBlankCondition('Sex', 'STRING')
    const c2 = newBlankCondition('Age', 'INTEGER')
    const root: QBGroup = { ...defaultQBGroup(), children: [c1, c2] }
    renderWithContext(<FilterGroupNode group={root} isRoot />, {
      columnModels: [sexColumnModel, ageColumnModel],
    })
    const conditionRows = screen.getAllByRole('group', {
      name: /Filter condition/,
    })
    expect(conditionRows).toHaveLength(2)
  })
})

describe('FilterConditionRow', () => {
  const blankCondition = newBlankCondition(null, null)

  it('exposes an accessible property picker + drag/remove buttons', () => {
    renderWithContext(
      <FilterConditionRow
        condition={blankCondition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [sexColumnModel, ageColumnModel],
      },
    )
    expect(
      screen.getByRole('button', {
        name: 'Drag condition into a condition group',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Remove condition' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: 'Property' }),
    ).toBeInTheDocument()
  })

  it('dispatches removeConditionAt when trash is clicked', async () => {
    const user = userEvent.setup()
    const { contextValue } = renderWithContext(
      <FilterConditionRow
        condition={blankCondition}
        parentGroupId="root"
        index={0}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Remove condition' }))
    expect(contextValue.removeConditionAt).toHaveBeenCalledWith(
      blankCondition.id,
    )
  })

  it('renders enum pills sourced from facet results when a faceted column is picked', () => {
    const condition = {
      ...newBlankCondition('Sex', 'STRING'),
      op: 'is_any_of' as const,
    }
    renderWithContext(
      <FilterConditionRow
        condition={condition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [sexColumnModel],
        facetResults: [sexFacetResult],
      },
    )
    const pillGroup = screen.getByRole('group', {
      name: /Selected values/,
    })
    within(pillGroup).getByRole('button', { name: 'Female' })
    within(pillGroup).getByRole('button', { name: 'Male' })
    within(pillGroup).getByRole('button', { name: 'Unknown' })
  })

  const entityIdCondition = {
    ...newBlankCondition('File', 'ENTITYID'),
    op: 'is_any_of' as const,
  }
  const entityIdContext = {
    columnModels: [fileColumnModel],
    facetResults: [fileFacetResult],
    getValueDisplayName: (_columnName: string | null, value: string) =>
      mockEntityNames[value],
  }

  it('labels pills with the resolved value display name, sorted by that label', () => {
    renderWithContext(
      <FilterConditionRow
        condition={entityIdCondition}
        parentGroupId="root"
        index={0}
      />,
      entityIdContext,
    )
    const pillGroup = screen.getByRole('group', { name: /Selected values/ })
    const pills = within(pillGroup).getAllByRole('button')
    // Sorted by the resolved label, not by the raw ID.
    expect(pills.map(pill => pill.textContent)).toEqual([
      'Aardvark Data File',
      'Zebra Data File',
    ])
  })

  it('sorts numeric-interval-valued pills numerically', () => {
    const condition = {
      ...newBlankCondition('binnedAge', 'STRING'),
      op: 'is_any_of' as const,
    }
    renderWithContext(
      <FilterConditionRow
        condition={condition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [{ ...sexColumnModel, name: 'binnedAge' }],
        facetResults: [
          {
            ...sexFacetResult,
            columnName: 'binnedAge',
            facetValues: ['56-60', '6-10', '0-5', '90+'].map(value => ({
              value,
              count: 1,
              isSelected: false,
            })),
          },
        ],
      },
    )
    const pillGroup = screen.getByRole('group', { name: /Selected values/ })
    const pills = within(pillGroup).getAllByRole('button')
    expect(pills.map(pill => pill.textContent)).toEqual([
      '0-5',
      '6-10',
      '56-60',
      '90+',
    ])
  })

  it('filters pills labeled with a display name by pasted Synapse ID', async () => {
    const user = userEvent.setup()
    // The filter input only appears once the pill count exceeds the threshold.
    const manyFacetValues = Array.from(
      { length: PILL_FILTER_THRESHOLD + 1 },
      (_unused, index) => ({
        value: String(index),
        count: 1,
        isSelected: false,
      }),
    )
    renderWithContext(
      <FilterConditionRow
        condition={entityIdCondition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [fileColumnModel],
        facetResults: [{ ...fileFacetResult, facetValues: manyFacetValues }],
        getValueDisplayName: (_columnName, value) => `Entity Number ${value}`,
      },
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Filter values' }),
      'syn7',
    )
    const pillGroup = screen.getByRole('group', { name: /Selected values/ })
    expect(
      within(pillGroup)
        .getAllByRole('button')
        .map(pill => pill.textContent),
    ).toEqual(['Entity Number 7'])
  })

  it('stores the raw value when a pill labeled with a display name is selected', async () => {
    const user = userEvent.setup()
    const { contextValue } = renderWithContext(
      <FilterConditionRow
        condition={entityIdCondition}
        parentGroupId="root"
        index={0}
      />,
      entityIdContext,
    )
    await user.click(screen.getByRole('button', { name: 'Zebra Data File' }))
    expect(contextValue.updateConditionAt).toHaveBeenCalledWith(
      entityIdCondition.id,
      { values: ['123'] },
    )
  })

  it('renders enum pills + operator picker when columnType is null but the column is faceted', () => {
    const condition = {
      ...newBlankCondition('Sex', null),
      op: 'is_any_of' as const,
      values: ['Female'],
    }
    renderWithContext(
      <FilterConditionRow
        condition={condition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [sexColumnModel],
        facetResults: [sexFacetResult],
      },
    )
    expect(
      screen.getByRole('combobox', { name: 'Operator' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('group', { name: /Selected values/ }),
    ).toBeInTheDocument()
  })

  it('selecting a pill dispatches updateConditionAt with the new values array', async () => {
    const user = userEvent.setup()
    const condition = {
      ...newBlankCondition('Sex', 'STRING'),
      op: 'is_any_of' as const,
    }
    const { contextValue } = renderWithContext(
      <FilterConditionRow
        condition={condition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [sexColumnModel],
        facetResults: [sexFacetResult],
      },
    )
    await user.click(screen.getByRole('button', { name: 'Female' }))
    expect(contextValue.updateConditionAt).toHaveBeenCalledWith(condition.id, {
      values: ['Female'],
    })
  })

  it('renders range inputs for INTEGER + between', () => {
    const condition = {
      ...newBlankCondition('Age', 'INTEGER'),
      op: 'between' as const,
    }
    renderWithContext(
      <FilterConditionRow
        condition={condition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [ageColumnModel],
      },
    )
    expect(screen.getByRole('textbox', { name: 'Minimum' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Maximum' })).toBeInTheDocument()
  })

  it('renders no value input for has_value', () => {
    const condition = {
      ...newBlankCondition('Sex', 'STRING'),
      op: 'has_value' as const,
    }
    renderWithContext(
      <FilterConditionRow
        condition={condition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [sexColumnModel],
      },
    )
    expect(
      screen.queryByRole('textbox', { name: /Value/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: /Selected values/ }),
    ).not.toBeInTheDocument()
  })

  it('offers only faceted columns when onlyFacetedColumns is true', async () => {
    const user = userEvent.setup()
    renderWithContext(
      <FilterConditionRow
        condition={blankCondition}
        parentGroupId="root"
        index={0}
      />,
      {
        columnModels: [sexColumnModel, ageColumnModel],
        facetResults: [sexFacetResult],
        onlyFacetedColumns: true,
      },
    )
    await user.click(screen.getByRole('combobox', { name: 'Property' }))
    expect(screen.getByRole('option', { name: 'Sex' })).toBeInTheDocument()
    expect(
      screen.queryByRole('option', { name: 'Age' }),
    ).not.toBeInTheDocument()
  })
})
