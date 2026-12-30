import { describe, expect, it } from 'vitest'
import { WikiTreeNode } from './wikiTree'
import { moveDown, moveLeft, moveRight, moveUp } from './wikiTreeMoves'

function node(id: string, ...children: WikiTreeNode[]): WikiTreeNode {
  return { id, title: `Title ${id}`, children }
}

// root
// ├─ A
// │  ├─ A1
// │  │  └─ A1a
// │  └─ A2
// ├─ B
// │  └─ B1
// └─ C
function buildTree(): WikiTreeNode {
  return node(
    'root',
    node('A', node('A1', node('A1a')), node('A2')),
    node('B', node('B1')),
    node('C'),
  )
}

const ALL_IDS = ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C']

const EXPECTED_UP: Record<string, string[] | null> = {
  root: null,
  A: null,
  A1: null,
  A1a: null,
  A2: ['root', 'A', 'A2', 'A1', 'A1a', 'B', 'B1', 'C'],
  B: ['root', 'B', 'B1', 'A', 'A1', 'A1a', 'A2', 'C'],
  B1: null,
  C: ['root', 'A', 'A1', 'A1a', 'A2', 'C', 'B', 'B1'],
}

const EXPECTED_DOWN: Record<string, string[] | null> = {
  root: null,
  A: ['root', 'B', 'B1', 'A', 'A1', 'A1a', 'A2', 'C'],
  A1: ['root', 'A', 'A2', 'A1', 'A1a', 'B', 'B1', 'C'],
  A1a: null,
  A2: null,
  B: ['root', 'A', 'A1', 'A1a', 'A2', 'C', 'B', 'B1'],
  B1: null,
  C: null,
}

const EXPECTED_LEFT: Record<
  string,
  { newParentId: string; idList: string[] } | null
> = {
  root: null,
  A: null,
  A1: {
    newParentId: 'root',
    idList: ['root', 'A', 'A2', 'A1', 'A1a', 'B', 'B1', 'C'],
  },
  A1a: {
    newParentId: 'A',
    idList: ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C'],
  },
  A2: {
    newParentId: 'root',
    idList: ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C'],
  },
  B: null,
  B1: {
    newParentId: 'root',
    idList: ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C'],
  },
  C: null,
}

const EXPECTED_RIGHT: Record<
  string,
  { newParentId: string; idList: string[] } | null
> = {
  root: null,
  A: null,
  A1: null,
  A1a: null,
  A2: {
    newParentId: 'A1',
    idList: ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C'],
  },
  B: {
    newParentId: 'A',
    idList: ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C'],
  },
  B1: null,
  C: {
    newParentId: 'B',
    idList: ['root', 'A', 'A1', 'A1a', 'A2', 'B', 'B1', 'C'],
  },
}

describe('wikiTreeMoves', () => {
  describe.each(ALL_IDS)('page %s', id => {
    it('moves up as expected', () => {
      const root = buildTree()
      expect(moveUp(root, id)).toEqual(EXPECTED_UP[id])
    })

    it('moves down as expected', () => {
      const root = buildTree()
      expect(moveDown(root, id)).toEqual(EXPECTED_DOWN[id])
    })

    it('moves left as expected', () => {
      const root = buildTree()
      const expected = EXPECTED_LEFT[id]
      expect(moveLeft(root, id)).toEqual(
        expected && { wikiPageId: id, ...expected },
      )
    })

    it('moves right as expected', () => {
      const root = buildTree()
      const expected = EXPECTED_RIGHT[id]
      expect(moveRight(root, id)).toEqual(
        expected && { wikiPageId: id, ...expected },
      )
    })

    it('never mutates the input tree', () => {
      const root = buildTree()
      moveUp(root, id)
      moveDown(root, id)
      moveLeft(root, id)
      moveRight(root, id)
      expect(root).toEqual(buildTree())
    })

    it('keeps every page exactly once in every move', () => {
      const root = buildTree()
      const lists = [
        moveUp(root, id),
        moveDown(root, id),
        moveLeft(root, id)?.idList,
        moveRight(root, id)?.idList,
      ].filter(list => list != null)
      for (const list of lists) {
        expect(list.toSorted()).toEqual(ALL_IDS.toSorted())
        expect(list[0]).toBe('root')
      }
    })
  })

  it('places a page moved left directly after its old parent, before later siblings', () => {
    const root = node('root', node('A', node('A1', node('A1a'), node('A1b'))))
    expect(moveLeft(root, 'A1a')).toEqual({
      wikiPageId: 'A1a',
      newParentId: 'A',
      idList: ['root', 'A', 'A1', 'A1b', 'A1a'],
    })
  })

  it('appends a page moved right after the existing children of its new parent', () => {
    const root = node('root', node('A', node('A1'), node('A2')), node('B'))
    expect(moveRight(root, 'B')).toEqual({
      wikiPageId: 'B',
      newParentId: 'A',
      idList: ['root', 'A', 'A1', 'A2', 'B'],
    })
  })

  it('rejects every move for unknown pages and a root with no children', () => {
    const lone = node('root')
    for (const root of [buildTree(), lone]) {
      const id = root === lone ? 'root' : 'missing'
      expect(moveUp(root, id)).toBeNull()
      expect(moveDown(root, id)).toBeNull()
      expect(moveLeft(root, id)).toBeNull()
      expect(moveRight(root, id)).toBeNull()
    }
  })
})
