import { useState } from 'react'
import { normalize, type Field } from './fields.ts'
import { whole } from './presentation.ts'

interface Props {
  field: Field
  value: string
  onChange: (value: string) => void
}

export function NumberField({ field, value, onChange }: Props) {
  const [editing, setEditing] = useState(false)
  const isMoney = field.unit === 'kr'
  const id = `field-${field.key}`

  const handleBlur = () => {
    setEditing(false)
    // Feltet skal vise tallet som faktisk brukes i beregningen.
    const used = normalize(field, value)
    if (used !== undefined && String(used) !== value) onChange(String(used))
  }

  return (
    <div className="field">
      <label htmlFor={id}>{field.label}</label>
      <span className="control">
        <input
          id={id}
          type={isMoney ? 'text' : 'number'}
          inputMode={isMoney ? 'numeric' : 'decimal'}
          maxLength={isMoney ? 15 : undefined}
          min={field.min}
          max={field.max}
          step={field.step}
          // Tusenskille vises bare når feltet ikke redigeres, så markøren ikke hopper.
          value={isMoney && !editing && value !== '' ? whole.format(Number(value)) : value}
          onFocus={(e) => {
            setEditing(true)
            // Marker alt etter at tusenskillene er fjernet, så man kan skrive rett over.
            const element = e.target
            requestAnimationFrame(() => element.select())
          }}
          onBlur={handleBlur}
          onChange={(e) => onChange(isMoney ? e.target.value.replace(/\D/g, '') : e.target.value)}
        />
        <span>{field.unit}</span>
      </span>
      {field.slider && (
        <input
          type="range"
          aria-label={field.label}
          min={field.slider[0]}
          max={field.slider[1]}
          step={field.step}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {field.hint && <small>{field.hint}</small>}
    </div>
  )
}
