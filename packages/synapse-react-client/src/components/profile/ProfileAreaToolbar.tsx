import ProfileSearchBar, {
  ProfileSearchBarProps,
} from '@/components/profile/ProfileSearchBar'
import Add from '@mui/icons-material/Add'
import { Button } from '@mui/material'
import styles from './ProfileAreaToolbar.module.scss'

export type ProfileAreaToolbarProps = {
  search: Omit<ProfileSearchBarProps, 'fullWidth'>
  createButtonText: string
  onCreate: () => void
}

/** The top row of a profile area that lists the user's things: a search of all of them, and a button to create one */
export default function ProfileAreaToolbar({
  search,
  createButtonText,
  onCreate,
}: ProfileAreaToolbarProps) {
  return (
    <div className={styles.toolbar}>
      <div className={styles.search}>
        <ProfileSearchBar {...search} fullWidth />
      </div>
      <Button
        className={styles.createButton}
        startIcon={<Add />}
        onClick={onCreate}
      >
        {createButtonText}
      </Button>
    </div>
  )
}
