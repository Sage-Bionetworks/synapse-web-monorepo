import { render, screen } from '@testing-library/react'
import { EntityTreeTable } from './EntityTreeTable'
import { useEntityTreeState } from './hooks/useEntityTreeState'
import { useTableColumns } from './hooks/useTableColumns'
import { ENTITY_TREE_DEFAULT_SORTING } from './entityTreeTypes'
import { EntityHeader } from '@sage-bionetworks/synapse-types'

vi.mock('./hooks/useEntityTreeState', () => ({
  useEntityTreeState: vi.fn(() => ({
    expanded: {},
    setExpanded: vi.fn(),
    tree: {},
    setTree: vi.fn(),
    loadingIds: new Set(),
    setLoadingIds: vi.fn(),
    loadedChildren: new Set(),
    setLoadedChildren: vi.fn(),
    nextPageTokens: {},
    setNextPageTokens: vi.fn(),
    loadingPageTokens: {},
    setLoadingPageTokens: vi.fn(),
    sorting: [],
    setSorting: vi.fn(),
    sortBy: undefined,
    sortDirection: undefined,
    rootHeader: undefined,
    rootChildren: undefined,
    resetTreeData: vi.fn(),
  })),
}))

// Mock other dependencies
vi.mock('./hooks/useTreeOperationsWithDirectFetch', () => ({
  useTreeOperationsWithDirectFetch: vi.fn(() => ({
    handleToggleExpanded: vi.fn(),
    loadMoreChildren: vi.fn(),
    flattenTree: vi.fn(() => []),
  })),
}))

vi.mock('./hooks/useTableColumns', () => ({
  useTableColumns: vi.fn(() => []),
}))

vi.mock('./hooks/useTableData', () => ({
  useTableData: vi.fn(() => []),
}))

vi.mock('@tanstack/react-table', () => ({
  useReactTable: vi.fn(() => ({
    getHeaderGroups: vi.fn(() => []),
    getRowModel: vi.fn(() => ({ rows: [] })),
  })),
  getCoreRowModel: vi.fn(),
}))

vi.mock('./components/EntityTreeTableView', () => ({
  EntityTreeTableView: () => <div data-testid="entity-tree-table-view" />,
}))

vi.mock('./components/EntityTreeTableContext', () => ({
  EntityTreeTableContext: {
    Provider: ({ children }: { children: React.ReactNode }) => (
      <div>{children}</div>
    ),
  },
}))

vi.mock('../SynapseTable/NoContentAvailable', () => ({
  default: () => <div data-testid="no-content-available" />,
}))

describe('EntityTreeTable', () => {
  it('should render successfully', () => {
    render(<EntityTreeTable rootId="syn123" />)
    expect(screen.getByTestId('entity-tree-table-view')).toBeInTheDocument()
  })

  it('should call useEntityTreeState with correct parameters', () => {
    const mockUseEntityTreeState = vi.mocked(useEntityTreeState)

    render(
      <EntityTreeTable
        rootId="syn456"
        expandRootByDefault={false}
        showRootNode={false}
      />,
    )

    expect(mockUseEntityTreeState).toHaveBeenCalledWith(
      'syn456',
      false,
      false,
      undefined,
      ENTITY_TREE_DEFAULT_SORTING.files,
    )
  })

  it.each(['tables', 'datasets'] as const)(
    'lists the newest %s first and shows their columns',
    columnSet => {
      render(<EntityTreeTable rootId="syn456" columnSet={columnSet} />)

      expect(vi.mocked(useEntityTreeState)).toHaveBeenLastCalledWith(
        'syn456',
        true,
        true,
        undefined,
        [{ id: 'createdOn', desc: true }],
      )
      expect(vi.mocked(useTableColumns)).toHaveBeenLastCalledWith(
        true,
        false,
        columnSet,
      )
    },
  )

  it('shows the given content when the root has no children', () => {
    const mockUseEntityTreeState = vi.mocked(useEntityTreeState)
    const defaultImplementation =
      mockUseEntityTreeState.getMockImplementation()!
    mockUseEntityTreeState.mockImplementation((...args) => ({
      ...defaultImplementation(...args),
      tree: {
        syn123: {
          entityHeader: { id: 'syn123' } as EntityHeader,
          depth: -1,
          isLeaf: false,
          children: [],
        },
      },
      loadedChildren: new Set(['syn123']),
    }))

    try {
      render(
        <EntityTreeTable
          rootId="syn123"
          showRootNode={false}
          emptyContent={<p>Nothing here</p>}
        />,
      )

      expect(screen.getByText('Nothing here')).toBeInTheDocument()
      expect(
        screen.queryByTestId('entity-tree-table-view'),
      ).not.toBeInTheDocument()
    } finally {
      mockUseEntityTreeState.mockImplementation(defaultImplementation)
    }
  })

  it('should pass showCheckboxColumn=true to useTableColumns when onToggleSelection is provided', () => {
    const mockUseTableColumns = vi.mocked(useTableColumns)

    render(<EntityTreeTable rootId="syn123" onToggleSelection={vi.fn()} />)

    expect(mockUseTableColumns).toHaveBeenCalledWith(true, true, 'files')
  })

  it('should pass showCheckboxColumn=false to useTableColumns when onToggleSelection is not provided', () => {
    const mockUseTableColumns = vi.mocked(useTableColumns)

    render(<EntityTreeTable rootId="syn123" />)

    expect(mockUseTableColumns).toHaveBeenCalledWith(true, false, 'files')
  })

  it('should pass disableEntityLinks and tree into context', () => {
    render(<EntityTreeTable rootId="syn123" disableEntityLinks={true} />)

    expect(screen.getByTestId('entity-tree-table-view')).toBeInTheDocument()
  })
})
