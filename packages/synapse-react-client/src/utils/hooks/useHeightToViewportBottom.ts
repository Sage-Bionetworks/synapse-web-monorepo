import { useEventListener, useResizeObserver } from '@react-hookz/web'
import { useCallback, useLayoutEffect, useState } from 'react'

const PASSIVE = { passive: true }

/**
 * The height from the top of `element` to the bottom of the viewport while the page is scrolled to
 * its top. An element given this height ends at the bottom of the viewport, so it doesn't make the
 * page scroll. Kept current as the viewport resizes and as content above the element changes size.
 * `undefined` until the element is measured.
 */
export function useHeightToViewportBottom(element: HTMLElement | null) {
  const [height, setHeight] = useState<number>()

  const measure = useCallback(() => {
    if (!element) {
      return
    }
    // Measured from the top of the page rather than the viewport, so scrolling doesn't change it
    const topInPage = element.getBoundingClientRect().top + window.scrollY
    // clientHeight leaves out a horizontal page scrollbar, which would cover the element's bottom
    const viewportHeight = document.documentElement.clientHeight
    setHeight(Math.max(0, viewportHeight - topInPage))
  }, [element])

  // A ResizeObserver reports only after the browser paints, so a new element is measured before then
  useLayoutEffect(() => {
    measure()
  }, [measure])
  // Content above the element that changes size moves the element without resizing it, but it resizes the body
  useResizeObserver(element ? document.body : null, measure)
  useEventListener(window, 'resize', measure, PASSIVE)

  return height
}

export default useHeightToViewportBottom
