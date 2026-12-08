import ArrowDropDown from '@mui/icons-material/ArrowDropDown'
import BlockOutlined from '@mui/icons-material/BlockOutlined'
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import ErrorOutlined from '@mui/icons-material/ErrorOutlined'
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined'
import LinkOff from '@mui/icons-material/LinkOff'
import LockOutlined from '@mui/icons-material/LockOutlined'
import LoginOutlined from '@mui/icons-material/LoginOutlined'
import OpenInNew from '@mui/icons-material/OpenInNew'
import { ButtonProps, SvgIconProps, Typography } from '@mui/material'
import { ComponentType } from 'react'
import { TargetEnum } from '@/utils/html/TargetEnum'
import { SRC_SIGN_IN_CLASS } from '@/utils/SynapseConstants'
import GenericCardActionButton from '../GenericCard/GenericCardActionButton'
import { RequestStatus } from './aridhiaAccessStatusUtils'
import { AridhiaAccessState } from './useAridhiaAccessState'

/** Handlers the button calls to open its popover and dialogs. */
export type AridhiaAccessStatusButtonActions = {
  openStatusPopover: (anchorEl: HTMLElement) => void
  openRequestWizard: () => void
  openEligibilityDialog: () => void
}

export type AridhiaAccessStatusButtonProps = {
  state: AridhiaAccessState
  actions: AridhiaAccessStatusButtonActions
  /** The dataset's name, included in the button's accessible name. */
  datasetName?: string
}

/** The visible labels of {@link AridhiaAccessStatusButton}, one per access state. */
export const ARIDHIA_ACCESS_BUTTON_LABEL = {
  signedOut: 'Sign in to request access',
  loading: 'Checking access…',
  accountNotLinked: 'Link RDCA-DAP account',
  request: 'Request access',
  requestOnRdcaDap: 'Request access on RDCA-DAP',
  accessOnRdcaDap: 'Access on RDCA-DAP',
  requestStatus: {
    approved: 'Access approved',
    pending: 'Request pending',
    denied: 'Request denied',
    error: 'Request error',
  } satisfies Record<RequestStatus, string>,
  viewRequests: 'View requests',
} as const

type ButtonAppearance = {
  label: string
  Icon: ComponentType<SvgIconProps>
  color: ButtonProps['color']
}

const REQUEST_STATUS_APPEARANCE: Record<
  RequestStatus,
  Omit<ButtonAppearance, 'label'>
> = {
  approved: { Icon: CheckCircleOutlined, color: 'success' },
  pending: { Icon: HourglassEmptyOutlined, color: 'warning' },
  denied: { Icon: BlockOutlined, color: 'warning' },
  error: { Icon: ErrorOutlined, color: 'warning' },
}

const BUTTON_SX = { maxWidth: '320px', textTransform: 'none' } as const

// Matches DatasetDownloadButton, so this button sits alongside the card's other actions.
const LABEL_SX = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  minWidth: 0,
  textTransform: 'none',
  color: 'inherit',
} as const

/**
 * The labelled card action button for {@link AridhiaAccessStatus}. Its appearance follows the
 * nearest `CardActionButtonStyleContext`, like the card's other action buttons.
 */
export default function AridhiaAccessStatusButton(
  props: AridhiaAccessStatusButtonProps,
) {
  const { state, actions, datasetName } = props

  function render(
    appearance: ButtonAppearance,
    buttonProps: Omit<ButtonProps, 'color' | 'children'> & {
      href?: string
      target?: string
      rel?: string
    },
  ) {
    const { label, Icon, color } = appearance
    return (
      <GenericCardActionButton
        variant="outlined"
        color={color}
        // Every card's button can show the same visible label, so include the dataset name in
        // the accessible name to distinguish them for screen readers.
        aria-label={datasetName ? `${label}, ${datasetName}` : label}
        startIcon={<Icon sx={{ fontSize: '16px' }} />}
        sx={BUTTON_SX}
        {...buttonProps}
      >
        <Typography variant="buttonLink" sx={LABEL_SX}>
          {label}
        </Typography>
      </GenericCardActionButton>
    )
  }

  switch (state.kind) {
    case 'signedOut':
      return render(
        {
          label: ARIDHIA_ACCESS_BUTTON_LABEL.signedOut,
          Icon: LoginOutlined,
          color: 'primary',
        },
        { className: SRC_SIGN_IN_CLASS },
      )
    case 'loading':
      return render(
        {
          label: ARIDHIA_ACCESS_BUTTON_LABEL.loading,
          Icon: LockOutlined,
          color: 'primary',
        },
        { disabled: true, loading: true, loadingPosition: 'start' },
      )
    case 'accountNotLinked':
      return render(
        {
          label: ARIDHIA_ACCESS_BUTTON_LABEL.accountNotLinked,
          Icon: LinkOff,
          color: 'warning',
        },
        { onClick: actions.openEligibilityDialog },
      )
    case 'linkOut':
      return render(
        {
          label:
            state.status === 'approved'
              ? ARIDHIA_ACCESS_BUTTON_LABEL.accessOnRdcaDap
              : ARIDHIA_ACCESS_BUTTON_LABEL.requestOnRdcaDap,
          Icon: OpenInNew,
          color: state.status === 'approved' ? 'success' : 'primary',
        },
        state.href
          ? {
              href: state.href,
              target: TargetEnum.NEW_WINDOW,
              rel: 'noopener noreferrer',
            }
          : { disabled: true },
      )
    case 'requests': {
      const { status } = state
      const appearance = status
        ? {
            label: ARIDHIA_ACCESS_BUTTON_LABEL.requestStatus[status],
            ...REQUEST_STATUS_APPEARANCE[status],
          }
        : {
            label: ARIDHIA_ACCESS_BUTTON_LABEL.viewRequests,
            Icon: LockOutlined,
            color: 'primary' as const,
          }
      return render(appearance, {
        onClick: ev => actions.openStatusPopover(ev.currentTarget),
        endIcon: <ArrowDropDown />,
        'aria-haspopup': 'true',
      })
    }
    case 'request':
      return render(
        {
          label: ARIDHIA_ACCESS_BUTTON_LABEL.request,
          Icon: LockOutlined,
          color: 'primary',
        },
        { onClick: actions.openRequestWizard },
      )
  }
}
