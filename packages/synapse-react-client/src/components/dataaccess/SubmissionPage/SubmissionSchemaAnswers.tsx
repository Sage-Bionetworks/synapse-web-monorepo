import { ErrorBanner } from '@/components/error/ErrorBanner'
import { detectFieldType } from '@/components/FormTemplateEditor/schemaFieldUtils'
import {
  GeneratedSubmissionForm,
  useGeneratedSubmissionForm,
} from '@/synapse-queries/dataaccess/useGeneratedSubmissionForm'
import {
  listResolvedSchemaProperties,
  SUBMISSION_CONTEXT_PROPERTY,
} from '@/utils/jsonschema/submissionContext'
import { isFileHandleIdValue } from '@/utils/jsonschema/schemaData'
import { Skeleton, Stack, Typography } from '@mui/material'
import { RJSFSchema, UiSchema } from '@rjsf/utils'
import { Submission } from '@sage-bionetworks/synapse-types'
import { ReactNode, useMemo } from 'react'
import { DataAccessSubmissionFileHandleLink } from './DataAccessSubmissionFileHandleLink'
import styles from './SubmissionSchemaAnswers.module.scss'

export const NO_RESPONSE_TEXT = 'No response'
export const OTHER_RESPONSES_TITLE = 'Other responses'
export const FILE_PROVIDED_TEXT = 'File provided'
const NO_SCHEMA_DATA: Record<string, unknown> = {}

export type AnsweredField = {
  propertyKey: string
  label: string
  subSchema: RJSFSchema | undefined
}

type AnswerGroup = {
  title: string
  description?: string
  fields: AnsweredField[]
}

function isEmptyAnswer(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  )
}

/** An answer's display text: a choice's `oneOf` title when declared, otherwise the stored value. */
function formatAnswer(subSchema: RJSFSchema | undefined, value: unknown) {
  const option = subSchema?.oneOf?.find(
    o => typeof o === 'object' && o.const === value,
  ) as RJSFSchema | undefined
  if (option?.title) return option.title
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value as string | number | bigint)
}

/**
 * One answer, formatted by its schema. A file answer links to the file when `submissionId` is
 * given, through which the file can be downloaded; otherwise it is only noted as provided.
 */
export function SchemaAnswerValue(props: {
  submissionId?: string
  value: unknown
  subSchema: RJSFSchema | undefined
}): ReactNode {
  const { submissionId, value, subSchema } = props
  if (isEmptyAnswer(value)) {
    return (
      <Typography
        variant="body1"
        sx={{
          color: 'text.secondary',
        }}
      >
        {NO_RESPONSE_TEXT}
      </Typography>
    )
  }
  if (detectFieldType(subSchema) === 'file' && isFileHandleIdValue(value)) {
    return submissionId ? (
      <DataAccessSubmissionFileHandleLink
        submissionId={submissionId}
        fileHandleId={String(value)}
      />
    ) : (
      <Typography variant="body1">{FILE_PROVIDED_TEXT}</Typography>
    )
  }
  const itemSchema = subSchema?.items as RJSFSchema | undefined
  const text = Array.isArray(value)
    ? value.map(item => formatAnswer(itemSchema, item)).join(', ')
    : formatAnswer(subSchema, value)
  return (
    <Typography variant="body1" style={{ whiteSpace: 'pre-line' }}>
      {text}
    </Typography>
  )
}

function toAnsweredField(
  propertyKey: string,
  subSchema: RJSFSchema | undefined,
  uiTitle?: string,
): AnsweredField {
  return {
    propertyKey,
    label: uiTitle ?? subSchema?.title ?? propertyKey,
    subSchema,
  }
}

function toStepGroup({
  jsonSchema,
  uiSchema,
}: GeneratedSubmissionForm['steps'][number]): AnswerGroup {
  return {
    title: String(jsonSchema.title ?? ''),
    description: jsonSchema.description,
    fields: (uiSchema['ui:order'] ?? []).map(propertyKey =>
      toAnsweredField(
        propertyKey,
        jsonSchema.properties?.[propertyKey] as RJSFSchema | undefined,
        (uiSchema[propertyKey] as UiSchema | undefined)?.['ui:title'],
      ),
    ),
  }
}

/** Answers that no step places, labelled by their property in `schema` when it declares one. */
function listUnplacedFields(
  schema: RJSFSchema | undefined,
  schemaData: Record<string, unknown>,
  placedKeys: Set<string>,
): AnsweredField[] {
  const schemaPropertiesByKey = new Map(
    schema
      ? listResolvedSchemaProperties(schema).map(p => [p.propertyKey, p])
      : [],
  )
  return Object.keys(schemaData)
    .filter(key => key !== SUBMISSION_CONTEXT_PROPERTY && !placedKeys.has(key))
    .map(propertyKey =>
      toAnsweredField(
        propertyKey,
        schemaPropertiesByKey.get(propertyKey)?.subSchema,
      ),
    )
}

