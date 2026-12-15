import { createContext, useContext } from 'react'

const NonceContext = createContext<string | undefined>(undefined)

/** Provides the nonce that the response's Content Security Policy allows inline scripts by. */
export const NonceProvider = NonceContext.Provider

/**
 * The nonce for inline scripts in the server-rendered document. Undefined in the browser, where no new inline scripts
 * are written, and in development, where the server sends no policy.
 */
export function useNonce(): string | undefined {
  return useContext(NonceContext)
}
