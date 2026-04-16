import { useState, type ReactNode } from 'react'
import { styles } from '../styles'

interface Props {
  title: string
  defaultOpen?: boolean
  children: ReactNode
}

export function Section(props: Props) {
  const [open, setOpen] = useState(props.defaultOpen ?? false)
  return (
    <div style={styles.section}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{ ...styles.sectionHeader, background: open ? '#f9fafb' : '#fff' }}
      >
        <span>{props.title}</span>
        <span style={styles.chevron}>{open ? '−' : '+'}</span>
      </button>
      {open && <div style={styles.sectionBody}>{props.children}</div>}
    </div>
  )
}
