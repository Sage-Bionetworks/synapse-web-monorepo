import { displayToast } from '@/components/ToastMessage/ToastMessage'
import { useCreateGridSession } from '@/synapse-queries/grid/useGridSession'
import { CreateGridRequest } from '@sage-bionetworks/synapse-client'
import { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { getGridSessionPath } from './entityActionPaths'
import WorkingCopyProgressDialog from './WorkingCopyProgressDialog'

export type CreateWorkingCopy = {
  /** Creates the working copy, then opens it; an error is shown in a toast */
  createWorkingCopy: (request: CreateGridRequest) => void
  isCreatingWorkingCopy: boolean
  /** The progress dialog shown while the working copy is created */
  dialog: ReactNode
}

/** Creates a working copy (grid session) of a record set, or of a query of a table or view, and opens it */
export function useCreateWorkingCopy(): CreateWorkingCopy {
  const navigate = useNavigate()
  const { mutate, isPending } = useCreateGridSession({
    onSuccess: response =>
      void navigate(getGridSessionPath(response.gridSession!.sessionId!)),
    onError: error => displayToast(error.reason, 'danger'),
  })
  return {
    createWorkingCopy: mutate,
    isCreatingWorkingCopy: isPending,
    dialog: <WorkingCopyProgressDialog open={isPending} />,
  }
}
