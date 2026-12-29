import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { USER_PROFILE } from '@/utils/APIConstants'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import MarkdownButton, {
  BUTTON_LINK_USER_ID_PARAM,
  ButtonLinkWidgetParams,
  getButtonLinkHref,
  isLinkToOtherSite,
} from './MarkdownButton'
import styles from './MarkdownButton.module.scss'

const TEXT = 'Join the challenge'
const OTHER_SITE = 'https://www.example.org/form'

function renderMarkdownButton(
  params: Omit<ButtonLinkWidgetParams, 'text'>,
  synapseContext?: Partial<SynapseContextType>,
) {
  const { wrapperFn, queryClient } = createWrapperAndQueryClient(synapseContext)
  render(<MarkdownButton text={TEXT} {...params} />, { wrapper: wrapperFn })
  return { queryClient }
}

/** Renders a button that links at once, and returns its link */
function renderButton(
  params: Omit<ButtonLinkWidgetParams, 'text'>,
  synapseContext?: Partial<SynapseContextType>,
) {
  renderMarkdownButton(params, synapseContext)
  return screen.getByRole('link', { name: TEXT })
}

describe('getButtonLinkHref', () => {
  it.each([
    ['#!Synapse:syn123', '/Synapse:syn123'],
    [
      '#!Synapse:syn123/tables/query/eyJzcWwiOiIifQ==',
      '/Synapse:syn123/tables/#query/eyJzcWwiOiIifQ==',
    ],
    ['#!//www.example.org', '/www.example.org'],
    ['#!\t//www.example.org', '/www.example.org'],
    [OTHER_SITE, OTHER_SITE],
  ])('links %s to %s', (url, href) => {
    expect(getButtonLinkHref(url)).toBe(href)
  })

  it.each([
    [OTHER_SITE, `${OTHER_SITE}?${BUTTON_LINK_USER_ID_PARAM}=1`],
    [`${OTHER_SITE}?a=1`, `${OTHER_SITE}?a=1&${BUTTON_LINK_USER_ID_PARAM}=1`],
    [
      `${OTHER_SITE}#apply`,
      `${OTHER_SITE}?${BUTTON_LINK_USER_ID_PARAM}=1#apply`,
    ],
    [
      `${OTHER_SITE}?a=1#apply?b=2`,
      `${OTHER_SITE}?a=1&${BUTTON_LINK_USER_ID_PARAM}=1#apply?b=2`,
    ],
  ])('adds the principal ID to the query of %s', (url, href) => {
    expect(getButtonLinkHref(url, '1')).toBe(href)
  })
})

describe('isLinkToOtherSite', () => {
  const PORTAL = getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)

  it.each([
    [`${PORTAL}Team:123`, false],
    [OTHER_SITE, true],
  ])(
    'compares %s to the portal endpoint while rendering on the server, with no page',
    (href, expected) => {
      // A server has no page origin; the portal endpoint is still found from the host name
      vi.stubGlobal('location', { hostname: location.hostname })
      onTestFinished(() => {
        vi.unstubAllGlobals()
      })
      expect(isLinkToOtherSite(href)).toBe(expected)
    },
  )

  it('takes a URL that cannot be parsed to be another site', () => {
    expect(isLinkToOtherSite('http://[', 'https://www.synapse.org')).toBe(true)
  })
})

