import { Breakpoint } from '@mui/material'

/**
 * Bootstrap 3 grid classes in wiki markup (`row`, `col-sm-6`, `col-md-offset-2`, ...) mapped to MUI Grid props, so
 * wiki layouts written for Bootstrap keep their columns without it. The markdown `{row}`/`{column width=N}` syntax
 * produces `container-fluid > row > col-sm-N`.
 */

const GRID_COLUMNS = 12
const ROW_CLASS = 'row'
// Bootstrap pads the container by half a gutter and pulls each row out by the same amount, so the two cancel out.
// MUI Grid spaces columns with a gap instead, so the container's padding is dropped along with its class.
const CONTAINER_CLASS = 'container-fluid'
// Bootstrap 3's breakpoint names are MUI's
const COLUMN_CLASS = /^col-(xs|sm|md|lg)-(offset-)?(\d+)$/
/** The space between wiki grid columns: Bootstrap 3's gutter. */
export const WIKI_GRID_GUTTER = '30px'

export type WikiGridColumn = {
  size: Partial<Record<Breakpoint, number>>
  offset: Partial<Record<Breakpoint, number>>
  /** The element's other classes */
  className: string | undefined
}

function splitClasses(className: string | undefined) {
  return className?.split(/\s+/).filter(Boolean) ?? []
}

function joinClasses(classes: string[]) {
  return classes.length > 0 ? classes.join(' ') : undefined
}

export function isWikiGridRow(className: string | undefined): boolean {
  return splitClasses(className).includes(ROW_CLASS)
}

export function isWikiGridContainer(className: string | undefined): boolean {
  return splitClasses(className).includes(CONTAINER_CLASS)
}

/** The element's classes without the grid classes that MUI Grid replaces. */
export function withoutWikiGridClasses(
  className: string | undefined,
): string | undefined {
  return joinClasses(
    splitClasses(className).filter(
      name => name !== ROW_CLASS && name !== CONTAINER_CLASS,
    ),
  )
}

/**
 * The MUI Grid size and offset an element's Bootstrap column classes describe, or `null` if it has none. Like in
 * Bootstrap, a column spans the full width below its smallest breakpoint.
 */
export function parseWikiGridColumn(
  className: string | undefined,
): WikiGridColumn | null {
  const size: WikiGridColumn['size'] = {}
  const offset: WikiGridColumn['offset'] = {}
  const otherClasses: string[] = []
  let isColumn = false
  for (const name of splitClasses(className)) {
    const match = COLUMN_CLASS.exec(name)
    const columns = match ? Number(match[3]) : NaN
    const isOffset = Boolean(match?.[2])
    if (!match || columns > GRID_COLUMNS || (!isOffset && columns === 0)) {
      otherClasses.push(name)
      continue
    }
    isColumn = true
    const breakpoint = match[1] as Breakpoint
    if (isOffset) {
      offset[breakpoint] = columns
    } else {
      size[breakpoint] = columns
    }
  }
  if (!isColumn) {
    return null
  }
  return {
    size: { xs: GRID_COLUMNS, ...size },
    offset,
    className: joinClasses(otherClasses),
  }
}
