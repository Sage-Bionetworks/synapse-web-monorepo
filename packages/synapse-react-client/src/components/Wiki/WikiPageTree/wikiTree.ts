import { V2WikiHeader } from '@sage-bionetworks/synapse-client'

/** A wiki page and its subpages, in display order. */
export type WikiTreeNode = {
  id: string
  title?: string
  children: WikiTreeNode[]
}

/**
 * Orders wiki headers by an editor's order hint: pages named in the hint come first, in the hint's order, and the rest
 * follow in their original order. Hint IDs with no matching header are ignored.
 */
export function sortWikiHeadersByOrderHint(
  headers: V2WikiHeader[],
  idList: string[] = [],
): V2WikiHeader[] {
  const hintRank = new Map<string, number>()
  idList.forEach((id, rank) => {
    if (!hintRank.has(id)) {
      hintRank.set(id, rank)
    }
  })
  const unhintedRank = idList.length
  // Sorting is stable, so unhinted headers keep their original order
  return headers.toSorted(
    (a, b) =>
      (hintRank.get(a.id ?? '') ?? unhintedRank) -
      (hintRank.get(b.id ?? '') ?? unhintedRank),
  )
}

/**
 * Builds the page tree of a wiki from its headers. Children keep the order of `headers`. Pages whose parent is not in
 * `headers` are left out, as they can't be reached from the root.
 *
 * @returns the root page (the header with no parent), or undefined if there is none
 */
export function buildWikiTree(
  headers: V2WikiHeader[],
): WikiTreeNode | undefined {
  const nodesById = new Map<string, WikiTreeNode>()
  for (const { id, title } of headers) {
    if (id !== undefined) {
      nodesById.set(id, { id, title, children: [] })
    }
  }
  // Only the nodes reachable from the root are rendered, and the root has no parent, so cycles are never visited
  let root: WikiTreeNode | undefined
  for (const { id, parentId } of headers) {
    const node = id === undefined ? undefined : nodesById.get(id)
    if (!node) {
      continue
    }
    if (parentId === undefined) {
      root ??= node
    } else {
      nodesById.get(parentId)?.children.push(node)
    }
  }
  return root
}

/**
 * The pages from the root down to the page with the given ID, inclusive.
 *
 * @returns the IDs on the path, or an empty array if the page is not in the tree
 */
export function getWikiTreePath(
  root: WikiTreeNode,
  wikiPageId: string,
): string[] {
  if (root.id === wikiPageId) {
    return [root.id]
  }
  for (const child of root.children) {
    const path = getWikiTreePath(child, wikiPageId)
    if (path.length > 0) {
      return [root.id, ...path]
    }
  }
  return []
}

/**
 * The page with the given ID and the pages beneath it.
 *
 * @returns the page's node, or undefined if the page is not in the tree
 */
export function findWikiTreeNode(
  root: WikiTreeNode,
  wikiPageId: string,
): WikiTreeNode | undefined {
  if (root.id === wikiPageId) {
    return root
  }
  for (const child of root.children) {
    const found = findWikiTreeNode(child, wikiPageId)
    if (found) {
      return found
    }
  }
  return undefined
}

/** Pre-order list of every page id in the tree, matching the order hint format. */
export function getWikiTreeIdList(root: WikiTreeNode): string[] {
  return [root.id, ...root.children.flatMap(getWikiTreeIdList)]
}
