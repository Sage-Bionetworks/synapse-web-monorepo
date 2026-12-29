import { useResizeObserver } from '@react-hookz/web'
import { RefObject, useCallback, useLayoutEffect, useState } from 'react'

// The class react-datasheet-grid gives the scrolling part of the grid, whose height its `height` prop sets
const SCROLL_AREA_SELECTOR = '.dsg-container'

/**
 * The value for react-datasheet-grid's `height` prop that makes the whole grid `height` tall. That
 * prop sets the height of the grid's scroll area, so the height of what the grid renders below its
 * scroll area, such as the footer, is taken out of `height`.
 *
 * @param wrapperRef the element that contains the grid
 * @param height the height for the whole grid. While it is `undefined` or 0 (an element with no
 *   layout measures as 0), the result is `undefined`, so the grid keeps its default height.
 */
export function useGridScrollAreaHeight(
  wrapperRef: RefObject<HTMLElement | null>,
  height: number | undefined,
) {
  const [gridRoot, setGridRoot] = useState<HTMLElement | null>(null)
  const [heightBelowScrollArea, setHeightBelowScrollArea] = useState(0)

  const measure = useCallback(() => {
    const scrollArea =
      wrapperRef.current?.querySelector<HTMLElement>(SCROLL_AREA_SELECTOR)
    const root = scrollArea?.parentElement
    if (!scrollArea || !root) {
      return
    }
    setGridRoot(root)
    setHeightBelowScrollArea(
      root.getBoundingClientRect().height -
        scrollArea.getBoundingClientRect().height,
    )
  }, [wrapperRef])

  // A ResizeObserver reports only after the browser paints, so the grid is measured before then
  useLayoutEffect(() => {
    measure()
  }, [measure])
  // The footer's add-rows control comes and goes with the grid's source entity type, which resizes
  // only the grid
  useResizeObserver(gridRoot, measure)

  if (!height) {
    return undefined
  }
  return Math.max(0, height - heightBelowScrollArea)
}

export default useGridScrollAreaHeight
