/**
 * Content Security Policy for synapse-web-client, the React Synapse web client: the documented list of origins that may
 * supply script, frames, and other content to it (NIST SP 800-53 SC-18, SWC-8037). It is sent as a response header
 * (`contentSecurityPolicyHeader.ts`).
 *
 * One server serves every Synapse stack and picks the stack of each request from its host, so the policy is built per
 * stack from that stack's endpoints. While pages move from the GWT web client, the GWT
 * client's `ContentSecurityPolicy.ALLOWED_SOURCES` is the reference for the sources a ported page needs.
 */
import {
  type AllowedSource,
  type ContentSecurityPolicyConfig,
  APP_BUILD_SOURCE,
  DOI_CITATION_SOURCE,
  EXTERNAL_STORAGE_SOURCES,
  GOOGLE_ADS,
  GOOGLE_ANALYTICS_SOURCES,
  GOOGLE_MAPS_SOURCE,
  GOVERNANCE_DOCUMENTS_SOURCE,
  HTML_PREVIEW_HEIGHT_REPORTER_SOURCE,
  SAGE,
  SHORT_LINKS_SOURCE,
  STYLE_AND_FONT_SOURCES,
  getCspReportUrl,
  getNbConvertSource,
  getSynapseSources,
  type SynapseEndpoints,
  WIKI_MARKDOWN_SOURCES,
} from './contentSecurityPolicy.js'

const CONTENTSQUARE = 'Contentsquare (Hotjar)'
const SHINYAPPS = 'Posit (shinyapps.io)'

