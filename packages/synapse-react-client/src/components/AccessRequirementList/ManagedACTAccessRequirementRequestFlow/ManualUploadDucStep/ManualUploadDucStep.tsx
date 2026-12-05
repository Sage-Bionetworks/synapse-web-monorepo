import {
  useGetDataAccessRequestForUpdate,
  useGetDataAccessRequestPreview,
  useSubmitDataAccessRequest,
  useUpdateDataAccessRequest,
  useVoidDataAccessRequestSignature,
} from '@/synapse-queries'
import SynapseClient from '@/synapse-client'
import {
  Alert,
  Box,
  Button,
  DialogActions,
  DialogContent,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import {
  FileHandleAssociateType,
  FileHandleAssociation,
  RestrictableObjectType,
  UploadCallbackResp,
} from '@sage-bionetworks/synapse-types'
import { useState } from 'react'
import IconSvg from '../../../IconSvg/IconSvg'
import { DialogBaseTitle } from '../../../DialogBase'
import { ReviewCollaboratorsAndSigningOfficialAccordion } from '../ReviewCollaboratorsAndSigningOfficialAccordion'
import { UploadDocumentField } from '../UploadDocumentField'
import { longFieldLabelSx } from '../styles'
import { RequestFlowAccessRequirement } from '../requestFlowTypes'
import { getSubmissionErrorMessage } from '../../accessRequirementOutOfDate'
import { AnswersNeedReviewAlert } from '../../AnswersNeedReviewAlert'
import { CurrentFormUnavailableAlert } from '../../CurrentFormUnavailableAlert'
import { useSubmissionCheck } from '../../requestAnswerIssues'

export const ANSWERS_CHANGED_AFTER_ANSWERING_TITLE =
  'This form was updated after you answered it.'

export type ManualUploadDucStepProps = {
  managedACTAccessRequirement: RequestFlowAccessRequirement
  subjectId: string
  subjectType: RestrictableObjectType
  onHide: () => void
  onBackClicked: () => void
  onSubmissionCreated: (submissionId: string) => void
  /**
   * Takes the user to their answers when the current form no longer accepts them, and back to this step once they
   * continue
   */
  onReviewAnswers?: () => void
  /**
   * Optional href override for the "Download DUC for Signatures" anchor. When set, the preview
   * file handle fetch is skipped and this URL is used directly. Used by stories and tests where
   * the portal servlet is not available.
   */
  downloadHrefOverride?: string
}

/**
 * Wizard step shown after the eDUC preview (PORTALS-4377) when the user chooses to manually
 * print, sign, and upload a PDF instead of using electronic signatures. Lets the user download
 * the partially-populated DUC, upload a signed copy, and submit the request.
 */
export default function ManualUploadDucStep(props: ManualUploadDucStepProps) {
  const {
    managedACTAccessRequirement,
    subjectId,
    subjectType,
    onHide,
    onBackClicked,
    onSubmissionCreated,
    onReviewAnswers,
    downloadHrefOverride,
  } = props

  const {
    data: dataAccessRequest,
    isLoading: isLoadingDar,
    refetch: refetchDar,
  } = useGetDataAccessRequestForUpdate(String(managedACTAccessRequirement.id), {
    staleTime: Infinity,
    throwOnError: true,
  })

  const {
    data: previewFileHandle,
    isLoading: isLoadingPreview,
    error: previewError,
  } = useGetDataAccessRequestPreview(dataAccessRequest?.id ?? '', {
    enabled: Boolean(dataAccessRequest?.id) && !downloadHrefOverride,
  })

  const previewFileHandleId = previewFileHandle?.fileHandleId
  const downloadHref =
    downloadHrefOverride ??
    (previewFileHandleId && dataAccessRequest?.id
      ? SynapseClient.getPortalFileHandleServletUrl(
          previewFileHandleId,
          dataAccessRequest.id,
          FileHandleAssociateType.DataAccessRequestAttachment,
        )
      : undefined)

  const [updateDarError, setUpdateDarError] = useState<string | undefined>()
  const [submitDarError, setSubmitDarError] = useState<string | undefined>()
  // From the requester submitting until the answers are checked against the current form
  const [isCheckingForm, setIsCheckingForm] = useState(false)
  // Whether the last submit could not load the form the access requirement uses now
  const [isCurrentFormUnavailable, setIsCurrentFormUnavailable] =
    useState(false)

  const {
    mutate: updateDar,
    mutateAsync: updateDarAsync,
    isPending: isUpdating,
  } = useUpdateDataAccessRequest({
    onError: e => setUpdateDarError(e.reason),
  })

  const { mutateAsync: voidSignatureAsync, isPending: isVoidingSignature } =
    useVoidDataAccessRequestSignature({
      onError: e => setUpdateDarError(e.reason),
    })

  const { mutate: submit, isPending: isSubmitting } =
    useSubmitDataAccessRequest({
      onSuccess: submission => onSubmissionCreated(submission.submissionId),
      onError: e => setSubmitDarError(getSubmissionErrorMessage(e)),
    })

  const { answersNeedAttention, decideNow } = useSubmissionCheck(
    managedACTAccessRequirement,
    dataAccessRequest,
  )

  const accessorChanges = dataAccessRequest?.accessorChanges ?? []
  const pi = dataAccessRequest?.principalInvestigator
  const so = dataAccessRequest?.signingOfficial
  const signedDucFileHandleId = dataAccessRequest?.ducFileHandleId
  const signedDucFileHandleAssociations: FileHandleAssociation[] =
    signedDucFileHandleId && dataAccessRequest?.id
      ? [
          {
            fileHandleId: signedDucFileHandleId,
            associateObjectType:
              FileHandleAssociateType.DataAccessRequestAttachment,
            associateObjectId: dataAccessRequest.id,
          },
        ]
      : []

  const isDownloadDisabled = isLoadingDar || isLoadingPreview || !downloadHref
  const isSubmitDisabled =
    isLoadingDar ||
    !dataAccessRequest ||
    !signedDucFileHandleId ||
    isUpdating ||
    isVoidingSignature ||
    isSubmitting ||
    isCheckingForm ||
    answersNeedAttention

  const handleUpload = async (resp: UploadCallbackResp) => {
    if (!resp.success || !resp.resp || !dataAccessRequest) {
      const errorObj = resp.error as { reason?: unknown } | undefined
      const reason =
        errorObj && typeof errorObj.reason === 'string'
          ? errorObj.reason
          : undefined
      if (reason) {
        setUpdateDarError(reason)
      }
      return
    }
    setUpdateDarError(undefined)
    // The server rejects a manually-uploaded `ducFileHandleId` while a routing is still in flight,
    // so an existing envelope has to be voided first. Generating the preview never creates one, so
    // this only fires for users who actually sent the DUC for signature and then changed their mind.
    const hasSignatureEnvelope = Boolean(
      dataAccessRequest.eDucSignatureEnvelopeId,
    )
    let latestDar = dataAccessRequest
    if (hasSignatureEnvelope) {
      try {
        await voidSignatureAsync({
          requestId: dataAccessRequest.id,
          accessRequirementId: String(managedACTAccessRequirement.id),
        })
      } catch {
        return
      }
      const refreshed = await refetchDar()
      latestDar = refreshed.data ?? dataAccessRequest
    }
    updateDar({
      ...latestDar,
      ducFileHandleId: resp.resp.fileHandleId,
    })
  }

  const handleSubmit = async () => {
    if (!dataAccessRequest) return
    setSubmitDarError(undefined)
    setIsCheckingForm(true)
    const decision = await decideNow(dataAccessRequest)
    setIsCheckingForm(false)
    setIsCurrentFormUnavailable(decision.status === 'formUnavailable')
    // The answers that need attention are shown as the access requirement's query updates
    if (decision.status !== 'ready') return
    // Persist the DAR once more so the submission uses the latest etag.
    const latest = await updateDarAsync(decision.request).catch(() => null)
    if (!latest) return
    submit({
      request: {
        requestId: latest.id,
        requestEtag: latest.etag,
        subjectId,
        subjectType,
      },
      accessRequirementId: String(managedACTAccessRequirement.id),
    })
  }

  return (
    <>
      <DialogBaseTitle title={'Request Access'} onCancel={onHide} />
      <DialogContent>
        <Box>
          <Typography variant={'headline3'} sx={{ mb: 2 }}>
            Submit a signed PDF instead of e-signatures
          </Typography>
          {answersNeedAttention && (
            <AnswersNeedReviewAlert
              title={ANSWERS_CHANGED_AFTER_ANSWERING_TITLE}
              onReviewAnswers={onReviewAnswers}
              sx={{ mb: 2 }}
            />
          )}
          <Typography variant={'body1'} sx={{ ...longFieldLabelSx, mb: 2 }}>
            Instead of signing the Data Use Certificate (DUC) using DocuSign,
            you can download the DUC as a PDF and then upload it after it has
            been signed by your collaborators, your project lead, and your
            Signing Official.
          </Typography>
          <Typography variant={'body1'} sx={{ ...longFieldLabelSx, mb: 3 }}>
            However, we recommend using e-signatures, as it is usually faster,
            and prevents common errors which can result in your request being
            rejected.
          </Typography>

          <Box sx={{ mb: 3 }}>
            <ReviewCollaboratorsAndSigningOfficialAccordion
              accessorChanges={accessorChanges}
              principalInvestigator={pi}
              signingOfficial={so}
              isLoading={isLoadingDar}
            />
          </Box>

          <Typography variant={'headline3'} sx={{ mb: 2 }}>
            Instructions
          </Typography>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            sx={{ gap: 4, alignItems: 'flex-start' }}
          >
            <Box sx={{ flex: 1 }}>
              <Typography variant={'body1'} sx={{ fontWeight: 700, mb: 1 }}>
                Step 1. Download your Data Use Certificate
              </Typography>
              <Typography variant={'body1'} sx={{ ...longFieldLabelSx, mb: 2 }}>
                As a first step, you will need to download a PDF of the Data Use
                Certificate with the names of your Collaborators and Signing
                Official. Make sure the names are correct and complete before
                downloading.
              </Typography>
              <Typography variant={'body1'} sx={{ ...longFieldLabelSx, mb: 2 }}>
                If needed, you can modify the printed list of collaborators by
                adding or removing names on the paper copy before uploading.
              </Typography>
              {previewError ? (
                <Alert severity={'error'}>
                  <strong>
                    Sorry, we couldn&apos;t prepare your DUC for download.
                  </strong>
                  <br />
                  {previewError.reason}
                </Alert>
              ) : (
                <Button
                  component="a"
                  href={downloadHref ?? undefined}
                  target="_blank"
                  rel="noopener"
                  variant={'outlined'}
                  disabled={isDownloadDisabled}
                  endIcon={<IconSvg icon={'download'} wrap={false} />}
                >
                  Download DUC for Signatures
                </Button>
              )}
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography variant={'body1'} sx={{ fontWeight: 700, mb: 1 }}>
                Step 2. Fill out and upload a Data Use Certificate
              </Typography>
              <Typography variant={'body1'} sx={{ ...longFieldLabelSx, mb: 2 }}>
                You must download and fill out a Data Use Certificate (DUC). Be
                sure to upload the completed DUC below.
              </Typography>
              <Typography
                variant={'body1'}
                component={'ol'}
                sx={{ ...longFieldLabelSx, mb: 2, pl: 3 }}
              >
                <li>Download the DUC document.</li>
                <li>
                  Fill out the DUC, following the instructions in the PDF.
                </li>
                <li>
                  Upload the completed certificate using the button below:
                </li>
              </Typography>
              {isLoadingDar ? (
                <Skeleton variant={'rectangular'} width={200} height={36} />
              ) : (
                <UploadDocumentField
                  id={'signed-duc'}
                  documentName={'Signed DUC'}
                  isLoading={isUpdating || isVoidingSignature}
                  uploadCallback={resp => {
                    handleUpload(resp)
                  }}
                  fileHandleAssociations={signedDucFileHandleAssociations}
                />
              )}
            </Box>
          </Stack>

          {updateDarError && (
            <Alert severity={'error'} sx={{ mt: 2 }}>
              <strong>Sorry, we couldn&apos;t save your change.</strong>
              <br />
              {updateDarError}
            </Alert>
          )}
          {submitDarError && (
            <Alert severity={'error'} sx={{ mt: 2 }}>
              <strong>Sorry, we couldn&apos;t submit your request.</strong>
              <br />
              {submitDarError}
            </Alert>
          )}
          {isCurrentFormUnavailable && (
            <CurrentFormUnavailableAlert
              onRetry={() => void handleSubmit()}
              disabled={isSubmitDisabled}
              sx={{ mt: 2 }}
            />
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button variant={'outlined'} onClick={onBackClicked}>
          Back
        </Button>
        <Box sx={{ flexGrow: 1 }} />
        <Button
          variant={'contained'}
          disabled={isSubmitDisabled}
          loading={isSubmitting}
          onClick={() => {
            handleSubmit()
          }}
        >
          Submit Request
        </Button>
      </DialogActions>
    </>
  )
}
