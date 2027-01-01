// The switch "Progress hints": device-only state that is not in the Export file, on at first.
import { deviceChoice } from './deviceChoice.ts'

const choice = deviceChoice('progress-hints', ['on', 'off'])

export function useProgressHintsSwitch() {
  const on = choice.useValue() === 'on'
  return [on, (next: boolean) => choice.choose(next ? 'on' : 'off')] as const
}
