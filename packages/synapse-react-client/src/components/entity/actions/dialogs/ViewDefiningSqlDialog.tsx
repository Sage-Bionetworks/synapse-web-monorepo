import { ConfirmationDialog } from '@/components/ConfirmationDialog/ConfirmationDialog'
import styles from './ViewDefiningSqlDialog.module.scss'

export const DEFINING_SQL_TITLE = 'Defining SQL'

export type ViewDefiningSqlDialogProps = {
  open: boolean
  onClose: () => void
  definingSQL: string
}

/** Shows, read-only, the SQL that defines a materialized view, virtual table or search index. */
export default function ViewDefiningSqlDialog(
  props: ViewDefiningSqlDialogProps,
) {
  const { open, onClose, definingSQL } = props
  return (
    <ConfirmationDialog
      open={open}
      title={DEFINING_SQL_TITLE}
      maxWidth="md"
      fullWidth
      content={<pre className={styles.sql}>{definingSQL}</pre>}
      hasCancelButton={false}
      onCancel={onClose}
      onConfirm={onClose}
    />
  )
}
