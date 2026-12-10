import { useGetFormTemplateVersion } from '@/synapse-queries/dataaccess/useFormTemplate'
import { useGetRegisteredSchema } from '@/synapse-queries/jsonschema/useSchema'
import {
  GeneratedFormSchemaForRjsf,
  generateDataAccessSchema,
} from '@/utils/jsonschema/generateDataAccessSchema'
import { RJSFSchema } from '@rjsf/utils'
import {
  DataAccessRequestType,
  FormTemplateReference,
} from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { Submission } from '@sage-bionetworks/synapse-types'
import { useMemo } from 'react'

export class MissingFormTemplateRefError extends Error {
  constructor() {
    super('The form template used for this submission could not be determined.')
  }
}

export type GeneratedSubmissionForm = GeneratedFormSchemaForRjsf & {
  /** The template's registered JSON Schema, used to label answers outside the generated steps. */
  schema: RJSFSchema
}

export type GeneratedTemplateFormResult = {
  form: GeneratedSubmissionForm | undefined
  isLoading: boolean
  error: SynapseClientError | undefined
}

export type GeneratedSubmissionFormResult = Omit<
  GeneratedTemplateFormResult,
  'error'
> & {
  error: SynapseClientError | MissingFormTemplateRefError | undefined
}

/**
 * Generate the read-only form that labels answers made against a FormTemplate version. Idle while
 * `templateRef` is undefined.
 */
export function useGeneratedTemplateForm(
  templateRef: FormTemplateReference | undefined,
  requestType: DataAccessRequestType,
): GeneratedTemplateFormResult {
  const templateQuery = useGetFormTemplateVersion(
    templateRef?.templateId,
    templateRef?.templateVersionNumber,
  )
  const schemaId = templateQuery.data?.schema$id
  const schemaQuery = useGetRegisteredSchema(schemaId ?? '', {
    enabled: !!schemaId,
  })

  const template = templateQuery.data
  const schema = schemaQuery.data as RJSFSchema | undefined

  const form = useMemo<GeneratedSubmissionForm | undefined>(() => {
    if (!template || !schema) return undefined
    return {
      ...generateDataAccessSchema(template, schema, requestType),
      schema,
    }
  }, [template, schema, requestType])

  return {
    form,
    isLoading:
      templateRef != null && (templateQuery.isLoading || schemaQuery.isLoading),
    error: templateQuery.error ?? schemaQuery.error ?? undefined,
  }
}

/**
 * Generate the read-only form for a submission's `schemaData` from the FormTemplate version the
 * submission was made against. Idle when the submission has no `schemaData`.
 */
export function useGeneratedSubmissionForm(
  submission: Submission | undefined,
): GeneratedSubmissionFormResult {
  const hasSchemaData = submission?.schemaData != null
  // The template version in effect when the submission was created, not the one its Access
  // Requirement references now
  const templateRef = hasSchemaData ? submission?.formTemplateRef : undefined
  const requestType = submission?.isRenewalSubmission
    ? DataAccessRequestType.RENEWAL
    : DataAccessRequestType.REQUEST

  const result = useGeneratedTemplateForm(templateRef, requestType)

  if (hasSchemaData && !templateRef) {
    return {
      form: undefined,
      isLoading: false,
      error: new MissingFormTemplateRefError(),
    }
  }
  return result
}
