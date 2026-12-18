import { CANCEL_BUTTON_TEXT } from '@/components/ConfirmationDialog/ConfirmationDialog'
import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { MOCK_AUTHENTICATED_PRINCIPAL_ID } from '@/mocks/realm/mockRealmPrincipal'
import { server } from '@/mocks/msw/server'
import { mockTeamData } from '@/mocks/team/mockTeam'
import { uploadFile } from '@/synapse-client/SynapseClient'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { createIsEditingStore } from '@/utils/context/GlobalIsEditingContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import EditTeamDialog, {
  EDIT_TEAM_TITLE,
  PUBLIC_MESSAGING_TEXT,
  REMOVE_ICON_LABEL,
  TEAM_ACCESS_TEXT,
  TEAM_NAME_REQUIRED_TEXT,
  TEAM_UPDATED_TEXT,
  UPLOAD_ICON_TEXT,
} from './EditTeamDialog'

vi.mock('@/components/ToastMessage/ToastMessage')
// Uploading reads the chosen file in the browser, so the upload itself is replaced
vi.mock(import('@/synapse-client/SynapseClient'), async importOriginal => ({
  ...(await importOriginal()),
  uploadFile: vi.fn(),
}))

const REPO = `${getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)}/repo/v1`
const TEAM_ID = mockTeamData.id
const OTHER_PRINCIPAL_ID = 3

type ResourceAccessJson = { principalId: number; accessType: string[] }
type AclJson = {
  id: string
  etag: string
  resourceAccess: ResourceAccessJson[]
}

const adminAccess: ResourceAccessJson = {
  principalId: OTHER_PRINCIPAL_ID,
  accessType: ['READ', 'UPDATE', 'DELETE', 'SEND_MESSAGE'],
}
const messengerAccess: ResourceAccessJson = {
  principalId: MOCK_AUTHENTICATED_PRINCIPAL_ID,
  accessType: ['READ', 'SEND_MESSAGE'],
}

const onClose = vi.fn()
const onPutTeam = vi.fn<(body: unknown) => void>()
const onPutAcl = vi.fn<(body: AclJson) => void>()

function registerTeamHandlers(acl: AclJson) {
  server.use(
    http.get(`${REPO}/team/${TEAM_ID}/acl`, () => HttpResponse.json(acl)),
    http.put(`${REPO}/team/acl`, async ({ request }) => {
      const body = (await request.json()) as AclJson
      onPutAcl(body)
      return HttpResponse.json(body)
    }),
    http.put(`${REPO}/team`, async ({ request }) => {
      const body = await request.json()
      onPutTeam(body)
      return HttpResponse.json(body)
    }),
  )
}

const ADMIN_ONLY_ACL: AclJson = {
  id: TEAM_ID,
  etag: 'e',
  resourceAccess: [adminAccess],
}

function renderDialog(acl = ADMIN_ONLY_ACL) {
  registerTeamHandlers(acl)
  const isEditingStore = createIsEditingStore()
  render(<EditTeamDialog team={mockTeamData} open onClose={onClose} />, {
    wrapper: createWrapper(undefined, isEditingStore),
  })
  return { user: userEvent.setup(), isEditingStore }
}

async function findNameField() {
  return screen.findByRole('textbox', { name: 'Name' })
}

