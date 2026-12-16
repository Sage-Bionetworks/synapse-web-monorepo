import { SignedTokenInterface } from '@sage-bionetworks/synapse-client'
import { splitPlaceToken } from './PlaceUrl'

const HEX_REGEX = /^(?:[0-9a-f]{2})+$/i
const NUMERIC_ID_REGEX = /^\d+$/

/**
 * The hex-encoded signed token of a `SignedToken:` place, `[<type>/]<hex>`. As in SynapseWebClient, a token with more
 * than one `/` has no signed token.
 */
export function parseSignedTokenPlaceToken(token: string): string | undefined {
  if (!token.includes('/')) {
    return token
  }
  const parts = splitPlaceToken(token, '/')
  return parts.length === 2 ? parts[1] : undefined
}

/**
 * Hex-decodes (as UTF-8) and parses a serialized signed token; throws when the input is not a JSON object. The token's
 * signature is not checked here: only Synapse can check it, so its fields are untrusted until Synapse accepts it.
 */
export function decodeSignedToken<T = SignedTokenInterface>(hex: string): T {
  if (!HEX_REGEX.test(hex)) {
    throw new Error('The signed token is not hex-encoded')
  }
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(hex.substring(i * 2, i * 2 + 2), 16)
  }
  const token: unknown = JSON.parse(new TextDecoder().decode(bytes))
  if (typeof token !== 'object' || token === null || Array.isArray(token)) {
    throw new Error('The signed token is not an object')
  }
  return token as T
}

/** Whether a principal or team ID from an untrusted source, such as a signed token, is a Synapse ID (digits only) */
export function isNumericId(id: unknown): id is string {
  return typeof id === 'string' && NUMERIC_ID_REGEX.test(id)
}
