import path from 'node:path'
import type { Config } from '@react-router/dev/config'
import { addContentSecurityPolicyToHtmlFiles } from 'vite-config/contentSecurityPolicyHtml'
import { getPortalContentSecurityPolicy } from 'vite-config/portalContentSecurityPolicy'
import { fetchResourceIds } from '../sitemap/queryTableForSitemap'
import type { SitemapConfig } from '../sitemap/types'
import {
  preloadDetailPageMetadata,
  type DetailPageMetadataConfig,
} from '../utils/fetchDetailPageMetadata'

export type CreateReactRouterConfigOptions = {
  /** Sitemap config listing all detail page types and their primary keys. */
  sitemapConfig: SitemapConfig
  /**
   * Detail page metadata configs whose caches should be preloaded during
   * production prerender (so individual loaders hit cache instead of making
   * redundant Synapse calls).
   */
  metadataConfigs: DetailPageMetadataConfig[]
  /**
   * Optional additional preload calls run alongside metadata preloading
   * during production prerender. Use for portal-specific caches (e.g. NF's
   * `preloadAllCroissantMetadata`).
   */
  additionalPreloads?: (() => Promise<unknown>)[]
  /** App directory. Defaults to `'src'`. */
  appDirectory?: string
  /** Number of concurrent prerender requests. Defaults to 4. */
  concurrency?: number
}

/**
 * If future IDs include other path-breaking reserved characters, extend this function and add coverage.
 */
function encodePathSegment(id: string): string {
  return id.replaceAll('/', '%2F')
}

function hasRouteParam(routePath: string): boolean {
  return routePath
    .split('/')
    .some(segment => segment.startsWith(':') || segment === '*')
}

/**
 * Builds a React Router framework-mode `Config` for an SSG portal.
 *
 * Encapsulates the portal-agnostic prerender pipeline: enumerate detail-page
 * record IDs, hydrate metadata caches in production, and exclude legacy
 * `/DetailsPage` paths (their prerendered directory output causes S3 to drop
 * the redirect query string). After prerendering, every HTML file gets the
 * portal Content Security Policy with hashes of that page's inline scripts.
 */
export function createReactRouterConfig(
  options: CreateReactRouterConfigOptions,
): Config {
  const {
    sitemapConfig,
    metadataConfigs,
    additionalPreloads = [],
    appDirectory = 'src',
    concurrency = 16,
  } = options

  // React Router calls `prerender.paths` more than once per build (server entry generation and ssr:false
  // validation); resolve the Synapse-backed routes once and reuse them.
  let dynamicRoutesPromise: Promise<string[]> | undefined

  async function resolveDynamicRoutes(): Promise<string[]> {
    const isProduction = process.env.NODE_ENV === 'production'

    // Enumerate record IDs for each detail page type. We fetch only 1 ID
    // when:
    //   - in dev mode (keeps startup fast), or
    //   - the detail page is marked `prerender: false` (high-cardinality
    //     page that we don't want statically generated at scale).
    // Either way React Router's ssr:false validator is satisfied because
    // at least one path matches each loader-exporting route — the
    // remaining paths fall through to the SPA fallback at runtime.
    const routesByDetailPage = Promise.all(
      sitemapConfig.detailPages.map(async detailPage => {
        const limit =
          !isProduction || detailPage.prerender === false ? 1 : undefined
        const result = await fetchResourceIds(detailPage, limit)
        if (!result.success) {
          console.warn(
            `[prerender] Skipping ${detailPage.path}: ${result.error}`,
          )
          return []
        }
        return result.ids.map(
          id => `/${detailPage.path}/${encodePathSegment(id)}`,
        )
      }),
    )

    // Hydrate caches so individual loader() calls during prerender are
    // instant cache hits. Only needed for production builds where all routes
    // are pre-rendered.
    const preloads = isProduction
      ? Promise.all([
          ...metadataConfigs.map(mc => preloadDetailPageMetadata(mc)),
          ...additionalPreloads.map(p => p()),
        ])
      : Promise.resolve()

    const [dynamicRoutes] = await Promise.all([routesByDetailPage, preloads])
    return dynamicRoutes.flat()
  }

  return {
    appDirectory,
    ssr: false,
    prerender: {
      paths: async ({ getStaticPaths }) => {
        dynamicRoutesPromise ??= resolveDynamicRoutes()
        const dynamicRoutes = await dynamicRoutesPromise

        // Exclude legacy /DetailsPage redirect routes (and any sub-paths like
        // /DetailsPage/Details) from prerendering.
        // Prerendering them creates S3 directory structures (DetailsPage/index.html)
        // that cause S3 to 302-redirect `/DetailsPage?id=X` → `/DetailsPage/`
        // while dropping the query string, breaking the client-side redirect.
        // CloudFront serves __spa-fallback.html for these 404s, so React Router
        // handles them client-side with the full URL (including query) intact.
        //
        // Also exclude static children of dynamic routes, which React Router lists
        // with the parent's param left in (e.g. /Explore/Studies/:studyId/Details).
        // Prerendering them writes a page for a record named `:studyId` and makes
        // an uncached Synapse query for it on every build.
        const staticPaths = getStaticPaths().filter(
          p => !p.includes('/DetailsPage') && !hasRouteParam(p),
        )

        return [...staticPaths, ...dynamicRoutes]
      },
      concurrency,
    },
    // Runs after prerendering, so it sees every page React Router wrote, including __spa-fallback.html
    buildEnd: async ({ reactRouterConfig, viteConfig }) => {
      await addContentSecurityPolicyToHtmlFiles(
        path.join(reactRouterConfig.buildDirectory, 'client'),
        getPortalContentSecurityPolicy(
          viteConfig.env.VITE_PORTAL_KEY as string | undefined,
        ),
      )
    },
  } satisfies Config
}
