import { useState } from 'react'
import type { SavedPreset } from '../presets'

interface Props {
  presets: SavedPreset[]
  activeId: string | null
  onLoad: (id: string) => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
}

export function PresetList(props: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)

  if (props.presets.length === 0) {
    return (
      <div style={{ padding: 12, border: '1px dashed #ccc', fontSize: 12, color: '#666' }}>
        まだプリセットはありません。「💾 プリセット保存」で現在の設定を名前付きで保存できます。
      </div>
    )
  }

  const commitRename = (id: string): void => {
    props.onRename(id, editingName)
    setEditingId(null)
  }

  const tryDelete = (id: string): void => {
    if (pendingDeleteId === id) {
      props.onDelete(id)
      setPendingDeleteId(null)
      return
    }
    setPendingDeleteId(id)
    window.setTimeout(() => {
      setPendingDeleteId((cur) => (cur === id ? null : cur))
    }, 3000)
  }

  return (
    <div
      style={{
        padding: 8,
        border: '1px solid #ccc',
        background: '#fafafa',
        borderRadius: 4,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
        gap: 6,
      }}
    >
      {props.presets.map((p) => {
        const d = new Date(p.updatedAt)
        const dstr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
        const isActive = props.activeId === p.id
        const isEditing = editingId === p.id
        const isPendingDelete = pendingDeleteId === p.id
        return (
          <div
            key={p.id}
            style={{
              border: isActive ? '2px solid #0066cc' : '1px solid #ddd',
              background: '#fff',
              padding: '6px 8px',
              borderRadius: 3,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {isEditing ? (
              <input
                autoFocus
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={() => commitRename(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename(p.id)
                  else if (e.key === 'Escape') setEditingId(null)
                }}
                style={{ flex: 1, padding: 2, fontSize: 13 }}
              />
            ) : (
              <button
                onClick={() => props.onLoad(p.id)}
                style={{
                  flex: 1,
                  textAlign: 'left',
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 13,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {p.name}
                </div>
                <div style={{ fontSize: 10, color: '#888' }}>
                  {dstr} · "{p.state.text.slice(0, 10)}"
                </div>
              </button>
            )}
            <button
              onClick={() => {
                setEditingId(p.id)
                setEditingName(p.name)
              }}
              style={{ padding: '2px 6px', fontSize: 11 }}
              title="リネーム"
            >
              ✏️
            </button>
            <button
              onClick={() => tryDelete(p.id)}
              style={{
                padding: '2px 6px',
                fontSize: 11,
                background: isPendingDelete ? '#fdd' : undefined,
                borderColor: isPendingDelete ? '#c33' : undefined,
              }}
              title={isPendingDelete ? 'もう1回クリックで削除' : '削除'}
            >
              {isPendingDelete ? '本当に削除?' : '🗑'}
            </button>
          </div>
        )
      })}
    </div>
  )
}
