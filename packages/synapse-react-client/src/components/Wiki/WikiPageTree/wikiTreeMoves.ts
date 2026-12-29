import { getWikiTreeIdList, WikiTreeNode } from './wikiTree'

export type WikiPageReparent = {
  wikiPageId: string
  newParentId: string
  /** Pre-order id list for `V2WikiOrderHint.idList` after the move. */
  idList: string[]
}

type Located = {
  node: WikiTreeNode
  parent: WikiTreeNode
  grandparent: WikiTreeNode | undefined
  index: number
}

function locate(
  node: WikiTreeNode,
  wikiPageId: string,
  parent?: WikiTreeNode,
): Located | undefined {
  for (const [index, child] of node.children.entries()) {
    if (child.id === wikiPageId) {
      return { node: child, parent: node, grandparent: parent, index }
    }
    const found = locate(child, wikiPageId, node)
    if (found) return found
  }
  return undefined
}

// Rebuilds the tree with `transform` applied to each node's children, so the input tree is never mutated.
function mapChildren(
  node: WikiTreeNode,
  transform: (node: WikiTreeNode, children: WikiTreeNode[]) => WikiTreeNode[],
): WikiTreeNode {
  const children = node.children.map(child => mapChildren(child, transform))
  return { ...node, children: transform(node, children) }
}

function swapSiblings(
  root: WikiTreeNode,
  wikiPageId: string,
  offset: -1 | 1,
): string[] | null {
  const located = locate(root, wikiPageId)
  if (!located) return null
  const target = located.index + offset
  if (target < 0 || target >= located.parent.children.length) return null
  const moved = mapChildren(root, (node, children) => {
    if (node.id !== located.parent.id) return children
    const reordered = [...children]
    ;[reordered[located.index], reordered[target]] = [
      reordered[target],
      reordered[located.index],
    ]
    return reordered
  })
  return getWikiTreeIdList(moved)
}

/** Swaps the page with its sibling above; null if it is the first child or the root. */
export function moveUp(
  root: WikiTreeNode,
  wikiPageId: string,
): string[] | null {
  return swapSiblings(root, wikiPageId, -1)
}

/** Swaps the page with its sibling below; null if it is the last child or the root. */
export function moveDown(
  root: WikiTreeNode,
  wikiPageId: string,
): string[] | null {
  return swapSiblings(root, wikiPageId, 1)
}

/**
 * Re-parents the page (with its subtree) to its grandparent, placed directly after its old parent.
 * Null if the page is the root or a child of the root.
 */
export function moveLeft(
  root: WikiTreeNode,
  wikiPageId: string,
): WikiPageReparent | null {
  const located = locate(root, wikiPageId)
  if (!located?.grandparent) return null
  const { node, parent, grandparent } = located
  const moved = mapChildren(root, (current, children) => {
    if (current.id === parent.id) {
      return children.filter(child => child.id !== wikiPageId)
    }
    if (current.id === grandparent.id) {
      const parentIndex = children.findIndex(child => child.id === parent.id)
      return children.toSpliced(parentIndex + 1, 0, node)
    }
    return children
  })
  return {
    wikiPageId,
    newParentId: grandparent.id,
    idList: getWikiTreeIdList(moved),
  }
}

/**
 * Re-parents the page (with its subtree) under its sibling above, as that sibling's last child.
 * Null if the page is the root or the first child.
 */
export function moveRight(
  root: WikiTreeNode,
  wikiPageId: string,
): WikiPageReparent | null {
  const located = locate(root, wikiPageId)
  if (!located || located.index === 0) return null
  const { node, parent, index } = located
  const newParent = parent.children[index - 1]
  const moved = mapChildren(root, (current, children) => {
    if (current.id === parent.id) {
      return children.filter(child => child.id !== wikiPageId)
    }
    if (current.id === newParent.id) {
      return [...children, node]
    }
    return children
  })
  return {
    wikiPageId,
    newParentId: newParent.id,
    idList: getWikiTreeIdList(moved),
  }
}
