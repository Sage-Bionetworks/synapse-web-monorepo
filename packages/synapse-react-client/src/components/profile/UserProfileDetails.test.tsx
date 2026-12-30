import { accountLevelBadgeConfig } from '@/components/AccountLevelBadge/AccountLevelBadge'
import { server } from '@/mocks/msw/server'
import {
  MOCK_USER_ID_2,
  mockUserBundle2,
  mockUserProfileData2,
} from '@/mocks/user/mock_user_profile'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { NOTIFICATION_EMAIL, USER_ID_BUNDLE } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ONE_SAGE_ACCOUNT_SETTINGS_PATH } from '@/utils/SynapseConstants'
import { ProjectHeaderList, UserBundle } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { CHANGE_PASSWORD_HASH, UserProfileDetails } from './UserProfileDetails'

const userId = MOCK_USER_ID_2.toString()
const repoOrigin = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const NOTIFICATION = 'notify@example.org'
const OTHER_EMAILS = ['first@example.org', 'second@example.org']
const onBundleRequest = vi.fn()

function mockBundle(bundle: Partial<UserBundle>) {
  server.use(
    http.get(`${repoOrigin}${USER_ID_BUNDLE(':id')}`, () => {
      onBundleRequest()
      return HttpResponse.json({ ...mockUserBundle2, ...bundle })
    }),
  )
}

