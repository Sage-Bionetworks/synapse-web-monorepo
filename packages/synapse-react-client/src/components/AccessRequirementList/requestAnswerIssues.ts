import { GeneratedRequestForm } from '@/synapse-queries/dataaccess/useGeneratedRequestForm'
import { AnswerIssues, findAnswerIssues } from '@/utils/jsonschema/answerIssues'
import {
  SchemaData,
  withoutUnaskedAnswers,
  withSubmissionContext,
} from '@/utils/jsonschema/schemaData'
import { DataAccessRequestType } from '@sage-bionetworks/synapse-client'

/**
 * The answers as they are submitted with the given form: with the submission context, and without answers to questions
 * the form does not ask.
 */
function toSubmittedSchemaData(
  schemaData: SchemaData,
  requestType: DataAccessRequestType,
  form: GeneratedRequestForm,
): SchemaData {
  return withoutUnaskedAnswers(
    withSubmissionContext(form.schema, schemaData, requestType),
    form.steps,
  )
}

/**
 * The issues the server would find with a request's answers if it were submitted with the given form.
 *
 * @param includeUnanswered whether a required question without an answer is an issue
 */
export function findRequestAnswerIssues(
  schemaData: SchemaData,
  requestType: DataAccessRequestType,
  form: GeneratedRequestForm,
  includeUnanswered: boolean,
): AnswerIssues {
  return findAnswerIssues(
    toSubmittedSchemaData(schemaData, requestType, form),
    form.validationSchema,
    includeUnanswered,
  )
}
