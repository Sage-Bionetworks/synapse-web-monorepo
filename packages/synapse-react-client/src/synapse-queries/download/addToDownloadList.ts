import { SynapseContextType } from '@/utils/context/SynapseContext'
import {
  AddToDownloadListRequest,
  AddToDownloadListResponse,
  waitForAsyncResult,
} from '@sage-bionetworks/synapse-client'

/** Runs an asynchronous job that adds the files of a view query or a container to the Download List. */
export async function addToDownloadList(
  synapseClient: SynapseContextType['synapseClient'],
  addToDownloadListRequest: AddToDownloadListRequest,
): Promise<AddToDownloadListResponse> {
  const jobId = (
    await synapseClient.downloadListServicesClient.postRepoV1DownloadListAddAsyncStart(
      {
        addToDownloadListRequest,
      },
    )
  ).token!

  const asyncJobResponse = await waitForAsyncResult(() =>
    synapseClient.asynchronousJobServicesClient.getRepoV1AsynchronousJobJobId({
      jobId,
    }),
  )
  return asyncJobResponse.responseBody as AddToDownloadListResponse
}
