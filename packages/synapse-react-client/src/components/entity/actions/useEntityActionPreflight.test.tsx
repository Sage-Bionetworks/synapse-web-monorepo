import { createWrapper } from '@/testutils/TestingLibraryUtils'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { UserEntityPermissions } from '@sage-bionetworks/synapse-types'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import {
  BECOME_CERTIFIED_BUTTON_TEXT,
  CERTIFICATION_REQUIRED_TITLE,
} from './CertificationRequiredDialog'
import { CERTIFICATION_QUIZ_PATH, LOGIN_PATH } from './entityActionPaths'
import {
  getPreflightOutcome,
  PreflightCheck,
  PreflightOutcome,
  useEntityActionPreflight,
} from './useEntityActionPreflight'

const basePermissions: UserEntityPermissions = {
  canView: true,
  canEdit: true,
  canMove: true,
  canAddChild: true,
  canCertifiedUserEdit: true,
  canCertifiedUserAddChild: true,
  isCertifiedUser: true,
  canChangePermissions: true,
  canChangeSettings: true,
  canDelete: true,
  canDownload: true,
  canUpload: true,
  canEnableInheritance: true,
  ownerPrincipalId: 1,
  canPublicRead: true,
  canModerate: true,
  isCertificationRequired: true,
  isEntityOpenData: false,
  isUserDataContributor: false,
}

const certified = basePermissions
const uncertified: UserEntityPermissions = {
  ...basePermissions,
  isCertifiedUser: false,
  canEdit: false,
}
const certificationNotRequired: UserEntityPermissions = {
  ...uncertified,
  isCertificationRequired: false,
  canEdit: true,
}
const canEditOnlyOnceCertified = uncertified
const cannotEditEvenIfCertified: UserEntityPermissions = {
  ...uncertified,
  canCertifiedUserEdit: false,
}

const createFile: PreflightCheck = { create: EntityType.file }
const createProject: PreflightCheck = { create: EntityType.project }
const createAndUploadFile: PreflightCheck = {
  create: EntityType.file,
  upload: true,
}
const createAndUploadProject: PreflightCheck = {
  create: EntityType.project,
  upload: true,
}

// SynapseWebClient's CertifiedUserControllerImpl: login is checked only for update and delete
const cases: [
  string,
  PreflightCheck,
  UserEntityPermissions,
  boolean,
  PreflightOutcome,
][] = [
  ['anonymous', 'update', certified, false, 'login'],
  ['certified', 'update', certified, true, 'proceed'],
  [
    'able to edit only once certified',
    'update',
    canEditOnlyOnceCertified,
    true,
    'certify',
  ],
  [
    'unable to edit even if certified',
    'update',
    cannotEditEvenIfCertified,
    true,
    'proceed',
  ],
  [
    'not required to certify',
    'update',
    certificationNotRequired,
    true,
    'proceed',
  ],
  ['anonymous', 'upload', uncertified, false, 'certify'],
  ['certified', 'upload', certified, true, 'proceed'],
  ['uncertified', 'upload', uncertified, true, 'certify'],
  [
    'not required to certify',
    'upload',
    certificationNotRequired,
    true,
    'proceed',
  ],
  ['anonymous', createFile, uncertified, false, 'certify'],
  ['certified', createFile, certified, true, 'proceed'],
  ['uncertified', createFile, uncertified, true, 'certify'],
  [
    'not required to certify',
    createFile,
    certificationNotRequired,
    true,
    'proceed',
  ],
  ['anonymous', createProject, uncertified, false, 'proceed'],
  ['uncertified', createProject, uncertified, true, 'proceed'],
  ['anonymous', createAndUploadFile, uncertified, false, 'certify'],
  ['certified', createAndUploadFile, certified, true, 'proceed'],
  ['uncertified', createAndUploadFile, uncertified, true, 'certify'],
  ['uncertified', createAndUploadProject, uncertified, true, 'certify'],
  ['certified', createAndUploadProject, certified, true, 'proceed'],
  ['anonymous', 'delete', certified, false, 'login'],
  ['certified', 'delete', certified, true, 'proceed'],
  ['uncertified', 'delete', uncertified, true, 'proceed'],
  ['anonymous', 'none', uncertified, false, 'proceed'],
]

const allChecks: PreflightCheck[] = [
  'update',
  'upload',
  'delete',
  'none',
  createFile,
  createProject,
  createAndUploadFile,
  createAndUploadProject,
]

describe('getPreflightOutcome', () => {
  it.each(cases)(
    'for a user who is %s, %j gives outcome $4',
    (_label, check, permissions, isLoggedIn, expected) => {
      expect(getPreflightOutcome(check, { permissions, isLoggedIn })).toBe(
        expected,
      )
    },
  )

  it.each(allChecks)(
    '%j proceeds for a signed-in user while permissions load',
    check => {
      expect(
        getPreflightOutcome(check, {
          permissions: undefined,
          isLoggedIn: true,
        }),
      ).toBe('proceed')
    },
  )
})

function Location() {
  const location = useLocation()
  return <p>{`Location: ${location.pathname}`}</p>
}

function Harness({
  permissions,
  check,
  action,
}: {
  permissions: UserEntityPermissions
  check: PreflightCheck
  action: () => void
}) {
  const { runChecked, dialog } = useEntityActionPreflight(permissions)
  return (
    <>
      <button onClick={() => runChecked(check, action)}>Run</button>
      {dialog}
    </>
  )
}

function renderHarness(
  check: PreflightCheck,
  permissions: UserEntityPermissions,
  isLoggedIn: boolean,
) {
  const action = vi.fn()
  const Wrapper = createWrapper({
    accessToken: isLoggedIn ? 'token' : undefined,
  })
  render(
    <Wrapper>
      <MemoryRouter initialEntries={['/Synapse:syn1']}>
        <Harness permissions={permissions} check={check} action={action} />
        <Routes>
          <Route path="*" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </Wrapper>,
  )
  return { action }
}

describe('useEntityActionPreflight', () => {
  it('runs the action when the check passes', async () => {
    const { action } = renderHarness('update', certified, true)
    await userEvent.click(screen.getByRole('button', { name: 'Run' }))
    expect(action).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Location: /Synapse:syn1')).toBeInTheDocument()
  })

  it('sends an anonymous user to log in', async () => {
    const { action } = renderHarness('update', certified, false)
    await userEvent.click(screen.getByRole('button', { name: 'Run' }))
    expect(action).not.toHaveBeenCalled()
    expect(screen.getByText(`Location: ${LOGIN_PATH}`)).toBeInTheDocument()
  })

  it('asks an uncertified user to take the certification quiz', async () => {
    const { action } = renderHarness('upload', uncertified, true)
    await userEvent.click(screen.getByRole('button', { name: 'Run' }))
    expect(action).not.toHaveBeenCalled()
    expect(
      screen.getByRole('dialog', { name: CERTIFICATION_REQUIRED_TITLE }),
    ).toBeVisible()

    await userEvent.click(
      screen.getByRole('button', { name: BECOME_CERTIFIED_BUTTON_TEXT }),
    )
    expect(
      screen.getByText(`Location: ${CERTIFICATION_QUIZ_PATH}`),
    ).toBeInTheDocument()
  })
})
