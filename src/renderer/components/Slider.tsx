interface Props {
  label: string
  value: number
  min: number
  max: number
  step: number
  format?: (v: number) => string
  onChange: (v: number) => void
}

export function Slider(props: Props) {
  const shown = props.format ? props.format(props.value) : String(props.value)
  return (
    <div style={{ display: 'grid', gap: 3 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 11,
          color: '#4b5563',
        }}
      >
        <span>{props.label}</span>
        <b style={{ color: '#111827', fontFamily: 'ui-monospace, monospace' }}>
          {shown}
        </b>
      </div>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: '#2563eb' }}
      />
    </div>
  )
}
