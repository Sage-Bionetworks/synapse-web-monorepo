import { RJSFInputLabelWrapper } from '@/components/JsonSchemaForm/templates/RJSFInputLabel'
import { CustomFormContext } from '@/components/JsonSchemaForm/CustomFormContext'
import { isMustCheckBoolean } from '@/components/JsonSchemaForm/mustCheckBoolean'
import { Grid, InputLabel } from '@mui/material'
import {
  FieldTemplateProps,
  FormContextType,
  getTemplate,
  getUiOptions,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'

export function FieldTemplate<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: FieldTemplateProps<T, S, F>) {
  const {
    id,
    label,
    children,
    errors,
    help,
    description,
    hidden,
    required,
    displayLabel,
    registry,
    uiSchema,
    schema,
    hideError,
    rawErrors,
  } = props
  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const hasDescription = Boolean(uiOptions.description ?? schema.description)

  // The real checkbox widget (formContext.booleanWidget === 'checkbox') renders its own label
  // via MUI's FormControlLabel; only the true/false select and the Yes/No radios need
  // FieldTemplate to force one, since RJSF hides labels for boolean schemas by default.
  const booleanWidget = (registry.formContext as CustomFormContext | undefined)
    ?.booleanWidget
  const usesRealCheckbox = booleanWidget === 'checkbox'
  // In the requester's form, a must-be-true boolean is a checkbox labelled by the field's title,
  // so only its description is shown here.
  const labelledByMustCheck =
    booleanWidget === 'yesNoRadio' && isMustCheckBoolean(schema as RJSFSchema)
  const WrapIfAdditionalTemplate = getTemplate<
    'WrapIfAdditionalTemplate',
    T,
    S,
    F
  >('WrapIfAdditionalTemplate', registry, uiOptions)

  if (hidden) {
    // The `hidden` attribute hides the field on pages without Bootstrap 3, which styles the `hidden` class
    return (
      <div className="hidden" hidden>
        {children}
      </div>
    )
  }
  const classNamesList: string[] = ['form-group', props.classNames || '']
  if (!hideError && rawErrors && rawErrors.length > 0) {
    classNamesList.push('has-error')
  }

  return (
    <WrapIfAdditionalTemplate
      {...props}
      classNames={classNamesList.join(' ').trim()}
    >
      <RJSFInputLabelWrapper<T, S, F>
        // RJSF hides labels for boolean schemas by default; the true/false select and the Yes/No
        // radios don't render their own label, so force one on — the real checkbox widget does.
        hideLabel={
          !(displayLabel || (schema.type === 'boolean' && !usesRealCheckbox))
        }
        fieldLabel={
          labelledByMustCheck ? null : (
            <InputLabel htmlFor={id}>
              {label}
              {required && <span className="required">*</span>}
            </InputLabel>
          )
        }
        description={hasDescription ? description : undefined}
        registry={registry}
      >
        {children}
        <Grid size={12}>{errors}</Grid>
      </RJSFInputLabelWrapper>
      {help}
    </WrapIfAdditionalTemplate>
  )
}
