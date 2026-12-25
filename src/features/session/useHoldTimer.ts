import { useEffect, useRef, useState } from 'react'

/** A running Hold timer, and the place whose number it counts to and fills in. */
interface Hold {
  place: string
  startedAt: number
  target: number
}

/** Which Hold timer runs, and where the focus goes when it is gone. */
export function useHoldTimer() {
  const [hold, setHold] = useState<Hold>()
  const startButton = useRef<HTMLButtonElement>(null)
  const logButton = useRef<HTMLButtonElement>(null)
  // The Hold timer covers the screen, so the focus can only move once it is gone.
  const focusNext = useRef<'start' | 'log'>(undefined)
  useEffect(() => {
    if (hold || !focusNext.current) return
    const button = focusNext.current === 'start' ? startButton : logButton
    button.current?.focus()
    focusNext.current = undefined
  }, [hold])

  return {
    hold,
    startButton,
    logButton,
    start: (place: string, target: number) => setHold({ place, target, startedAt: Date.now() }),
    /** A cancelled one leaves the athlete at its button, a measured one at the check button. */
    close: (measured: boolean) => {
      focusNext.current = measured ? 'log' : 'start'
      setHold(undefined)
    },
  }
}
