import type { CharOverride } from '@core/layout/layoutText'

export type Overrides = Record<number, CharOverride>

export type CharMapItem = { ch: string; idx: number } | { newline: true }

interface Props {
  charMap: CharMapItem[]
  overrides: Overrides
  selectedIdx: number | null
  onSelect: (idx: number | null) => void
  onResetAll: () => void
}

export function CharOverridesPanel(props: Props) {
  const hasAny = Object.keys(props.overrides).length > 0
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, color: '#6b7280' }}>
          文字クリックで個別指定
        </span>
        <div style={{ flex: 1 }} />
        {hasAny && (
          <button
            onClick={props.onResetAll}
            style={{
              padding: '3px 8px',
              fontSize: 11,
              background: '#fff',
              border: '1px solid #d1d5db',
              borderRadius: 4,
              cursor: 'pointer',
            }}
          >
            全てリセット
          </button>
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
        {props.charMap.map((it, i) =>
          'newline' in it ? (
            <div key={`nl-${i}`} style={{ flexBasis: '100%', height: 0 }} />
          ) : (
            <button
              key={it.idx}
              onClick={() => props.onSelect(props.selectedIdx === it.idx ? null : it.idx)}
              style={{
                padding: '4px 7px',
                minWidth: 30,
                fontSize: 15,
                border:
                  props.selectedIdx === it.idx
                    ? '2px solid #2563eb'
                    : '1px solid #d1d5db',
                background: props.overrides[it.idx] ? '#fde68a' : '#fff',
                borderRadius: 4,
                cursor: 'pointer',
              }}
              title={`#${it.idx}`}
            >
              {it.ch}
            </button>
          ),
        )}
      </div>
    </div>
  )
}
