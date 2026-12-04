import {
  reportResized,
  stubResizeObserver,
} from '@/testutils/FakeResizeObserver'
import { renderHook, waitFor } from '@testing-library/react'
import { useElementSize } from './useElementSize'

function createElementWithSize(width: number, height: number) {
  const element = document.createElement('div')
  const getBoundingClientRect = vi.spyOn(element, 'getBoundingClientRect')
  const resizeTo = (newWidth: number, newHeight: number) =>
    getBoundingClientRect.mockReturnValue(
      new DOMRect(0, 0, newWidth, newHeight),
    )
  resizeTo(width, height)
  return { element, resizeTo }
}

describe('useElementSize', () => {
  beforeAll(() => {
    stubResizeObserver()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is 0 by 0 without an element', () => {
    const { result } = renderHook(() => useElementSize(null))

    expect(result.current).toEqual({ width: 0, height: 0 })
  })

  it('measures the element before the ResizeObserver first reports', () => {
    const { element } = createElementWithSize(1200, 600)

    const { result } = renderHook(() => useElementSize(element))

    expect(result.current).toEqual({ width: 1200, height: 600 })
  })

  it('measures again when the element resizes', async () => {
    const { element, resizeTo } = createElementWithSize(1200, 600)
    const { result } = renderHook(() => useElementSize(element))

    resizeTo(800, 400)
    reportResized(element)

    await waitFor(() =>
      expect(result.current).toEqual({ width: 800, height: 400 }),
    )
  })

  it('keeps the same object while the size is unchanged', async () => {
    const { element } = createElementWithSize(1200, 600)
    const { result } = renderHook(() => useElementSize(element))
    const firstSize = result.current

    reportResized(element)

    await waitFor(() => expect(result.current).toBe(firstSize))
  })
})
