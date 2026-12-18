import { V2WikiHeader } from '@sage-bionetworks/synapse-client'
import {
  buildWikiTree,
  findWikiTreeNode,
  getWikiTreeIdList,
  getWikiTreePath,
  sortWikiHeadersByOrderHint,
} from './wikiTree'

const root: V2WikiHeader = { id: '1', title: '' }
const a: V2WikiHeader = { id: '2', title: 'A', parentId: '1' }
const b: V2WikiHeader = { id: '3', title: 'B', parentId: '1' }
const c: V2WikiHeader = { id: '4', title: 'C', parentId: '1' }
const b1: V2WikiHeader = { id: '5', title: 'B1', parentId: '3' }

describe('sortWikiHeadersByOrderHint', () => {
  it('moves hinted pages to the front in hint order and keeps the rest in server order', () => {
    expect(
      sortWikiHeadersByOrderHint([root, a, b, c, b1], ['4', '2']).map(
        header => header.id,
      ),
    ).toEqual(['4', '2', '1', '3', '5'])
  })

  it('ignores hint IDs that are not in the wiki', () => {
    expect(
      sortWikiHeadersByOrderHint([a, b, c], ['999', '3']).map(
        header => header.id,
      ),
    ).toEqual(['3', '2', '4'])
  })

  it('keeps server order without a hint', () => {
    expect(sortWikiHeadersByOrderHint([c, a, b])).toEqual([c, a, b])
  })

  it('does not reorder the given array', () => {
    const headers = [a, b, c]
    sortWikiHeadersByOrderHint(headers, ['4'])
    expect(headers).toEqual([a, b, c])
  })
})

describe('buildWikiTree', () => {
  it('nests pages under their parents in the given order', () => {
    expect(buildWikiTree([b1, c, root, b, a])).toEqual({
      id: '1',
      title: '',
      children: [
        { id: '4', title: 'C', children: [] },
        {
          id: '3',
          title: 'B',
          children: [{ id: '5', title: 'B1', children: [] }],
        },
        { id: '2', title: 'A', children: [] },
      ],
    })
  })

  it('leaves out pages whose parent is not in the wiki', () => {
    const orphan = { id: '9', title: 'Orphan', parentId: '404' }
    expect(buildWikiTree([root, a, orphan])).toEqual({
      id: '1',
      title: '',
      children: [{ id: '2', title: 'A', children: [] }],
    })
  })

  it('returns undefined when no page is the root', () => {
    expect(buildWikiTree([a, b])).toBeUndefined()
    expect(buildWikiTree([])).toBeUndefined()
  })
})

describe('getWikiTreePath', () => {
  const tree = buildWikiTree([root, a, b, b1])!

  it('lists the pages from the root to the page', () => {
    expect(getWikiTreePath(tree, '5')).toEqual(['1', '3', '5'])
    expect(getWikiTreePath(tree, '1')).toEqual(['1'])
  })

  it('is empty for a page not in the tree', () => {
    expect(getWikiTreePath(tree, '404')).toEqual([])
  })
})

describe('findWikiTreeNode', () => {
  const tree = buildWikiTree([root, a, b, b1])!

  it('finds a page anywhere in the tree, with the pages beneath it', () => {
    expect(findWikiTreeNode(tree, '1')).toBe(tree)
    expect(findWikiTreeNode(tree, '3')).toEqual({
      id: '3',
      title: 'B',
      children: [{ id: '5', title: 'B1', children: [] }],
    })
    expect(findWikiTreeNode(tree, '5')?.title).toBe('B1')
  })

  it('is undefined for a page not in the tree', () => {
    expect(findWikiTreeNode(tree, '404')).toBeUndefined()
  })
})

describe('getWikiTreeIdList', () => {
  it('lists ids in pre-order', () => {
    expect(getWikiTreeIdList(buildWikiTree([root, a, b, b1])!)).toEqual([
      '1',
      '2',
      '3',
      '5',
    ])
  })
})
