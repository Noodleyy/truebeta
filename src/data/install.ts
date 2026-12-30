// How this browser installs the app (docs/first-run-install-update.md).
import { useState, useSyncExternalStore } from 'react'
import { deviceChoice } from './deviceChoice.ts'
import { isInstalled } from './storage.ts'

/** Chrome's and Edge's event, which TypeScript does not know. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Can be used once. The browser may send a new one later. */
let offered: InstallPromptEvent | undefined
const listeners = new Set<() => void>()

function setOffered(event: InstallPromptEvent | undefined) {
  offered = event
  for (const listener of listeners) listener()
}

// Listens from the moment the app loads: the browser does not wait for a screen to be there.
window.addEventListener('beforeinstallprompt', (event) => {
  // The app offers it itself, instead of the browser's own banner.
  event.preventDefault()
  setOffered(event as InstallPromptEvent)
})
window.addEventListener('appinstalled', () => setOffered(undefined))

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * `prompt` starts the browser's own dialog. In Firefox for Android the athlete does it by hand,
 * after `firefox-android` steps, and on an iPhone or iPad after `ios` steps.
 */
export type InstallWay = 'prompt' | 'firefox-android' | 'ios'

const isFirefoxAndroid = () => /Android.*Firefox\//.test(navigator.userAgent)

// Since iPadOS 13 an iPad says it is a Mac, so the touch screen has to tell.
const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

/** Without a way to install, and once installed, there is nothing to offer. */
function installWay(canPrompt: boolean): InstallWay | undefined {
  if (isInstalled()) return undefined
  if (isIos()) return 'ios'
  if (isFirefoxAndroid()) return 'firefox-android'
  return canPrompt ? 'prompt' : undefined
}

export function useInstall() {
  const event = useSyncExternalStore(subscribe, () => offered)
  const way = installWay(!!event)

  /** Gives what the athlete answered. */
  const prompt = async () => {
    if (!event) return
    setOffered(undefined)
    return (await event.prompt()).outcome
  }

  return { way, prompt }
}

// Device-only state: it is not in the Export file.
const finishedKey = 'session-finished'
const dismissedKey = 'install-card-dismissed'
// One choice for all who ask: the shell and the page of a Shared Routine.
const skipped = deviceChoice('install-screen-skipped', ['no', 'yes'])

function isRemembered(key: string) {
  try {
    return localStorage.getItem(key) !== null
  } catch {
    return false
  }
}

function remember(key: string) {
  try {
    localStorage.setItem(key, 'yes')
  } catch {
    // Without web storage it only holds for this visit.
  }
}

/** A flag on this device, and how to set it. */
function useRemembered(key: string) {
  const [isSet, setSet] = useState(() => isRemembered(key))
  const set = () => {
    remember(key)
    setSet(true)
  }
  return [isSet, set] as const
}

/** A Session has no status, so the app remembers that the summary of one has shown. */
export const rememberFinishedSession = () => remember(finishedKey)

export function useInstallCard() {
  const [finished] = useRemembered(finishedKey)
  const [dismissed, dismiss] = useRemembered(dismissedKey)
  return { due: finished && !dismissed, dismiss }
}

/**
 * On an iPhone or iPad the first visit asks to install before any data is entered. Not a hard block:
 * we cannot test on a real iOS device.
 */
export function useIosFirstVisit() {
  const choice = skipped.useValue()
  const { way } = useInstall()
  return { asking: way === 'ios' && choice === 'no', skip: () => skipped.choose('yes') }
}
