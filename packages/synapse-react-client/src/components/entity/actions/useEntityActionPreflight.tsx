import { useSynapseContext } from '@/utils/context/SynapseContext'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { UserEntityPermissions } from '@sage-bionetworks/synapse-types'
import { ReactNode, useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import CertificationRequiredDialog from './CertificationRequiredDialog'
import { LOGIN_PATH } from './entityActionPaths'

/**
 * What Synapse requires before an action runs:
 * - `update`: a signed-in user who, if they could edit only once certified, is certified
 * - `upload`: a certified user, where the entity requires certification
 * - `delete`: a signed-in user
 * - `create`: an `upload` check, except that anyone may create a project; with `upload`, also an `upload` check
 * - `none`: nothing
 */
export type PreflightCheck =
  | 'update'
  | 'upload'
  | 'delete'
  | 'none'
  | { create: EntityType; upload?: boolean }

/** Whether the action may run, or the user must first log in or become certified */
export type PreflightOutcome = 'proceed' | 'login' | 'certify'

export type PreflightFacts = {
  /** Undefined while the entity's permissions load; no certification is required until they are known */
  permissions: UserEntityPermissions | undefined
  isLoggedIn: boolean
}

function getUploadOutcome(
  permissions: UserEntityPermissions | undefined,
): PreflightOutcome {
  return !permissions?.isCertificationRequired || permissions.isCertifiedUser
    ? 'proceed'
    : 'certify'
}

/** The outcome of a preflight check for the user and entity */
export function getPreflightOutcome(
  check: PreflightCheck,
  { permissions, isLoggedIn }: PreflightFacts,
): PreflightOutcome {
  switch (check) {
    case 'none':
      return 'proceed'
    case 'delete':
      return isLoggedIn ? 'proceed' : 'login'
    case 'upload':
      return getUploadOutcome(permissions)
    case 'update':
      if (!isLoggedIn) {
        return 'login'
      }
      return permissions?.canCertifiedUserEdit && !permissions.canEdit
        ? 'certify'
        : 'proceed'
    default: {
      const createOutcome =
        check.create === EntityType.project
          ? 'proceed'
          : getUploadOutcome(permissions)
      return createOutcome === 'proceed' && check.upload
        ? getUploadOutcome(permissions)
        : createOutcome
    }
  }
}

export type EntityActionPreflight = {
  /** Runs the action if the check passes; otherwise sends the user to log in or asks them to become certified */
  runChecked: (check: PreflightCheck, action: () => void) => void
  /** Render once; shows the certification-required dialog when a check fails */
  dialog: ReactNode
}

/** Runs entity actions behind the preflight checks Synapse requires of the signed-in user */
export function useEntityActionPreflight(
  permissions: UserEntityPermissions | undefined,
): EntityActionPreflight {
  const { accessToken } = useSynapseContext()
  const navigate = useNavigate()
  const [showCertificationDialog, setShowCertificationDialog] = useState(false)
  const isLoggedIn = Boolean(accessToken)

  const runChecked = useCallback(
    (check: PreflightCheck, action: () => void) => {
      switch (getPreflightOutcome(check, { permissions, isLoggedIn })) {
        case 'proceed':
          action()
          break
        case 'login':
          void navigate(LOGIN_PATH)
          break
        case 'certify':
          setShowCertificationDialog(true)
          break
      }
    },
    [permissions, isLoggedIn, navigate],
  )

  return {
    runChecked,
    dialog: (
      <CertificationRequiredDialog
        open={showCertificationDialog}
        onClose={() => setShowCertificationDialog(false)}
      />
    ),
  }
}
