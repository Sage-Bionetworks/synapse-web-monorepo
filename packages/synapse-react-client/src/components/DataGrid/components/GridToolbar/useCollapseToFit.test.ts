import {
  reportResized,
  stubResizeObserver,
} from '@/testutils/FakeResizeObserver'
import { act, renderHook } from '@testing-library/react'
import { useCollapseToFit } from './useCollapseToFit'

const CONTENT_WIDTH = 1000

function createElementWithWidth(width: number) {
  const element = document.createElement('div')
  const getBoundingClientRect = vi.spyOn(element, 'getBoundingClientRect')
  const resizeTo = (newWidth: number) =>
    getBoundingClientRect.mockReturnValue(new DOMRect(0, 0, newWidth, 36))
  resizeTo(width)
  return { element, resizeTo }
}

/** Reports that `element` resized, and runs what the report triggers */
function reportResizedNow(element: Element) {
  reportResized(element)
  // @react-hookz/web passes each resize report on in a timeout
  act(() => {
    vi.runOnlyPendingTimers()
  })
}

/**
 * A toolbar whose content needs `CONTENT_WIDTH` on one line. While expanded, the row is as wide as
 * the wider of its content and the container, as the hook requires.
 */
function createToolbar(containerWidth: number) {
  const container = createElementWithWidth(containerWidth)
  const row = createElementWithWidth(Math.max(CONTENT_WIDTH, containerWidth))
  return { container, row }
}

describe('useCollapseToFit', () => {
  beforeAll(() => {
    stubResizeObserver()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('stays expanded without elements', () => {
    const { result } = renderHook(() => useCollapseToFit(null, null))

    expect(result.current).toBe(false)
  })

  it('stays expanded while the content fits', () => {
    const { container, row } = createToolbar(CONTENT_WIDTH)

    const { result } = renderHook(() =>
      useCollapseToFit(container.element, row.element),
    )

    expect(result.current).toBe(false)
  })

  it('collapses before the ResizeObserver first reports when the content does not fit', () => {
    const { container, row } = createToolbar(CONTENT_WIDTH - 1)

    const { result } = renderHook(() =>
      useCollapseToFit(container.element, row.element),
    )

    expect(result.current).toBe(true)
  })

  it('stays expanded while the container has no width, such as when it is hidden', () => {
    const { container, row } = createToolbar(0)

    const { result } = renderHook(() =>
      useCollapseToFit(container.element, row.element),
    )

    expect(result.current).toBe(false)
  })

  it('collapses when the container narrows past the content', () => {
    const { container, row } = createToolbar(1200)
    const { result } = renderHook(() =>
      useCollapseToFit(container.element, row.element),
    )

    container.resizeTo(800)
    row.resizeTo(CONTENT_WIDTH)
    reportResizedNow(container.element)

    expect(result.current).toBe(true)
  })

  it('collapses when the content grows past the container', () => {
    const { container, row } = createToolbar(CONTENT_WIDTH)
    const { result } = renderHook(() =>
      useCollapseToFit(container.element, row.element),
    )

    row.resizeTo(CONTENT_WIDTH + 80)
    reportResizedNow(row.element)

    expect(result.current).toBe(true)
  })

  it('expands only once the container is as wide as the content needed', () => {
    const { container, row } = createToolbar(800)
    const { result } = renderHook(() =>
      useCollapseToFit(container.element, row.element),
    )
    // Collapsed, the row is no wider than the container
    row.resizeTo(800)

    container.resizeTo(CONTENT_WIDTH - 1)
    reportResizedNow(container.element)
    expect(result.current).toBe(true)

    container.resizeTo(CONTENT_WIDTH)
    reportResizedNow(container.element)
    expect(result.current).toBe(false)
  })

  it('collapses again as it expands if the content grew while it was collapsed', () => {
    const { container, row } = createToolbar(800)
    const { result } = renderHook(() =>
      useCollapseToFit(container.element, row.element),
    )

    // Expanded, the content now needs more than when the toolbar collapsed
    row.resizeTo(CONTENT_WIDTH + 80)
    container.resizeTo(CONTENT_WIDTH)
    reportResizedNow(container.element)

    expect(result.current).toBe(true)
  })
})
