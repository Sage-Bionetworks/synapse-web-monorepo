import AccessRequirementList from '@/components/AccessRequirementList/AccessRequirementList'
import { CancelDataAccessRequestConfirmationModal } from '@/components/dataaccess/SubmissionPage/CancelDataAccessRequestConfirmationModal'
import { ApproveSubmissionConfirmationModal } from '@/components/dataaccess/SubmissionPage/ApproveSubmissionConfirmationModal'
import { displayToast } from '@/components/ToastMessage'
import {
  useGetAccessRequirementACL,
  useGetAccessRequirements,
  useGetAccessRequirementWikiPageKey,
} from '@/synapse-queries/dataaccess/useAccessRequirements'
import useGetDataAccessSubmission from '@/synapse-queries/dataaccess/useDataAccessSubmission'
import { useGetThreadForSubmission } from '@/synapse-queries/forum/useThread'
import { useGeneratedSubmissionForm } from '@/synapse-queries/dataaccess/useGeneratedSubmissionForm'
import { getAttachmentsNotInSchemaData } from '@/utils/jsonschema/schemaData'
import { useGetCurrentUserProfile } from '@/synapse-queries/user'
import { useGetUserAccessApproval } from '@/synapse-queries/dataaccess/useAccessApprovals'
import { useMediaPrintOnly } from '@/utils/hooks/useMediaPrintOnly'
import { usePrintWithTitle } from '@/utils/hooks/usePrintWithTitle'
import { ACT_TEAM_ID } from '@/utils/SynapseConstants'
import DownloadIcon from '@mui/icons-material/DownloadTwoTone'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  Grid,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import {
  ACCESS_TYPE,
  ManagedACTAccessRequirement,
  Submission,
  SubmissionState,
} from '@sage-bionetworks/synapse-types'
import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'
import { isEmpty } from 'lodash-es'
import { Fragment, ReactNode, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { SynapseErrorBoundary } from '../../error/ErrorBanner'
import MarkdownSynapse from '../../Markdown/MarkdownSynapse'
import UserOrTeamBadge from '../../UserOrTeamBadge/UserOrTeamBadge'
import { DataAccessSubmissionFileHandleLink } from './DataAccessSubmissionFileHandleLink'
import { SubmissionDetails } from './SubmissionDetails'
import { SubmissionSchemaAnswers } from './SubmissionSchemaAnswers'
import styles from './SubmissionPage.module.scss'
import RejectDataAccessRequestModal from '../RejectDataAccessRequestModal'
import DiscussionThread from '@/components/Forum/DiscussionThread'

dayjs.extend(duration)

export type SubmissionPageProps = {
  /** The ID of the submission to view */
  submissionId: string | number
  /** If true, display reviewer controls on the page */
  isReviewer: boolean // There is currently no API to check if a user has review permissions on a specific submission ID
}

export const SUBMISSION_PRINT_TITLE = 'Data Access Request'
/** The query parameter naming the reply of the submission's thread that the page shows */
export const REPLY_ID_SEARCH_PARAMETER = 'replyid'

const THREAD_BODY =
  'Use this thread to communicate with the reviewers about this access request.'

type AccessRequirementWikiType = {
  accessRequirementId: string
}

function AccessRequirementWiki(props: AccessRequirementWikiType) {
  const { data: wikiPageKey } = useGetAccessRequirementWikiPageKey(
    props.accessRequirementId,
    {
      throwOnError: true,
    },
  )

  return wikiPageKey ? (
    <Accordion
      className="AccessRequirementWikiContainer"
      disableGutters
      square
      variant="outlined"
      slotProps={{ transition: { unmountOnExit: true } }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="headline1" component="h2">
          Access Requirement Wiki
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <MarkdownSynapse
          wikiId={wikiPageKey?.wikiPageId}
          ownerId={wikiPageKey?.ownerObjectId}
          objectType={wikiPageKey?.ownerObjectType}
        />
      </AccordionDetails>
    </Accordion>
  ) : (
    <Skeleton width={'100%'} height={'64px'} />
  )
}

/**
 * returns true iff the userId is a requester and/or listed on the accessor changes on the submission.
 * @param userId
 * @param submission
 */
function isRequesterOnSubmission(userId: string, submission: Submission) {
  return (
    submission.submittedBy === userId ||
    Boolean(submission.accessorChanges.find(acc => acc.userId === userId))
  )
}

/**
 * Page for a Data Access Submission. Supports the following user types:
 *  - ACT member or other designated reviewer can view, and choose to approve or reject.
 *  - Data Access Request submitter can view and modify their own submission.
 *  - Data Access Request requester (who is not a submitter) can view their own submission.
 */
export default function SubmissionPage(props: SubmissionPageProps) {
  const { submissionId, isReviewer } = props
  const { visibleOnPrintClassName, hiddenOnPrintClassName } =
    useMediaPrintOnly()
  const [showRejectionDialog, setShowRejectionDialog] = useState(false)

  const { data: currentUserProfile, isLoading: isLoadingCurrentUserProfile } =
    useGetCurrentUserProfile()

  const { data: submission, isLoading: isLoadingSubmission } =
    useGetDataAccessSubmission(submissionId, {
      throwOnError: true,
    })
  const isRequester = Boolean(
    submission &&
    currentUserProfile &&
    isRequesterOnSubmission(currentUserProfile.ownerId, submission),
  )

  const { data: accessApproval, isLoading: isLoadingAccessApproval } =
    useGetUserAccessApproval(String(submissionId), {
      enabled:
        isRequester &&
        submission &&
        submission.state === SubmissionState.APPROVED,
    })

  const isExpired = Boolean(
    accessApproval && dayjs(accessApproval.expiredOn).isBefore(dayjs()),
  )

  const isSubmitter =
    submission && submission.submittedBy === currentUserProfile?.ownerId

  const { data: accessRequirement, isLoading: isLoadingAccessRequirement } =
    useGetAccessRequirements<ManagedACTAccessRequirement>(
      Number.parseInt(submission?.accessRequirementId!),
      { enabled: !!submission },
    )

  const { data: acl, isLoading: isLoadingACL } = useGetAccessRequirementACL(
    submission?.accessRequirementId!,
    { enabled: !!submission, throwOnError: true },
  )

  const { data: thread } = useGetThreadForSubmission(submissionId)

  const [showUpdateRequestDialog, setShowUpdateRequestDialog] = useState(false)
  const [
    showCancelRequestConfirmationDialog,
    setShowCancelRequestConfirmationDialog,
  ] = useState(false)
  const [showApprovalConfirmation, setShowApprovalConfirmation] =
    useState(false)

  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const replyId = searchParams.get(REPLY_ID_SEARCH_PARAMETER) ?? undefined

  const reviewerIds = acl?.resourceAccess
    .filter(ra => ra.accessType.includes(ACCESS_TYPE.REVIEW_SUBMISSIONS))
    .map(ra => ra.principalId)

  const displayedSubmissionState: ReactNode = useMemo(() => {
    if (submission && !isLoadingAccessApproval) {
      if (isExpired) {
        return 'Expired'
      }
      return submission.state
    }
    return <Skeleton width={100} />
  }, [isExpired, isLoadingAccessApproval, submission])

  const hasSchemaAnswers =
    !!submission?.schemaData && Object.keys(submission.schemaData).length > 0
  // Shares its query with SubmissionSchemaAnswers
  const { form: submissionForm, isLoading: isLoadingSubmissionForm } =
    useGeneratedSubmissionForm(submission)
  // A schema-driven submission lists the files its answers reference in `attachments`, and the answers already link
  // to them. If the form cannot be generated the answers show no links, so every attachment stays listed; while it
  // loads nothing is listed, rather than listing files that are about to be removed.
  const otherAttachments = isLoadingSubmissionForm
    ? []
    : getAttachmentsNotInSchemaData(
        submission?.attachments,
        submissionForm?.schema,
        submission?.schemaData,
      )
  const hasDocuments = Boolean(
    submission?.ducFileHandleId ||
    submission?.irbFileHandleId ||
    otherAttachments.length > 0,
  )
  // A schema-driven submission may carry its documents only as form answers, so an empty
  // Documents heading would sit directly above them.
  const showDocumentsHeading = hasDocuments || !submission?.schemaData

  // Printing before these load would put placeholders in the PDF. Best effort: user names and file names load
  // separately and are not waited for.
  const isReadyToPrint =
    Boolean(submission) &&
    !isLoadingCurrentUserProfile &&
    !isLoadingAccessRequirement &&
    !isLoadingAccessApproval &&
    !isLoadingSubmissionForm
  const printWithTitle = usePrintWithTitle()

  return (
    <Grid
      container={true}
      spacing={4}
      className={`SubmissionPage ${styles.page} ${visibleOnPrintClassName}`}
    >
      {showUpdateRequestDialog && accessRequirement && (
        <AccessRequirementList
          renderAsModal={true}
          accessRequirementFromProps={[accessRequirement]}
          onHide={() => setShowUpdateRequestDialog(false)}
          onSubmissionCreated={submissionId => {
            setShowUpdateRequestDialog(false)
            displayToast('Data access request submitted', 'success', {
              primaryButtonConfig: {
                text: 'View Request',
                onClick: () => {
                  navigate('/submissions/' + submissionId)
                },
              },
            })
          }}
        />
      )}
      <ApproveSubmissionConfirmationModal
        open={showApprovalConfirmation}
        onClose={() => {
          setShowApprovalConfirmation(false)
        }}
        submissionId={String(submissionId)}
      />
      {showRejectionDialog && (
        <RejectDataAccessRequestModal
          // Previously, we used a 'key' prop to reset the modal form when it was opened,
          // but removing the key and re-rendering the JSX achieves the same functionality in a more straightforward way.
          submissionId={submissionId}
          open={showRejectionDialog}
          onClose={() => setShowRejectionDialog(false)}
        />
      )}
      <Grid
        className={`SubmissionSummary ${styles.column}`}
        size={{
          xs: 12,
          sm: 4,
          lg: 3,
        }}
      >
        <Typography
          variant="headline1"
          component="h1"
          className={styles.printTitle}
        >
          {SUBMISSION_PRINT_TITLE}
        </Typography>
        <Typography variant="dataFieldKey" gutterBottom>
          Status
        </Typography>
        <Typography
          variant="headline3"
          sx={{ textTransform: 'uppercase' }}
          gutterBottom
        >
          {displayedSubmissionState}
        </Typography>
        <br />
        {isLoadingSubmission && <Skeleton width={200} />}
        {submission &&
          isReviewer &&
          submission.state === SubmissionState.SUBMITTED && (
            <div className={`ButtonContainer ${hiddenOnPrintClassName}`}>
              <Button
                onClick={() => {
                  setShowApprovalConfirmation(true)
                }}
                color="success"
                variant="contained"
              >
                Approve
              </Button>
              <Button
                onClick={() => {
                  setShowRejectionDialog(true)
                }}
                color="error"
                variant="contained"
              >
                Reject
              </Button>
            </div>
          )}

        {submission && isSubmitter && (
          <div className={`ButtonContainer ${hiddenOnPrintClassName}`}>
            <CancelDataAccessRequestConfirmationModal
              open={showCancelRequestConfirmationDialog}
              submissionId={String(submissionId)}
              accessRequirementId={submission?.accessRequirementId || ''}
              onClose={() => setShowCancelRequestConfirmationDialog(false)}
            />
            {submission.state === SubmissionState.SUBMITTED && (
              <Button
                onClick={() => {
                  setShowCancelRequestConfirmationDialog(true)
                }}
                color="primary"
                variant="outlined"
              >
                Cancel Request
              </Button>
            )}
            {submission.state !== SubmissionState.SUBMITTED && (
              <Button
                onClick={() => {
                  setShowUpdateRequestDialog(true)
                }}
                color="primary"
                variant="outlined"
              >
                {submission.state === SubmissionState.APPROVED
                  ? 'Update'
                  : 'Modify'}{' '}
                Request
              </Button>
            )}
          </div>
        )}
        <div className={`ButtonContainer ${hiddenOnPrintClassName}`}>
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            disabled={!isReadyToPrint}
            // Browsers name the saved PDF after the document title.
            onClick={() =>
              printWithTitle(`${SUBMISSION_PRINT_TITLE} ${submissionId}`)
            }
          >
            Download PDF
          </Button>
        </div>
        {submission ? (
          <SubmissionDetails
            submission={submission}
            accessRequirement={accessRequirement}
            isReviewer={isReviewer}
          />
        ) : (
          <Skeleton width={200} />
        )}
        {isReviewer && (
          <div className={hiddenOnPrintClassName}>
            <Typography variant="dataFieldKey" gutterBottom>
              Assigned Reviewer
            </Typography>
            <Stack>
              {isLoadingACL && <Skeleton width={100} />}
              {!isLoadingACL &&
                !isEmpty(reviewerIds) &&
                reviewerIds!.map(id => {
                  return <UserOrTeamBadge key={id} principalId={id} />
                })}
              {!isLoadingACL && isEmpty(reviewerIds) && (
                <UserOrTeamBadge principalId={ACT_TEAM_ID} />
              )}
            </Stack>
            <br />
          </div>
        )}
        <div className={hiddenOnPrintClassName}>
          <Typography variant="dataFieldKey" gutterBottom>
            Conditions
          </Typography>
          {accessRequirement ? (
            <Typography variant="smallText1" component={'div'} gutterBottom>
              <ul>
                <li>
                  Expiration period:{' '}
                  {dayjs
                    .duration({
                      milliseconds: accessRequirement.expirationPeriod,
                    })
                    .asDays()}{' '}
                  day(s)
                  {accessRequirement.expirationPeriod === 0 &&
                    ' (no expiration)'}
                </li>

                {accessRequirement.isCertifiedUserRequired && (
                  <li>User must be Certified</li>
                )}
                {accessRequirement.isValidatedProfileRequired && (
                  <li>User Profile must be Validated</li>
                )}
                {accessRequirement.isDUCRequired && <li>DUC is required</li>}
                {accessRequirement.isIDURequired && <li>IDU is required</li>}
                {accessRequirement.isIDUPublic && (
                  <li>IDU will be made public</li>
                )}
                {accessRequirement.isIRBApprovalRequired && (
                  <li>IRB Approval is required</li>
                )}
                {accessRequirement.areOtherAttachmentsRequired && (
                  <li>Other attachments are required</li>
                )}
              </ul>
            </Typography>
          ) : (
            <Skeleton width={100} />
          )}
        </div>
      </Grid>
      <Grid
        className={`SubmissionContents ${styles.column}`}
        size={{
          xs: 12,
          sm: 8,
          lg: 9,
        }}
      >
        <Stack sx={{ gap: 2 }}>
          <SynapseErrorBoundary>
            {submission ? (
              <div className={hiddenOnPrintClassName}>
                <AccessRequirementWiki
                  accessRequirementId={submission.accessRequirementId}
                />
              </div>
            ) : (
              <></>
            )}
          </SynapseErrorBoundary>
          {submission?.rejectedReason && (
            <section>
              <Typography variant="headline1" gutterBottom>
                Reason for rejection given by reviewer
              </Typography>
              <hr />
              <Typography
                variant="body1"
                style={{ whiteSpace: 'pre-line' }}
                gutterBottom
              >
                {submission.rejectedReason}
              </Typography>
            </section>
          )}
          <section>
            <Typography variant="headline1" className={hiddenOnPrintClassName}>
              Contents of the Access Request
              <hr />
            </Typography>
            <Stack
              sx={{
                gap: 2,
              }}
            >
              {submission?.researchProjectSnapshot
                ?.intendedDataUseStatement && (
                <section>
                  <Typography variant="headline2" gutterBottom>
                    Intended Data Use Statement
                  </Typography>
                  <Typography
                    variant="body1"
                    style={{ whiteSpace: 'pre-line' }}
                    gutterBottom
                  >
                    {
                      submission.researchProjectSnapshot
                        .intendedDataUseStatement
                    }
                  </Typography>
                </section>
              )}
              {showDocumentsHeading && (
                <Typography variant="headline2" gutterBottom>
                  Documents
                </Typography>
              )}
              {submission?.ducFileHandleId && (
                <section>
                  <Typography variant="smallText2">
                    Data Use Certificate (DUC)
                  </Typography>
                  <DataAccessSubmissionFileHandleLink
                    submissionId={submission.id}
                    fileHandleId={submission.ducFileHandleId}
                  />
                </section>
              )}
              {submission?.irbFileHandleId && (
                <section>
                  <Typography variant="smallText2" gutterBottom>
                    IRB Approval Letter
                  </Typography>
                  <DataAccessSubmissionFileHandleLink
                    submissionId={submission.id}
                    fileHandleId={submission.irbFileHandleId}
                  />
                </section>
              )}
              {submission && otherAttachments.length > 0 && (
                <section>
                  <Typography variant="smallText2" gutterBottom>
                    Other Attachments
                  </Typography>
                  {otherAttachments.map(fileHandleId => (
                    <Fragment key={fileHandleId}>
                      <DataAccessSubmissionFileHandleLink
                        submissionId={submission.id}
                        fileHandleId={fileHandleId}
                      />
                      <br />
                    </Fragment>
                  ))}
                </section>
              )}
              {submission && hasSchemaAnswers && (
                <SubmissionSchemaAnswers submission={submission} />
              )}
            </Stack>
          </section>
          {thread?.id && (
            <div className={hiddenOnPrintClassName}>
              <DiscussionThread
                threadId={thread.id}
                limit={25}
                emptyBodyContent={THREAD_BODY}
                replyId={replyId}
                getReplyUrl={id =>
                  `${window.location.origin}${window.location.pathname}?${REPLY_ID_SEARCH_PARAMETER}=${id}`
                }
                onShowAllReplies={() =>
                  setSearchParams(
                    params => {
                      params.delete(REPLY_ID_SEARCH_PARAMETER)
                      return params
                    },
                    { replace: true },
                  )
                }
              />
            </div>
          )}
        </Stack>
      </Grid>
    </Grid>
  )
}
