// The Timer signals: whether the athlete wants them, device-only state that is not in the Export
// file, and the sound and vibration that give them. The rest of the app only asks for "go" or
// "finished". Missing sound or vibration, and a failure in either, is silent.
import { deviceChoice } from './deviceChoice.ts'

export type TimerSignal = 'go' | 'finished'

const choice = deviceChoice('timer-signals', ['off', 'on'])

export function useTimerSignals() {
  const on = choice.useValue() === 'on'
  const turn = (next: boolean) => {
    choice.choose(next ? 'on' : 'off')
    if (!next) return
    // Within the tap on the switch, and one at once, so that the athlete can set the volume.
    prepare()
    timerSignal('finished')
  }
  return [on, turn] as const
}

/** A signal that comes longer than this after its moment is not given. */
export const tooLate = 1000

/** `due` is the moment it belongs to: waking the audio can take until it is too late for the sound. */
export function timerSignal(signal: TimerSignal, due = Date.now()) {
  if (choice.read() === 'off') return
  void sound(signal, due)
  try {
    navigator.vibrate(vibrations[signal])
  } catch {
    // A browser that cannot vibrate.
  }
}

/**
 * A browser gives sound only after a tap or a key, so while the switch is on the next one prepares
 * the audio. Returns how to stop.
 */
export function prepareTimerSignalsOnTap() {
  const onTap = () => {
    if (choice.read() === 'on') prepare()
  }
  // The end of a touch counts as a tap for the browser, its start does not.
  const events = ['pointerup', 'keydown'] as const
  for (const event of events) document.addEventListener(event, onTap, true)
  return () => {
    for (const event of events) document.removeEventListener(event, onTap, true)
    clearTimeout(audio?.sleep)
    audio?.context.close().catch(() => {})
    audio = undefined
  }
}

interface Speaker {
  context: AudioContext
  /** Whether the browser has let it run once. */
  prepared: boolean
  sleep?: ReturnType<typeof setTimeout>
}
let audio: Speaker | undefined

function prepare() {
  try {
    audio ??= { context: new AudioContext(), prepared: false }
  } catch {
    return
  }
  const made = audio
  if (made.prepared) return
  void wake(made).then((awake) => {
    // A signal that was asked for meanwhile has set its own, later, sleep.
    if (awake && made.sleep === undefined) sleepAfter(made, 0)
  })
}

/** Whether it runs now. A browser that wants a tap first answers late or never: that is a no. */
async function wake(made: Speaker) {
  clearTimeout(made.sleep)
  delete made.sleep
  let late = false
  const resumed = async () => {
    await made.context.resume()
    made.prepared = true
    // Too late for a signal, and nothing else would suspend it.
    if (late) sleepAfter(made, 0)
    return true
  }
  const tooLong = () =>
    new Promise<boolean>((resolve) =>
      setTimeout(() => {
        late = true
        resolve(false)
      }, 1000),
    )
  try {
    return await Promise.race([resumed(), tooLong()])
  } catch {
    return false
  }
}

/** Suspends it a moment after `seconds`, until the next signal. */
function sleepAfter(made: Speaker, seconds: number) {
  clearTimeout(made.sleep)
  made.sleep = setTimeout(() => void made.context.suspend().catch(() => {}), (seconds + 0.5) * 1000)
}

interface Note {
  /** Seconds after the start of the signal, and how long it rings. */
  at: number
  length: number
  frequency: number
}
const notes: Record<TimerSignal, Note[]> = {
  go: [{ at: 0, length: 0.9, frequency: 1047 }],
  finished: [
    { at: 0, length: 0.5, frequency: 1047 },
    { at: 0.22, length: 1.1, frequency: 1568 },
  ],
}
/** A bell: sine waves at these multiples of the frequency, with these shares. */
const bell = [
  [1, 0.55],
  [2, 0.2],
  [2.76, 0.15],
  [5.4, 0.1],
] as const
const peak = 0.6
const vibrations: Record<TimerSignal, number[]> = { go: [300], finished: [300, 150, 300] }

async function sound(signal: TimerSignal, due: number) {
  const made = audio
  if (!made || !(await wake(made))) return
  try {
    if (Date.now() - due > tooLate || document.visibilityState !== 'visible') {
      sleepAfter(made, 0)
      return
    }
    const start = made.context.currentTime + 0.03
    for (const note of notes[signal]) ring(made.context, start + note.at, note)
    sleepAfter(made, Math.max(...notes[signal].map(({ at, length }) => at + length)))
  } catch {
    sleepAfter(made, 0)
  }
}

function ring(context: AudioContext, start: number, { length, frequency }: Note) {
  const stop = start + length
  const envelope = context.createGain()
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(peak, start + 0.008)
  // Down to 1%, and then to silence, so that nothing clicks.
  envelope.gain.exponentialRampToValueAtTime(peak * 0.01, stop - 0.03)
  envelope.gain.linearRampToValueAtTime(0, stop)
  envelope.connect(context.destination)
  for (const [multiple, share] of bell) {
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.frequency.value = frequency * multiple
    volume.gain.value = share
    tone.connect(volume).connect(envelope)
    tone.start(start)
    tone.stop(stop)
  }
}