const SYNAPSE_WEB_CLIENT_SOURCES: AllowedSource[] = [
  APP_BUILD_SOURCE,
  HTML_PREVIEW_HEIGHT_REPORTER_SOURCE,
  {
    source: 'data:',
    directives: ['img-src'],
    purpose: 'Images inlined by the build',
    owner: SAGE,
  },
  {
    source: 'blob:',
    directives: ['img-src', 'frame-src'],
    purpose:
      'Synapse files fetched into object URLs: avatars, image previews, and PDF previews',
    owner: SAGE,
  },
  {
    // A path-scoped source: images from this one bucket, not from any S3 bucket
    source: 'https://s3.amazonaws.com/static.synapse.org/',
    directives: ['img-src'],
    purpose: 'Illustrations and spinners in the static.synapse.org bucket',
    owner: 'Amazon Web Services (Sage-owned bucket)',
  },
  ...STYLE_AND_FONT_SOURCES,
  GOVERNANCE_DOCUMENTS_SOURCE,
  {
    // The API Gateway ID changes with each Synapse stack release, so no narrower host is stable
    source: 'wss://*.execute-api.us-east-1.amazonaws.com',
    directives: ['connect-src'],
    purpose:
      'Synapse Grid websocket, at the presigned URL the repository gives',
    owner: 'Amazon Web Services (Sage-owned API Gateway)',
  },
  {
    // Each stack keeps its files in its own bucket, so the S3 host is allowed rather than one bucket's path
    source: 'https://s3.amazonaws.com',
    directives: ['connect-src'],
    purpose:
      "Path-style presigned URLs for Synapse-managed S3 buckets, e.g. the Grid's CSV export",
    owner: 'Amazon Web Services (Sage-owned buckets)',
  },
  {
    // The origin of synapse-react-client's NRGR_SYNAPSE_GLUE_ENDPOINT; synapse-web-client's tests check that they match
    source: 'https://3vka2lc467.execute-api.us-east-1.amazonaws.com',
    directives: ['connect-src'],
    purpose:
      'NRGR Synapse glue service: the Data Access Token page submits data access approval tokens to it',
    owner: 'Amazon Web Services (Sage-owned API Gateway)',
  },
  {
    source: 'https://www.ebi.ac.uk',
    directives: ['connect-src'],
    purpose:
      "Europe PMC REST API: the titles and journals of the publications that mention an entity, in the entity page's sidebar (useGetMentions)",
    owner: 'EMBL-EBI (Europe PMC)',
  },
  {
    source: 'https://api.datacite.org',
    directives: ['connect-src'],
    purpose:
      "DataCite GraphQL API: the works that cite an entity's DOI, in the entity page's sidebar (useDataCiteUsage)",
    owner: 'DataCite',
  },
  DOI_CITATION_SOURCE,
  SHORT_LINKS_SOURCE,
  ...EXTERNAL_STORAGE_SOURCES,
  ...GOOGLE_ANALYTICS_SOURCES,
  // The Tag Manager container loads these tags only on synapse.org
  {
    source: 'https://www.google.com',
    directives: ['script-src'],
    purpose: 'Google Ads tags loaded by the Tag Manager container',
    owner: GOOGLE_ADS,
  },
  {
    source: 'https://www.googleadservices.com',
    directives: ['script-src'],
    purpose:
      'Google Ads conversion tags loaded by the Tag Manager container (SWC-7749)',
    owner: GOOGLE_ADS,
  },
  {
    source: 'https://t.contentsquare.net',
    directives: ['script-src'],
    purpose:
      'Contentsquare tag loader and runtime for the Hotjar NPS survey, loaded by the Tag Manager container (SWC-7749)',
    owner: CONTENTSQUARE,
  },
  {
    source: 'https://script.hj.contentsquare.net',
    directives: ['script-src', 'font-src'],
    purpose: 'Hotjar NPS survey widget script and fonts (SWC-7749)',
    owner: CONTENTSQUARE,
  },
  // A team page's member map and the user map at the `Map:` place
  GOOGLE_MAPS_SOURCE,
  ...WIKI_MARKDOWN_SOURCES,
  // Frames: the External Website (`iframe`) widget's allowed sites, IFRAME_WIDGET_ALLOWED_HOST_SUFFIXES and
  // IFRAME_WIDGET_ALLOWED_URL_BASES in synapse-react-client's MarkdownIFrame
  {
    source: 'https://*.synapse.org',
    directives: ['frame-src'],
    purpose: 'External Website widget: any Synapse site',
    owner: SAGE,
  },
  {
    source: 'https://*.sagebase.org',
    directives: ['frame-src'],
    purpose: 'External Website widget: any Sage site',
    owner: SAGE,
  },
  {
    source: 'https://s3.amazonaws.com/static.synapse.org/',
    directives: ['frame-src'],
    purpose:
      'External Website widget: the static.synapse.org bucket (this path only)',
    owner: 'Amazon Web Services (Sage-owned bucket)',
  },
  {
    source: 'https://docs.google.com',
    directives: ['frame-src'],
    purpose: 'External Website widget: Google Forms',
    owner: 'Google',
  },
  {
    source: 'https://calendar.google.com',
    directives: ['frame-src'],
    purpose: 'External Website widget: Google Calendar',
    owner: 'Google',
  },
  {
    source: 'https://sage-bionetworks.shinyapps.io',
    directives: ['frame-src'],
    purpose: 'External Website widget: Sage Shiny apps',
    owner: SHINYAPPS,
  },
  {
    source: 'https://sagebio.shinyapps.io',
    directives: ['frame-src'],
    purpose: 'External Website widget: Sage Shiny apps',
    owner: SHINYAPPS,
  },
  {
    source: 'https://olssol.shinyapps.io',
    directives: ['frame-src'],
    purpose: 'External Website widget: rwebgenie Shiny app',
    owner: SHINYAPPS,
  },
  {
    source: 'https://publish.smartsheet.com',
    directives: ['frame-src'],
    purpose: 'External Website widget: published Smartsheets',
    owner: 'Smartsheet',
  },
  {
    source: 'https://airtable.com',
    directives: ['frame-src'],
    purpose: 'External Website widget: Airtable embeds (SWC-7772)',
    owner: 'Airtable',
  },
]

/**
 * The web client's policy for a request to the Synapse stack at `endpoints`. Violations are reported to that stack's
 * web client.
 */
export function getSynapseWebClientContentSecurityPolicy(
  endpoints: SynapseEndpoints,
): ContentSecurityPolicyConfig {
  return {
    allowedSources: [
      ...SYNAPSE_WEB_CLIENT_SOURCES,
      ...getSynapseSources(endpoints),
      getNbConvertSource(endpoints.repo),
    ],
    reportUrl: getCspReportUrl(endpoints),
  }
}
