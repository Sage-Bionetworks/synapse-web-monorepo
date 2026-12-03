import type { VecNode } from 'json-joy/lib/json-crdt'

/**
 * Identifies the version of a row's data that a validation result was computed from. A row's validation result is
 * current when the `dataHash` stored with it equals the hash of the row's current data vector.
 *
 * The server writes the hash (`RowDataHash` in Synapse-Repository-Services), so the format must not change without
 * changing it there too:
 * 1. One entry for each index of the data vector, in index order. An entry is `<sid>.<time>` of the cell's ID in base
 *    10, or empty when the index has no cell.
 * 2. The entries are joined with `,`, and trailing empty entries are dropped.
 * 3. The hash is MurmurHash3 x86_32 of that string's ASCII bytes with seed 0, followed by the same with seed 1, each
 *    as 8 lowercase hex digits of the unsigned value.
 */
export function computeRowDataHash(dataNode: VecNode | undefined): string {
  return hashCanonicalString(canonicalRowDataString(dataNode))
}

export function canonicalRowDataString(dataNode: VecNode | undefined): string {
  const entries: string[] = []
  for (let i = 0; i < (dataNode?.length() ?? 0); i++) {
    const id = dataNode?.val(i)
    entries.push(id ? `${id.sid}.${id.time}` : '')
  }
  while (entries.length > 0 && entries.at(-1) === '') {
    entries.pop()
  }
  return entries.join(',')
}

export function hashCanonicalString(canonical: string): string {
  return murmur3Hex(canonical, 0) + murmur3Hex(canonical, 1)
}

/** MurmurHash3 x86_32 of an ASCII string, as 8 lowercase hex digits. */
export function murmur3Hex(ascii: string, seed: number): string {
  // UTF-8 encodes ASCII as one byte per character.
  const bytes = new TextEncoder().encode(ascii)
  const c1 = 0xcc9e2d51
  const c2 = 0x1b873593
  const blockCount = bytes.length >>> 2
  let h = seed >>> 0

  for (let block = 0; block < blockCount; block++) {
    const i = block * 4
    let k =
      bytes[i] |
      (bytes[i + 1] << 8) |
      (bytes[i + 2] << 16) |
      (bytes[i + 3] << 24)
    k = Math.imul(k, c1)
    k = (k << 15) | (k >>> 17)
    k = Math.imul(k, c2)
    h ^= k
    h = (h << 13) | (h >>> 19)
    h = (Math.imul(h, 5) + 0xe6546b64) | 0
  }

  const tail = blockCount * 4
  const tailLength = bytes.length & 3
  if (tailLength > 0) {
    let k = 0
    if (tailLength === 3) k ^= bytes[tail + 2] << 16
    if (tailLength >= 2) k ^= bytes[tail + 1] << 8
    k ^= bytes[tail]
    k = Math.imul(k, c1)
    k = (k << 15) | (k >>> 17)
    k = Math.imul(k, c2)
    h ^= k
  }

  h ^= bytes.length
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0).toString(16).padStart(8, '0')
}