describe('MarkdownButton', () => {
  it.each([
    ['Left', styles.alignLeft],
    [' right ', styles.alignRight],
  ])('floats the button for align=%s', (align, className) => {
    expect(renderButton({ url: '/Help', align })).toHaveClass(
      className,
      styles.spaced,
    )
  })

  it('centers the button for align=Center', () => {
    const link = renderButton({ url: '/Help', align: 'Center' })
    expect(link.parentElement).toHaveClass(styles.centered)
    for (const className of [
      styles.spaced,
      styles.alignLeft,
      styles.alignRight,
    ]) {
      expect(link).not.toHaveClass(className)
    }
  })

  it('sets the width the widget names', () => {
    expect(renderButton({ url: '/Help', width: '250px' })).toHaveStyle({
      width: '250px',
    })
  })

  it('drops a width that is not a CSS width rather than adding its text as styles', () => {
    const link = renderButton({
      url: '/Help',
      width: '1px}*{display:none}',
    })
    const stylesheets = [...document.querySelectorAll('style')]
      .map(style => style.textContent)
      .join('\n')
    expect(stylesheets).not.toContain('display:none')
    expect(link.style.display).toBe('')
    expect(link.style.width).toBe('')
  })

  it('highlights the button whatever the case of highlight', () => {
    expect(renderButton({ url: '/Help', highlight: 'TRUE' })).toHaveClass(
      'MuiButton-colorSecondary',
    )
  })

  it('opens a link to another site in a new window by default', () => {
    expect(renderButton({ url: OTHER_SITE })).toHaveAttribute(
      'target',
      '_blank',
    )
  })

  it("opens a link to the page's own site in the same window by default", () => {
    const url = `${location.origin}/Synapse:syn123`
    const link = renderButton({ url })
    expect(link).toHaveAttribute('href', url)
    expect(link).not.toHaveAttribute('target')
  })

  it("opens a link to Synapse in a new window by default from a page on another site, such as a portal's", () => {
    const synapseUrl = 'https://www.synapse.org/Synapse:syn123'
    expect(location.origin).not.toBe(new URL(synapseUrl).origin)
    expect(renderButton({ url: synapseUrl })).toHaveAttribute(
      'target',
      '_blank',
    )
  })

  it.each([
    ['false', OTHER_SITE, null],
    ['TRUE', '/Help', '_blank'],
  ])(
    'opens the link in a new window only when openNewWindow=%s says to',
    (openNewWindow, url, target) => {
      const link = renderButton({ url, openNewWindow })
      if (target) {
        expect(link).toHaveAttribute('target', target)
      } else {
        expect(link).not.toHaveAttribute('target')
      }
    },
  )

  it('links a legacy #! place to its path', () => {
    expect(renderButton({ url: '#!Synapse:syn123' })).toHaveAttribute(
      'href',
      '/Synapse:syn123',
    )
  })

  describe('in a router', () => {
    function renderRoutedButton(url: string) {
      render(
        <MemoryRouter>
          <MarkdownButton text={TEXT} url={url} />
        </MemoryRouter>,
        { wrapper: createWrapper() },
      )
      return screen.getByRole('link', { name: TEXT })
    }

    it('links a legacy #! place to its path in the app', () => {
      expect(renderRoutedButton('#!Synapse:syn123')).toHaveAttribute(
        'href',
        '/Synapse:syn123',
      )
    })

    it("keeps an absolute link to the page's own site absolute", () => {
      const url = `${location.origin}/Synapse:syn123`
      const link = renderRoutedButton(url)
      expect(link).toHaveAttribute('href', url)
      expect(link).not.toHaveAttribute('target')
    })
  })

  it('holds the link until it knows who is signed in, then names them to the linked page', async () => {
    renderMarkdownButton({
      url: `${OTHER_SITE}?a=1`,
      includePrincipalId: 'true',
    })
    const heldButton = screen.getByRole('button', { name: TEXT })
    expect(heldButton).toHaveAttribute('aria-disabled', 'true')
    expect(heldButton).not.toHaveAttribute('href')

    expect(await screen.findByRole('link', { name: TEXT })).toHaveAttribute(
      'href',
      `${OTHER_SITE}?a=1&${BUTTON_LINK_USER_ID_PARAM}=${MOCK_USER_ID}`,
    )
  })

  it("isn't followed without the principal ID when the signed-in user's profile can't be read", async () => {
    server.use(
      http.get(
        `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}${USER_PROFILE}`,
        () => HttpResponse.json({ reason: 'Server error' }, { status: 500 }),
      ),
    )
    const { queryClient } = renderMarkdownButton({
      url: OTHER_SITE,
      includePrincipalId: 'true',
    })
    await waitFor(() =>
      expect(
        queryClient.getQueryState(
          MOCK_CONTEXT_VALUE.keyFactory.getCurrentUserProfileQueryKey(),
        )?.status,
      ).toBe('error'),
    )
    expect(screen.getByRole('button', { name: TEXT })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('does not name a signed-out visitor to the linked page', async () => {
    // A signed-out visitor still holds the anonymous user's access token
    const { queryClient } = renderMarkdownButton(
      { url: OTHER_SITE, includePrincipalId: 'true' },
      { isAuthenticated: false },
    )
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(screen.getByRole('link', { name: TEXT })).toHaveAttribute(
      'href',
      OTHER_SITE,
    )
  })
})
