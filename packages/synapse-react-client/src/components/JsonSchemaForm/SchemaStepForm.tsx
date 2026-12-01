import {
  CustomFormContext,
  FileHandleWidgetContext,
} from '@/components/JsonSchemaForm/CustomFormContext'
import { JsonSchemaForm } from '@/components/JsonSchemaForm/JsonSchemaForm'
import { FileHandleWidget } from '@/components/JsonSchemaForm/widgets/FileHandleWidget'
import { explainMustCheckErrors } from '@/components/JsonSchemaForm/mustCheckBoolean'
import { getTopLevelPropertyKey } from '@/components/JsonSchemaForm/errorPaths'
import { GeneratedFormStepForRjsf } from '@/utils/jsonschema/generateDataAccessSchema'
import {
  getStepData,
  SchemaData,
  SYNAPSE_FILE_HANDLE_ID_FORMAT,
} from '@/utils/jsonschema/schemaData'
import { FormRef } from '@rjsf/core'
import { ErrorSchema, RJSFSchema, RJSFValidationError } from '@rjsf/utils'
import isEmpty from 'lodash-es/isEmpty'
import { Ref, useCallback, useImperativeHandle, useMemo, useRef } from 'react'

const SCHEMA_STEP_FORM_CONTEXT: CustomFormContext = {
  descriptionVariant: 'inline',
  booleanWidget: 'yesNoRadio',
}

/** Drops the "required" errors of file questions. */
function withoutRequiredFileErrors(
  schema: RJSFSchema,
  errors: RJSFValidationError[],
): RJSFValidationError[] {
  return errors.filter(error => {
    const missingProperty: unknown = error.params?.missingProperty
    if (error.name !== 'required' || typeof missingProperty !== 'string') {
      return true
    }
    const property = schema.properties?.[missingProperty]
    return !(
      typeof property === 'object' &&
      property.format === SYNAPSE_FILE_HANDLE_ID_FORMAT
    )
  })
}

/** A message for each of a step's fields, keyed by the field's top-level property. */
export type FieldErrors = Record<string, string>

/**
 * The errors the step shows for its own validation: without those of fields given a {@link FieldErrors} message, which
 * replaces them, and without "required" file errors when those are ignored.
 */
export function getStepErrors(
  step: GeneratedFormStepForRjsf,
  errors: RJSFValidationError[],
  options: { fieldErrors?: FieldErrors; ignoreRequiredFileAnswers: boolean },
): RJSFValidationError[] {
  const { fieldErrors, ignoreRequiredFileAnswers } = options
  const unreplaced = fieldErrors
    ? errors.filter(error => {
        const key = getTopLevelPropertyKey(error)
        return !key || !Object.hasOwn(fieldErrors, key)
      })
    : errors
  return explainMustCheckErrors(
    step.jsonSchema,
    ignoreRequiredFileAnswers
      ? withoutRequiredFileErrors(step.jsonSchema, unreplaced)
      : unreplaced,
  )
}

/** The field errors as RJSF `extraErrors`, or undefined when there are none. */
function toExtraErrors(fieldErrors?: FieldErrors): ErrorSchema | undefined {
  if (!fieldErrors || isEmpty(fieldErrors)) {
    return undefined
  }
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([key, message]) => [
      key,
      { __errors: [message] },
    ]),
  ) as ErrorSchema
}

/**
 * RJSF fills a `const` property with its value by default, which would check a must-be-true box
 * for the requester; their answers start from what they gave instead.
 */
const DEFAULT_FORM_STATE_BEHAVIOR = { constAsDefaults: 'never' } as const

// A property with this format is a number in the schema, and the widget is chosen by its format
const WIDGETS = { [SYNAPSE_FILE_HANDLE_ID_FORMAT]: FileHandleWidget }

export type SchemaStepFormHandle = {
  /** Validates the step's answers, showing errors against invalid fields. */
  submit: () => void
}

export type SchemaStepFormProps = {
  ref?: Ref<SchemaStepFormHandle>
  step: GeneratedFormStepForRjsf
  schemaData: SchemaData
  onSchemaDataChange: (schemaData: SchemaData) => void
  /** How the step's file questions upload and download files */
  fileHandleWidgetContext: FileHandleWidgetContext
  /** Invoked with the complete answers when the step's answers pass validation. */
  onValid?: (schemaData: SchemaData) => void
  /** Invoked when the step's answers fail validation; the errors are already shown against the fields. */
  onInvalid?: () => void
  /**
   * If true, a required file question does not fail validation. For forms where files cannot be uploaded (the
   * template preview), where such a question could never be answered and would block the step.
   */
  ignoreRequiredFileAnswers?: boolean
  /**
   * Messages shown against the given fields, in place of the errors the step's own validation finds for them. They do
   * not fail the step: the answer that fixes one can be on another step.
   */
  fieldErrors?: FieldErrors
  /** If true, the step's answers cannot be changed, as while they are being submitted */
  disabled?: boolean
}

/**
 * A single step of a form generated from a FormTemplate, rendered as a requester sees it. The answers of all steps
 * are kept in `schemaData`; the step shows and updates only its own.
 */
export default function SchemaStepForm(props: SchemaStepFormProps) {
  const {
    ref,
    step,
    schemaData,
    onSchemaDataChange,
    onValid,
    onInvalid,
    fileHandleWidgetContext,
    ignoreRequiredFileAnswers = false,
    fieldErrors,
    disabled = false,
  } = props
  const formRef = useRef<FormRef<SchemaData>>(null)
  const formContext = useMemo<CustomFormContext>(
    () => ({
      ...SCHEMA_STEP_FORM_CONTEXT,
      fileHandleWidget: fileHandleWidgetContext,
    }),
    [fileHandleWidgetContext],
  )

  useImperativeHandle(ref, () => ({
    submit: () => formRef.current?.submit(),
  }))

  const extraErrors = useMemo(() => toExtraErrors(fieldErrors), [fieldErrors])
  const transformErrors = useCallback(
    (errors: RJSFValidationError[]) =>
      getStepErrors(step, errors, { fieldErrors, ignoreRequiredFileAnswers }),
    [step, fieldErrors, ignoreRequiredFileAnswers],
  )

  return (
    <JsonSchemaForm<SchemaData>
      formRef={formRef}
      schema={step.jsonSchema}
      uiSchema={step.uiSchema}
      formData={getStepData(schemaData, step)}
      formContext={formContext}
      widgets={WIDGETS}
      disabled={disabled}
      defaultFormStateBehavior={DEFAULT_FORM_STATE_BEHAVIOR}
      extraErrors={extraErrors}
      // A field error does not fail the step: the answer that fixes it can be on another step
      extraErrorsAreWarnings
      transformErrors={transformErrors}
      onChange={event =>
        onSchemaDataChange({ ...schemaData, ...event.formData })
      }
      onSubmit={event => onValid?.({ ...schemaData, ...event.formData })}
      onError={onInvalid}
    >
      <></>
    </JsonSchemaForm>
  )
}
