import {
  reportResized,
  stubResizeObserver,
} from '@/testutils/FakeResizeObserver'
import { renderHook, waitFor } from '@testing-library/react'
import { useGridScrollAreaHeight } from './useGridScrollAreaHeight'

const ADD_ROWS_BAR_HEIGHT = 37

function mockHeight(element: HTMLElement, height: number) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, height),
  )
}

/**
 * A wrapper around markup shaped like react-datasheet-grid's: a root that holds the scroll area and
 * the add-rows bar below it. `setAddRowsBarHeight` resizes the bar, as adding or removing it would.
 */
function createGrid(scrollAreaHeight: number, addRowsBarHeight: number) {
  const wrapper = document.createElement('div')
  const root = document.createElement('div')
  const scrollArea = document.createElement('div')
  scrollArea.className = 'dsg-container'
  root.appendChild(scrollArea)
  wrapper.appendChild(root)

  mockHeight(scrollArea, scrollAreaHeight)
  const setAddRowsBarHeight = (height: number) =>
    mockHeight(root, scrollAreaHeight + height)
  setAddRowsBarHeight(addRowsBarHeight)

  return { wrapperRef: { current: wrapper }, root, setAddRowsBarHeight }
}

describe('useGridScrollAreaHeight', () => {
  beforeAll(() => {
    stubResizeObserver()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    { case: 'undefined', height: undefined },
    { case: '0, as an element with no layout measures', height: 0 },
  ])('keeps the default height while the height is $case', ({ height }) => {
    const { wrapperRef } = createGrid(400, ADD_ROWS_BAR_HEIGHT)

    const { result } = renderHook(() =>
      useGridScrollAreaHeight(wrapperRef, height),
    )

    expect(result.current).toBeUndefined()
  })

  it('leaves room for the add-rows bar below the scroll area', () => {
    const { wrapperRef } = createGrid(400, ADD_ROWS_BAR_HEIGHT)

    const { result } = renderHook(() =>
      useGridScrollAreaHeight(wrapperRef, 800),
    )

    expect(result.current).toBe(800 - ADD_ROWS_BAR_HEIGHT)
  })

  it('gives the scroll area the whole height when the grid has no add-rows bar', () => {
    const { wrapperRef } = createGrid(400, 0)

    const { result } = renderHook(() =>
      useGridScrollAreaHeight(wrapperRef, 800),
    )

    expect(result.current).toBe(800)
  })

  it('follows the height it is given', () => {
    const { wrapperRef } = createGrid(400, ADD_ROWS_BAR_HEIGHT)
    const { result, rerender } = renderHook(
      ({ height }) => useGridScrollAreaHeight(wrapperRef, height),
      { initialProps: { height: 800 } },
    )

    rerender({ height: 600 })

    expect(result.current).toBe(600 - ADD_ROWS_BAR_HEIGHT)
  })

  it('measures again when the add-rows bar is removed, which resizes only the grid', async () => {
    const { wrapperRef, root, setAddRowsBarHeight } = createGrid(
      400,
      ADD_ROWS_BAR_HEIGHT,
    )
    const { result } = renderHook(() =>
      useGridScrollAreaHeight(wrapperRef, 800),
    )

    setAddRowsBarHeight(0)
    reportResized(root)

    await waitFor(() => expect(result.current).toBe(800))
  })

  it('is never negative', () => {
    const { wrapperRef } = createGrid(400, ADD_ROWS_BAR_HEIGHT)

    const { result } = renderHook(() =>
      useGridScrollAreaHeight(wrapperRef, ADD_ROWS_BAR_HEIGHT - 10),
    )

    expect(result.current).toBe(0)
  })
})
