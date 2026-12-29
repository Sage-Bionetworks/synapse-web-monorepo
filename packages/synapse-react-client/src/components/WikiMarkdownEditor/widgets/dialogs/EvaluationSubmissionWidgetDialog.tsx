import { HelpPopover } from '@/components/HelpPopover/HelpPopover'
import { FinderScope } from '@/components/EntityFinder/tree/EntityTree'
import { VersionSelectionType } from '@/components/EntityFinder/VersionSelectionType'
import {
  Box,
  Divider,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@mui/material'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { ReactNode, useState } from 'react'
import type { WikiWidgetDialogProps } from '../WikiWidgetDialogProps'
import { toWidgetMarkup } from '../wikiWidgetMarkup'
import {
  WikiWidgetDialogForm,
  WikiWidgetDialogShell,
} from './WikiWidgetDialogShell'
import {
  FILE_ENTITY_TYPES,
  WikiWidgetEntityFinder,
  WikiWidgetEntityFinderProps,
} from './WikiWidgetEntityFinder'
import { WikiWidgetEntityIdField } from './WikiWidgetEntityIdField'

export const EVALUATION_SUBMISSION_WIDGET_TYPE = 'evalsubmit'
export const LEGACY_JOIN_EVALUATION_WIDGET_TYPE = 'joinevaluation'

const TITLES: Record<string, string> = {
  [EVALUATION_SUBMISSION_WIDGET_TYPE]: 'Submit to Evaluation Queue',
}

export const EVALUATION_SUBMISSION_ERRORS = {
  challengeProject: 'Please select the Synapse project linked to a Challenge.',
  evaluationQueueId: 'Please set the Evaluation Queue ID.',
  formContainer:
    'Please select the Synapse project/folder to look for user form folders.',
  jsonSchema:
    'Please select the Synapse file representing the form json schema.',
  uiSchema: 'Please select the Synapse file representing the form ui schema.',
} as const

export const EVALUATION_SUBMISSION_DEFAULTS = {
  unavailableMessage: 'Join the team to submit to the challenge',
  buttonText: 'Submit to challenge',
} as const

const FORM_HELP_URL = 'https://rjsf-team.github.io/react-jsonschema-form/docs/'

type QueueType = 'challenge' | 'evaluation'
type SubmissionType = 'entity' | 'form'
type FinderTarget = 'project' | 'formContainer' | 'jsonSchema' | 'uiSchema'

type FinderConfiguration = Pick<
  WikiWidgetEntityFinderProps,
  | 'title'
  | 'helpMarkdown'
  | 'promptCopy'
  | 'selectableTypes'
  | 'opensInProject'
  | 'initialScope'
  | 'initialContainer'
>

const FINDERS: Record<FinderTarget, FinderConfiguration> = {
  project: {
    title: 'Find Project',
    helpMarkdown:
      'Search or Browse Synapse to find a Project to display a Challenge Evaluation submission button',
    promptCopy: 'Find a Project to create a submission button',
    selectableTypes: [EntityType.project],
    initialScope: FinderScope.ALL_PROJECTS,
    initialContainer: 'root',
  },
  formContainer: {
    selectableTypes: [EntityType.project, EntityType.folder],
    opensInProject: false,
  },
  jsonSchema: { selectableTypes: FILE_ENTITY_TYPES, opensInProject: false },
  uiSchema: { selectableTypes: FILE_ENTITY_TYPES, opensInProject: false },
}

function EvaluationSubmissionWidgetForm(
  props: WikiWidgetDialogProps & { widgetType: string },
): ReactNode {
  const { initialParams = {}, widgetType, wikiPage, onApply, onCancel } = props
  // As in SynapseWebClient, an evaluation ID wins over a project ID when a widget has both.
  const [queueType, setQueueType] = useState<QueueType>(
    initialParams.evaluationId !== undefined ? 'evaluation' : 'challenge',
  )
  const [submissionType, setSubmissionType] = useState<SubmissionType>(
    initialParams.formContainerId !== undefined ? 'form' : 'entity',
  )
  const [entityIds, setEntityIds] = useState<Record<FinderTarget, string>>({
    project: initialParams.projectId ?? '',
    formContainer: initialParams.formContainerId ?? '',
    jsonSchema: initialParams.jsonSchemaId ?? '',
    uiSchema: initialParams.uiSchemaId ?? '',
  })
  const [evaluationId, setEvaluationId] = useState(
    initialParams.evaluationId ?? '',
  )
  const [unavailableMessage, setUnavailableMessage] = useState(
    initialParams.unavailableMessage ??
      EVALUATION_SUBMISSION_DEFAULTS.unavailableMessage,
  )
  const [buttonText, setButtonText] = useState(
    initialParams.buttonText ?? EVALUATION_SUBMISSION_DEFAULTS.buttonText,
  )
  const [finderTarget, setFinderTarget] = useState<FinderTarget>()

  const isForm = submissionType === 'form'

  const onSave = () => {
    if (queueType === 'challenge' && entityIds.project === '') {
      return EVALUATION_SUBMISSION_ERRORS.challengeProject
    }
    if (queueType === 'evaluation' && evaluationId === '') {
      return EVALUATION_SUBMISSION_ERRORS.evaluationQueueId
    }
    if (isForm) {
      if (entityIds.formContainer === '') {
        return EVALUATION_SUBMISSION_ERRORS.formContainer
      }
      if (entityIds.jsonSchema === '') {
        return EVALUATION_SUBMISSION_ERRORS.jsonSchema
      }
      if (entityIds.uiSchema === '') {
        return EVALUATION_SUBMISSION_ERRORS.uiSchema
      }
    }
    const params: Record<string, string> = { ...initialParams, buttonText }
    if (queueType === 'challenge') {
      params.projectId = entityIds.project
      delete params.evaluationId
    } else {
      delete params.projectId
      params.evaluationId = evaluationId
    }
    if (isForm) {
      params.formContainerId = entityIds.formContainer
      params.jsonSchemaId = entityIds.jsonSchema
      params.uiSchemaId = entityIds.uiSchema
    } else {
      delete params.formContainerId
      delete params.jsonSchemaId
      delete params.uiSchemaId
    }
    params.unavailableMessage = unavailableMessage
    onApply(toWidgetMarkup({ widgetType, params }))
    return undefined
  }

  return (
    <WikiWidgetDialogForm onCancel={onCancel} onSave={onSave}>
      <Stack sx={{ gap: 2 }}>
        <RadioGroup
          aria-label="Evaluation queue"
          value={queueType}
          onChange={e => setQueueType(e.target.value as QueueType)}
        >
          <FormControlLabel
            value="challenge"
            control={<Radio />}
            label="Challenge Queue(s)"
          />
          {queueType === 'challenge' && (
            <Box sx={{ ml: 4, my: 1 }}>
              <WikiWidgetEntityIdField
                label="Challenge Project"
                value={entityIds.project}
                findButtonText="Find Project"
                onFind={() => setFinderTarget('project')}
                size="small"
                margin="none"
              />
            </Box>
          )}
          <FormControlLabel
            value="evaluation"
            control={<Radio />}
            label="Single Evaluation Queue"
          />
          {queueType === 'evaluation' && (
            <Box sx={{ ml: 4, my: 1 }}>
              <TextField
                label="Evaluation Queue ID"
                placeholder="e.g. 9614271"
                value={evaluationId}
                onChange={e => setEvaluationId(e.target.value)}
                fullWidth
                size="small"
              />
            </Box>
          )}
        </RadioGroup>
        <Divider />
        <RadioGroup
          aria-label="Submission"
          value={submissionType}
          onChange={e => setSubmissionType(e.target.value as SubmissionType)}
        >
          <FormControlLabel
            value="entity"
            control={<Radio />}
            label="User to submit a Synapse Entity (e.g. a File) that they have created"
          />
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <FormControlLabel
              value="form"
              control={<Radio />}
              label="User to fill out a form and submit their answers"
            />
            <HelpPopover
              markdownText="Present a custom HTML form to the user to fill out during submission.  Form is built using a JSON schema."
              helpUrl={FORM_HELP_URL}
              placement="bottom"
            />
          </Stack>
        </RadioGroup>
        {isForm && (
          <Stack sx={{ ml: 4, gap: 2 }}>
            <WikiWidgetEntityIdField
              label="Parent Container (Project/Folder)"
              value={entityIds.formContainer}
              findButtonText="Find Container"
              onFind={() => setFinderTarget('formContainer')}
              size="small"
              margin="none"
              help={
                <HelpPopover
                  markdownText="This should contain a subfolder for each submitter.  The subfolder name must match the submitters user_id. Submitter must have permission to create files in their folder (form data files)."
                  placement="bottom"
                />
              }
            />
            <WikiWidgetEntityIdField
              label="JSON Schema file"
              value={entityIds.jsonSchema}
              findButtonText="Find File"
              onFind={() => setFinderTarget('jsonSchema')}
              size="small"
              margin="none"
            />
            <WikiWidgetEntityIdField
              label="UI Schema file"
              value={entityIds.uiSchema}
              findButtonText="Find File"
              onFind={() => setFinderTarget('uiSchema')}
              size="small"
              margin="none"
            />
          </Stack>
        )}
        <Divider />
        <TextField
          label="Evaluation Queue unavailable message"
          value={unavailableMessage}
          onChange={e => setUnavailableMessage(e.target.value)}
          fullWidth
        />
        <TextField
          label="Button text"
          value={buttonText}
          onChange={e => setButtonText(e.target.value)}
          fullWidth
        />
      </Stack>
      {finderTarget && (
        <WikiWidgetEntityFinder
          open
          wikiPage={wikiPage}
          selectMultiple={false}
          versionSelection={VersionSelectionType.DISALLOWED}
          {...FINDERS[finderTarget]}
          onConfirm={selected => {
            const targetId = selected[0]?.targetId
            if (targetId) {
              setEntityIds(ids => ({ ...ids, [finderTarget]: targetId }))
            }
            setFinderTarget(undefined)
          }}
          onCancel={() => setFinderTarget(undefined)}
        />
      )}
    </WikiWidgetDialogForm>
  )
}

/**
 * Inserts or edits an `evalsubmit` widget, a button to submit to a challenge's or a single evaluation
 * queue. It also edits the legacy `joinevaluation` widget, keeping that type.
 */
export default function EvaluationSubmissionWidgetDialog(
  props: WikiWidgetDialogProps,
): ReactNode {
  const widgetType = props.widgetType ?? EVALUATION_SUBMISSION_WIDGET_TYPE
  return (
    <WikiWidgetDialogShell
      open={props.open}
      title={TITLES[widgetType] ?? 'Widget'}
      onCancel={props.onCancel}
    >
      <EvaluationSubmissionWidgetForm {...props} widgetType={widgetType} />
    </WikiWidgetDialogShell>
  )
}
