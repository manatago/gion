import type { ReactNode } from 'react'
import { styles } from '../styles'

interface Props {
  label: string
  children: ReactNode
}

export function Row(props: Props) {
  return (
    <label style={styles.row}>
      <span style={styles.rowLabel}>{props.label}</span>
      <div style={styles.rowControl}>{props.children}</div>
    </label>
  )
}
