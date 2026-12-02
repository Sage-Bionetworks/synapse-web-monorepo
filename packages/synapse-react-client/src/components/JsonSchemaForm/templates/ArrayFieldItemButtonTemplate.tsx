import { ArrayFieldItemButtonsTemplate as CoreArrayFieldItemButtonsTemplate } from '@rjsf/core'
import {
  ArrayFieldItemButtonsTemplateProps,
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'

/** The `ArrayFieldTemplateItemButtons` component is the template used to render the buttons associated with items of
 * an array. Unlike RJSF's, every item has a button that adds a new item below it.
 *
 * @param props - The `ArrayFieldItemButtonsTemplateProps` props for the component
 */
export default function ArrayFieldItemButtonsTemplate<
  T = any,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = any,
>(props: ArrayFieldItemButtonsTemplateProps<T, S, F>) {
  const { canAdd, disabled, onAddItem, readonly, registry, uiSchema } = props
  const { AddButton } = registry.templates.ButtonTemplates

  return (
    <>
      <CoreArrayFieldItemButtonsTemplate {...props} />
      <AddButton
        disabled={disabled || readonly || !canAdd}
        uiSchema={uiSchema}
        registry={registry}
        aria-label={`Add Item`}
        onClick={onAddItem}
      />
    </>
  )
}
