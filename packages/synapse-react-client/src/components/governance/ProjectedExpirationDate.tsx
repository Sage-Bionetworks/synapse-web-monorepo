import { formatDate } from '@/utils/functions/DateFormatter'
import { Typography } from '@mui/material'
import dayjs from 'dayjs'

export const EXPIRES_ON_IF_APPROVED_TEXT = 'If approved, access will expire on:'
/** The projected expiry is a day, as GWT showed it */
export const PROJECTED_EXPIRATION_DATE_FORMAT = 'dddd, MMMM D, YYYY'

export type ProjectedExpirationDateProps = {
  /** In milliseconds; access that never expires shows nothing */
  expirationPeriod?: number
}

/** The day access approved now would expire */
export default function ProjectedExpirationDate({
  expirationPeriod = 0,
}: ProjectedExpirationDateProps) {
  if (expirationPeriod <= 0) {
    return null
  }
  return (
    <Typography variant="body1">
      {EXPIRES_ON_IF_APPROVED_TEXT}{' '}
      {formatDate(
        dayjs().add(expirationPeriod, 'millisecond'),
        PROJECTED_EXPIRATION_DATE_FORMAT,
      )}
    </Typography>
  )
}
