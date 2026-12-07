import { useResizeObserver } from '@react-hookz/web'
import { useCallback, useLayoutEffect, useState } from 'react'

/**
 * The next state of useCollapseToFit: the width the expanded row needed, while collapsed, or null
 * while expanded.
 *
 * @param expandedWidth - the current state
 * @param availableWidth - the container's width
 * @param rowWidth - the row's width, in the layout of the current state
 */
export function getNextExpandedWidth(
  expandedWidth: number | null,
  availableWidth: number,
  rowWidth: number,
): number | null {
  // A hidden container has no width to compare against
  if (availableWidth === 0) {
    return expandedWidth
  }
  if (expandedWidth === null) {
    return rowWidth > availableWidth ? rowWidth : null
  }
  // Collapsed, the row no longer shows what the expanded content needs, so expanding waits for the
  // width it needed when it collapsed. Content that comes and goes, such as a status message, can't
  // then make the toolbar collapse and expand with it.
  return availableWidth >= expandedWidth ? null : expandedWidth
}

/**
 * Whether content laid out on one line should collapse because `container` is too narrow for it.
 *
 * `row` holds the content. While expanded, it must be as wide as the wider of its content and
 * `container`, and not wrap (for example `width: max-content; min-width: 100%`), so a row wider than
 * `container` means the content does not fit. While collapsed, it must not be wider than `container`.
 *
 * Collapses as soon as the expanded row does not fit, and expands once `container` is as wide as the
 * expanded row was. Measuring follows resizes of either element, which includes content that grows
 * past `container`. Starts expanded, and keeps its current state while `container` has no width,
 * such as when it is hidden.
 */
export function useCollapseToFit(
  container: HTMLElement | null,
  row: HTMLElement | null,
) {
  const [expandedWidth, setExpandedWidth] = useState<number | null>(null)

  // Reads both widths at once, because the two elements' resize reports arrive separately
  const update = useCallback(() => {
    if (!container || !row) {
      return
    }
    const nextExpandedWidth = getNextExpandedWidth(
      expandedWidth,
      container.getBoundingClientRect().width,
      row.getBoundingClientRect().width,
    )
    if (nextExpandedWidth !== expandedWidth) {
      setExpandedWidth(nextExpandedWidth)
    }
  }, [container, row, expandedWidth])

  // Runs after each switch too, before the browser paints, so content that grew while collapsed is
  // never painted overflowing
  useLayoutEffect(update, [update])
  // @react-hookz/web passes resize reports on after the browser paints, so when a resize leaves the
  // content too wide, one frame shows it overflowing before it collapses
  useResizeObserver(container, update)
  useResizeObserver(row, update)

  return expandedWidth !== null
}

export default useCollapseToFit
