// Import MUI type augmentations from 'synapse-react-client' so we can use custom property values defined for our MUI theme
import 'synapse-react-client/ThemeTypes'

declare global {
  /** This app's package version, defined at build time */
  const __SYNAPSE_WEB_CLIENT_VERSION__: string
  /** The synapse-react-client package version, defined at build time */
  const __SRC_VERSION__: string
}

declare module 'react-router' {
  interface AppLoadContext {
    /** Client IP the Express server resolves from X-Forwarded-For through TRUSTED_PROXY_COUNT trusted proxies */
    clientAddress?: string
  }
}
