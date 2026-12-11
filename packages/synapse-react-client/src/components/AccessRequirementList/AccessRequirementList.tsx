import {
  useGetAccessRequirementsForEntity,
  useGetAccessRequirementsForTeam,
  useSortAccessRequirementIdsByCompletion,
} from '@/synapse-queries'
import {
  storeRedirectURLForOneSageLoginAndGotoURL,
  useSynapseContext,
} from '@/utils'
import { StyledComponent } from '@emotion/styled'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  styled,
  Typography,
  TypographyProps,
} from '@mui/material'
import {
  AccessRequirement,
  ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  JsonSchemaAccessRequirement,
  LOCK_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  Renewal,
  Request,
  RestrictableObjectType,
  SELF_SIGN_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
} from '@sage-bionetworks/synapse-types'
import noop from 'lodash-es/noop'
import groupBy from 'lodash-es/groupBy'
import { ReactNode, useMemo, useState } from 'react'
import { DialogBaseTitle } from '../DialogBase'
import { EntityLink } from '../EntityLink'
import IconSvg from '../IconSvg/IconSvg'
import { displayToast } from '../ToastMessage/ToastMessage'
import UserOrTeamBadge from '../UserOrTeamBadge'
import { AccessRequirementListItem } from './AccessRequirementListItem'
import { useShowAccessRequirementWikiInWizard } from './AccessRequirementListUtils'
import { hasAccessorRequirement } from '../SetBasicAccessRequirementFields/GovernanceUtils'
import {
  isRequestableAccessRequirement,
  RequestableAccessRequirement,
} from '@/utils/types/RequestableAccessRequirement'
import {
  getFirstRequestStep,
  getNextRequestStep,
  getPreviousRequestStep,
  RequestDataStep,
} from './RequestDataStep'
import CancelRequestDataAccess from './ManagedACTAccessRequirementRequestFlow/CancelRequestDataAccess'
import DataAccessRequestAccessorsFilesForm from './ManagedACTAccessRequirementRequestFlow/DataAccessRequestAccessorsFilesForm/DataAccessRequestAccessorsFilesForm'
import JsonSchemaRequestWizard from './JsonSchemaAccessRequirementRequestFlow/JsonSchemaRequestWizard'
import RequestDataAccessSuccess from './ManagedACTAccessRequirementRequestFlow/RequestDataAccessSuccess'
import ResearchProjectForm from './ManagedACTAccessRequirementRequestFlow/ResearchProjectForm/ResearchProjectForm'
import ReviewDucStep from './ManagedACTAccessRequirementRequestFlow/ReviewDucStep/ReviewDucStep'
import EDucPreviewStep from './ManagedACTAccessRequirementRequestFlow/EDucPreviewStep/EDucPreviewStep'
import ManualUploadDucStep from './ManagedACTAccessRequirementRequestFlow/ManualUploadDucStep/ManualUploadDucStep'
import SignatureStatusStep from './ManagedACTAccessRequirementRequestFlow/SignatureStatusStep/SignatureStatusStep'
import AuthenticatedRequirement from './RequirementItem/AuthenticatedRequirement'
import CertificationRequirement from './RequirementItem/CertificationRequirement'
import TwoFactorAuthEnabledRequirement from './RequirementItem/TwoFactorAuthEnabledRequirement'
import ValidationRequirement from './RequirementItem/ValidationRequirement'
import { useOneSageURL } from '@/utils/hooks'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'

