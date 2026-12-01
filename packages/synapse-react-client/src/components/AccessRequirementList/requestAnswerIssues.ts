import { useGetAccessRequirements } from '@/synapse-queries'
import { useSynapseContext } from '@/utils'
import {
  fetchGeneratedRequestForm,
  GeneratedRequestForm,
  useGeneratedRequestForm,
} from '@/synapse-queries/dataaccess/useGeneratedRequestForm'
import { SynapseQueriesContext } from '@/synapse-queries/types'
import { AnswerIssues, findAnswerIssues } from '@/utils/jsonschema/answerIssues'
import {
  getStepPropertyKeys,
  SchemaData,
  withoutUnaskedAnswers,
  withSubmissionContext,
} from '@/utils/jsonschema/schemaData'
import { DataAccessRequestType } from '@sage-bionetworks/synapse-client'
import {
  JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE,
  JsonSchemaAccessRequirement,
  Renewal,
  Request,
} from '@sage-bionetworks/synapse-types'
import isEmpty from 'lodash-es/isEmpty'
import pick from 'lodash-es/pick'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  getRequestType,
  withAnswers,
} from './JsonSchemaAccessRequirementRequestFlow/requesterInformation'
import { RequestFlowAccessRequirement } from './ManagedACTAccessRequirementRequestFlow/requestFlowTypes'

/** An access requirement as it is on the server now, and the form it uses. */
export type CurrentRequestForm = {
  accessRequirement: JsonSchemaAccessRequirement
  form: GeneratedRequestForm
}

/**
 * Refetches an access requirement and fetches the form it uses now. A form is named by a template version, so the cached
 * copy is reused while the access requirement still references it. Resolves to undefined if either cannot be fetched:
 * a copy cached earlier is not evidence that the form is current, so a request must not be submitted with it.
 */
export async function fetchCurrentRequestForm(
  refetchAccessRequirement: () => Promise<{
    data?: JsonSchemaAccessRequirement
    error: unknown
  }>,
  context: Pick<
    SynapseQueriesContext,
    'queryClient' | 'keyFactory' | 'synapseClient'
  >,
  requestType: DataAccessRequestType,
): Promise<CurrentRequestForm | undefined> {
  const { data: accessRequirement, error } = await refetchAccessRequirement()
  if (error || !accessRequirement) {
    return undefined
  }
  try {
    const form = await fetchGeneratedRequestForm(
      context,
      accessRequirement.formTemplateRef,
      requestType,
    )
    return { accessRequirement, form }
  } catch {
    return undefined
  }
}

/**
 * The issues the server would find with a request's answers if it were submitted with the given form, keyed by
 * question. Only questions a step of the form asks are included: an issue with any other property cannot be shown to the
 * requester, so it is left for the server to report.
 *
 * @param includeUnanswered whether a required question without an answer is an issue
 */
export function findRequestAnswerIssues(
  schemaData: SchemaData,
  requestType: DataAccessRequestType,
  form: GeneratedRequestForm,
  includeUnanswered: boolean,
): AnswerIssues {
  const submittedSchemaData = withoutUnaskedAnswers(
    withSubmissionContext(form.schema, schemaData, requestType),
    form.steps,
  )
  return pick(
    findAnswerIssues(
      submittedSchemaData,
      form.validationSchema,
      includeUnanswered,
    ),
    form.steps.flatMap(getStepPropertyKeys),
  )
}

/**
 * Whether a request can be submitted with a form: the questions needing attention, or the request as it is saved
 * before it is submitted.
 */
export type SubmissionDecision<T extends Request | Renewal> =
  /** The form rejects the answers, or leaves a required question unanswered; a message for each, keyed by question */
  | { status: 'needsAttention'; issues: AnswerIssues }
  /**
   * The request to save and submit: without answers to questions the form does not ask, and with only the attachments
   * its remaining answers give
   */
  | { status: 'ready'; request: T }

/**
 * Decides whether a draft request can be submitted with the given form. Every screen that submits a schema-driven
 * request decides with this, so that one definition says which answers and attachments are submitted.
 */
export function decideSubmission<T extends Request | Renewal>(
  draft: T,
  form: GeneratedRequestForm,
): SubmissionDecision<T> {
  const schemaData = draft.schemaData ?? {}
  const issues = findRequestAnswerIssues(
    schemaData,
    getRequestType(draft),
    form,
    true,
  )
  if (!isEmpty(issues)) {
    return { status: 'needsAttention', issues }
  }
  return {
    status: 'ready',
    request: withAnswers(
      draft,
      withoutUnaskedAnswers(schemaData, form.steps),
      form.schema,
    ),
  }
}

/**
 * Checks a request's answers for a step that submits the request after the request wizard. The check made as the step
 * opens tells the requester early what needs attention; the decision made as they submit is the one acted on.
 */
export function useSubmissionCheck(
  accessRequirement: RequestFlowAccessRequirement,
  request: Request | Renewal | undefined,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  const isJsonSchemaAccessRequirement =
    accessRequirement.concreteType ===
    JSON_SCHEMA_ACCESS_REQUIREMENT_CONCRETE_TYPE_VALUE
  const accessRequirementQuery =
    useGetAccessRequirements<JsonSchemaAccessRequirement>(
      accessRequirement.id,
      { enabled: isJsonSchemaAccessRequirement, refetchOnMount: 'always' },
    )
  // A copy cached before this step opened may use an earlier form, so the answers wait for the fetch started on mount
  const currentAccessRequirement = accessRequirementQuery.isFetchedAfterMount
    ? accessRequirementQuery.data
    : undefined
  const { form } = useGeneratedRequestForm(
    currentAccessRequirement?.formTemplateRef,
    request ? getRequestType(request) : undefined,
  )
  const answersNeedAttention = useMemo(
    () =>
      Boolean(
        form &&
        request &&
        decideSubmission(request, form).status === 'needsAttention',
      ),
    [form, request],
  )

  /**
   * Decides whether the given request can be submitted, against the access requirement as it is now. A request for an
   * access requirement that is not schema-driven is submitted as it is.
   */
  async function decideNow<T extends Request | Renewal>(
    requestToSubmit: T,
  ): Promise<SubmissionDecision<T> | { status: 'formUnavailable' }> {
    if (!isJsonSchemaAccessRequirement) {
      return { status: 'ready', request: requestToSubmit }
    }
    const current = await fetchCurrentRequestForm(
      () => accessRequirementQuery.refetch(),
      { queryClient, keyFactory, synapseClient },
      getRequestType(requestToSubmit),
    )
    return current
      ? decideSubmission(requestToSubmit, current.form)
      : { status: 'formUnavailable' }
  }

  return {
    /** Whether the form loaded as the step opened (or since) rejects the answers or leaves a required one unanswered */
    answersNeedAttention,
    decideNow,
  }
}
