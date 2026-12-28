// Whether the athlete wants Timer signals: device-only state, it is not in the Export file.
import { deviceChoice } from './deviceChoice.ts'

const choice = deviceChoice('timer-signals', ['off', 'on'])

export function useTimerSignals() {
  const on = choice.useValue() === 'on'
  return [on, (next: boolean) => choice.choose(next ? 'on' : 'off')] as const
}