describe('EditTeamDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    URL.createObjectURL = vi.fn(() => 'blob:icon')
    URL.revokeObjectURL = vi.fn()
  })

  it('shows the team as it is', async () => {
    renderDialog()

    expect(await findNameField()).toHaveValue(mockTeamData.name)
    expect(
      screen.getByRole('heading', { name: EDIT_TEAM_TITLE }),
    ).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue(
      mockTeamData.description,
    )
    expect(
      screen.getByRole('radio', { name: TEAM_ACCESS_TEXT.publicJoin }),
    ).toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: PUBLIC_MESSAGING_TEXT }),
    ).not.toBeChecked()
  })

  it('saves the name, description and access without changing the ACL', async () => {
    const { user } = renderDialog()
    const name = await findNameField()

    await user.clear(name)
    await user.type(name, 'Renamed')
    await user.clear(screen.getByRole('textbox', { name: 'Description' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Description' }),
      'New description',
    )
    await user.click(
      screen.getByRole('radio', { name: TEAM_ACCESS_TEXT.locked }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onPutTeam).toHaveBeenCalledWith(
      expect.objectContaining({
        id: TEAM_ID,
        etag: mockTeamData.etag,
        name: 'Renamed',
        description: 'New description',
        canPublicJoin: false,
        canRequestMembership: false,
      }),
    )
    expect(onPutAcl).not.toHaveBeenCalled()
    expect(displayToast).toHaveBeenCalledWith(TEAM_UPDATED_TEXT, 'success')
  })

  it.each([
    ['managerApproval', { canPublicJoin: false }],
    ['publicJoin', { canPublicJoin: true }],
  ] as const)(
    'saves %s access without canRequestMembership',
    async (access, fields) => {
      const { user } = renderDialog()
      await findNameField()

      await user.click(
        screen.getByRole('radio', { name: TEAM_ACCESS_TEXT[access] }),
      )
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(onPutTeam).toHaveBeenCalled())
      const body = onPutTeam.mock.calls[0][0]
      expect(body).toEqual(expect.objectContaining(fields))
      expect(body).not.toHaveProperty('canRequestMembership')
    },
  )

  it('requires a name', async () => {
    const { user } = renderDialog()
    await user.clear(await findNameField())

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(TEAM_NAME_REQUIRED_TEXT)).toBeInTheDocument()
    expect(onPutTeam).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('lets any signed-in user message the team, keeping the other ACL entries', async () => {
    const { user } = renderDialog()
    await findNameField()

    await user.click(
      screen.getByRole('checkbox', { name: PUBLIC_MESSAGING_TEXT }),
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onPutTeam).toHaveBeenCalled())
    expect(onPutAcl.mock.calls[0][0].resourceAccess).toEqual(
      expect.arrayContaining([
        adminAccess,
        {
          principalId: MOCK_AUTHENTICATED_PRINCIPAL_ID,
          accessType: expect.arrayContaining(['READ', 'SEND_MESSAGE']),
        },
      ]),
    )
    expect(onPutAcl.mock.calls[0][0].resourceAccess).toHaveLength(2)
  })

  it('stops signed-in users messaging the team', async () => {
    const { user } = renderDialog({
      id: TEAM_ID,
      etag: 'e',
      resourceAccess: [adminAccess, messengerAccess],
    })
    await findNameField()
    const checkbox = screen.getByRole('checkbox', {
      name: PUBLIC_MESSAGING_TEXT,
    })
    expect(checkbox).toBeChecked()

    await user.click(checkbox)
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onPutTeam).toHaveBeenCalled())
    expect(onPutAcl.mock.calls[0][0].resourceAccess).toEqual([adminAccess])
  })

  it('saves an uploaded icon, or none once it is removed', async () => {
    vi.mocked(uploadFile).mockResolvedValue({
      fileHandleId: '777',
      fileName: 'icon.png',
    })
    const { user } = renderDialog()
    await findNameField()
    const file = new File(['icon'], 'icon.png', { type: 'image/png' })

    await user.upload(screen.getByLabelText(UPLOAD_ICON_TEXT), file)
    const remove = await screen.findByRole('button', {
      name: REMOVE_ICON_LABEL,
    })
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(onPutTeam).toHaveBeenCalledWith(
        expect.objectContaining({ icon: '777' }),
      ),
    )

    onPutTeam.mockClear()
    await user.click(remove)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onPutTeam).toHaveBeenCalled())
    expect(onPutTeam.mock.calls[0][0]).not.toHaveProperty('icon')
  })

  it('reports unsaved changes while the form differs from the team', async () => {
    const { user, isEditingStore } = renderDialog()
    const name = await findNameField()
    expect(isEditingStore.getSnapshot()).toBe(false)

    await user.type(name, '!')
    expect(isEditingStore.getSnapshot()).toBe(true)

    await user.type(name, '{Backspace}')
    expect(isEditingStore.getSnapshot()).toBe(false)
  })

  it('shows the error when saving fails', async () => {
    const { user } = renderDialog()
    await findNameField()
    server.use(
      http.put(`${REPO}/team`, () =>
        HttpResponse.json(
          { reason: 'A team with this name already exists' },
          { status: 409 },
        ),
      ),
    )

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByText('A team with this name already exists'),
    ).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without saving on Cancel', async () => {
    const { user } = renderDialog()
    await findNameField()

    await user.click(screen.getByRole('button', { name: CANCEL_BUTTON_TEXT }))

    expect(onClose).toHaveBeenCalled()
    expect(onPutTeam).not.toHaveBeenCalled()
  })
})
