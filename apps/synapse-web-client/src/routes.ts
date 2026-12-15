import type { RouteConfig } from '@react-router/dev/routes'
import { layout, route } from '@react-router/dev/routes'

export default [
  layout('layouts/AppShell.tsx', [route('*', 'pages/NotFoundPage.tsx')]),
] satisfies RouteConfig
