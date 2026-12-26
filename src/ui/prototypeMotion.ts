// PROTOTYPE for issue 23, never merged. How should sheets, presses and list changes look and feel?
// Three styles on the app's real screens, switchable in the floating panel (PrototypePanel.tsx).
// Web Animations and CSS only: no library, and no `<style>` element, for the CSP.
import { useSyncExternalStore } from 'react'

export const options = {
  sheet: ['slide', 'grow', 'none'],
  press: ['shrink', 'squish', 'sink', 'shade', 'none'],
  rows: ['shade', 'move'],
  set: ['pop', 'pop and wave', 'none'],
  next: ['pop, then slide', 'slide at once', 'none'],
  lists: ['move', 'slide', 'none'],
  bounce: ['none', 'small', 'big'],
  speed: ['fast', 'normal', 'slow'],
  motion: ['as device', 'reduced', 'desktop'],
} as const
export type Config = { [K in keyof typeof options]: (typeof options)[K][number] }

type Style = Omit<Config, 'speed' | 'motion'>
export const styles: Record<string, Style> = {
  Calm: {
    sheet: 'slide',
    press: 'shade',
    rows: 'shade',
    set: 'none',
    next: 'slide at once',
    lists: 'move',
    bounce: 'none',
  },
  Playful: {
    sheet: 'slide',
    press: 'shrink',
    rows: 'shade',
    set: 'pop',
    next: 'pop, then slide',
    lists: 'move',
    bounce: 'small',
  },
  Rubbery: {
    sheet: 'grow',
    press: 'squish',
    rows: 'move',
    set: 'pop and wave',
    next: 'pop, then slide',
    lists: 'slide',
    bounce: 'big',
  },
  Today: {
    sheet: 'none',
    press: 'none',
    rows: 'shade',
    set: 'none',
    next: 'none',
    lists: 'none',
    bounce: 'none',
  },
}

const key = 'prototype-23'
let config: Config = {
  ...(styles.Playful as Style),
  speed: 'normal',
  motion: 'as device',
  ...(JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Config>),
}
const listeners = new Set<() => void>()
export const useMotionConfig = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => config,
  )
export function setMotion(next: Partial<Config>) {
  config = { ...config, ...next }
  localStorage.setItem(key, JSON.stringify(config))
  apply()
  listeners.forEach((listener) => listener())
}
export const styleName = (of: Config) =>
  Object.keys(styles).find((name) =>
    Object.entries(styles[name] as Style).every(
      ([part, value]) => of[part as keyof Style] === value,
    ),
  )

// The unit tests run without these: there, nothing moves.
export const able =
  typeof Element.prototype.animate === 'function' && typeof matchMedia === 'function'
const reduced = able ? matchMedia('(prefers-reduced-motion: reduce)') : undefined
const desktop = able ? matchMedia('(min-width: 1024px)') : undefined

/** `full` on a phone, a short `fade` from 1024 px, and `off` with reduced motion. */
export function level(): 'full' | 'fade' | 'off' {
  if (!reduced || reduced.matches || config.motion === 'reduced') return 'off'
  return desktop?.matches || config.motion === 'desktop' ? 'fade' : 'full'
}

/** A damped spring as CSS `linear()`: it goes past its end by about 5% or 13%. */
function spring(damping: number) {
  const decay = 5.5
  const speed = (decay / damping) * Math.sqrt(1 - damping ** 2)
  const points = Array.from({ length: 41 }, (_, index) => {
    const t = index / 40
    const left =
      Math.exp(-decay * t) * (Math.cos(speed * t) + (decay / speed) * Math.sin(speed * t))
    return index === 40 ? '1' : (1 - left).toFixed(4)
  })
  return `linear(${points.join(', ')})`
}
const calm = 'cubic-bezier(0.2, 0, 0, 1)'
const easings = { none: calm, small: spring(0.7), big: spring(0.55) }

