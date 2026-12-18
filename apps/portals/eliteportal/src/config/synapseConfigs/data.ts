import type { QueryWrapperPlotNavProps } from 'synapse-react-client/components/QueryWrapperPlotNav/QueryWrapperPlotNav'
import {
  cavaticaConnectAccountURL,
  dataSql,
  defaultSearchConfiguration,
  enabledAnalysisPlatforms,
} from '../resources'

const rgbIndex = 1

export const dataQueryWrapperPlotNavProps: QueryWrapperPlotNavProps = {
  rgbIndex,
  name: 'Files',
  enabledExternalAnalysisPlatforms: enabledAnalysisPlatforms,
  fileIdColumnName: 'id',
  fileNameColumnName: 'fileName',
  fileVersionColumnName: 'currentVersion',
  cavaticaConnectAccountURL: cavaticaConnectAccountURL,
  visibleColumnCount: 10,
  isRowSelectionVisible: true,
  hideCopyToClipboard: true, //PORTALS-3212
  rowSelectionPrimaryKey: ['id'],
  tableConfiguration: {
    showAccessColumn: true,
    showAccessColumnHeader: true,
    showDownloadColumn: true,
    columnLinks: [
      {
        matchColumnName: 'Study',
        isMarkdown: false,
        baseURL: 'Explore/Studies',
        URLColumnName: 'studyKey',
        urlParamStyle: 'path-segment',
      },
    ],
  },
  sql: dataSql,
  shouldDeepLink: true,
  searchConfiguration: defaultSearchConfiguration,
}
