import { expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { defaultExpectTimeout } from '../playwright.config'
import { testAuth } from './fixtures/authenticatedUserPages'
import {
  deleteTeamInvitationMessage,
  deleteTeamInviteAcceptanceMessage,
} from './helpers/messages'
import { deleteTeam, getTeamIdFromPathname, teamPlace } from './helpers/teams'
import { APP_ORIGIN } from './helpers/origins'
import {
  getAdminPAT,
  goToDashboard,
  reloadDashboardPage,
} from './helpers/testUser'
import { userPrefix, userValidatedPrefix } from './helpers/userConfig'
import {
  dismissAlert,
  dismissHoverCards,
  waitForAppReady,
} from './helpers/utils'

// ProfilePage's teams area (ProfileTeamsArea)
const expectMyTeamsPageLoaded = async (page: Page) => {
  await expect(page.getByRole('heading', { name: 'Your Teams' })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Search All Teams' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', {
      name: 'Create a New Team',
    }),
  ).toBeVisible()
  await expect(page.getByPlaceholder('Team name')).toBeVisible()
}

// TeamPage: the page header (an h3 holding the name and the Team Actions menu) and TeamHeaderBadge's team link
const expectTeamPageLoaded = async (page: Page, teamName: string) => {
  await expect(
    page.getByRole('heading', { level: 3, name: teamName }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Team Actions' })).toBeVisible()
  await expect(page.getByPlaceholder('Find team members')).toBeVisible()
  await expect(page.getByRole('link', { name: teamName })).toBeVisible()
}

const TEAM_NAME = 'swc-e2e-team-' + randomUUID()
const INVITATION_MESSAGE = 'swc-e2e-invite'
let teamId: string | undefined = undefined
// The messages the test sent, which afterAll deletes
let invitationSent = false
let invitationAccepted = false

// Run multiple describes in parallel, but run tests inside each describe in order
// ...tests within describe expect afterAll to be run with the same users, i.e. on the same worker
// https://playwright.dev/docs/api/class-test#test-describe-configure
testAuth.describe.configure({ mode: 'serial' })

testAuth.describe('Teams', () => {
  testAuth(
    'should exercise team lifecycle',
    async ({ userPage, validatedUserPage, users }) => {
      const { userName, validatedUserName } = await testAuth.step(
        'should get user names',
        () => {
          const userName = users[userPrefix].username
          const validatedUserName = users[userValidatedPrefix].username
          return { userName, validatedUserName }
        },
      )

      await testAuth.step(
        'user should create a team with a unique name',
        async () => {
          await goToDashboard(userPage)
          await userPage.getByLabel('Teams').click()
          await expectMyTeamsPageLoaded(userPage)

          await userPage
            .getByRole('button', { name: 'Create a New Team' })
            .click()
          const teamNameInput = userPage
            .getByRole('dialog')
            .getByLabel('Team Name', { exact: true })
          await teamNameInput.fill(TEAM_NAME)
          await expect(teamNameInput).toHaveValue(TEAM_NAME)

          await userPage.getByRole('button', { name: 'OK' }).click()

          await testAuth.step('user should get teamId', async () => {
            await userPage.waitForURL(`/${teamPlace}:**`)
            teamId = getTeamIdFromPathname(userPage.url())
          })

          await dismissAlert(userPage, `Team Created: ${TEAM_NAME}`)
          await expectTeamPageLoaded(userPage, TEAM_NAME)
          await expect(userPage.getByText('1 team members')).toBeVisible()
        },
      )

      await testAuth.step(
        'user should open the team page from a URL with doubled slashes',
        async () => {
          // Absolute: a path starting with `//` would resolve against the base URL to another host
          await userPage.goto(`${APP_ORIGIN}//${teamPlace}:${teamId}`)
          await waitForAppReady(userPage)

          await expect(userPage).toHaveURL(
            `${APP_ORIGIN}/${teamPlace}:${teamId}`,
          )
          await expectTeamPageLoaded(userPage, TEAM_NAME)
          await expect(userPage).toHaveTitle(`Team - ${TEAM_NAME}`)
        },
      )

      await testAuth.step(
        'user should invite validated user to team',
        async () => {
          await userPage.getByRole('button', { name: 'Team Actions' }).click()
          await userPage.getByRole('menuitem', { name: 'Invite User' }).click()

          const inviteDialog = userPage.getByRole('dialog', {
            name: 'Invite User',
          })
          await inviteDialog
            .getByRole('combobox', { name: 'Name or Email Address' })
            .pressSequentially(validatedUserName)
          // The Autocomplete's listbox is rendered in a portal, outside the dialog
          await userPage
            .getByRole('option', { name: validatedUserName })
            .click()
          // The selected user becomes a deletable chip
          await expect(
            inviteDialog.getByRole('button', { name: validatedUserName }),
          ).toBeVisible()

          const inviteMessageBox = inviteDialog.getByLabel('Invitation Message')
          await inviteMessageBox.fill(INVITATION_MESSAGE)
          await expect(inviteMessageBox).toHaveValue(INVITATION_MESSAGE)

          await inviteDialog
            .getByRole('button', { name: 'Send Invitation(s)' })
            .click()

          // The dialog closes once every invitation is sent
          await expect(inviteDialog).not.toBeVisible({
            timeout: defaultExpectTimeout * 3,
          })
          invitationSent = true
          await dismissAlert(userPage, 'Invitation(s) Sent')
        },
      )

      await testAuth.step('user should view pending invitations', async () => {
        // TeamOpenInvitations: a section headed "Pending Invitations" with one PendingTeamItemRow per invitation
        const pendingInvitations = userPage.locator('section').filter({
          has: userPage.getByRole('heading', { name: 'Pending Invitations' }),
        })
        await expect(pendingInvitations).toBeVisible({
          timeout: defaultExpectTimeout * 3, // add extra timeout, so backend can finish sending request
        })
        await expect(
          pendingInvitations.getByRole('link', { name: validatedUserName }),
        ).toBeVisible()
        await expect(
          pendingInvitations.getByText(INVITATION_MESSAGE),
        ).toBeVisible()
      })

      await testAuth.step(
        'validated user should accept team invitation',
        async () => {
          await goToDashboard(validatedUserPage)

          await validatedUserPage.getByLabel('Teams').click()
          await expectMyTeamsPageLoaded(validatedUserPage)

          // get row for this invitation
          // ...in case multiple tests have invited validated user at the same time
          // OpenInvitationsToUserCard's rows have no role: every ancestor of this team's row matches too, and the
          // row, the deepest, comes last in document order
          const row = validatedUserPage
            .locator('div')
            .filter({
              has: validatedUserPage.getByRole('link', { name: TEAM_NAME }),
            })
            .filter({
              has: validatedUserPage.getByRole('button', { name: 'Join' }),
            })
            .last()
          await expect(row.getByText(INVITATION_MESSAGE)).toBeVisible()
          await expect(
            row.getByRole('button', { name: 'Decline' }),
          ).toBeVisible()

          await row.getByRole('button', { name: 'Join' }).click()
          await expect(row).not.toBeVisible()
          invitationAccepted = true
        },
      )

      await testAuth.step('validated user should view team page', async () => {
        const teamLink = validatedUserPage.getByRole('link', {
          name: TEAM_NAME,
        })

        // handle case where occasionally two team links are shown
        // ...before resolving to one team link
        await expect
          .poll(async () => {
            await expectMyTeamsPageLoaded(validatedUserPage)
            const count = await teamLink.count()
            // if no team links appear after joining the team
            // ...try reloading the page to see if the link subsequently appears
            if (count === 0) {
              await reloadDashboardPage(validatedUserPage)
            }
            return count
          })
          .toBe(1)

        await teamLink.click()

        await expectTeamPageLoaded(validatedUserPage, TEAM_NAME)
        // the cursor is left where the team link was, which may now be a user badge
        await dismissHoverCards(validatedUserPage)

        // TeamHeaderBadge shows the count once the team's member count loads
        await expect(validatedUserPage.getByText('2 team members')).toBeVisible(
          { timeout: defaultExpectTimeout * 3 }, // allow time for the response to return
        )

        await expect(
          validatedUserPage.getByRole('heading', { name: 'Managers' }),
        ).toBeVisible()
        await expect(
          validatedUserPage.getByRole('link', { name: userName, exact: true }),
        ).toBeVisible()

        await expect(
          validatedUserPage.getByRole('heading', { name: 'Members' }),
        ).toBeVisible()
        await expect(
          validatedUserPage.getByRole('link', {
            name: validatedUserName,
            exact: true,
          }),
        ).toBeVisible()
      })

      await testAuth.step('user deletes team', async () => {
        await userPage.getByRole('button', { name: 'Team Actions' }).click()
        await userPage.getByRole('menuitem', { name: 'Delete Team' }).click()
        await userPage
          .getByRole('dialog', { name: 'Delete Team?' })
          .getByRole('button', { name: 'Delete', exact: true })
          .click()

        // The toast shows once the team is deleted: from then on afterAll mustn't delete it again, while a delete
        // that failed before it still leaves the team to afterAll
        await dismissAlert(userPage, 'Team successfully deleted')
        teamId = undefined
        // DeleteTeamDialog returns to the user's teams, which list the remaining teams once loaded
        await expectMyTeamsPageLoaded(userPage)
        await waitForAppReady(userPage)
        await expect(
          userPage.getByRole('link', { name: TEAM_NAME }),
        ).not.toBeVisible()
      })
    },
  )

  testAuth.afterAll(async ({ users }) => {
    testAuth.slow()

    const adminPAT = getAdminPAT()
    const user = users[userPrefix]
    const validatedUser = users[userValidatedPrefix]

    // delete team if it was created but not cleaned up during the test
    if (teamId) {
      await deleteTeam(teamId, user.accessToken)
    }

    // delete team invitation: user -> validated user
    if (invitationSent) {
      await deleteTeamInvitationMessage(
        [validatedUser.userId],
        user.username,
        TEAM_NAME,
        user.accessToken,
        adminPAT,
      )
    }

    // delete team acceptance: validated user -> user
    if (invitationAccepted) {
      await deleteTeamInviteAcceptanceMessage(
        [user.userId],
        validatedUser.accessToken,
        adminPAT,
      )
    }
  })
})