const factor = () => ({ fast: 0.7, normal: 1, slow: 1.5 })[config.speed]
/** The time in which it arrives. A bounce settles after that, so it gets longer. */
const arriving = (ms: number): KeyframeAnimationOptions => ({
  duration: ms * factor() * (config.bounce === 'none' ? 1 : 1.6),
  easing: easings[config.bounce],
})
const leaving = (ms: number): KeyframeAnimationOptions => ({
  duration: ms * factor(),
  easing: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
  fill: 'forwards',
})
const steady = (ms: number): KeyframeAnimationOptions => ({ duration: ms * factor(), easing: calm })

const html = document.documentElement
function apply() {
  if (!able) return
  html.dataset.moves = level()
  html.dataset.press = config.press
  html.dataset.rows = config.rows
  html.style.setProperty('--release-ease', easings[config.bounce])
  html.style.setProperty('--release-time', `${Number(arriving(200).duration)}ms`)
}
apply()
reduced?.addEventListener('change', apply)
desktop?.addEventListener('change', apply)

/** Set while the router changes the screen: what comes and goes with a screen does not animate. */
export const screenChange = { running: false, skip: false }

// Sheets ----------------------------------------------------------------------------------------

/** Where a sheet that grows comes from: the middle of the button that opened it. */
function originOf(dialog: HTMLElement, opener: Element | null) {
  const from = opener && opener !== document.body ? opener.getBoundingClientRect() : undefined
  if (!from?.width) return '50% 100%'
  const to = dialog.getBoundingClientRect()
  return `${from.x + from.width / 2 - to.x}px ${from.y + from.height / 2 - to.y}px`
}

export function sheetIn(dialog: HTMLDialogElement, opener: Element | null) {
  const moves = level()
  if (config.sheet === 'none' || moves === 'off') return
  const shade = { ...steady(moves === 'fade' ? 150 : 250), pseudoElement: '::backdrop' }
  dialog.animate({ opacity: [0, 1] }, shade)
  if (moves === 'fade') dialog.animate({ opacity: [0, 1] }, steady(150))
  else if (config.sheet === 'slide') dialog.animate({ translate: ['0 100%', '0 0'] }, arriving(300))
  else {
    const transformOrigin = originOf(dialog, opener)
    dialog.dataset.origin = transformOrigin
    dialog.animate(
      { scale: ['0.2', '1'], transformOrigin: [transformOrigin, transformOrigin] },
      arriving(300),
    )
    dialog.animate({ opacity: [0, 1] }, steady(120))
  }
}

/**
 * React takes the sheet out of the page at once, so a picture of it leaves instead. It lies in the
 * top layer as a popover, which does not block the page: the app can be used right away.
 */
export function sheetOut(dialog: HTMLDialogElement) {
  const moves = level()
  if (config.sheet === 'none' || moves === 'off' || screenChange.running) return
  const picture = dialog.cloneNode(true) as HTMLDialogElement
  picture.removeAttribute('open')
  picture.removeAttribute('aria-labelledby')
  picture.querySelectorAll('[id]').forEach((each) => each.removeAttribute('id'))
  // What was typed is not in the attributes.
  const typed = dialog.querySelectorAll('input, textarea, select')
  picture.querySelectorAll('input, textarea, select').forEach((each, index) => {
    ;(each as HTMLInputElement).value = (typed[index] as HTMLInputElement).value
    each.removeAttribute('name')
  })
  picture.popover = 'manual'
  picture.inert = true
  picture.setAttribute('aria-hidden', 'true')
  picture.dataset.leavingSheet = ''
  document.body.append(picture)
  picture.showPopover()
  picture.scrollTop = dialog.scrollTop

  picture.animate(
    { opacity: [1, 0] },
    { ...leaving(moves === 'fade' ? 120 : 200), pseudoElement: '::backdrop' },
  )
  const origin = dialog.dataset.origin ?? '50% 100%'
  const gone =
    moves === 'fade'
      ? picture.animate({ opacity: [1, 0] }, leaving(120))
      : config.sheet === 'slide'
        ? picture.animate({ translate: ['0 0', '0 100%'] }, leaving(200))
        : picture.animate(
            { scale: ['1', '0.2'], opacity: [1, 0], transformOrigin: [origin, origin] },
            leaving(200),
          )
  gone.onfinish = () => picture.remove()
}

// A logged Set ----------------------------------------------------------------------------------

