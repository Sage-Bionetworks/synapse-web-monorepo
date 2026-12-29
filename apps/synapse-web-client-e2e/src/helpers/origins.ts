/**
 * Where the webServer serves synapse-web-client, which it starts with this origin as its portal endpoint. Not
 * GWT's 8888, the default port of tinyproxy, which development machines and sandboxes run as their HTTP proxy.
 */
export const APP_ORIGIN = 'http://127.0.0.1:8889'

/**
 * Where the webServer serves SageAccountWeb (OneSage). synapse-react-client sends sign-in on `127.0.0.1` to this
 * port (`getOneSageBaseUrl`).
 */
export const ONE_SAGE_ORIGIN = 'http://127.0.0.1:3000'

/**
 * The repository the app and the helpers call: the backend dev stack. It is the only stack with the admin API that
 * creates test users, and OneSage is built for it (`--mode=development`).
 */
export const DEV_REPO_ENDPOINT = 'https://repo-dev.dev.sagebase.org'
