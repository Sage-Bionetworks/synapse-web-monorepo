import {
  useGetAccessRequirements,
  useGetCurrentUserProfile,
  useGetDataAccessRequestForUpdate,
  useSubmitDataAccessRequest,
  useUpdateDataAccessRequest,
} from '@/synapse-queries'
import {
  GeneratedRequestForm,
  useGeneratedRequestForm,
} from '@/synapse-queries/dataaccess/useGeneratedRequestForm'
import { useSynapseContext } from '@/utils'
import {
  Alert,
  Box,
  Button,
  DialogActions,
  DialogContent,
  Skeleton,
  Step,
  StepLabel,
  Stepper,
} from '@mui/material'
import {
  FileHandleAssociateType,
  JsonSchemaAccessRequirement,
  Renewal,
  Request,
  RestrictableObjectType,
  UploadCallbackResp,
} from '@sage-bionetworks/synapse-types'
import { useQueryClient } from '@tanstack/react-query'
import isEmpty from 'lodash-es/isEmpty'
import isEqual from 'lodash-es/isEqual'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DialogBaseTitle } from '../../DialogBase'
import { getSubmissionErrorMessage } from '../accessRequirementOutOfDate'
import { CurrentFormUnavailableAlert } from '../CurrentFormUnavailableAlert'
import {
  RequestCreationRejectedAlert,
  useRequestCreationRejection,
} from '../RequestCreationRejectedAlert'
import {
  CurrentRequestForm,
  decideSubmission,
  fetchCurrentRequestForm,
  findRequestAnswerIssues,
} from '../requestAnswerIssues'
import {
  AnswersNeedAttentionAlert,
  StepWithIssues,
} from './AnswersNeedAttentionAlert'
import { getFirstStepIndexWithIssues, useAnswerIssues } from './useAnswerIssues'
import RequesterInformationFields from './RequesterInformationFields'
import {
  isRequesterInformationComplete,
  buildRequest,
  RequesterInformationValues,
  getRequestType,
  toRequesterInformationValues,
} from './requesterInformation'
import SchemaStepForm, {
  SchemaStepFormHandle,
} from '@/components/JsonSchemaForm/SchemaStepForm'
import { FileHandleWidgetContext } from '@/components/JsonSchemaForm/CustomFormContext'
import {
  fileAnswersChanged,
  getStepTitle,
  SchemaData,
} from '@/utils/jsonschema/schemaData'

export const REQUESTER_INFORMATION_STEP_LABEL = 'Requester information'
const REQUEST_ACCESS_TITLE = 'Request Access'

export type JsonSchemaRequestWizardProps = {
  accessRequirement: JsonSchemaAccessRequirement
  subjectId: string
  subjectType: RestrictableObjectType
  onHide: () => void
  /** Invoked when the user clicks cancel, with the request including unsaved answers. */
  onCancel: (modifiedDataAccessRequest: Request | Renewal) => void
  onSubmissionCreated: (submissionId: string) => void
  /**
   * When set (used for eDUC ARs), completing the last step saves the request and invokes this callback instead of
   * creating a submission. The submission is created later in the eDUC flow.
   */
  onEDucContinue?: () => void
  /**
   * Invoked with the access requirement as the server returned it when the wizard opened, and again with each newer one
   * the wizard moves the requester to. Whether the request continues to the eDUC steps depends on it.
   */
  onAccessRequirementLoaded?: (
    accessRequirement: JsonSchemaAccessRequirement,
  ) => void
}

/**
 * The request wizard for a JsonSchemaAccessRequirement: a fixed step of requester information followed by one step
 * per step of the access requirement's FormTemplate. The form is the one the access requirement uses on the server
 * when the wizard opens, and it is checked again before the requester finishes.
 */