export function setLogged(button: HTMLElement) {
  const moves = level()
  if (config.set === 'none' || moves === 'off') return
  if (moves === 'fade') {
    button.animate({ opacity: [0.4, 1] }, steady(150))
    return
  }
  button.animate({ scale: ['0.6', '1'] }, arriving(300))
  if (config.set !== 'pop and wave') return
  const colour = getComputedStyle(button).borderTopColor
  button.animate(
    { outline: [`2px solid ${colour}`, '2px solid transparent'], outlineOffset: ['0px', '16px'] },
    steady(500),
  )
}

// The next Set or Exercise ---------------------------------------------------------------------

const nextMoves = () =>
  config.next !== 'none' && level() !== 'off' && typeof document.startViewTransition === 'function'

/**
 * The logging screen from one Set to another: the number rolls, the rest glides to its place. To
 * another Exercise it moves like a tab does. `work` changes the page and may take a moment.
 */
export async function moveOn(
  to: 'set' | 'tab-right' | 'tab-left',
  work: () => Promise<void> | void,
) {
  if (!nextMoves() || (to === 'set' && level() === 'fade')) return work()
  html.dataset.move = to
  screenChange.skip = false
  const { finished, updateCallbackDone } = document.startViewTransition(work)
  const clear = () => {
    if (html.dataset.move === to) delete html.dataset.move
  }
  finished.then(clear, clear)
  await updateCallbackDone
}
/** Leaves the last Set of an Exercise on screen until it has popped. */
export const popFirst = () =>
  new Promise((done) =>
    setTimeout(done, nextMoves() && config.next === 'pop, then slide' ? 300 * factor() : 0),
  )

// Lists -----------------------------------------------------------------------------------------

interface Place {
  x: number
  y: number
  width: number
}
interface Known {
  places: Map<Element, Place>
  height: number
}
const known = new WeakMap<Element, Known>()
const changing = new WeakSet<Element>()

const itemsOf = (list: Element) =>
  [...list.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement &&
      !child.matches('[data-ghost], .react-aria-DropIndicator, .border-t-2') &&
      child.offsetParent !== null,
  )

/** Without transforms, and from the corner of the list, so that scrolling does not count. */
function placeOf(item: HTMLElement, list: HTMLElement): Place {
  const own = item.offsetParent === list
  return {
    x: item.offsetLeft - (own ? 0 : list.offsetLeft),
    y: item.offsetTop - (own ? 0 : list.offsetTop),
    width: item.offsetWidth,
  }
}
function remember(list: HTMLElement) {
  if (changing.has(list)) return
  known.set(list, {
    places: new Map(itemsOf(list).map((item) => [item, placeOf(item, list)])),
    height: list.offsetHeight,
  })
}
const sizes = able
  ? new ResizeObserver((entries) => {
      for (const { target } of entries) remember(target as HTMLElement)
    })
  : undefined

function listChanged(list: HTMLElement) {
  const before = known.get(list)
  const items = itemsOf(list)
  const height = list.offsetHeight
  const places = new Map(items.map((item) => [item, placeOf(item, list)]))
  known.set(list, { places, height })
  const moves = level()
  if (!before || config.lists === 'none' || moves === 'off' || screenChange.running) return

  const added = items.filter((item) => !before.places.has(item))
  const removed = [...before.places].filter(([item]) => !item.isConnected)
  // A list that fills for the first time, or shows something else, is not a change of its items.
  if (added.length > 3 || removed.length > 3) return
  // The drop lines that come and go with a drag move the rows a little: that is not a change.
  const order = [...before.places.keys()].filter((item) => item.isConnected)
  const kept = items.filter((item) => before.places.has(item))
  const sameOrder = order.every((item, index) => item === kept[index])
  if (added.length === 0 && removed.length === 0 && sameOrder) return

  if (moves === 'fade') {
    added.forEach((item) => item.animate({ opacity: [0, 1] }, steady(150)))
    return
  }
  for (const [item, place] of places) {
    const old = before.places.get(item)
    if (!old || (old.x === place.x && old.y === place.y)) continue
    item.animate({ translate: [`${old.x - place.x}px ${old.y - place.y}px`, '0 0'] }, arriving(250))
  }
  const slides = config.lists === 'slide'
  for (const item of added) {
    item.animate({ opacity: [0, 1] }, steady(150))
    item.animate(slides ? { translate: ['60% 0', '0 0'] } : { scale: ['0.8', '1'] }, arriving(250))
  }
  for (const [item, place] of removed) fadeOut(item as HTMLElement, place, list)
  if (before.height !== height) {
    changing.add(list)
    // What stands below the list moves along. Never with a bounce: that would shake the page.
    const grows = list.animate(
      { height: [`${before.height}px`, `${height}px`], overflow: ['clip', 'clip'] },
      steady(250),
    )
    const done = () => {
      changing.delete(list)
      remember(list)
    }
    grows.onfinish = done
    grows.oncancel = done
  }
}

