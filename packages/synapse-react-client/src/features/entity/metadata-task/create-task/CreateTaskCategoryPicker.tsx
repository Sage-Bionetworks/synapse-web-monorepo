import { Stack, Typography } from '@mui/material'
import {
  COMPUTE_TASK_CATEGORY_TITLE,
  CURATE_TASK_CATEGORY_TITLE,
  SELECT_TASK_CATEGORY_DESCRIPTION,
  UPLOAD_TASK_CATEGORY_TITLE,
} from '../utils/constants'
import TaskCategoryCard from './TaskCategoryCard'
import { ReactComponent as CurateDataIllustration } from '@/assets/illustrations/curate_data_illustration.svg'
import { ReactComponent as ComputeIllustration } from '@/assets/illustrations/compute_illustration.svg'
import { ReactComponent as UploadIllustration } from '@/assets/illustrations/files_illustration.svg'

export type CreateTaskCategoryPickerProps = {
  onSelectCompute: () => void
  onSelectCurate: () => void
  /** Omit it to leave out the Upload Data card. */
  onSelectUpload?: () => void
}

/**
 * Step 1 of the create-task flow: lets the user pick which category of task to create, Curate Data,
 * Compute Data or Upload Data.
 */
export default function CreateTaskCategoryPicker(
  props: CreateTaskCategoryPickerProps,
) {
  const { onSelectCompute, onSelectCurate, onSelectUpload } = props

  return (
    <Stack
      sx={{
        gap: 3,
        alignItems: 'center',
      }}
    >
      <Typography
        variant="headline3"
        component="p"
        sx={{
          color: 'text.secondary',
        }}
      >
        {SELECT_TASK_CATEGORY_DESCRIPTION}
      </Typography>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{
          gap: 3,
          justifyContent: 'center',
        }}
      >
        <TaskCategoryCard
          title={CURATE_TASK_CATEGORY_TITLE}
          Illustration={CurateDataIllustration}
          onClick={onSelectCurate}
        />
        <TaskCategoryCard
          title={COMPUTE_TASK_CATEGORY_TITLE}
          Illustration={ComputeIllustration}
          onClick={onSelectCompute}
        />
        {onSelectUpload && (
          <TaskCategoryCard
            title={UPLOAD_TASK_CATEGORY_TITLE}
            Illustration={UploadIllustration}
            onClick={onSelectUpload}
          />
        )}
      </Stack>
    </Stack>
  )
}
