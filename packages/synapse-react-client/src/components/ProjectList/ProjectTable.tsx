import { Table } from '@mui/material'
import { PropsWithChildren } from 'react'
import styles from './ProjectTable.module.scss'

/** A compact table for `ProjectRow`s, one line per project */
export default function ProjectTable({ children }: PropsWithChildren) {
  return (
    <Table size="small" className={styles.table}>
      {children}
    </Table>
  )
}