/** A picture of the row that is gone, in a box at the end, so that no other row changes its shape. */
function fadeOut(item: HTMLElement, place: Place, list: HTMLElement) {
  const box = document.createElement('div')
  box.dataset.ghost = ''
  box.inert = true
  box.ariaHidden = 'true'
  const own = getComputedStyle(list).position !== 'static'
  Object.assign(box.style, {
    position: 'absolute',
    pointerEvents: 'none',
    left: `${place.x + (own ? 0 : list.offsetLeft)}px`,
    top: `${place.y + (own ? 0 : list.offsetTop)}px`,
    width: `${place.width}px`,
  })
  box.append(item.cloneNode(true))
  list.append(box)
  const gone = box.animate(
    config.lists === 'slide'
      ? { translate: ['0 0', '-60% 0'], opacity: [1, 0] }
      : { scale: ['1', '0.8'], opacity: [1, 0] },
    { ...leaving(150), easing: 'ease-out' },
  )
  gone.onfinish = () => box.remove()
}

/** Told by the page itself, after React changed it and before the browser paints. */
const listOf = '[data-motion-list]'
const pageChanges = new MutationObserver((records) => {
  const changed = new Set<HTMLElement>()
  for (const { target, addedNodes, removedNodes } of records) {
    const ghosts = [...addedNodes, ...removedNodes].every(
      (node) => node instanceof HTMLElement && node.dataset.ghost !== undefined,
    )
    if (target instanceof HTMLElement && target.matches(listOf) && !ghosts) changed.add(target)
    for (const node of addedNodes) {
      if (!(node instanceof Element)) continue
      const lists = [node, ...node.querySelectorAll(listOf)].filter((each) => each.matches(listOf))
      for (const list of lists as HTMLElement[]) {
        if (known.has(list) || list.closest('[data-leaving-sheet]')) continue
        remember(list)
        sizes?.observe(list)
      }
    }
  }
  changed.forEach(listChanged)
})
if (able) pageChanges.observe(html, { childList: true, subtree: true })

// The Undo message ------------------------------------------------------------------------------

/** It makes its own room, so what is below it moves down, and up again when it leaves. */
export function messageIn(message: HTMLElement) {
  const moves = level()
  if (config.lists === 'none' || moves === 'off' || screenChange.running) return
  message.animate({ opacity: [0, 1] }, steady(150))
  if (moves === 'fade') return
  message.animate(room(message), steady(250))
  message.animate({ scale: ['0.8', '1'] }, arriving(250))
}
export function messageOut(message: HTMLElement, done: () => void) {
  const moves = level()
  if (config.lists === 'none' || moves !== 'full' || screenChange.running) return done()
  message.animate({ opacity: [1, 0] }, { ...steady(120), fill: 'forwards' })
  message.animate(room(message), { ...steady(200), direction: 'reverse', fill: 'both' }).onfinish =
    done
}
function room(message: HTMLElement) {
  const { paddingTop, paddingBottom } = getComputedStyle(message)
  const gap = parseFloat(getComputedStyle(message.parentElement as Element).rowGap) || 0
  return {
    height: ['0px', `${message.offsetHeight}px`],
    paddingTop: ['0px', paddingTop],
    paddingBottom: ['0px', paddingBottom],
    marginBottom: [`${-gap}px`, '0px'],
    overflow: ['clip', 'clip'],
  }
}