export type AccessRequirementListProps = {
  /* if provided, will show this instead of the entity information */
  numberOfFilesAffected?: number
  /* if provided, will show this instead of the entity information or numberOfFilesAffected */
  requestObjectName?: string
  /* If true, this component will render in its own modal */
  renderAsModal?: boolean
  /* Overrides the default dialog title. This only applies if renderAsModal is true */
  dialogTitle?: string
  /* Called when the user rejects the terms of a listed AccessRequirement. If renderAsModal is true, this is also called when the user closes the modal. */
  onHide: () => void
  /* Displays the provided list of access requirements, instead of the ones fetched using the subject ID */
  accessRequirementFromProps?: Array<AccessRequirement>
  /* If provided, displays these actions on when viewing all ARs */
  customDialogActions?: ReactNode
  /* Optional callback invoked if a submission is created via this component */
  onSubmissionCreated?: (submissionId: string) => void
  /**
   * Optionally open the wizard directly at a specific ManagedACTAccessRequirement step instead of
   * the default access requirement list. Useful for deep-link routes and for resuming an in-progress
   * eDUC signature flow (jump straight to `RequestDataStep.SIGNATURE_STATUS`).
   *
   * The `accessRequirement` is bundled with the step because every wizard step
   * requires it — passing them together prevents entering a step with no AR selected.
   *
   * Does not affect the traditional-DUC (non-eDUC) flow, which is entered from the AR list.
   */
  initialWizardEntry?: {
    step: RequestDataStep
    accessRequirement: RequestableAccessRequirement
  }
} & (
  | {
      /**
       * Fetches the access requirements associated with an entity
       * @deprecated Please use `subjectId` and `subjectType`
       */
      entityId: string
    }
  | {
      /**
       * Fetches the access requirements associated with a team
       * @deprecated Please use `subjectId` and `subjectType`
       */
      teamId: string
    }
  | {
      /* The ID of the object for which access is being requested */
      subjectId?: string
      /* The type of the object for which access is being requested */
      subjectType?: RestrictableObjectType
    }
)

const SUPPORTED_ACCESS_REQUIREMENT_TYPES_SORTED: AccessRequirement['concreteType'][] =
  [
    SELF_SIGN_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
    TERMS_OF_USE_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
    MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
    JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
    ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
    LOCK_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  ]

const SUPPORTED_ACCESS_REQUIREMENT_TYPES = new Set<
  AccessRequirement['concreteType']
>(SUPPORTED_ACCESS_REQUIREMENT_TYPES_SORTED)

const DialogSubsectionHeader: StyledComponent<TypographyProps> = styled(
  Typography,
  {
    label: 'DialogSubsectionHeader',
  },
)(({ theme }) => ({
  marginTop: theme.spacing(4),
  marginBottom: theme.spacing(2),
  paddingBottom: theme.spacing(1),
  fontSize: '18px',
  fontWeight: 'bold',
  borderBottom: '1px solid',
  borderColor: theme.palette.grey['200'],
}))

export const checkHasUnsupportedRequirement = (
  accessRequirements: Array<AccessRequirement>,
): boolean => {
  return accessRequirements.some(isARUnsupported)
}

const isARUnsupported = (accessRequirement: AccessRequirement) => {
  return !SUPPORTED_ACCESS_REQUIREMENT_TYPES.has(accessRequirement.concreteType)
}

function getSubjectId(props: AccessRequirementListProps): string | undefined {
  if ('subjectId' in props) return props.subjectId
  if ('entityId' in props) return props.entityId
  if ('teamId' in props) return props.teamId
  return undefined
}

function getSubjectType(
  props: AccessRequirementListProps,
): RestrictableObjectType | undefined {
  if ('subjectType' in props) return props.subjectType
  if ('entityId' in props) return RestrictableObjectType.ENTITY
  if ('teamId' in props) return RestrictableObjectType.TEAM
  return undefined
}

export type RequestDataStepCallbackArgs = {
  step: RequestDataStep
  accessRequirement?: RequestableAccessRequirement
  researchProjectId?: string
  dataAccessRequest?: Request | Renewal
}

/**
 * The AccessRequirementListV2 component renders a set of {@link AccessRequirement}s (either pre-defined, or those applied
 * to an entity, based on provided props).
 *
 * The component shows the user the approval status of each AR and provides a workflow for accepting the terms of or
 * creating a submission for any of the Access Requirements.
 *
 * ### Wizard entry
 *
 * By default the component opens on the AR list ({@link RequestDataStep.SHOW_ALL_ARS}) and the user
 * navigates into the ManagedACT wizard by clicking Request Access on a specific AR.
 *
 * To open the wizard directly at a specific step (for example, to resume an in-progress eDUC signature
 * flow or to serve a deep-link route), pass {@link AccessRequirementListProps.initialWizardEntry} with
 * the target step and the {@link RequestableAccessRequirement} the wizard should operate on.
 */
