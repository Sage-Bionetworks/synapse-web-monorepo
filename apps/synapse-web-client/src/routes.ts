import type { RouteConfig } from '@react-router/dev/routes'
import { layout, route } from '@react-router/dev/routes'

export default [
  route('Portal/log', 'routes/portal/log.ts'),
  layout('layouts/AppShell.tsx', [route('*', 'pages/PlacePage.tsx')]),
] satisfies RouteConfig
