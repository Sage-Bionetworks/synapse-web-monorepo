import { useResizeObserver } from '@react-hookz/web'
import { useCallback, useLayoutEffect, useState } from 'react'

/**
 * Whether content laid out on one line should collapse because `container` is too narrow for it.
 *
 * `row` holds the content. While expanded, it must be as wide as the wider of its content and
 * `container`, and not wrap (for example `width: max-content; min-width: 100%`), so a row wider than
 * `container` means the content does not fit. While collapsed, it must not be wider than `container`.
 *
 * Collapses as soon as the expanded row does not fit, and expands once `container` is as wide as the
 * expanded row was. Measuring follows resizes of either element, which includes content that grows
 * past `container`. Stays expanded while `container` has no width, such as when it is hidden.
 */
export function useCollapseToFit(
  container: HTMLElement | null,
  row: HTMLElement | null,
) {
  // The width the expanded row needed, or null while expanded
  const [expandedWidth, setExpandedWidth] = useState<number | null>(null)

  // Reads both widths at once, because the two elements' resize reports arrive separately
  const update = useCallback(() => {
    if (!container || !row) {
      return
    }
    const availableWidth = container.getBoundingClientRect().width
    if (availableWidth === 0) {
      return
    }
    if (expandedWidth === null) {
      const rowWidth = row.getBoundingClientRect().width
      if (rowWidth > availableWidth) {
        setExpandedWidth(rowWidth)
      }
    } else if (availableWidth >= expandedWidth) {
      setExpandedWidth(null)
    }
  }, [container, row, expandedWidth])

  // Runs after each switch too, before the browser paints, so content that grew while collapsed is
  // never painted overflowing
  useLayoutEffect(update, [update])
  useResizeObserver(container, update)
  useResizeObserver(row, update)

  return expandedWidth !== null
}

export default useCollapseToFit