export default function JsonSchemaRequestWizard(
  props: JsonSchemaRequestWizardProps,
) {
  const { onHide, onAccessRequirementLoaded } = props
  const { isAuthenticated, keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  const { data: user } = useGetCurrentUserProfile({ enabled: isAuthenticated })
  const { data: request } = useGetDataAccessRequestForUpdate(
    String(props.accessRequirement.id),
    {
      enabled: isAuthenticated,
      // Infinite staleTime ensures this won't be re-fetched unless explicitly invalidated by a mutation
      staleTime: Infinity,
      throwOnError: true,
    },
  )
  const accessRequirementQuery =
    useGetAccessRequirements<JsonSchemaAccessRequirement>(
      props.accessRequirement.id,
      { refetchOnMount: 'always' },
    )
  // The access requirement the form is generated from: the one fetched on open (never a copy cached before the wizard
  // opened), replaced only by a newer form found when the requester finishes. A later fetch must not swap the form
  // under answers that are not yet saved.
  const [accessRequirement, setAccessRequirement] = useState<
    JsonSchemaAccessRequirement | undefined
  >()
  if (
    !accessRequirement &&
    accessRequirementQuery.isFetchedAfterMount &&
    accessRequirementQuery.data
  ) {
    setAccessRequirement(accessRequirementQuery.data)
  }
  useEffect(() => {
    if (accessRequirement) {
      onAccessRequirementLoaded?.(accessRequirement)
    }
  }, [accessRequirement, onAccessRequirementLoaded])
  const [formChangedDuringSession, setFormChangedDuringSession] =
    useState(false)
  const { form, error: formError } = useGeneratedRequestForm(
    accessRequirement?.formTemplateRef,
    request ? getRequestType(request) : undefined,
  )

  /** The access requirement as it is now and its form; undefined if either cannot be fetched. */
  function fetchCurrentForm(): Promise<CurrentRequestForm | undefined> {
    return fetchCurrentRequestForm(
      () => accessRequirementQuery.refetch(),
      { queryClient, keyFactory, synapseClient },
      getRequestType(request!),
    )
  }

  // Once the form is shown, a failed refetch of the access requirement must not replace it: the requester keeps their
  // answers, and finishing reports that they cannot be checked against the current form
  const loadError =
    (accessRequirement ? null : accessRequirementQuery.error) ?? formError
  if (loadError) {
    return (
      <WizardFrame onHide={onHide}>
        <Alert severity="error">
          The request form could not be loaded. {loadError.reason}
        </Alert>
      </WizardFrame>
    )
  }
  if (!request || !user || !accessRequirement || !form) {
    return (
      <WizardFrame onHide={onHide}>
        <Skeleton variant="rectangular" height={300} />
      </WizardFrame>
    )
  }
  const { templateId, templateVersionNumber } =
    accessRequirement.formTemplateRef
  return (
    <JsonSchemaRequestWizardContent
      // A newer form starts the wizard again, from the answers saved before it was loaded
      key={`${templateId}@${templateVersionNumber}`}
      {...props}
      accessRequirement={accessRequirement}
      request={request}
      currentUserId={user.ownerId}
      form={form}
      formChangedDuringSession={formChangedDuringSession}
      fetchCurrentForm={fetchCurrentForm}
      onFormChanged={newerAccessRequirement => {
        setAccessRequirement(newerAccessRequirement)
        setFormChangedDuringSession(true)
      }}
    />
  )
}

function WizardFrame(props: { onHide: () => void; children: React.ReactNode }) {
  return (
    <>
      <DialogBaseTitle title={REQUEST_ACCESS_TITLE} onCancel={props.onHide} />
      <DialogContent>{props.children}</DialogContent>
    </>
  )
}

type JsonSchemaRequestWizardContentProps = JsonSchemaRequestWizardProps & {
  request: Request | Renewal
  currentUserId: string
  form: GeneratedRequestForm
  /** Whether this form replaced the one the requester was finishing the request with */
  formChangedDuringSession: boolean
  /** Resolves to the access requirement as it is now and its form, or undefined if either cannot be fetched */
  fetchCurrentForm: () => Promise<CurrentRequestForm | undefined>
  /** Replaces this form with the given access requirement's, once the answers are saved */
  onFormChanged: (newerAccessRequirement: JsonSchemaAccessRequirement) => void
}

function JsonSchemaRequestWizardContent(
  props: JsonSchemaRequestWizardContentProps,
) {
  const {
    accessRequirement,
    subjectId,
    subjectType,
    onHide,
    onCancel,
    onSubmissionCreated,
    onEDucContinue,
    request,
    currentUserId,
    form,
    formChangedDuringSession,
    fetchCurrentForm,
    onFormChanged,
  } = props
  const { steps, schema } = form
  const isEDucEnabled = Boolean(accessRequirement.eDucTemplateId)

  const [schemaData, setSchemaData] = useState<SchemaData>(
    request.schemaData ?? {},
  )
  const requestType = getRequestType(request)
  const findIssues = useCallback(
    (answers: SchemaData, includeUnanswered: boolean) =>
      findRequestAnswerIssues(answers, requestType, form, includeUnanswered),
    [requestType, form],
  )
  const answerIssues = useAnswerIssues(
    steps,
    schemaData,
    findIssues,
    formChangedDuringSession ? 'formChanged' : 'resumed',
  )
  const [activeStepIndex, setActiveStepIndex] = useState(() =>
    formChangedDuringSession
      ? (getFirstStepIndexWithIssues(steps, answerIssues.issues) ??
        // Nothing needs attention, so the requester finishes the request
        steps.length)
      : 0,
  )
  const [alertMessage, setAlertMessage] = useState<string | undefined>()
  const [requesterInformation, setRequesterInformation] =
    useState<RequesterInformationValues>(() =>
      toRequesterInformationValues(request, currentUserId),
    )
  const schemaStepFormRef = useRef<SchemaStepFormHandle>(null)
  // The IDs of the file fields whose upload is running. Leaving the step would drop the uploaded file.
  const [uploadingFieldIds, setUploadingFieldIds] = useState<
    ReadonlySet<string>
  >(() => new Set())
  const isUploading = uploadingFieldIds.size > 0
  const onUploadingChange = useCallback(
    (fieldId: string, fieldIsUploading: boolean) =>
      setUploadingFieldIds(previous => {
        const next = new Set(previous)
        if (fieldIsUploading) {
          next.add(fieldId)
        } else {
          next.delete(fieldId)
        }
        return next
      }),
    [],
  )
  // The request as last saved. Saves run one at a time, each built on the previous one's result, so that each carries
  // the latest etag and, once the request is created, its ID.
  const savedRequestRef = useRef(request)
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve())
  // From the requester finishing the request until it is saved and submitted, or they are shown what needs attention
  const [isFinishing, setIsFinishing] = useState(false)
  // Whether the last attempt to finish could not load the form the access requirement uses now
  const [isCurrentFormUnavailable, setIsCurrentFormUnavailable] =
    useState(false)

  const { requestCreationRejection, onUpdateRequestError } =
    useRequestCreationRejection(e => setAlertMessage(e.reason))
  const { mutateAsync: updateRequest, isPending: isSaving } =
    useUpdateDataAccessRequest({ onError: onUpdateRequestError })
  const { mutate: submit, isPending: isSubmitting } =
    useSubmitDataAccessRequest({
      onSuccess: submission => onSubmissionCreated(submission.submissionId),
      onError: e => setAlertMessage(getSubmissionErrorMessage(e)),
    })

  const isBusy = isSaving || isSubmitting || isFinishing
  // Step 0 is the requester information; schema steps follow
  const lastStepIndex = steps.length
  const isLastStep = activeStepIndex === lastStepIndex
  const isRequesterInformationStep = activeStepIndex === 0
  const activeSchemaStep = isRequesterInformationStep
    ? undefined
    : steps[activeStepIndex - 1]

  /**
   * Saves the request built from the last saved one, after any save already in flight settles. Resolves to undefined
   * if the save failed.
   */
  function enqueueSave(
    build: (savedRequest: Request | Renewal) => Request | Renewal,
  ): Promise<Request | Renewal | undefined> {
    const save = saveQueueRef.current.then(async () => {
      // Cleared as this save starts, so that a message left by the save before it is not shown after this one succeeds
      setAlertMessage(undefined)
      try {
        const saved = await updateRequest(build(savedRequestRef.current))
        savedRequestRef.current = saved
        return saved
      } catch {
        // The mutation's onError displays the message
        return undefined
      }
    })
    saveQueueRef.current = save
    return save
  }

  /** Saves the request with the given answers. Resolves to undefined if the save failed. */
  function saveRequest(
    latestSchemaData: SchemaData,
  ): Promise<Request | Renewal | undefined> {
    return enqueueSave(savedRequest =>
      buildRequest(
        savedRequest,
        requesterInformation,
        latestSchemaData,
        schema,
        isEDucEnabled,
      ),
    )
  }

  function onSchemaDataChange(latestSchemaData: SchemaData) {
    setSchemaData(latestSchemaData)
    if (fileAnswersChanged(schema, schemaData, latestSchemaData)) {
      // Save a file answer as soon as it changes: the request must list the file in its attachments before the file can
      // be downloaded through the request, and the file should not be lost if the requester leaves the wizard
      void saveRequest(latestSchemaData)
    }
  }

  const fileHandleWidgetContext = useMemo<FileHandleWidgetContext>(
    () => ({
      answerObject: request.id
        ? {
            associateObjectType:
              FileHandleAssociateType.DataAccessRequestAttachment,
            associateObjectId: String(request.id),
          }
        : undefined,
      answerFileHandleIds: request.attachments ?? [],
      // Any version of the template may list a file, so the files are not filtered by the version of this form
      templateObject: {
        associateObjectType: FileHandleAssociateType.FormTemplateAttachment,
        associateObjectId: accessRequirement.formTemplateRef.templateId,
      },
      // Saves are queued, so answers can change while one is in flight, but not while the request is being finished
      canEdit: !isSubmitting && !isFinishing,
      onUploadingChange,
    }),
    [
      request.id,
      request.attachments,
      accessRequirement.formTemplateRef.templateId,
      isSubmitting,
      isFinishing,
      onUploadingChange,
    ],
  )

  /**
   * Refreshes the access requirement and decides, with the form it uses now, whether the request can be submitted. If
   * it can, saves it as decided and submits it, or continues to the eDUC steps. Otherwise the requester is shown what
   * needs attention: against the newer form if the access requirement now uses one, after saving the answers as they
   * are. If the current form cannot be loaded, nothing is saved or submitted, and the requester can retry.
   */
  async function finishRequest(latestSchemaData: SchemaData) {
    setIsFinishing(true)
    try {
      const current = await fetchCurrentForm()
      setIsCurrentFormUnavailable(!current)
      if (!current) {
        return
      }
      const isNewerForm = !isEqual(
        current.accessRequirement.formTemplateRef,
        accessRequirement.formTemplateRef,
      )
      // Saves already queued settle first, so that the draft decided on carries the latest etag. None is queued while
      // the request is being finished.
      await saveQueueRef.current
      const decision = decideSubmission(
        buildRequest(
          savedRequestRef.current,
          requesterInformation,
          latestSchemaData,
          current.form.schema,
          isEDucEnabled,
        ),
        current.form,
      )
      if (decision.status === 'needsAttention') {
        if (isNewerForm) {
          if (await saveRequest(latestSchemaData)) {
            onFormChanged(current.accessRequirement)
          }
        } else {
          // The server's schema can reject answers that each step accepts, such as a rule across steps
          answerIssues.show(Object.keys(decision.issues), 'beforeSubmit')
          setActiveStepIndex(
            getFirstStepIndexWithIssues(steps, decision.issues)!,
          )
        }
        return
      }
      const saved = await enqueueSave(() => decision.request)
      if (!saved) {
        return
      }
      if (onEDucContinue) {
        onEDucContinue()
        return
      }
      submit({
        request: {
          requestId: saved.id,
          requestEtag: saved.etag,
          subjectId,
          subjectType,
        },
        accessRequirementId: String(accessRequirement.id),
      })
    } finally {
      setIsFinishing(false)
    }
  }

  async function saveAndAdvance(latestSchemaData: SchemaData = schemaData) {
    // Enter in a field also submits the step, so this is guarded as well as the Next button
    if (isUploading || isBusy || requestCreationRejection) {
      return
    }
    if (isLastStep) {
      await finishRequest(latestSchemaData)
      return
    }
    if (await saveRequest(latestSchemaData)) {
      setActiveStepIndex(activeStepIndex + 1)
    }
  }

  function onNextClicked() {
    if (isRequesterInformationStep) {
      void saveAndAdvance()
    } else {
      // Validates the step; onValid is invoked only if the answers are valid
      schemaStepFormRef.current?.submit()
    }
  }

  function onDucUpload(response: UploadCallbackResp) {
    if (response.success && response.resp) {
      const ducFileHandleId = response.resp.fileHandleId
      void enqueueSave(savedRequest => ({
        ...buildRequest(
          savedRequest,
          requesterInformation,
          schemaData,
          schema,
          isEDucEnabled,
        ),
        ducFileHandleId,
      }))
    } else if (response.error) {
      setAlertMessage(response.error.reason)
    }
  }

  const disableNext =
    isBusy ||
    isUploading ||
    Boolean(requestCreationRejection) ||
    (isRequesterInformationStep &&
      !isRequesterInformationComplete(requesterInformation, isEDucEnabled))

  let primaryActionText = 'Next'
  if (isLastStep) {
    primaryActionText = onEDucContinue ? 'Continue' : 'Submit'
  }

  const stepTitles = steps.map((step, index) =>
    // The requester information step comes first, so schema steps start at position 2
    getStepTitle(step, index + 2),
  )
  const stepsWithIssues: StepWithIssues[] = stepTitles
    .map((title, index) => ({
      title,
      issueCount: Object.keys(answerIssues.issuesByStep[index]).length,
    }))
    .filter(step => step.issueCount > 0)

  return (
    <>
      <DialogBaseTitle title={REQUEST_ACCESS_TITLE} onCancel={onHide} />
      <DialogContent>
        {stepsWithIssues.length > 0 && (
          <AnswersNeedAttentionAlert
            steps={stepsWithIssues}
            reason={answerIssues.reason}
            sx={{ mb: 2 }}
          />
        )}
        {steps.length > 0 && (
          <Stepper activeStep={activeStepIndex} sx={{ mb: 3 }}>
            <Step>
              <StepLabel>{REQUESTER_INFORMATION_STEP_LABEL}</StepLabel>
            </Step>
            {stepTitles.map((title, index) => (
              <Step key={index}>
                <StepLabel error={!isEmpty(answerIssues.issuesByStep[index])}>
                  {title}
                </StepLabel>
              </Step>
            ))}
          </Stepper>
        )}
        {isRequesterInformationStep && (
          <RequesterInformationFields
            accessRequirement={accessRequirement}
            request={request}
            values={requesterInformation}
            onChange={changes =>
              setRequesterInformation(previous => ({
                ...previous,
                ...changes,
              }))
            }
            disabled={isBusy}
            isLoading={isBusy}
            onDucUpload={onDucUpload}
          />
        )}
        {activeSchemaStep && (
          <SchemaStepForm
            // Reset the form's validation state when moving between steps
            key={activeStepIndex}
            ref={schemaStepFormRef}
            step={activeSchemaStep}
            schemaData={schemaData}
            onSchemaDataChange={onSchemaDataChange}
            fileHandleWidgetContext={fileHandleWidgetContext}
            fieldErrors={answerIssues.issuesByStep[activeStepIndex - 1]}
            disabled={isSubmitting || isFinishing}
            onValid={latestSchemaData => void saveAndAdvance(latestSchemaData)}
          />
        )}
        {requestCreationRejection && (
          <RequestCreationRejectedAlert
            error={requestCreationRejection}
            identityProviders={accessRequirement.identityProviders}
            sx={{ mt: 2 }}
          />
        )}
        {isCurrentFormUnavailable && isLastStep && (
          <CurrentFormUnavailableAlert
            onRetry={onNextClicked}
            disabled={disableNext}
            sx={{ mt: 2 }}
          />
        )}
        {alertMessage && (
          <Alert severity="error" sx={{ mt: 2 }}>
            <strong>
              Sorry, there is an error in submitting your request.
            </strong>
            <br />
            {alertMessage}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        {!isRequesterInformationStep && (
          <Button
            variant="outlined"
            disabled={isBusy || isUploading}
            onClick={() => setActiveStepIndex(activeStepIndex - 1)}
          >
            Back
          </Button>
        )}
        <Box sx={{ flexGrow: 1 }} />
        <Button
          variant="outlined"
          disabled={isBusy}
          onClick={() =>
            onCancel(
              buildRequest(
                savedRequestRef.current,
                requesterInformation,
                schemaData,
                schema,
                isEDucEnabled,
              ),
            )
          }
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          loading={isBusy}
          disabled={disableNext}
          onClick={onNextClicked}
        >
          {primaryActionText}
        </Button>
      </DialogActions>
    </>
  )
}
