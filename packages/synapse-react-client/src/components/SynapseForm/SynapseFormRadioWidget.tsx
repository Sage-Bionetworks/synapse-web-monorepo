import { Widgets } from '@rjsf/mui'
import { RJSFSchema, WidgetProps } from '@rjsf/utils'

/**
 * RJSF's MUI RadioWidget labels its group itself, but JsonSchemaForm's FieldTemplate already shows the field's label,
 * so this hides the widget's own to avoid showing it twice (PORTALS-3246).
 */
export default function SynapseFormRadioWidget<
  T = any,
  S = RJSFSchema,
  F = any,
>(props: WidgetProps) {
  return <Widgets.RadioWidget {...props} hideLabel />
}
