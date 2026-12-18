import classNames from 'classnames'
import { Element as DomElement } from 'html-react-parser'
import { ReactElement, ReactNode } from 'react'
import styles from './WikiGrid.module.scss'

/**
 * Bootstrap 3 grid classes in wiki markup (`container-fluid`, `row`, `col-sm-6`, `col-md-offset-2`, ...) rendered
 * with Bootstrap 3's grid, so wiki layouts written for Bootstrap keep their columns without it: 12 columns, a 30px
 * gutter, and Bootstrap's breakpoints. The markdown `{row}`/`{column width=N}` syntax produces
 * `container-fluid > row > col-sm-N`; the `container-fluid` element keeps its class, which hosts style.
 */

const GRID_COLUMNS = 12
const CONTAINER_CLASS = 'container-fluid'
const ROW_CLASS = 'row'
const COLUMN_CLASS = /^col-(xs|sm|md|lg)-(offset-)?(\d+)$/

export type WikiGridBreakpoint = 'xs' | 'sm' | 'md' | 'lg'

export type WikiGridColumn = {
  /** The columns spanned from each breakpoint up; below the smallest, a column spans the row */
  size: Partial<Record<WikiGridBreakpoint, number>>
  offset: Partial<Record<WikiGridBreakpoint, number>>
  /** The element's other classes */
  className: string | undefined
}

function splitClasses(className: string | undefined) {
  return className?.split(/\s+/).filter(Boolean) ?? []
}

function isRow(element: DomElement | null) {
  return (
    element instanceof DomElement &&
    element.name === 'div' &&
    splitClasses(element.attribs.class).includes(ROW_CLASS)
  )
}

/**
 * The size and offset an element's Bootstrap column classes describe, or `null` if it has none.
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
    const breakpoint = match[1] as WikiGridBreakpoint
    if (isOffset) {
      offset[breakpoint] = columns
    } else {
      size[breakpoint] = columns
    }
  }
  if (!isColumn) {
    return null
  }
  return { size, offset, className: classNames(otherClasses) || undefined }
}

function getColumnClassNames({ size, offset, className }: WikiGridColumn) {
  return classNames([
    styles.column,
    ...Object.entries(size).map(
      ([breakpoint, columns]) => styles[`${breakpoint}${columns}`],
    ),
    ...Object.entries(offset).map(
      ([breakpoint, columns]) => styles[`${breakpoint}Offset${columns}`],
    ),
    className,
  ])
}

/**
 * Renders a wiki `div` that is a Bootstrap grid container, row, or a column directly inside a row with the wiki
 * grid's styles. Returns `undefined` for any other element, which then renders as usual.
 */
export function renderWikiGridElement(
  domNode: DomElement,
  attributeProps: Record<string, unknown>,
  children: ReactNode,
): ReactElement | undefined {
  const classes = splitClasses(domNode.attribs.class)
  if (classes.includes(CONTAINER_CLASS)) {
    return (
      <div
        {...attributeProps}
        className={classNames(classes, styles.container)}
      >
        {children}
      </div>
    )
  }
  if (isRow(domNode)) {
    return (
      <div
        {...attributeProps}
        className={classNames([
          styles.row,
          ...classes.filter(name => name !== ROW_CLASS),
        ])}
      >
        {children}
      </div>
    )
  }
  const column =
    domNode.name === 'div' && isRow(domNode.parent as DomElement | null)
      ? parseWikiGridColumn(domNode.attribs.class)
      : null
  if (column) {
    return (
      <div {...attributeProps} className={getColumnClassNames(column)}>
        {children}
      </div>
    )
  }
  return undefined
}
