import CopyToClipboardIcon from '@/components/CopyToClipboardIcon'
import { ComponentProps } from 'react'
import styles from './MarkdownCodeBlock.module.scss'

export type MarkdownCodeBlockProps = ComponentProps<'pre'> & {
  /** Text placed on the clipboard when the copy button is clicked. */
  code: string
}

/** A `<pre>` block from rendered markdown, with a button that copies its text. */
export default function MarkdownCodeBlock({
  code,
  className,
  ...preProps
}: MarkdownCodeBlockProps) {
  return (
    <div className={styles.codeBlock}>
      <pre
        {...preProps}
        className={className ? `${styles.pre} ${className}` : styles.pre}
      />
      <CopyToClipboardIcon
        value={code}
        size="small"
        className={styles.copyButton}
      />
    </div>
  )
}
