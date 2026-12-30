import type { RouteConfig } from '@react-router/dev/routes'
import { index, layout, route } from '@react-router/dev/routes'

export default [
  route('Portal/sessioncookie', 'routes/portal/sessioncookie.ts'),
  route('Portal/featureflags', 'routes/portal/featureflags.ts'),
  route('Portal/log', 'routes/portal/log.ts'),
  route('Portal/csp-report', 'routes/portal/csp-report.ts'),
  route(
    'Portal/filehandleassociation',
    'routes/portal/filehandleassociation.ts',
  ),
  route('Portal/filehandle', 'routes/portal/filehandle.ts'),
  route('robots.txt', 'routes/robots.ts'),
  route('healthz', 'routes/healthz.ts'),
  layout('layouts/AppShell.tsx', [
    route('Portal/aliasredirector', 'pages/AliasRedirectorPage.tsx'),
    // The layout alone would match the site root before the splat does, leaving the page empty
    index('pages/PlacePage.tsx', { id: 'pages/PlacePage/root' }),
    route('*', 'pages/PlacePage.tsx'),
  ]),
] satisfies RouteConfig
