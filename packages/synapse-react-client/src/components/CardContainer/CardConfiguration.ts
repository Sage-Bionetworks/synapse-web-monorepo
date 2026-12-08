import { CardLink } from '@/components/CardContainer/CardLink'
import { CardActionButtonStyle } from '@/components/GenericCard/CardActionButtonStyleContext'
import {
  ColumnIconConfigs,
  CTACardLink,
  DescriptionConfig,
  LabelLinkConfig,
} from '@/components/CardContainerLogic/CardContainerLogic'

import { TableToGenericCardMapping } from '@/components/GenericCard/TableRowGenericCard'
import { HeaderCardVariant } from '@/components/HeaderCard'
import { ReleaseCardConfig } from '@/components/ReleaseCard/index'
import {
  DATASET,
  FUNDER,
  GENERIC_CARD,
  MEDIUM_USER_CARD,
  OBSERVATION_CARD,
  RELEASE_CARD,
} from '@/utils/SynapseConstants'
import { IconOptions } from '../Icon/Icon'
import { SustainabilityScorecardProps } from '../SustainabilityScorecard'
import { ShareThisPageProps } from '../ShareThisPage'

// Card types with no additional props
type StandardCardTypeConfiguration = {
  /** The type of card to render */
  type: typeof FUNDER | typeof OBSERVATION_CARD | typeof MEDIUM_USER_CARD
}

type ReleaseCardConfiguration = {
  /** The type of card to render */
  type: typeof RELEASE_CARD
  /** Configuration if the card is of RELEASE_CARD type */
  releaseCardConfig: ReleaseCardConfig
}

type DatasetCardConfiguration = {
  /** The type of card to render */
  type: typeof DATASET
  /** Optional configuration for DATASET type */
  genericCardSchema?: TableToGenericCardMapping
}

type GenericCardConfiguration = {
  /** The type of card to render */
  type: typeof GENERIC_CARD
  /** Configuration if the card is of GENERIC_CARD type */
  genericCardSchema: TableToGenericCardMapping
}

/** A card's table row, as passed to the card's custom components. */
export type CardRowProps = {
  /** Mapping of column name to row data index */
  schema: Record<string, number>
  /** The row data */
  data: string[]
}

export type CardPrimaryActionProps = CardRowProps & {
  /** The action the card renders when no `CardPrimaryAction` is configured; may be `null`. */
  defaultAction: React.ReactNode
}

/** The set of props that are common to all card configurations */
export type CommonCardProps = {
  /** The maximum number of labels to initially show in the card footer */
  secondaryLabelLimit?: number
  /** Optional configuration to configure the display/linking of the card's title */
  titleLinkConfig?: CardLink
  /** Optional configuration to configure the display/linking of the card's CTA button(s). Accepts a single config or an array. */
  ctaLinkConfig?: CTACardLink | CTACardLink[]
  /** Optional position of CTA link(s) */
  ctaLinkPosition?: 'right'
  /** Optional configuration to configure the display/linking of the card's secondary labels */
  labelLinkConfig?: LabelLinkConfig
  /** Optional configuration for the description */
  descriptionConfig?: DescriptionConfig
  /** Configuration for mapping values for specific columns to icons */
  columnIconOptions?: ColumnIconConfigs
  /** Can be used to map strings to icon components. */
  iconOptions?: IconOptions
  /** Configuration if the card is of GENERIC_CARD (required) or DATASET (optional) type */
  genericCardSchema?: TableToGenericCardMapping
  /**
   * Optional sustainability scorecard to be displayed on the header card
   */
  sustainabilityScorecard?: SustainabilityScorecardProps
  /**
   * If true, the card(s) will be rendered using the 'HeaderCard' component. Only works for GENERIC_CARD
   * @default false
   */
  isHeader?: boolean
  /**
   * Optional configuration for the ShareThisPage component.
   */
  sharePageLinkButtonProps?: ShareThisPageProps
  /** Optional component that receives schema and data and returns a ReactNode to be rendered next to the card type */
  CardTypeAdornment?: React.ComponentType<CardRowProps>
  /**
   * Optional component that renders a GENERIC_CARD's primary action (the Download or hosting-aware
   * action) in place of the default. It receives the row and the default action, and renders
   * `defaultAction` for rows it doesn't handle.
   */
  CardPrimaryAction?: React.ComponentType<CardPrimaryActionProps>
  /**
   * The variant of the HeaderCard to use, if `isHeader` is true
   * @default 'HeaderCard'
   */
  headerCardVariant?: HeaderCardVariant
  /**
   * Character count threshold for truncating description in collapsible text
   * @default 400
   */
  charCountCutoff?: number
  /**
   * Visual style for the card's action buttons (Download/hosting, Cite As,
   * Croissant, Share): `'button'` (default, compact) or `'chip'` (pill-shaped,
   * with the hosting action as a colored chip).
   * @default 'button'
   */
  actionButtonStyle?: CardActionButtonStyle
}

export type CardConfiguration = CommonCardProps &
  (
    | StandardCardTypeConfiguration
    | GenericCardConfiguration
    | ReleaseCardConfiguration
    | DatasetCardConfiguration
  )
