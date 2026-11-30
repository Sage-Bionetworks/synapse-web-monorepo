import { Widgets } from '@rjsf/mui'
import { RJSFSchema, WidgetProps } from '@rjsf/utils'

/**
 * RJSF's MUI CheckboxesWidget labels its group itself, but JsonSchemaForm's FieldTemplate already shows the field's label,
 * so this hides the widget's own to avoid showing it twice (PORTALS-3246).
 */
export default function SynapseFormCheckboxesWidget<
  T = any,
  S = RJSFSchema,
  F = any,
>(props: WidgetProps) {
  return <Widgets.CheckboxesWidget {...props} hideLabel />
}
