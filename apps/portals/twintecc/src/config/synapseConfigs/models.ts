import type { CardConfiguration } from 'synapse-react-client/components/CardContainer/CardConfiguration'
import type { TableToGenericCardMapping } from 'synapse-react-client/components/GenericCard/TableRowGenericCard'
import type { SearchQueryWrapperPlotNavProps } from 'synapse-react-client/components/SearchQueryWrapperPlotNav/SearchQueryWrapperPlotNav'
import {
  MODEL,
  GENERIC_CARD,
} from 'synapse-react-client/utils/SynapseConstants'
import RunModelInSandboxButton from '@/components/RunModelInSandboxButton'
import { modelsSearchIndexId, rgbIndex } from '../resources'
import { MODEL_COLUMN_NAMES } from './modelColumnNames'

// Without aliases, every label would read "Model View …" (unCamelCase of the column name).
const modelColumnAliases: Record<string, string> = {
  [MODEL_COLUMN_NAMES.NAME]: 'Name',
  [MODEL_COLUMN_NAMES.DESCRIPTION]: 'Description',
  [MODEL_COLUMN_NAMES.CONTEXT_OF_USE]: 'Context of Use',
  [MODEL_COLUMN_NAMES.TYPES]: 'Types',
  [MODEL_COLUMN_NAMES.PROJECT_NAMES]: 'Projects',
  [MODEL_COLUMN_NAMES.INSTITUTION_NAMES]: 'Institutions',
  [MODEL_COLUMN_NAMES.ACCESS_STATUS]: 'Access Status',
  [MODEL_COLUMN_NAMES.DOCUMENTATION_URLS]: 'Documentation',
  [MODEL_COLUMN_NAMES.LICENSE_EXPRESSION]: 'License',
  [MODEL_COLUMN_NAMES.DOI]: 'DOI',
  [MODEL_COLUMN_NAMES.VERSION_LABEL]: 'Version',
  [MODEL_COLUMN_NAMES.RELEASED_ON]: 'Released On',
}

const modelOverviewLabels = [
  MODEL_COLUMN_NAMES.CONTEXT_OF_USE,
  MODEL_COLUMN_NAMES.TYPES,
  MODEL_COLUMN_NAMES.PROJECT_NAMES,
  MODEL_COLUMN_NAMES.INSTITUTION_NAMES,
]

const modelAccessAndReleaseLabels = [
  MODEL_COLUMN_NAMES.ACCESS_STATUS,
  MODEL_COLUMN_NAMES.DOCUMENTATION_URLS,
  MODEL_COLUMN_NAMES.LICENSE_EXPRESSION,
  MODEL_COLUMN_NAMES.DOI,
  MODEL_COLUMN_NAMES.VERSION_LABEL,
  MODEL_COLUMN_NAMES.RELEASED_ON,
]

const modelCardSchema: TableToGenericCardMapping = {
  type: MODEL,
  title: MODEL_COLUMN_NAMES.NAME,
  link: MODEL_COLUMN_NAMES.ACCESS_URL,
  description: MODEL_COLUMN_NAMES.DESCRIPTION,
  secondaryLabels: [...modelOverviewLabels, ...modelAccessAndReleaseLabels],
}

const modelCardConfiguration: CardConfiguration = {
  type: GENERIC_CARD,
  genericCardSchema: modelCardSchema,
  // Overview labels show by default; access and release details sit behind "Show More".
  secondaryLabelLimit: modelOverviewLabels.length,
  CardPrimaryAction: RunModelInSandboxButton,
}

export const modelsSearch: SearchQueryWrapperPlotNavProps = {
  rgbIndex,
  name: 'Models',
  searchIndexId: modelsSearchIndexId,
  autocompleteFieldName: MODEL_COLUMN_NAMES.NAME,
  cardConfiguration: modelCardConfiguration,
  columnAliases: modelColumnAliases,
  defaultShowPlots: false,
}
