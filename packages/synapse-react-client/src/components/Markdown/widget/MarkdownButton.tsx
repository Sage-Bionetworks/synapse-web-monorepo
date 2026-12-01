import WideButton from '@/components/styled/WideButton'
import { ButtonProps } from '@mui/material'
import { Link as RouterLink, useInRouterContext } from 'react-router'
import { isFragmentOnlyLink } from '@/utils/functions/IsExternalLink'

export type ButtonLinkWidgetParams = {
  align?: string
  highlight?: string
  url?: string
  text?: string
}

export default function MarkdownButton(
  widgetParamsMapped: ButtonLinkWidgetParams,
) {
  let buttonClasses = ''
  const { align = '', highlight: _highlight = '' } = widgetParamsMapped
  const highlight = _highlight === 'true'
  const alignLowerCase = align.toLowerCase()
  if (alignLowerCase === 'left') {
    buttonClasses += 'floatleft '
  }
  if (alignLowerCase === 'right') {
    buttonClasses += 'floatright '
  }
  const buttonIsCenterAligned = alignLowerCase === 'center'
  const buttonColor = highlight ? 'secondary' : 'neutral'
  const isExternalLink =
    widgetParamsMapped.url?.startsWith('http://') ||
    widgetParamsMapped.url?.startsWith('https://')
  const inRouterContext = useInRouterContext()

  let linkProps: Partial<ButtonProps> & { target?: string; to?: string }

  if (isExternalLink) {
    linkProps = {
      href: widgetParamsMapped.url,
      target: '_blank',
      rel: 'noopener noreferrer',
      component: 'a',
    }
  } else if (
    inRouterContext &&
    !isFragmentOnlyLink(widgetParamsMapped.url ?? '')
  ) {
    // For internal links, if we are in a react-router context, we want to use the RouterLink
    linkProps = {
      to: widgetParamsMapped.url,
      component: RouterLink,
    }
  } else {
    linkProps = {
      href: widgetParamsMapped.url,
      component: 'a',
    }
  }

  const button = (
    <WideButton
      className={buttonClasses}
      variant="contained"
      color={buttonColor}
      {...linkProps}
      sx={{
        '&:hover': {
          backgroundColor: highlight ? undefined : 'secondary.main',
          color: 'white',
        },
        ...(!buttonIsCenterAligned &&
          widgetParamsMapped.url && {
            margin: '20px 20px 20px 0px',
          }),
      }}
    >
      {widgetParamsMapped.text}
    </WideButton>
  )

  return buttonIsCenterAligned ? (
    <span style={{ display: 'block', textAlign: 'center' }}>{button}</span>
  ) : (
    <span>{button}</span>
  )
}
