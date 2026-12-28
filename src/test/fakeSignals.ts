import { vi } from 'vitest'
import type { TimerSignal } from '../data/timerSignals.ts'

/** The fake moves its clock this far at each resume, so that the notes of one signal stand close. */
const apart = 10

/**
 * A browser that records which signals were asked for, of the sound and of the vibration. A "go" is
 * one note or buzz, a "finished" two.
 */
export function fakeSignals() {
  const notes: number[] = []
  const contexts: FakeAudioContext[] = []
  /** One clock for all contexts, so that a new one does not start again at 0. */
  let clock = 0
  const vibrate = vi.fn<(pattern: number[]) => boolean>(() => true)

  const param = () => ({
    value: 0,
    setValueAtTime: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
  })
  const node = () => ({ connect: <T>(to: T) => to })

  class FakeAudioContext {
    state: AudioContextState = 'suspended'
    currentTime = clock
    destination = {}
    constructor() {
      contexts.push(this)
    }
    resume = () => {
      this.state = 'running'
      this.currentTime = clock += apart
      return Promise.resolve()
    }
    suspend = () => {
      this.state = 'suspended'
      return Promise.resolve()
    }
    close = () => {
      this.state = 'closed'
      return Promise.resolve()
    }
    createGain = () => {
      let start: number | undefined
      return {
        gain: { ...param(), setValueAtTime: (_: number, at: number) => void (start = at) },
        connect: <T>(to: T) => {
          // Only the envelope of a note leads to the speakers, and it has a time.
          if (to === this.destination && start !== undefined) notes.push(start)
          return to
        },
      }
    }
    createOscillator = () => ({ ...node(), frequency: param(), start: () => {}, stop: () => {} })
  }

  vi.stubGlobal('AudioContext', FakeAudioContext)
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate })

  const signal = (count: number): TimerSignal => (count === 1 ? 'go' : 'finished')
  return {
    contexts,
    vibrate,
    sounded: () => {
      const signals: number[][] = []
      for (const at of notes) {
        const last = signals.at(-1)
        if (last && at - last[0]! < apart / 2) last.push(at)
        else signals.push([at])
      }
      return signals.map((times) => signal(times.length))
    },
    vibrated: () => vibrate.mock.calls.map(([pattern]) => signal(Math.ceil(pattern.length / 2))),
  }
}