function expectInDocumentOrder(texts: string[]) {
  const elements = texts.map(text => screen.getByText(text))
  for (let i = 1; i < elements.length; i++) {
    expect(
      elements[i - 1].compareDocumentPosition(elements[i]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  }
}

function renderComponent(isOwner: boolean) {
  return render(<UserProfileDetails userId={userId} isOwner={isOwner} />, {
    wrapper: createWrapper(),
  })
}

describe('UserProfileDetails', () => {
  const onNotificationEmailRequest = vi.fn()

  beforeEach(() => {
    onNotificationEmailRequest.mockClear()
    onBundleRequest.mockClear()
    server.use(
      http.get(`${repoOrigin}${NOTIFICATION_EMAIL}`, () => {
        onNotificationEmailRequest()
        return HttpResponse.json({ email: NOTIFICATION })
      }),
      http.get(`${repoOrigin}/repo/v1/projects/user/:id`, () =>
        HttpResponse.json({ results: [] } satisfies ProjectHeaderList),
      ),
    )
  })

  it('shows the labelled profile fields', async () => {
    renderComponent(false)
    await screen.findByText(mockUserProfileData2.firstName)
    const fields: [string, string | undefined][] = [
      ['First Name', mockUserProfileData2.firstName],
      ['Last Name', mockUserProfileData2.lastName],
      ['Current Position', mockUserProfileData2.position],
      ['Current Affiliation', mockUserProfileData2.company],
      ['Bio', mockUserProfileData2.summary],
      ['Username', mockUserProfileData2.userName],
      ['Industry/Discipline', mockUserProfileData2.industry],
      ['City, Country', mockUserProfileData2.location],
    ]
    for (const [label, value] of fields) {
      expect(screen.getByText(label)).toBeInTheDocument()
      expect(screen.getByText(value!)).toBeInTheDocument()
    }
    expect(
      screen.getByRole('link', { name: mockUserProfileData2.url }),
    ).toHaveAttribute('target', '_blank')
    expect(
      screen.getByRole('link', { name: mockUserBundle2.ORCID }),
    ).toHaveAttribute('href', mockUserBundle2.ORCID)
  })

  it('shows no owner commands to other users', async () => {
    renderComponent(false)
    await screen.findByText(mockUserProfileData2.firstName)
    expect(
      screen.queryByRole('link', { name: 'Edit Profile' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Change password' }),
    ).not.toBeInTheDocument()
    expect(onNotificationEmailRequest).not.toHaveBeenCalled()
  })

  it('opens the OneSage account settings from the owner commands', async () => {
    renderComponent(true)
    const editProfile = await screen.findByRole('link', {
      name: 'Edit Profile',
    })
    expect(editProfile).toHaveAttribute('target', '_blank')
    const editUrl = new URL(editProfile.getAttribute('href')!)
    expect(editUrl.pathname).toBe(ONE_SAGE_ACCOUNT_SETTINGS_PATH)

    const changePassword = screen.getByRole('link', {
      name: 'Change password',
    })
    expect(changePassword).toHaveAttribute('target', '_blank')
    const changeUrl = new URL(changePassword.getAttribute('href')!)
    expect(changeUrl.pathname).toBe(ONE_SAGE_ACCOUNT_SETTINGS_PATH)
    expect(changeUrl.hash).toBe(`#${CHANGE_PASSWORD_HASH}`)
  })

  it('lists the owner notification email first and in bold', async () => {
    mockBundle({
      userProfile: {
        ...mockUserProfileData2,
        emails: [OTHER_EMAILS[0], NOTIFICATION, OTHER_EMAILS[1]],
      },
    })
    renderComponent(true)
    const notification = await screen.findByText(NOTIFICATION)
    expect(screen.getByText('Email Address')).toBeInTheDocument()
    expectInDocumentOrder([NOTIFICATION, ...OTHER_EMAILS])
    expect(notification).toHaveStyle({ fontWeight: 700 })
    expect(screen.getByText(OTHER_EMAILS[0])).not.toHaveStyle({
      fontWeight: 700,
    })
  })

  it('keeps the listed order when the notification email is not among them', async () => {
    const listed = [OTHER_EMAILS[1], OTHER_EMAILS[0]]
    mockBundle({ userProfile: { ...mockUserProfileData2, emails: listed } })
    renderComponent(true)
    await screen.findByText(listed[0])
    await vi.waitFor(() =>
      expect(onNotificationEmailRequest).toHaveBeenCalled(),
    )
    expectInDocumentOrder(listed)
    for (const email of listed) {
      expect(screen.getByText(email)).not.toHaveStyle({ fontWeight: 700 })
    }
  })

  it('hides the email field when there are no emails', async () => {
    mockBundle({ userProfile: { ...mockUserProfileData2, emails: [] } })
    renderComponent(false)
    await screen.findByText(mockUserProfileData2.firstName)
    expect(screen.queryByText('Email Address')).not.toBeInTheDocument()
  })

  it('shows the error when the bundle fails to load', async () => {
    const reason = 'The user does not exist'
    server.use(
      http.get(`${repoOrigin}${USER_ID_BUNDLE(':id')}`, () =>
        HttpResponse.json({ reason }, { status: 404 }),
      ),
    )
    renderComponent(false)
    expect(await screen.findByText(reason)).toBeInTheDocument()
    expect(screen.queryByText('First Name')).not.toBeInTheDocument()
  })

  it('loads the bundle once for the details and the account type badges', async () => {
    mockBundle({ isCertified: true, isVerified: false })
    renderComponent(false)
    expect(
      await screen.findByText(accountLevelBadgeConfig.certified.label),
    ).toBeInTheDocument()
    expect(onBundleRequest).toHaveBeenCalledTimes(1)
  })

  it.each([
    { isCertified: true, isVerified: false, mfa: false, shown: true },
    { isCertified: false, isVerified: true, mfa: false, shown: true },
    { isCertified: false, isVerified: false, mfa: false, shown: false },
    // An MFA-only user has a badge, but SynapseWebClient showed the panel only to certified or validated users
    { isCertified: false, isVerified: false, mfa: true, shown: false },
  ])(
    'Account Type shown=$shown when certified=$isCertified, validated=$isVerified, MFA=$mfa',
    async ({ isCertified, isVerified, mfa, shown }) => {
      mockBundle({
        isCertified,
        isVerified,
        userProfile: { ...mockUserProfileData2, twoFactorAuthEnabled: mfa },
      })
      renderComponent(false)
      await screen.findByText(mockUserProfileData2.firstName)
      if (shown) {
        expect(screen.getByText('Account Type')).toBeInTheDocument()
      } else {
        expect(screen.queryByText('Account Type')).not.toBeInTheDocument()
      }
    },
  )
})
