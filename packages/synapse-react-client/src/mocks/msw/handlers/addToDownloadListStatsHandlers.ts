import { HttpHandler } from 'msw'
import { dispatchEntry, generateAsyncJobHandlers } from './asyncJobHandlers'

/** Answers every request for how many of a container's files may be added to the Download List with `fileCount` */
export function getAddToDownloadListStatsHandlers(
  backendOrigin: string,
  fileCount: number,
): HttpHandler[] {
  return generateAsyncJobHandlers(
    dispatchEntry(
      'org.sagebionetworks.repo.model.download.AddToDownloadListStatsRequest',
      () => ({
        concreteType:
          'org.sagebionetworks.repo.model.download.AddToDownloadListStatsResponse',
        fileCount,
        fileSize: fileCount * 1024,
        isFileCountAndSizeEstimate: false,
      }),
    ),
    {
      asyncTypeServicePaths: {
        requestPath: '/repo/v1/download/list/add/stats/async/start',
        responsePath: token =>
          `/repo/v1/download/list/add/stats/async/get/${token}`,
      },
      backendOrigin,
    },
  )
}
