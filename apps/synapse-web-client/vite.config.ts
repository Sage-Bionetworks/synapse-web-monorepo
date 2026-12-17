import { reactRouter } from '@react-router/dev/vite'
import srcPackageJson from 'synapse-react-client/package.json' with { type: 'json' }
import { mergeConfig, type Plugin } from 'vite'
import { compression } from 'vite-plugin-compression2'
import {
  baseConfig,
  clientOnly,
  nodePolyfillsPlugin,
  reactPlugins,
  vitestConfig,
} from 'vite-config'
import packageJson from './package.json' with { type: 'json' }

// Tests render route modules directly with the plain React plugins; the React Router plugin builds the app
const isTest = process.env.VITEST === 'true'

// The minimum size the server's compression() compresses; smaller files gain too little to be worth a copy
const PRECOMPRESSION_THRESHOLD_BYTES = 1024

export default mergeConfig(
  baseConfig,
  mergeConfig(vitestConfig, {
    server: { port: 3002 },
    plugins: isTest
      ? reactPlugins()
      : [
          // The server runs in Node.js, so only the browser build gets the Node.js polyfills
          clientOnly(nodePolyfillsPlugin() as Plugin),
          reactRouter(),
          ...reactPlugins({ skipReactPlugin: true }),
          // `.br` and `.gz` next to each browser asset, which the server sends rather than compressing the same
          // content-hashed file on every request
          {
            ...compression({
              algorithms: ['brotliCompress', 'gzip'],
              threshold: PRECOMPRESSION_THRESHOLD_BYTES,
            }),
            // Replaces the plugin's own `apply: 'build'`, so it names the build too. React Router builds the server
            // in a build of its own, which the server reads from disk.
            apply: (_config, { command, isSsrBuild }) =>
              command === 'build' && !isSsrBuild,
          },
        ],
    // Versions shown in the footer
    define: {
      __SYNAPSE_WEB_CLIENT_VERSION__: JSON.stringify(packageJson.version),
      __SRC_VERSION__: JSON.stringify(srcPackageJson.version),
    },
    ssr: {
      noExternal: [
        /^@mui\//,
        /^@emotion\//,
        'use-deep-compare-effect',
        // entry.server builds the Content Security Policy from it at runtime; it is a build-time package otherwise
        'vite-config',
      ],
      optimizeDeps: {
        include: ['@emotion/*', '@mui/*'],
      },
    },
    test: {
      setupFiles: ['src/vitest.setup.ts'],
      // Tests pick the Synapse stack by host; an override exported in the shell would answer for every host
      env: { SYNAPSE_REPO_ENDPOINT: '', SYNAPSE_PORTAL_ENDPOINT: '' },
    },
  }),
)
