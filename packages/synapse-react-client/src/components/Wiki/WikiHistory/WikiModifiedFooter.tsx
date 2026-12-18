import { formatDate } from '@/utils/functions/DateFormatter'
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown'
import KeyboardArrowRight from '@mui/icons-material/KeyboardArrowRight'
import { Box, Button, Collapse, Typography } from '@mui/material'
import dayjs from 'dayjs'
import { useId, useState } from 'react'
import { WikiHistory, WikiHistoryProps } from './WikiHistory'

export type WikiModifiedFooterProps = WikiHistoryProps & {
  createdOn: string
  modifiedOn: string
  children?: never
}

/**
 * When a wiki page was created and last modified, with its revision history on demand.
 */
export function WikiModifiedFooter(props: WikiModifiedFooterProps) {
  const { createdOn, modifiedOn, ...historyProps } = props
  const [showHistory, setShowHistory] = useState(false)
  const historyId = useId()

  return (
    <Box sx={{ mt: 2 }}>
      <Typography
        variant="body2"
        sx={{ color: 'grey.700', fontStyle: 'italic' }}
      >
        Wiki created on {formatDate(dayjs(createdOn))} and last modified on{' '}
        {formatDate(dayjs(modifiedOn))}
      </Typography>
      <Button
        variant="text"
        size="small"
        startIcon={showHistory ? <KeyboardArrowDown /> : <KeyboardArrowRight />}
        aria-expanded={showHistory}
        aria-controls={historyId}
        onClick={() => setShowHistory(show => !show)}
      >
        Wiki Revision History
      </Button>
      <Collapse in={showHistory} unmountOnExit id={historyId}>
        <WikiHistory {...historyProps} />
      </Collapse>
    </Box>
  )
}

export default WikiModifiedFooter
