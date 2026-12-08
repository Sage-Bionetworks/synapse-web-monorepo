import { SRC_SIGN_IN_CLASS } from '@/utils/SynapseConstants'
import { Button } from '@mui/material'
import { ReactNode } from 'react'
import AccessIcon, { RestrictionUiType } from '../HasAccess/AccessIcon'
import {
  AridhiaAccessState,
  AridhiaAccessStatusTriggerProps,
} from './useAridhiaAccessState'

const buttonSx = { p: '0px', minWidth: 'unset' }

/**
 * The compact, icon-only trigger for {@link AridhiaAccessStatus}, e.g. for a table column.
 */
export default function AridhiaAccessStatusIcon(
  props: AridhiaAccessStatusTriggerProps,
) {
  const { state, actions } = props
  const icon = getAccessStateIcon(state)

  switch (state.kind) {
    case 'signedOut':
      return (
        <Button sx={buttonSx} className={SRC_SIGN_IN_CLASS}>
          {icon}
        </Button>
      )
    case 'loading':
      return null
    case 'accountNotLinked':
      return (
        <Button
          sx={buttonSx}
          onClick={actions.openEligibilityDialog}
          aria-label="Link your RDCA-DAP account"
        >
          {icon}
        </Button>
      )
    case 'linkOut':
      return state.href ? (
        <a href={state.href} target="_blank" rel="noopener noreferrer">
          {icon}
        </a>
      ) : (
        icon
      )
    case 'requests':
      return (
        <Button
          sx={buttonSx}
          onClick={ev => actions.openStatusPopover(ev.currentTarget)}
          aria-label="View data access request status"
        >
          {icon}
        </Button>
      )
    case 'request':
      return (
        <Button
          sx={buttonSx}
          onClick={actions.openRequestWizard}
          aria-label="Request data access"
        >
          {icon}
        </Button>
      )
  }
}

function getAccessStateIcon(state: AridhiaAccessState): ReactNode {
  switch (state.kind) {
    case 'signedOut':
      return (
        <AccessIcon
          restrictionUiType={RestrictionUiType.AccessBlockedToAnonymous}
        />
      )
    case 'loading':
      return null
    case 'accountNotLinked':
      return (
        <AccessIcon
          restrictionUiType={
            RestrictionUiType.AccessBlockedByRDCADAPAccountNotLinked
          }
        />
      )
    default:
      return <AccessIcon restrictionUiType={state.restrictionUiType} />
  }
}
