import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { USER_PROFILE } from '@/utils/APIConstants'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { serializeContentSecurityPolicy } from 'vite-config/contentSecurityPolicy'
import { getSynapseWebClientContentSecurityPolicy } from 'vite-config/synapseWebClientContentSecurityPolicy'
import MarkdownIFrame, {
  getIFrameWidgetFrame,
  IFRAME_WIDGET_ALLOWED_HOST_SUFFIXES,
  IFRAME_WIDGET_ALLOWED_URL_BASES,
  IFRAME_WIDGET_DEFAULT_HEIGHT_PX,
  IFRAME_WIDGET_TITLE,
  MarkdownIFrameProps,
} from './MarkdownIFrame'

const SIGNED_OUT: Partial<SynapseContextType> = {
  accessToken: undefined,
  isAuthenticated: false,
}

const ALLOWED_SITE = 'https://sagebio.shinyapps.io/app/'
const DENIED_SITE = 'https://dce.seattlebiosoftware.com/'

function renderWidget(
  props: MarkdownIFrameProps,
  synapseContext?: Partial<SynapseContextType>,
) {
  return render(<MarkdownIFrame {...props} />, {
    wrapper: createWrapper(synapseContext),
  })
}

describe('getIFrameWidgetFrame', () => {
  it.each([
    'https://adknowledgeportal.synapse.org/Explore',
    'https://shiny.sagebase.org/app/',
    ...IFRAME_WIDGET_ALLOWED_URL_BASES.map(base => `${base}page`),
  ])('frames %s', site => {
    expect(getIFrameWidgetFrame({ site })?.src).toBe(site)
  })

  it('allows a site whatever the case of its URL', () => {
    expect(
      getIFrameWidgetFrame({ site: 'HTTPS://Sagebio.Shinyapps.io/app/' }),
    ).not.toBeNull()
  })

  it.each([
    // Plain HTTP is blocked as mixed content
    'http://adknowledgeportal.synapse.org/',
    'http://spark.rstudio.com/app/',
    'https://synapse.org.example.com/',
    'https://example.com/?https://airtable.com/',
    'https://docs.google.com/document/d/1/',
    // The browser resolves `..`, so this loads https://docs.google.com/forms/d/x
    'https://docs.google.com/a/sagebase.org/forms/../../../forms/d/x',
    DENIED_SITE,
    'not a URL',
    '',
  ])('refuses %s', site => {
    expect(getIFrameWidgetFrame({ site })).toBeNull()
  })

  it.each([
    { height: undefined, expected: IFRAME_WIDGET_DEFAULT_HEIGHT_PX },
    { height: '650', expected: 650 },
    { height: '650px', expected: IFRAME_WIDGET_DEFAULT_HEIGHT_PX },
    { height: 'tall', expected: IFRAME_WIDGET_DEFAULT_HEIGHT_PX },
  ])('is $expected pixels tall for height $height', ({ height, expected }) => {
    expect(
      getIFrameWidgetFrame({ site: 'https://www.synapse.org/', height })
        ?.heightPx,
    ).toBe(expected)
  })

  it.each([
    {
      site: ALLOWED_SITE,
      expected: `${ALLOWED_SITE}?principalId=${MOCK_USER_ID}`,
    },
    {
      site: `${ALLOWED_SITE}?tab=1`,
      expected: `${ALLOWED_SITE}?tab=1&principalId=${MOCK_USER_ID}`,
    },
  ])('adds the principal ID to $site', ({ site, expected }) => {
    expect(getIFrameWidgetFrame({ site }, String(MOCK_USER_ID))?.src).toBe(
      expected,
    )
  })
})

describe('MarkdownIFrame', () => {
  it('shows an allowed site in a full-width, borderless frame', () => {
    renderWidget({ site: ALLOWED_SITE, height: '650' })
    const frame = screen.getByTitle(IFRAME_WIDGET_TITLE)
    expect(frame).toHaveAttribute('src', ALLOWED_SITE)
    expect(frame).toHaveAttribute('height', '650')
    expect(frame).toHaveAttribute('width', '100%')
    expect(frame).toHaveStyle({ borderStyle: 'none' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('warns that any other site is not allowed', () => {
    renderWidget({ site: DENIED_SITE })
    expect(screen.getByRole('alert')).toHaveTextContent(
      `${DENIED_SITE} is not a valid Site URL. Please contact us at synapseInfo@sagebase.org if you would like your Server added to the list of URLs that are allowed.`,
    )
    expect(screen.queryByTitle(IFRAME_WIDGET_TITLE)).not.toBeInTheDocument()
  })

  it('tells the site who is signed in when asked to', async () => {
    renderWidget({ site: ALLOWED_SITE, includePrincipalId: 'TRUE' })
    expect(await screen.findByTitle(IFRAME_WIDGET_TITLE)).toHaveAttribute(
      'src',
      `${ALLOWED_SITE}?principalId=${MOCK_USER_ID}`,
    )
  })

  it('shows the site without a principal ID to a signed-out visitor', () => {
    renderWidget({ site: ALLOWED_SITE, includePrincipalId: 'true' }, SIGNED_OUT)
    expect(screen.getByTitle(IFRAME_WIDGET_TITLE)).toHaveAttribute(
      'src',
      ALLOWED_SITE,
    )
  })

  it('shows the site without a principal ID unless asked to send it', () => {
    renderWidget({ site: ALLOWED_SITE, includePrincipalId: 'false' })
    expect(screen.getByTitle(IFRAME_WIDGET_TITLE)).toHaveAttribute(
      'src',
      ALLOWED_SITE,
    )
  })

  it('shows an error, not the site, when who is signed in cannot be loaded', async () => {
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${USER_PROFILE}`,
        () =>
          HttpResponse.json({ reason: 'Profile unavailable' }, { status: 403 }),
      ),
    )
    renderWidget({ site: ALLOWED_SITE, includePrincipalId: 'true' })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Profile unavailable',
    )
    expect(screen.queryByTitle(IFRAME_WIDGET_TITLE)).not.toBeInTheDocument()
  })

  it("is allowed by the web client's Content Security Policy to frame every allowed site", () => {
    const { allowedSources } = getSynapseWebClientContentSecurityPolicy({
      VITE_SYNAPSE_REPO_ENDPOINT: 'https://repo-prod.prod.sagebase.org',
      VITE_SYNAPSE_PORTAL_ENDPOINT: 'https://www.synapse.org',
    })
    const frameSrc = serializeContentSecurityPolicy(allowedSources)
      .split('; ')
      .find(directive => directive.startsWith('frame-src '))!
      .split(' ')
      .slice(1)
    for (const suffix of IFRAME_WIDGET_ALLOWED_HOST_SUFFIXES) {
      expect(frameSrc).toContain(`https://*${suffix}`)
    }
    for (const base of IFRAME_WIDGET_ALLOWED_URL_BASES) {
      expect(
        frameSrc.some(
          source => source === new URL(base).origin || base.startsWith(source),
        ),
      ).toBe(true)
    }
  })
})
