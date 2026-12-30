/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Synapse repository services of the stack the build is for */
  readonly VITE_SYNAPSE_REPO_ENDPOINT: string
  /** The Synapse web client of the stack the build is for */
  readonly VITE_SYNAPSE_PORTAL_ENDPOINT: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
