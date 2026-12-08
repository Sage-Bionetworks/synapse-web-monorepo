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
        <Button
          sx={buttonSx}
          className={SRC_SIGN_IN_CLASS}
          onClick={ev => {
            if (ev.isTrusted) {
              /*
                There is a tricky problem - 
                The portals listens to click events for buttons with the class SRC_SIGN_IN_CLASS set, it listens to this event
                so that it can display the login modal.

                This button has an svg inside of it which is problematic because more often than not clicking this button will 
                instead click that svg. The event listener in the portals will break as a result.

                Though the svg may get the actual click event, because of event bubbling this button will get its onClick called.
                Once onClick is called we can manually dispatch an event off of this button. This does pose a problem, we end up in a 
                infinite loop because this button keeps dispatching click events, so we can use the isTrusted to recognize if onClick was
                triggered programmatically or by user click. Lastly, using { bubbles: true } ensures the event bubbles up to the document level.

              */
              const clickEvent = new MouseEvent('click', { bubbles: true })
              ev.currentTarget.dispatchEvent(clickEvent)
            }
          }}
        >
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
