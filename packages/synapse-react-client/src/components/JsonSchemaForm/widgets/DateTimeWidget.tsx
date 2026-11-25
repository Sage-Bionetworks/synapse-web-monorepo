import { Widget, WidgetProps } from '@rjsf/utils'
import dayjs, { Dayjs } from 'dayjs'
import DateTimePicker from '../../DateTimePicker/DateTimePicker'

/**
 * The value reported for a partly typed or impossible date. It fails `format: 'date-time'`, so
 * the form shows an error and won't submit until the date is fixed, instead of keeping the
 * previous valid value.
 */
export const INVALID_DATE_TIME = 'Invalid Date'

/**
 * DateTime picker widget compatible with react-jsonschema-form and Synapse Datetime annotations.
 */
export const DateTimeWidget: Widget = ({
  disabled,
  readonly,
  value,
  onChange,
}: WidgetProps) => {
  return (
    <DateTimePicker
      disabled={disabled}
      readOnly={readonly}
      value={typeof value === 'string' && value ? dayjs(value) : null}
      onChange={(newValue: string | Dayjs | null) => {
        if (newValue == null || typeof newValue === 'string') {
          onChange(newValue)
        } else if (!newValue.isValid()) {
          onChange(INVALID_DATE_TIME)
        } else {
          onChange(newValue.toISOString())
        }
      }}
    />
  )
}
