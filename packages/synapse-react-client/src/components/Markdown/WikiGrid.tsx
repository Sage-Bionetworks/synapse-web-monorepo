import { Breakpoint, Grid } from '@mui/material'
import { Element as DomElement } from 'html-react-parser'
import { ReactElement, ReactNode } from 'react'

/**
 * Bootstrap 3 grid classes in wiki markup (`row`, `col-sm-6`, `col-md-offset-2`, ...) rendered as MUI Grid, so wiki
 * layouts written for Bootstrap keep their columns without it. The markdown `{row}`/`{column width=N}` syntax
 * produces `container-fluid > row > col-sm-N`; the `container-fluid` element keeps its class, which hosts style.
 */

const GRID_COLUMNS = 12
const ROW_CLASS = 'row'
// The breakpoint names are Bootstrap 3's and MUI's; their widths are the theme's, not Bootstrap's.
const COLUMN_CLASS = /^col-(xs|sm|md|lg)-(offset-)?(\d+)$/
/** The space between wiki grid columns: Bootstrap 3's gutter. */
const WIKI_GRID_GUTTER = '30px'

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

function isRow(element: DomElement | null) {
  return (
    element instanceof DomElement &&
    element.name === 'div' &&
    splitClasses(element.attribs.class).includes(ROW_CLASS)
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
    const columns = match ? Number(match[3]) : Number.NaN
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

/**
 * Renders a wiki `div` that is a Bootstrap grid row, or a column directly inside one, as MUI Grid. Returns
 * `undefined` for any other element, which then renders as usual.
 */
export function renderWikiGridElement(
  domNode: DomElement,
  attributeProps: Record<string, unknown>,
  children: ReactNode,
): ReactElement | undefined {
  const className = domNode.attribs.class
  if (isRow(domNode)) {
    return (
      <Grid
        container
        columnSpacing={WIKI_GRID_GUTTER}
        {...attributeProps}
        className={joinClasses(
          splitClasses(className).filter(name => name !== ROW_CLASS),
        )}
      >
        {children}
      </Grid>
    )
  }
  const column =
    domNode.name === 'div' && isRow(domNode.parent as DomElement | null)
      ? parseWikiGridColumn(className)
      : null
  if (column) {
    return (
      <Grid
        {...attributeProps}
        size={column.size}
        offset={column.offset}
        className={column.className}
      >
        {children}
      </Grid>
    )
  }
  return undefined
}
