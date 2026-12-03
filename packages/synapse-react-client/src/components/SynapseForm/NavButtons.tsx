import { Button, IconButton, Stack } from '@mui/material'
import IconSvg from '../IconSvg/IconSvg'
import { Step, NavActionEnum } from './types'
export interface NavButtonsProps {
  isWizardMode?: boolean
  previousStepIds: string[]
  onNavAction: (action: NavActionEnum) => void
  steps: Step[]
  currentStep: Step
  isFormSubmitted?: boolean
}

export interface NextStepLinkProps {
  onNavAction: (step: Step) => void
  steps: Step[]
  nextStepId: string | undefined
}

export function NavButtons(props: NavButtonsProps) {
  // in wizard mode we build an array of the previous steps. In regular mode back goes to
  // a previous order step
  const canGoBack = (props: NavButtonsProps): boolean => {
    if (props.isWizardMode) {
      return props.previousStepIds && props.previousStepIds.length > 0
    } else {
      return props.steps.findIndex(step => step.id === props.currentStep.id) > 0
    }
  }

  return (
    <div>
      <hr></hr>
      <Stack
        direction="row"
        sx={{ justifyContent: 'flex-end', alignItems: 'center', gap: 1 }}
      >
        {canGoBack(props) && (
          <IconButton
            aria-label="Previous step"
            color="primary"
            onClick={() => props.onNavAction(NavActionEnum.PREVIOUS)}
          >
            <IconSvg icon="chevronLeft" />
          </IconButton>
        )}
        {!props.currentStep.final && (
          <IconButton
            aria-label="Next step"
            color="primary"
            onClick={() => props.onNavAction(NavActionEnum.NEXT)}
          >
            <IconSvg icon="chevronRight" />
          </IconButton>
        )}
        <Button
          variant="contained"
          disabled={props.isFormSubmitted}
          onClick={() => props.onNavAction(NavActionEnum.SAVE)}
        >
          SAVE
        </Button>
      </Stack>
    </div>
  )
}

export function NextStepLink(props: NextStepLinkProps) {
  const nextStep = props.steps.find(step => step.id === props.nextStepId)
  if (nextStep === undefined) {
    return <></>
  }
  return (
    <span className="nav-link">
      <a onClick={e => props.onNavAction(nextStep)}>{nextStep.title}</a>
      <IconSvg icon="chevronRight" />
    </span>
  )
}