export default function AccessRequirementList(
  props: AccessRequirementListProps,
) {
  const {
    onHide = noop,
    renderAsModal = false,
    numberOfFilesAffected,
    requestObjectName,
    customDialogActions,
    onSubmissionCreated = noop,
    initialWizardEntry,
  } = props

  const isShowingRequirementsFromProps = 'accessRequirementFromProps' in props

  const subjectId = getSubjectId(props)
  const subjectType = getSubjectType(props)

  const { dialogTitle = 'Data Access Request' } = props
  const { isAuthenticated } = useSynapseContext()
  const [requestDataStep, setRequestDataStep] = useState<RequestDataStep>(
    initialWizardEntry?.step ?? RequestDataStep.SHOW_ALL_ARS,
  )
  const oneSageURL = useOneSageURL()
  const [accessRequirementInWizard, setAccessRequirementInWizard] = useState<
    RequestableAccessRequirement | undefined
  >(initialWizardEntry?.accessRequirement)
  const managedACTAccessRequirement =
    accessRequirementInWizard?.concreteType ===
    MANAGED_ACT_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
      ? accessRequirementInWizard
      : undefined
  const jsonSchemaAccessRequirement =
    accessRequirementInWizard?.concreteType ===
    JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
      ? accessRequirementInWizard
      : undefined
  const [researchProjectId, setResearchProjectId] = useState<string>('')
  const [dataAccessRequest, setDataAccessRequest] = useState<
    Request | Renewal | undefined
  >()
  // The step after the request wizard that the requester left to review their answers, which they return to once they
  // continue
  const [stepAfterReviewingAnswers, setStepAfterReviewingAnswers] = useState<
    RequestDataStep | undefined
  >()

  const showAccessRequirementWikiInWizard =
    useShowAccessRequirementWikiInWizard(accessRequirementInWizard)

  const { data: fetchedRequirementsForTeam } = useGetAccessRequirementsForTeam(
    subjectId!,
    {
      enabled:
        subjectId !== undefined && subjectType === RestrictableObjectType.TEAM,
    },
  )
  const { data: fetchedRequirementsForEntity } =
    useGetAccessRequirementsForEntity(subjectId!, {
      enabled:
        subjectId !== undefined &&
        subjectType === RestrictableObjectType.ENTITY,
    })

  const requirementsFromProps = isShowingRequirementsFromProps
    ? props.accessRequirementFromProps
    : undefined

  const accessRequirements =
    requirementsFromProps ??
    fetchedRequirementsForEntity ??
    fetchedRequirementsForTeam

  /**
   * Set the initial ordering of the Access Requirements to show complete ARs first. The individual AR Item components
   * retrieve and render status independently, so this data only determines ordering. For this reason, the query data
   * should not be invalidated or updated as the user progresses through the workflow.
   */
  const { data: sortedAccessRequirementIds } =
    useSortAccessRequirementIdsByCompletion(
      (accessRequirements ?? []).map(ar => String(ar.id)),
      {
        enabled: !!accessRequirements,
        // Set the stale time to infinity because we don't want to refetch this and change the order
        staleTime: Infinity,
      },
    )

  const sortedGroupedAccessRequirementsByType = useMemo(() => {
    if (accessRequirements && sortedAccessRequirementIds) {
      // SWC-7218: Group by access requirement type
      const groupedAccessRequirementsByType = groupBy(
        accessRequirements,
        'concreteType',
      )
      const sortedByTypeAndStatus =
        SUPPORTED_ACCESS_REQUIREMENT_TYPES_SORTED.flatMap(type => {
          const arsOfType = groupedAccessRequirementsByType[type]
          if (arsOfType) {
            return sortedAccessRequirementIds.map(id =>
              arsOfType.find(ar => id === String(ar.id))!,
            )
          }
          return []
        }).filter((item): item is AccessRequirement => item !== undefined)
      return sortedByTypeAndStatus
    }
    return undefined
  }, [accessRequirements, sortedAccessRequirementIds])

  const requestDataStepCallback = (props: RequestDataStepCallbackArgs) => {
    const {
      accessRequirement,
      step,
      researchProjectId,
      dataAccessRequest: newDataAccessRequest,
    } = props
    if (accessRequirement) {
      // required for every wizard step
      setAccessRequirementInWizard(accessRequirement)
    }
    if (researchProjectId) {
      setResearchProjectId(researchProjectId)
    }
    if (newDataAccessRequest) {
      setDataAccessRequest(newDataAccessRequest)
    }
    setRequestDataStep(step)
  }

  // Each callback is invoked from the step being rendered, so `requestDataStep` is the step being navigated away from
  const goToNextRequestStep = () =>
    requestDataStepCallback({
      step: getNextRequestStep(accessRequirementInWizard!, requestDataStep),
    })
  const goToPreviousRequestStep = () =>
    requestDataStepCallback({
      step: getPreviousRequestStep(accessRequirementInWizard!, requestDataStep),
    })
  /** Takes the requester from a step after the request wizard to their answers, to return there once they continue */
  const reviewAnswersFrom = (step: RequestDataStep) => {
    setStepAfterReviewingAnswers(step)
    requestDataStepCallback({
      step: getFirstRequestStep(accessRequirementInWizard!),
    })
  }
  // Answers are not part of the DUC, and reviewing them changes nothing else, so the requester skips the DUC steps
  const continueAfterRequestWizard = (
    currentAccessRequirement: JsonSchemaAccessRequirement,
  ) => {
    setStepAfterReviewingAnswers(undefined)
    requestDataStepCallback({
      accessRequirement: currentAccessRequirement,
      step:
        stepAfterReviewingAnswers ??
        getNextRequestStep(currentAccessRequirement, requestDataStep),
    })
  }

  const anyARsRequireTwoFactorAuth = accessRequirements?.some(
    accessRequirement =>
      isRequestableAccessRequirement(accessRequirement) &&
      accessRequirement.isTwoFaRequired,
  )

  const anyARsRequireCertification = accessRequirements?.some(
    accessRequirement =>
      hasAccessorRequirement(accessRequirement) &&
      accessRequirement.isCertifiedUserRequired,
  )

  const anyARsRequireProfileValidation = accessRequirements?.some(
    accessRequirement =>
      hasAccessorRequirement(accessRequirement) &&
      accessRequirement.isValidatedProfileRequired,
  )

  const requestDetails = useMemo(() => {
    // Prioritize requestObjectName, then the number of files affected, then the entity/team name
    if (requestObjectName) return requestObjectName
    if (numberOfFilesAffected)
      return (
        <>
          <IconSvg icon="file" sx={{ width: '30px' }} /> {numberOfFilesAffected}{' '}
          File(s)
        </>
      )
    if (
      subjectId !== undefined &&
      subjectType === RestrictableObjectType.ENTITY
    ) {
      return <EntityLink entity={subjectId} />
    } else if (subjectType === RestrictableObjectType.TEAM) {
      return <UserOrTeamBadge principalId={subjectId} />
    } else {
      console.warn(
        `Unhandled case for AccessRequirementList requestDetails: ${subjectType}: ${subjectId}`,
      )
      return <></>
    }
  }, [numberOfFilesAffected, requestObjectName, subjectId, subjectType])

  const dialogWidth =
    [
      RequestDataStep.UPDATE_ACCESSORS_AND_FILES,
      RequestDataStep.UPDATE_RESEARCH_PROJECT,
      RequestDataStep.REVIEW_DUC,
      RequestDataStep.EDUC_PREVIEW,
    ].includes(requestDataStep) && showAccessRequirementWikiInWizard
      ? 'xl'
      : 'md'

  let renderContent: ReactNode
  switch (requestDataStep) {
    case RequestDataStep.UPDATE_RESEARCH_PROJECT:
      renderContent = (
        <ResearchProjectForm
          managedACTAccessRequirement={managedACTAccessRequirement!}
          onSave={researchProject => {
            requestDataStepCallback({
              step: getNextRequestStep(
                managedACTAccessRequirement!,
                requestDataStep,
              ),
              researchProjectId: researchProject.id,
            })
          }}
          onHide={onHide}
        />
      )
      break
    case RequestDataStep.UPDATE_ACCESSORS_AND_FILES:
      renderContent = (
        <DataAccessRequestAccessorsFilesForm
          researchProjectId={researchProjectId}
          managedACTAccessRequirement={managedACTAccessRequirement!}
          subjectId={subjectId ?? ''}
          subjectType={subjectType ?? RestrictableObjectType.ENTITY}
          onHide={onHide}
          onCancel={dataAccessRequestInProgress => {
            requestDataStepCallback({
              step: RequestDataStep.PROMPT_CANCEL,
              dataAccessRequest: dataAccessRequestInProgress,
            })
          }}
          onSubmissionCreated={submissionId => {
            requestDataStepCallback({ step: RequestDataStep.COMPLETE })
            onSubmissionCreated(submissionId)
          }}
          onBackClicked={goToPreviousRequestStep}
          onEDucContinue={
            managedACTAccessRequirement?.eDucTemplateId
              ? goToNextRequestStep
              : undefined
          }
        />
      )
      break
    case RequestDataStep.REVIEW_DUC:
      renderContent = (
        <ReviewDucStep
          managedACTAccessRequirement={accessRequirementInWizard!}
          onHide={onHide}
          onBackClicked={goToPreviousRequestStep}
          onCreateDuc={goToNextRequestStep}
        />
      )
      break
    case RequestDataStep.EDUC_PREVIEW:
      renderContent = (
        <EDucPreviewStep
          managedACTAccessRequirement={accessRequirementInWizard!}
          onHide={onHide}
          onBackClicked={goToPreviousRequestStep}
          onSendForSignature={() => {
            // The signature-status step isn't useful right after routing (0 signatures collected,
            // Submit necessarily disabled), so surface a toast and close the wizard. The user can
            // resume from their in-flight requests table when signatures are ready.
            displayToast(
              'Your DUC has been emailed to your collaborators. You can check signature progress in your access request history.',
              'info',
              {
                primaryButtonConfig: {
                  text: 'View Request History',
                  // Resolves to a same-origin path on synapse.org and to the absolute synapse.org URL when embedded in a portal.
                  href: `${getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)}RequestHistory:default`,
                },
                dismissOnPrimaryButtonClick: true,
              },
            )
            onHide()
          }}
          onManualUpload={goToNextRequestStep}
        />
      )
      break
    case RequestDataStep.MANUAL_UPLOAD_DUC:
      renderContent = (
        <ManualUploadDucStep
          managedACTAccessRequirement={accessRequirementInWizard!}
          subjectId={subjectId ?? ''}
          subjectType={subjectType ?? RestrictableObjectType.ENTITY}
          onHide={onHide}
          onBackClicked={goToPreviousRequestStep}
          onReviewAnswers={() => reviewAnswersFrom(requestDataStep)}
          onSubmissionCreated={submissionId => {
            requestDataStepCallback({ step: RequestDataStep.COMPLETE })
            onSubmissionCreated(submissionId)
          }}
        />
      )
      break
    case RequestDataStep.SIGNATURE_STATUS:
      renderContent = (
        <SignatureStatusStep
          managedACTAccessRequirement={accessRequirementInWizard!}
          subjectId={subjectId ?? ''}
          subjectType={subjectType ?? RestrictableObjectType.ENTITY}
          onHide={onHide}
          onBackClicked={() => {
            // Back from SIGNATURE_STATUS returns to the first step of the request so the user can
            // modify the request. EDUC_PREVIEW is skipped because Send-for-signature toasts and
            // closes the wizard, so users only reach this step from the row-level "Review
            // Signatures and Submit" entry point.
            requestDataStepCallback({
              step: getFirstRequestStep(accessRequirementInWizard!),
            })
          }}
          onReviewAnswers={() => reviewAnswersFrom(requestDataStep)}
          onSubmissionCreated={submissionId => {
            requestDataStepCallback({ step: RequestDataStep.COMPLETE })
            onSubmissionCreated(submissionId)
          }}
        />
      )
      break
    case RequestDataStep.SCHEMA_DRIVEN_REQUEST:
      renderContent = (
        <JsonSchemaRequestWizard
          accessRequirement={jsonSchemaAccessRequirement!}
          subjectId={subjectId ?? ''}
          subjectType={subjectType ?? RestrictableObjectType.ENTITY}
          onHide={onHide}
          onCancel={dataAccessRequestInProgress => {
            requestDataStepCallback({
              step: RequestDataStep.PROMPT_CANCEL,
              dataAccessRequest: dataAccessRequestInProgress,
            })
          }}
          onSubmissionCreated={submissionId => {
            requestDataStepCallback({ step: RequestDataStep.COMPLETE })
            onSubmissionCreated(submissionId)
          }}
          // The wizard decides with the access requirement as it is when the requester finishes; the list's copy may be
          // out of date
          onEDucContinue={continueAfterRequestWizard}
          // A requester who left a later step to review their answers can change only the answers, so that the DUC
          // they signed or uploaded still stands when they return
          answersOnly={stepAfterReviewingAnswers !== undefined}
        />
      )
      break
    case RequestDataStep.PROMPT_CANCEL:
      renderContent = (
        <CancelRequestDataAccess
          modifiedDataAccessRequest={dataAccessRequest}
          onHide={onHide} // for closing dialogs
        />
      )
      break
    case RequestDataStep.PROMPT_LOGIN:
      // Send to OneSage login page
      storeRedirectURLForOneSageLoginAndGotoURL(oneSageURL.toString())
      renderContent = <></>
      break
    case RequestDataStep.COMPLETE:
      renderContent = <RequestDataAccessSuccess onHide={onHide} />
      break
    case RequestDataStep.SHOW_ALL_ARS:
    default:
      renderContent = (
        <>
          {renderAsModal ? (
            <DialogBaseTitle title={dialogTitle} onCancel={onHide} />
          ) : (
            <Typography variant="h5" sx={{ mb: 2 }}>
              {dialogTitle}
            </Typography>
          )}
          <DialogContent>
            <DialogSubsectionHeader variant={'h4'} sx={{ mt: 0 }}>
              What is this request for?
            </DialogSubsectionHeader>
            <Typography variant={'body1'} component={'span'}>
              {requestDetails}
            </Typography>
            <DialogSubsectionHeader variant={'h4'}>
              What do I need to do?
            </DialogSubsectionHeader>
            <AuthenticatedRequirement />
            {anyARsRequireCertification && <CertificationRequirement />}
            {anyARsRequireProfileValidation && <ValidationRequirement />}
            {anyARsRequireTwoFactorAuth && <TwoFactorAuthEnabledRequirement />}
            {sortedGroupedAccessRequirementsByType?.map(accessRequirement => {
              return (
                <AccessRequirementListItem
                  key={accessRequirement.id}
                  accessRequirement={accessRequirement}
                  subjectId={subjectId}
                  subjectType={subjectType}
                  onHide={onHide}
                  onRequestAccess={accessRequirement => {
                    const nextStep = isAuthenticated
                      ? getFirstRequestStep(accessRequirement)
                      : RequestDataStep.PROMPT_LOGIN
                    requestDataStepCallback({
                      accessRequirement,
                      step: nextStep,
                    })
                  }}
                />
              )
            })}
          </DialogContent>
          <DialogActions>
            {customDialogActions || (
              <>
                {renderAsModal && (
                  <Button variant="contained" onClick={onHide}>
                    Close
                  </Button>
                )}
              </>
            )}
          </DialogActions>
        </>
      )
  }

  if (renderAsModal) {
    return (
      <Dialog maxWidth={dialogWidth} fullWidth open={true} onClose={onHide}>
        {renderContent}
      </Dialog>
    )
  }

  return <>{renderContent}</>
}
