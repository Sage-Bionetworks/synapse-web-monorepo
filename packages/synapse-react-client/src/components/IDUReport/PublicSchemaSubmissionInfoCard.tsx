import {
  AnswerFieldList,
  listAnsweredFields,
} from '@/components/dataaccess/SubmissionPage/SubmissionSchemaAnswers'
import { ErrorBanner } from '@/components/error/ErrorBanner'
import {
  GeneratedSubmissionForm,
  useGeneratedTemplateForm,
} from '@/synapse-queries/dataaccess/useGeneratedSubmissionForm'
import { formatDate } from '@/utils/functions/DateFormatter'
import { Skeleton, Stack } from '@mui/material'
import {
  DataAccessRequestType,
  PublicSubmissionInfo,
} from '@sage-bionetworks/synapse-client'
import dayjs from 'dayjs'
import { useMemo } from 'react'
import { UserBadge } from '../UserCard/UserBadge'

export type PublicSchemaSubmissionInfoCardProps = {
  /** A row with a templateRef, whose publicValues hold the public answers to that template. */
  info: PublicSubmissionInfo
}

/**
 * The public answers of an approved submission made against a FormTemplate, labelled by the
 * template version the submission was made against.
 */
export function PublicSchemaSubmissionInfoCard(
  props: PublicSchemaSubmissionInfoCardProps,
) {
  const { info } = props
  const publicValues = info.publicValues as Record<string, unknown>
  // The row does not record whether it was a renewal, and a template field can be shown on only a
  // request or only a renewal, so the forms of both label the answers
  const requestForm = useGeneratedTemplateForm(
    info.templateRef,
    DataAccessRequestType.REQUEST,
  )
  const renewalForm = useGeneratedTemplateForm(
    info.templateRef,
    DataAccessRequestType.RENEWAL,
  )
  const error = requestForm.error ?? renewalForm.error
  const isLoading = requestForm.isLoading || renewalForm.isLoading
  const fields = useMemo(() => {
    const forms = [requestForm.form, renewalForm.form].filter(
      (form): form is GeneratedSubmissionForm => form != null,
    )
    return listAnsweredFields(forms, publicValues)
  }, [requestForm.form, renewalForm.form, publicValues])

  return (
    <Stack className="SubmissionInfoCard" sx={{ gap: 1 }}>
      <div>
        <strong> Data Access Request Submitted By: </strong>{' '}
        <UserBadge userId={info.submittedBy} />
      </div>
      <div>
        <strong> Accepted on: </strong>
        {formatDate(dayjs(info.modifiedOn), 'M/D/YYYY')}
      </div>
      {error && <ErrorBanner error={error} />}
      {isLoading ? (
        <Skeleton width={300} />
      ) : (
        <AnswerFieldList fields={fields} answers={publicValues} />
      )}
    </Stack>
  )
}
