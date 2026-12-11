import HelpIcon from '@mui/icons-material/Help'
import { alpha, Button, SxProps, Theme } from '@mui/material'
import { ReactNode, useState } from 'react'
import { ActionPanel } from '../ActionPanel/ActionPanel'
import { ConfirmationDialog } from '../ConfirmationDialog/ConfirmationDialog'

export const HOW_TO_USE_QUERY_BUILDER_CONFIRM_TEXT = 'Got it'

const howToUseButtonSx: SxProps<Theme> = theme => {
  const colors = {
    color: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.1),
  }
  return {
    ...colors,
    flexShrink: 0,
    fontWeight: 700,
    // The theme's contained hover style switches to the contrast text color, which is unreadable on this light fill.
    '&:hover, &:visited': {
      ...colors,
      backgroundColor: alpha(theme.palette.primary.main, 0.2),
    },
  }
}

const confirmButtonSx: SxProps<Theme> = {
  backgroundColor: 'greyV2.100',
  color: 'grey.900',
  '&:hover, &:visited': { backgroundColor: 'greyV2.200', color: 'grey.900' },
}

function HowToUseQueryBuilderContent() {
  return (
    <ul>
      <li>
        <strong>Condition groups</strong> combine their items with one AND or OR
        — mixed logic is expressed by nesting a condition group, not by mixing
        operators in one list.
      </li>
      <li>
        Add <strong>Exclude (NOT)</strong> to a condition group to exclude
        everything inside it — including a single condition you want to exclude.
      </li>
      <li>
        A <strong>condition</strong> filters one property — click its property,
        operator, or values to change them.
      </li>
      <li>
        <strong>Drag</strong> rows to reorder them or move them into a different
        condition group; moving into a different condition group changes the
        logic.
      </li>
      <li>
        The <strong>Query Summary</strong> at the top of the Query Builder
        always shows the whole query in plain English or SQL.
      </li>
      <li>
        Click <strong>Update Results</strong> at the bottom of the Query Builder
        to run your new query.
      </li>
    </ul>
  )
}

export type QueryBuilderHelpBannerProps = {
  title: ReactNode
  description: ReactNode
  /** Labels both the button that opens the Query Builder instructions and the instructions dialog. */
  howToUseTitle: string
}

/**
 * Introduces a page built around the Query Builder, with a button that opens instructions for using it.
 */
export function QueryBuilderHelpBanner(props: QueryBuilderHelpBannerProps) {
  const { title, description, howToUseTitle } = props
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  return (
    <>
      <ActionPanel
        title={title}
        description={description}
        action={
          <Button
            variant="contained"
            disableElevation
            startIcon={<HelpIcon />}
            sx={howToUseButtonSx}
            onClick={() => setIsHelpOpen(true)}
          >
            {howToUseTitle}
          </Button>
        }
      />
      <ConfirmationDialog
        open={isHelpOpen}
        title={howToUseTitle}
        content={<HowToUseQueryBuilderContent />}
        hasCloseButton={false}
        hasCancelButton={false}
        onCancel={() => setIsHelpOpen(false)}
        onConfirm={() => setIsHelpOpen(false)}
        confirmButtonProps={{
          children: HOW_TO_USE_QUERY_BUILDER_CONFIRM_TEXT,
          disableElevation: true,
          sx: confirmButtonSx,
        }}
      />
    </>
  )
}
