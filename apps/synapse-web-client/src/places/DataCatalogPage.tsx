import QueryWrapperPlotNav from 'synapse-react-client/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import { useDocumentMetadata } from 'synapse-react-client/utils/context/DocumentMetadataContext'
import {
  DATASET,
  GENERIC_CARD,
} from 'synapse-react-client/utils/SynapseConstants'
import styles from './DataCatalogPage.module.scss'

export const DATA_CATALOG_TITLE = 'Synapse Data Catalog'

export const DATA_CATALOG_DESCRIPTION =
  'Explore a diverse collection of biomedical datasets contributed by renowned research initiatives.  Access genomics data, proteomics data, disease progression, and clinical studies across conditions like Alzheimer’s, Parkinson’s, cardiovascular disease, cancer, autoimmune disorders, and rare genetic disorders such as neurofibromatosis.'

// The production table of datasets that SynapseWebClient's Data Catalog listed
const DATA_CATALOG_SQL =
  "SELECT * FROM syn61609402 WHERE includedInDataCatalog = 'true'"

export default function DataCatalogPage() {
  useDocumentMetadata({
    title: DATA_CATALOG_TITLE,
    description: DATA_CATALOG_DESCRIPTION,
  })
  return (
    <div className={styles.page}>
      <QueryWrapperPlotNav
        sql={DATA_CATALOG_SQL}
        name="Data Catalog"
        shouldDeepLink={false}
        hideSqlEditorControl
        showQueryBuilderControl={false}
        defaultShowPlots={false}
        defaultShowSearchBox
        hideCopyToClipboard
        hideDownload
        showLastUpdatedOn={false}
        cardConfiguration={{
          type: GENERIC_CARD,
          secondaryLabelLimit: 4,
          genericCardSchema: {
            type: DATASET,
            title: 'name',
            subTitle: 'community',
            description: 'description',
            secondaryLabels: ['contributors', 'individuals', 'id', 'link'],
          },
        }}
      />
    </div>
  )
}
