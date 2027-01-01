import { useState } from 'react'
import { Alert } from '../../ui/Alert.tsx'
import { parseAmount } from '../../ui/amount.ts'
import { AmountField } from '../../ui/AmountField.tsx'

/** By how much the Progress hint changes the weight of an Exercise. Only a weight above 0 is taken. */
export function WeightIncrement({ kg, onChange }: { kg: number; onChange: (kg: number) => void }) {
  const [text, setText] = useState(String(kg))
  const isWeight = (value: number | undefined): value is number => !!value && value > 0
  return (
    <fieldset>
      <legend className="mb-1 text-muted">Go up or down by (kg)</legend>
      <AmountField
        label="weight to go up or down by"
        text={text}
        step={0.5}
        onChange={(next) => {
          setText(next)
          const value = parseAmount(next)
          if (isWeight(value)) onChange(value)
        }}
      />
      {!isWeight(parseAmount(text)) && <Alert>Give a weight above 0.</Alert>}
    </fieldset>
  )
}