function buildAnswerGroups(
  form: GeneratedSubmissionForm | undefined,
  schemaData: Record<string, unknown>,
): AnswerGroup[] {
  const stepGroups = form ? form.steps.map(toStepGroup) : []
  const placedKeys = new Set(
    stepGroups.flatMap(g => g.fields.map(f => f.propertyKey)),
  )
  const unplacedFields = listUnplacedFields(
    form?.schema,
    schemaData,
    placedKeys,
  )

  return unplacedFields.length > 0
    ? [...stepGroups, { title: OTHER_RESPONSES_TITLE, fields: unplacedFields }]
    : stepGroups
}

/**
 * The fields answered in `answers`, labelled and ordered by the steps of `forms`. A field placed by
 * several forms takes the first one's label. Answers no form places follow, labelled by the schema
 * of the first form.
 */
export function listAnsweredFields(
  forms: GeneratedSubmissionForm[],
  answers: Record<string, unknown>,
): AnsweredField[] {
  const placedFields = new Map<string, AnsweredField>()
  forms
    .flatMap(form => form.steps.map(toStepGroup))
    .flatMap(group => group.fields)
    .filter(field => field.propertyKey in answers)
    .forEach(field => {
      if (!placedFields.has(field.propertyKey)) {
        placedFields.set(field.propertyKey, field)
      }
    })
  return [
    ...placedFields.values(),
    ...listUnplacedFields(
      forms[0]?.schema,
      answers,
      new Set(placedFields.keys()),
    ),
  ]
}

export type AnswerFieldListProps = {
  fields: AnsweredField[]
  answers: Record<string, unknown>
  /** The submission through which file answers are downloaded. Without it, they are not linked. */
  submissionId?: string
}

/** Each field's label followed by its answer. */
export function AnswerFieldList(props: AnswerFieldListProps) {
  const { fields, answers, submissionId } = props
  return (
    <Stack component="dl" sx={{ gap: 2, m: 0 }}>
      {fields.map(field => (
        <Stack
          key={field.propertyKey}
          className={styles.answer}
          sx={{ gap: 0.5 }}
        >
          <Typography variant="smallText2" component="dt">
            {field.label}
          </Typography>
          <Typography component="dd" sx={{ m: 0 }}>
            <SchemaAnswerValue
              submissionId={submissionId}
              value={answers[field.propertyKey]}
              subSchema={field.subSchema}
            />
          </Typography>
        </Stack>
      ))}
    </Stack>
  )
}

export type SubmissionSchemaAnswerListProps = {
  submissionId: string
  schemaData: Record<string, unknown>
  /** The generated form to group and label answers by. Without it, answers are listed by key. */
  form: GeneratedSubmissionForm | undefined
}

/**
 * Answers grouped and labelled by the steps of `form`. Answers the form does not place in a step
 * are listed under {@link OTHER_RESPONSES_TITLE} so a reviewer never misses submitted data.
 */
export function SubmissionSchemaAnswerList(
  props: SubmissionSchemaAnswerListProps,
) {
  const { submissionId, schemaData, form } = props
  const groups = useMemo(
    () => buildAnswerGroups(form, schemaData),
    [form, schemaData],
  )

  return (
    <Stack sx={{ gap: 4 }}>
      {groups.map((group, index) => (
        // Step titles are not unique, and the list is derived rather than reordered.
        <Stack component="section" key={index} sx={{ gap: 2 }}>
          <Stack className={styles.groupHeading} sx={{ gap: 0.5 }}>
            <Typography variant="headline3">{group.title}</Typography>
            {group.description && (
              <Typography
                variant="body1"
                sx={{
                  color: 'text.secondary',
                }}
              >
                {group.description}
              </Typography>
            )}
          </Stack>
          <AnswerFieldList
            fields={group.fields}
            answers={schemaData}
            submissionId={submissionId}
          />
        </Stack>
      ))}
    </Stack>
  )
}

export type SubmissionSchemaAnswersProps = {
  submission: Submission
}

/**
 * Read-only view of a submission's `schemaData`, grouped and labelled by the steps of the
 * FormTemplate version the submission was made against. If that form cannot be generated, the
 * error is shown alongside the answers listed by key.
 */
export function SubmissionSchemaAnswers(props: SubmissionSchemaAnswersProps) {
  const { submission } = props
  const schemaData = submission.schemaData ?? NO_SCHEMA_DATA
  const { form, isLoading, error } = useGeneratedSubmissionForm(submission)

  return (
    <Stack component="section" sx={{ gap: 2 }}>
      <Typography variant="headline2">Form Responses</Typography>
      {error && <ErrorBanner error={error} />}
      {isLoading ? (
        <Skeleton width={300} />
      ) : (
        <SubmissionSchemaAnswerList
          submissionId={submission.id}
          schemaData={schemaData}
          form={form}
        />
      )}
    </Stack>
  )
}
