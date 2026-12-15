import { PENDING_UPLOAD_STATES } from '@/utils/hooks/useUploadFileEntity/useTrackFileUploads'
import type { UploadItem } from '@/utils/hooks/useUploadFileEntity/useUploadFiles'

/** The files among `uploads` that are still being prepared, uploading, or paused */
export default function getUploadingFiles(
  uploads: readonly Pick<UploadItem, 'file' | 'status'>[],
): File[] {
  return uploads
    .filter(upload => PENDING_UPLOAD_STATES.includes(upload.status))
    .map(upload => upload.file)
}
