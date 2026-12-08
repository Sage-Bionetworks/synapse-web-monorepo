import { useState } from 'react'
import { DialogBase } from '../DialogBase'
import AridhiaAccessStatusButton from './AridhiaAccessStatusButton'
import AridhiaAccessStatusIcon from './AridhiaAccessStatusIcon'
import AridhiaDarStatusPopover from './AridhiaDarStatusPopover'
import { useAridhiaDarWizardParts } from './DarWizard/AridhiaDarWizard'
import RdcaDapEligibilityDialog from './RdcaDapEligibilityDialog'
import {
  AridhiaAccessStatusTriggerActions,
  AridhiaAccessStatusTriggerProps,
  useAridhiaAccessState,
} from './useAridhiaAccessState'

export type AridhiaAccessStatusVariant = 'icon' | 'button'

export type AridhiaAccessStatusProps = {
  /**
   * dataset code
   */
  datasetCode: string
  /** Base URL of the RDCA-DAP FAIR portal's browsable UI, e.g. `https://fair.dap.c-path.org`. */
  fairPortalUrl?: string
  /**
   * `icon` (default) renders a compact access icon, e.g. for a table column. `button` renders a
   * labelled card action button.
   */
  variant?: AridhiaAccessStatusVariant
  /** The dataset's name, included in the `button` variant's accessible name. */
  datasetName?: string
}

/**
 * Component that displays the Aridhia data access request status.
 * If the user is not authenticated with Synapse, shows a sign-in control.
 * Otherwise, shows the access status based on the data access requests, and lets the user
 * request access, review their requests, or link their RDCA-DAP account.
 */
export default function AridhiaAccessStatus(props: AridhiaAccessStatusProps) {
  const { datasetCode, fairPortalUrl, variant = 'icon', datasetName } = props
  const state = useAridhiaAccessState(datasetCode, fairPortalUrl)

  const [popoverAnchorEl, setPopoverAnchorEl] = useState<HTMLElement | null>(
    null,
  )
  const [eligibilityDialogOpen, setEligibilityDialogOpen] = useState(false)
  const [requestDialogOpen, setRequestDialogOpen] = useState(false)
  // Every opening of the wizard remounts it under a new session key, so a submitted request's
  // confirmation screen never carries over. The remounted wizard resumes this dataset's
  // unsubmitted draft if one exists, and otherwise starts a draft with a fresh request code.
  const [wizardSession, setWizardSession] = useState(0)

  function openRequestWizard() {
    setPopoverAnchorEl(null)
    setWizardSession(session => session + 1)
    setRequestDialogOpen(true)
  }

  const actions: AridhiaAccessStatusTriggerActions = {
    openStatusPopover: setPopoverAnchorEl,
    openRequestWizard,
    openEligibilityDialog: () => setEligibilityDialogOpen(true),
  }

  const trigger = (
    <Trigger
      variant={variant}
      state={state}
      actions={actions}
      datasetName={datasetName}
    />
  )
  if (state.kind === 'signedOut') {
    return trigger
  }

  return (
    <>
      {trigger}
      {state.kind === 'accountNotLinked' && (
        <RdcaDapEligibilityDialog
          open={eligibilityDialogOpen}
          onClose={() => setEligibilityDialogOpen(false)}
        />
      )}
      {state.kind === 'requests' && (
        <AridhiaDarStatusPopover
          open={!!popoverAnchorEl}
          anchorEl={popoverAnchorEl}
          onClose={() => setPopoverAnchorEl(null)}
          datasetCode={datasetCode}
          requests={state.requests}
          fairPortalUrl={fairPortalUrl}
          onNewRequest={state.canRequestAgain ? openRequestWizard : undefined}
        />
      )}
      {/*  Ensure all authenticated return paths render the wizard dialog to prevent flicker as the DAR state changes (e.g. on the confirmation screen). */}
      <AridhiaDarWizardDialog
        key={wizardSession}
        datasetCode={datasetCode}
        open={requestDialogOpen}
        onClose={() => setRequestDialogOpen(false)}
      />
    </>
  )
}

function Trigger(
  props: AridhiaAccessStatusTriggerProps & {
    variant: AridhiaAccessStatusVariant
  },
) {
  const { variant, ...triggerProps } = props
  return variant === 'button' ? (
    <AridhiaAccessStatusButton {...triggerProps} />
  ) : (
    <AridhiaAccessStatusIcon {...triggerProps} />
  )
}

/**
 * The request wizard in a dialog. The same wizard also renders at the route-based, non-modal
 * `AridhiaDarWizard` page for a full-page entry point.
 */
function AridhiaDarWizardDialog(props: {
  datasetCode: string
  open: boolean
  onClose: () => void
}) {
  const { datasetCode, open, onClose } = props
  const { content, actions } = useAridhiaDarWizardParts(
    { datasetCode },
    { enabled: open, onClose },
  )
  return (
    <DialogBase
      open={open}
      onCancel={onClose}
      maxWidth="md"
      title="Request Data Access"
      content={content}
      actions={actions}
    />
  )
}
