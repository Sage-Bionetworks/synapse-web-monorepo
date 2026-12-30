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

/**
 * Builds a React Router framework-mode `Config` for an SSG portal.
 *
 * Encapsulates the portal-agnostic prerender pipeline: enumerate detail-page
 * record IDs, hydrate metadata caches in production, and skip redirect routes
 * that need their query string (`/DetailsPage` and `/doi`). After prerendering,
 * every HTML file gets the portal Content Security Policy with hashes of that
 * page's inline scripts.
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
    const dynamicRoutes: string[] = []

    // Enumerate record IDs for each detail page type. We fetch only 1 ID
    // when:
    //   - in dev mode (keeps startup fast), or
    //   - the detail page is marked `prerender: false` (high-cardinality
    //     page that we don't want statically generated at scale).
    // Either way React Router's ssr:false validator is satisfied because
    // at least one path matches each loader-exporting route — the
    // remaining paths fall through to the SPA fallback at runtime.
    for (const detailPage of sitemapConfig.detailPages) {
      const limit =
        !isProduction || detailPage.prerender === false ? 1 : undefined
      const result = await fetchResourceIds(detailPage, limit)
      if (!result.success) {
        console.warn(`[prerender] Skipping ${detailPage.path}: ${result.error}`)
        continue
      }
      for (const id of result.ids) {
        dynamicRoutes.push(`/${detailPage.path}/${encodePathSegment(id)}`)
      }
    }

    // Hydrate caches so individual loader() calls during prerender are
    // instant cache hits. Only needed for production builds where all routes
    // are pre-rendered.
    if (isProduction) {
      await Promise.all([
        ...metadataConfigs.map(mc => preloadDetailPageMetadata(mc)),
        ...additionalPreloads.map(p => p()),
      ])
    }

    return dynamicRoutes
  }

  return {
    appDirectory,
    ssr: false,
    prerender: {
      paths: async ({ getStaticPaths }) => {
        dynamicRoutesPromise ??= resolveDynamicRoutes()
        const dynamicRoutes = await dynamicRoutesPromise

        // Don't prerender redirect routes that read the query string: legacy
        // `/DetailsPage?id=X` links (and sub-paths like `/DetailsPage/Details`)
        // and portal DOIs (`/doi?objectId=X`).
        // Prerendering `/doi` would write `doi/index.html`, and S3 website
        // hosting would then redirect `/doi?objectId=X` to `/doi/`, dropping
        // the query string. Without that file, CloudFront serves the root
        // `index.html` at the original URL and the client handles the redirect.
        //
        // TODO: Once IT-5424 moves the remaining portals off S3 website hosting,
        // check that prerendered redirect routes keep their query string, then
        // remove this filter.
        const staticPaths = getStaticPaths().filter(
          p => !p.includes('/DetailsPage') && p !== '/doi',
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
