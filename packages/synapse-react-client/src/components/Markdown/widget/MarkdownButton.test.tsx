import { MOCK_USER_ID } from '@/mocks/user/mock_user_profile'
import '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import MarkdownButton, {
  BUTTON_LINK_USER_ID_PARAM,
  ButtonLinkWidgetParams,
  getButtonLinkHref,
} from './MarkdownButton'

const TEXT = 'Join the challenge'
const OTHER_SITE = 'https://www.example.org/form'

function renderButton(
  params: Omit<ButtonLinkWidgetParams, 'text'>,
  synapseContext?: Partial<SynapseContextType>,
) {
  render(<MarkdownButton text={TEXT} {...params} />, {
    wrapper: createWrapper(synapseContext),
  })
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

describe('MarkdownButton', () => {
  it.each([
    ['Left', { float: 'left' }],
    ['right', { float: 'right', marginLeft: '20px' }],
  ])('floats the button for align=%s', (align, style) => {
    expect(renderButton({ url: '/Help', align })).toHaveStyle(style)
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

  it('opens a link to this site in the same window by default', () => {
    const url = `${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}Synapse:syn123`
    const link = renderButton({ url })
    expect(link).toHaveAttribute('href', url)
    expect(link).not.toHaveAttribute('target')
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

  it('tells the linked page who is signed in when asked to', async () => {
    const link = renderButton({
      url: `${OTHER_SITE}?a=1`,
      includePrincipalId: 'true',
    })
    await waitFor(() =>
      expect(link).toHaveAttribute(
        'href',
        `${OTHER_SITE}?a=1&${BUTTON_LINK_USER_ID_PARAM}=${MOCK_USER_ID}`,
      ),
    )
  })

  it('does not name a signed-out visitor to the linked page', () => {
    expect(
      renderButton(
        { url: OTHER_SITE, includePrincipalId: 'true' },
        { accessToken: undefined, isAuthenticated: false },
      ),
    ).toHaveAttribute('href', OTHER_SITE)
  })
})
