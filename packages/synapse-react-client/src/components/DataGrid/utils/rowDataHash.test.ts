import { gridSchema } from '@/components/DataGrid/DataGridTypes'
import {
  getRowDataNode,
  getRowNodes,
} from '@/components/DataGrid/utils/gridRowNodes'
import {
  canonicalRowDataString,
  computeRowDataHash,
  hashCanonicalString,
  murmur3Hex,
} from '@/components/DataGrid/utils/rowDataHash'
import { Model, s } from 'json-joy/lib/json-crdt'

// The expected hashes are shared with RowDataHashTest in Synapse-Repository-Services, which must produce the same values.
describe('rowDataHash', () => {
  it('matches the published MurmurHash3 x86_32 vectors', () => {
    expect(murmur3Hex('', 0)).toBe('00000000')
    expect(murmur3Hex('', 1)).toBe('514e28b7')
    expect(murmur3Hex('test', 0)).toBe('ba6bd213')
    expect(murmur3Hex('Hello, world!', 0)).toBe('c0363e43')
    expect(murmur3Hex('The quick brown fox jumps over the lazy dog', 0)).toBe(
      '2e4ff723',
    )
  })

  it('matches the server for the same canonical strings', () => {
    expect(hashCanonicalString('17.40,,9.101')).toBe('ea2492da45a83ddf')
    expect(hashCanonicalString('17.40')).toBe('fb949041dfa3afdc')
    expect(hashCanonicalString('17.40,9.101')).toBe('db8065785d3d04fd')
    expect(hashCanonicalString(',5.6')).toBe('00c1490a7f8bd4dc')
    expect(hashCanonicalString('')).toBe('00000000514e28b7')
    expect(
      hashCanonicalString('123456789012.3000000,,,9007199254740991.42'),
    ).toBe('2482f3f1665fe71d')
  })

  it('lists the ID of each cell in vector index order', () => {
    const model = Model.create(gridSchema, 1234567)
    model.api
      .arr(['rows'])
      .push(s.obj({ data: s.vec(s.con('a'), s.con('b'), s.con('c')) }))
    const dataNode = getRowDataNode(getRowNodes(model)[0])!
    const expected = [0, 1, 2]
      .map(i => `${dataNode.val(i)!.sid}.${dataNode.val(i)!.time}`)
      .join(',')

    expect(expected.startsWith('1234567.')).toBe(true)
    expect(canonicalRowDataString(dataNode)).toBe(expected)
    expect(computeRowDataHash(dataNode)).toBe(hashCanonicalString(expected))
  })

  it('leaves an empty entry for an index without a cell', () => {
    const model = Model.create(gridSchema, 1234567)
    model.api.arr(['rows']).push(s.obj({ data: s.vec() }))
    model.api.vec(['rows', '0', 'data']).set([[1, s.con('b')]])
    const dataNode = getRowDataNode(getRowNodes(model)[0])!

    expect(canonicalRowDataString(dataNode)).toBe(
      `,${dataNode.val(1)!.sid}.${dataNode.val(1)!.time}`,
    )
  })

  it('changes when a cell is replaced', () => {
    const model = Model.create(gridSchema, 1234567)
    model.api.arr(['rows']).push(s.obj({ data: s.vec(s.con('a')) }))
    const before = computeRowDataHash(getRowDataNode(getRowNodes(model)[0]))
    model.api.vec(['rows', '0', 'data']).set([[0, s.con('a')]])

    expect(computeRowDataHash(getRowDataNode(getRowNodes(model)[0]))).not.toBe(
      before,
    )
  })

  it('hashes a missing data vector as an empty one', () => {
    expect(computeRowDataHash(undefined)).toBe('00000000514e28b7')
  })
})
