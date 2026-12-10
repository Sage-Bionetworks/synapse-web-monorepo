import { formatDate } from '@/utils/functions/DateFormatter'
import { Skeleton } from '@mui/material'
import { PublicSubmissionInfo } from '@sage-bionetworks/synapse-client'
import dayjs from 'dayjs'
import MarkdownSynapse from '../Markdown/MarkdownSynapse'
import { SkeletonTable } from '../Skeleton/SkeletonTable'
import { UserBadge } from '../UserCard/UserBadge'

/** The public research project of a submission made without a form template. */
type ResearchProjectPublicValues = {
  institution?: string
  projectLead?: string
  intendedDataUseStatement?: string
}

export type ResearchProjectSubmissionInfoCardProps = {
  /** A row without a templateRef, whose publicValues hold its research project. */
  info: PublicSubmissionInfo
}

/** The Intended Data Use of an approved submission to a ManagedACTAccessRequirement. */
export function ResearchProjectSubmissionInfoCard({
  info,
}: ResearchProjectSubmissionInfoCardProps) {
  const { institution, projectLead, intendedDataUseStatement } =
    info.publicValues as ResearchProjectPublicValues
  const acceptedOn = formatDate(dayjs(info.modifiedOn), 'M/D/YYYY')
  // Each field is public only when the access requirement's Intended Data Use is public
  return (
    <div className="SubmissionInfoCard">
      {projectLead && (
        <>
          <strong> Project Lead: </strong> <span>{projectLead}</span> <br />
        </>
      )}
      {institution && (
        <>
          <strong> Institution: </strong> <span>{institution}</span> <br />
        </>
      )}
      <strong> Data Access Request Submitted By: </strong>{' '}
      <UserBadge userId={info.submittedBy} /> <br />
      {intendedDataUseStatement ? (
        <>
          <strong>
            {' '}
            Intended Data Use Statement &#40;accepted on {acceptedOn}&#41;:
          </strong>
          <MarkdownSynapse markdown={intendedDataUseStatement} />
        </>
      ) : (
        <>
          <strong> Accepted on: </strong>
          {acceptedOn}
        </>
      )}
    </div>
  )
}

export function LoadingSubmissionInfoCard() {
  return (
    <div className="SubmissionInfoCard">
      <SkeletonTable numCols={1} numRows={4} />
      <Skeleton variant="rectangular" width={'100%'} height={80} />
    </div>
  )
}
