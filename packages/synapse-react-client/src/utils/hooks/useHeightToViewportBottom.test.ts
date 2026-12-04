import {
  reportResized,
  stubResizeObserver,
} from '@/testutils/FakeResizeObserver'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useHeightToViewportBottom } from './useHeightToViewportBottom'

const VIEWPORT_HEIGHT = 800

/** An element whose top is at `top` in the viewport, which `moveTo` moves as a layout change would */
function createElementAt(top: number) {
  const element = document.createElement('div')
  const getBoundingClientRect = vi.spyOn(element, 'getBoundingClientRect')
  const moveTo = (newTop: number) =>
    getBoundingClientRect.mockReturnValue(new DOMRect(0, newTop, 100, 100))
  moveTo(top)
  return { element, moveTo }
}

function mockViewportHeight(height: number) {
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
    height,
  )
}

function dispatchWindowResize() {
  act(() => {
    window.dispatchEvent(new Event('resize'))
  })
}

describe('useHeightToViewportBottom', () => {
  beforeAll(() => {
    stubResizeObserver()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  beforeEach(() => {
    mockViewportHeight(VIEWPORT_HEIGHT)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is undefined without an element', () => {
    const { result } = renderHook(() => useHeightToViewportBottom(null))
    dispatchWindowResize()

    expect(result.current).toBeUndefined()
  })

  it('measures the element before the ResizeObserver first reports', () => {
    const { element } = createElementAt(120)

    const { result } = renderHook(() => useHeightToViewportBottom(element))

    expect(result.current).toBe(680)
  })

  it('measures from the top of the page, so a scrolled page gives the same height', () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(100)
    // Scrolled down 100px, an element 120px from the top of the page is 20px from the top of the viewport
    const { element } = createElementAt(20)

    const { result } = renderHook(() => useHeightToViewportBottom(element))

    expect(result.current).toBe(680)
  })

  it('is 0 for an element that starts below the viewport', () => {
    const { element } = createElementAt(VIEWPORT_HEIGHT + 50)

    const { result } = renderHook(() => useHeightToViewportBottom(element))

    expect(result.current).toBe(0)
  })

  it('measures again when the viewport resizes', () => {
    const { element } = createElementAt(120)
    const { result } = renderHook(() => useHeightToViewportBottom(element))

    mockViewportHeight(500)
    dispatchWindowResize()

    expect(result.current).toBe(380)
  })

  it('measures again when content above the element moves it', async () => {
    const { element, moveTo } = createElementAt(120)
    const { result } = renderHook(() => useHeightToViewportBottom(element))

    // A banner loads in above the element, which grows the body
    moveTo(175)
    reportResized(document.body)

    await waitFor(() => expect(result.current).toBe(625))
  })
})
