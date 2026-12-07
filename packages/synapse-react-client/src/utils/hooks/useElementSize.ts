import { useResizeObserver } from '@react-hookz/web'
import { useCallback, useLayoutEffect, useState } from 'react'

export type ElementSize = { width: number; height: number }

const EMPTY_SIZE: ElementSize = { width: 0, height: 0 }

/**
 * The size of `element`'s border box, kept current as the element resizes. 0 by 0 until there is
 * an element to measure.
 */
export function useElementSize(element: HTMLElement | null): ElementSize {
  const [size, setSize] = useState(EMPTY_SIZE)

  const measure = useCallback(() => {
    if (!element) {
      return
    }
    const { width, height } = element.getBoundingClientRect()
    // Keeping the same object while the size is unchanged lets React skip the re-render
    setSize(previous =>
      previous.width === width && previous.height === height
        ? previous
        : { width, height },
    )
  }, [element])

  // A ResizeObserver reports only after the browser paints, so a new element is measured before then
  useLayoutEffect(() => {
    measure()
  }, [measure])
  useResizeObserver(element, measure)

  return size
}

export default useElementSize
