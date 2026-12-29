import {
  mockAccessApprovalNotifications,
  mockAccessorGroups,
} from '@/mocks/dataaccess/mockActReview'
import { server } from '@/mocks/msw/server'
import { MOCK_USER_ID_3 } from '@/mocks/user/mock_user_profile'
import {
  createWrapper,
  createWrapperAndQueryClient,
} from '@/testutils/TestingLibraryUtils'
import { render, screen } from '@testing-library/react'
import AccessApprovalNotificationsDialog, {
  NO_NOTIFICATIONS_FOUND_TEXT,
  NOTIFICATIONS_TITLE,
} from './AccessApprovalNotificationsDialog'

const NOTIFICATIONS_PATH = '/repo/v1/accessApproval/notifications'
// The shared mock has a notification for each of this group's accessors
const GROUP = mockAccessorGroups[0]

let sentBodies: Promise<unknown>[] = []

function recordRequest({ request }: { request: Request }) {
  if (new URL(request.url).pathname === NOTIFICATIONS_PATH) {
    sentBodies.push(request.clone().json())
  }
}

function renderDialog(accessorIds: string[]) {
  render(
    <AccessApprovalNotificationsDialog
      open
      accessRequirementId={GROUP.accessRequirementId!}
      accessorIds={accessorIds}
      onClose={vi.fn()}
    />,
    { wrapper: createWrapper() },
  )
}

describe('AccessApprovalNotificationsDialog', () => {
  beforeEach(() => {
    sentBodies = []
    server.events.on('request:start', recordRequest)
  })
  afterEach(() => {
    server.events.removeListener('request:start', recordRequest)
  })

  it('asks for the accessors’ notifications and lists each one', async () => {
    renderDialog(GROUP.accessorIds!)

    expect(
      await screen.findByRole('dialog', { name: NOTIFICATIONS_TITLE }),
    ).toBeVisible()
    const notificationTypes = await Promise.all(
      mockAccessApprovalNotifications.map(({ notificationType }) =>
        screen.findByText(notificationType!),
      ),
    )
    notificationTypes.forEach(type => expect(type).toBeVisible())
    expect(await Promise.all(sentBodies)).toEqual([
      {
        requirementId: Number(GROUP.accessRequirementId),
        recipientIds: GROUP.accessorIds!.map(Number),
      },
    ])
  })

  it('says when there are no notifications', async () => {
    renderDialog([String(MOCK_USER_ID_3)])

    expect(await screen.findByText(NO_NOTIFICATIONS_FOUND_TEXT)).toBeVisible()
  })

  it('asks for nothing while closed', () => {
    const { wrapperFn: wrapper, queryClient } = createWrapperAndQueryClient()
    render(
      <AccessApprovalNotificationsDialog
        open={false}
        accessRequirementId={GROUP.accessRequirementId!}
        accessorIds={GROUP.accessorIds!}
        onClose={vi.fn()}
      />,
      { wrapper },
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(queryClient.isFetching()).toBe(0)
  })
})
