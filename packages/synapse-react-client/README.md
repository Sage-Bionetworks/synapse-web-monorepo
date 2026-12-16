[![npm version](https://badge.fury.io/js/synapse-react-client.svg)](https://badge.fury.io/js/synapse-react-client)
[![code style: oxfmt](https://img.shields.io/badge/code_style-oxfmt-blue.svg?style=flat-square)](https://github.com/oxc-project/oxc)

## Synapse React Client

This project helps you integrate your app with the Synapse API backend.

[See the available Components](https://sage-bionetworks.github.io/synapse-web-monorepo/)

[Getting started](https://help.synapse.org/docs/Getting-Started.2055471150.html) with Synapse.

[Synapse.org](https://www.synapse.org/) is a client written for the Synapse platform.

Interested in contributing to this project? See [contributing](./CONTRIBUTING.md).

## Installation

Run the following command:

`npm install synapse-react-client`

## Usage

See [`index.ts`](./src/index.tsx) for a comprehensive list of components that can be used.

To function properly, all components must be wrapped in a [SynapseContextProvider](src/utils/context/SynapseContext.tsx). To make authenticated requests, you must provide the user's access token as a property to the context provider, among other values. You may maintain this in state, or provide it however you like.

The context provider also maintains a shared cache (via `react-query`). It is recommended to place the provider at the highest possible point in your component tree, and to use the same provider across components if possible.

Example:

```tsx
const myToken = "example-token" // this value may also be undefined, if a user is not signed in
const useUtcTime = true
const inExperimentalMode = false

<SynapseContextProvider synapseContext={{ accessToken: myToken, isInExperimentalMode: inExperimentalMode, utcTime: useUtcTime }} >
  <EntityFinder {...entityFinderProps} />
</SynapseContextProvider>

```

## Setting Endpoints

### Configuring endpoint destinations for repo and portal

Specifying the following in the window object will override request endpoints:

```js
window.SRC_OVERRIDE_ENDPOINT_CONFIG = {
  PORTAL: '<endpoint>',
  REPO: '<endpoint>',
}
```

Note - this will apply to all calls being made.

### Running against a local Synapse backend

[synapse-in-a-box](https://github.com/Sage-Bionetworks/synapse-in-a-box) runs a local Synapse on an AWS emulator, so no AWS account is involved:

```bash
./sandbox.sh web off && ./sandbox.sh up      # the backend alone; see its README.md
```

It serves the repo, auth and file services under the context path `/services-repository-develop-SNAPSHOT`, for example `http://localhost:8080/services-repository-develop-SNAPSHOT/repo/v1`, and seeds test users who share one password (its `TEST_ACCOUNTS.md`).
A test user's access token is the `accessToken` that `POST /auth/v1/login2` returns for the user's name and password.
The `local` stack in `getEndpoint` points `REPO` at that context, so no endpoint override is needed.

**Storybook.** In `pnpm start`, choose **Local Instance of Synapse** in the Stack toolbar, or add `&globals=stack:local` to a story's URL, for example `http://localhost:6060/iframe.html?id=<story-id>&viewMode=story&globals=stack:local`.
MSW handlers only answer the mock origin, so every request of the story reaches the local backend.
To sign in, set the cookie `org.sagebionetworks.security.user.login.token` on `localhost:6060` to a user's access token: outside `*.synapse.org` SRC reads the token from this cookie and sends it as a bearer token.
A story that sets `requireLogin` also shows a sign-in form when there is no token.
The task executor screens sit behind the `CURATION_TASK_EXECUTORS` feature flag.
Turn it on with the cookie `SynapseExperimentalFeatures=CURATION_TASK_EXECUTORS` on `localhost:6060`, which SRC reads when the portal's feature flags leave the flag unset.

**The sign-in and consent apps.** Both have a `localhost` mode that points them at the local stack.
With its web UI on (`./sandbox.sh web on`), synapse-in-a-box builds them in that mode from its own checkout of this repository, and serves SageAccountWeb on `http://127.0.0.1:3000` and the consent page (synapse-oauth-signin) on `http://127.0.0.1:3010`.
With its web UI off, run them yourself:

```bash
pnpm --filter SageAccountWeb start --mode localhost                        # http://localhost:3000
pnpm --filter synapse-oauth-signin start --mode localhost --port 3010      # http://localhost:3010
```

SRC sends a user on `localhost` or `127.0.0.1` to the sign-in app on port 3000 (`useOneSageURL`).
In `localhost` mode, SageAccountWeb does not force a test user to enroll in two-factor authentication.

**CORS and uploads.** The backend's CORS filter allows any origin and the `Authorization` header, so a bearer token works from any `localhost` port.
It does not allow credentialed requests, so cookies are never sent to the backend.
Uploads from the browser go straight to the stack's S3, the AWS emulator at `http://localhost.localstack.cloud:4566`, through URLs the backend presigns, and the emulator admits only pages on `localhost` and `127.0.0.1`, on any port.

**Portals.** A portal's dev server has no Content Security Policy (only production builds add one), so `pnpm --filter <portal> start` can run against the local stack.
In the `index.html` of a portal that has one, uncomment the endpoint override snippet, set it to the `local` stack's endpoints, and don't commit the change:

```js
const endpoint = {
  REPO: 'http://localhost:8080/services-repository-develop-SNAPSHOT',
  PORTAL: 'http://localhost:8888/',
}
```

Sign in as for Storybook, with the token cookie set on the portal's origin.

## Theming

We are primarily using [MUI](https://mui.com/material-ui/customization/theming/) for styling and per-app theming. We provide a default theme in [DefaultTheme.ts](./src/theme/DefaultTheme.ts) which can be overridden with your own theme properties.

## SCSS

Synapse React Client also uses [Dart Sass](https://sass-lang.com/dart-sass).
The core css lives in [`src/style`](src/style) and `src/template_style`.

For a list of variables you can override, see [`src/style/abstracts/_variables.scss`](src/style/abstracts/_variables.scss).

Override the variables by importing the SCSS in your project like so:

```scss
@use 'synapse-react-client/dist/style/main.scss' with (
  $primary-action-color: $-my-primary-color,
  $secondary-action-color: $-my-secondary-color // ...any other overrides continue
);
@use 'synapse-react-client/dist/template_style/Index.scss';
```

In this example, make sure that your `node_modules` folder is in your Dart Sass load path.

## Project Contents

###

```
├── ./src
│   ├── ./assets    Assets such as svgs/pngs needed for logos or buttons
│   ├── ./components  Contains all React components
│   ├── ./style   Contains scss stylesheets
│   ├── ./synapse-client   Functions used to call the Synapse REST API
│   ├── ./synapse-queries   react-query hooks used to interact with the Synapse REST API
│   ├── ./template-style   Contains scss stylesheets
│   ├── ./theme   Utilities and exports for MUI theming
│   └── ./utils   Contains utilities
├── ./mocks Mock data used for testing and stories
├── ./test Tests for all components and utilities
└── ./stories Storybook stories for components
```

## Adding a new component and Publishing a new version of SRC

To expose a component from the library you must export it from [index.ts](src/index.ts). Ideally, your component will get its own subfolder within `src/components/`, which will contain an `index.ts` file that exports the public API of the component (typically the component and its props type). In `src/components/index.ts`, you can then export the contents of the new subfolder.

To expose a component for use in synapse.org, you must export it from [SWC.index.ts](src/SWC.index.ts). Note that certain dependencies are not included in this bundle. See the config used to build the bundle, `vite.config.ts`, for more details.

## Available Scripts

Before doing anything else run:

### `pnpm install`

In the project directory, you can run:

### `pnpm start`

Runs Storybook, which allows you to inspect and interact with components.

### `pnpm test`

Launches the test runner in the interactive watch mode.

Links to Resources on Testing:

- Vitest: https://vitest.dev/
- React Testing Library: https://testing-library.com/docs/react-testing-library/intro

### `pnpm build`

Bundles the library for production to the `dist` folder.

### `pnpm build:js`

Bundles the library for production to the `dist` folder using [Vite's library mode](https://vitejs.dev/guide/build#library-mode). This command creates CJS and ESM bundles with all dependencies removed, and also outputs a single TypeScript declaration file.

> Note - this script is run automatically as part of the build command.
