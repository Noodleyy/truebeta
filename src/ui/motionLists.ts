import { easings, isScreenChanging, motionLevel } from './motion.ts'

// Every list with `data-motion-list` shows what happened to it (docs/ui.md, "Motion"): an added
// item grows in, a removed one shrinks and fades, the others move to their place, and the height of
// the list follows. The items are the children of the list. No screen has to tell: the page is
// watched, and the places of the items before and after a change are compared.
//
// The value of the attribute names what the list shows, where one element shows one list after
// another: when it changes, this is another list, and nothing moves.

const listSelector = '[data-motion-list]'
/** Around a copy of what left. A tag of its own, so that no other element changes its shape. */
const copyTag = 'x-leaving'

/**
 * What happened to the items, or `undefined` when there is nothing to show: they are as they were,
 * the list fills for the first time (`filled` says that it held items before), or it shows
 * something else.
 */
export function itemChanges<T>(before: T[], after: T[], filled: boolean) {
  if (!filled) return
  const added = after.filter((item) => !before.includes(item))
  const removed = before.filter((item) => !after.includes(item))
  const kept = before.filter((item) => after.includes(item))
  if (added.length === 0 && removed.length === 0) {
    if (kept.every((item, index) => item === after[index])) return
  } else if (added.length > 0 && removed.length > 0 && kept.length === 0) return
  return { added, removed }
}

/**
 * A copy on its way out, in a box of its own: it cannot be tapped or focused, and a screen reader
 * does not meet it.
 */
export function leavingBox(copy: Element) {
  const box = document.createElement(copyTag)
  box.inert = true
  box.setAttribute('aria-hidden', 'true')
  box.style.pointerEvents = 'none'
  box.style.display = 'block'
  for (const each of [copy, ...copy.querySelectorAll('*')])
    for (const name of ['id', 'name', 'role', 'data-motion-list', 'data-floating', 'data-row'])
      each.removeAttribute(name)
  box.append(copy)
  return box
}

/**
 * Keyframes from no room at all to the room that `element` takes now, with the gap of its column.
 * What stands below moves along.
 */
export function roomFrames(element: HTMLElement, from = 0): [Keyframe, Keyframe] {
  let column = element.parentElement
  // Such an element has no box, so its gap does nothing.
  while (column && getComputedStyle(column).display === 'contents') column = column.parentElement
  const gap = column ? parseFloat(getComputedStyle(column).rowGap) || 0 : 0
  const always = { minHeight: '0px', overflow: 'clip' }
  return [
    { ...always, height: `${from}px`, marginBottom: from === 0 ? `${-gap}px` : '0px' },
    { ...always, height: `${element.offsetHeight}px`, marginBottom: '0px' },
  ]
}

/** What stands below `box` closes up, and then the box is gone. */
export function closeUp(box: HTMLElement, timing: KeyframeAnimationOptions) {
  box.animate(roomFrames(box).reverse(), { ...timing, fill: 'forwards' }).onfinish = () =>
    box.remove()
}

interface Place {
  x: number
  y: number
  width: number
  height: number
  /** By its place among the others, which a copy of it does not have. */
  radius: string
}

interface Known {
  /** The value of `data-motion-list`: what the list shows. */
  shows: string | undefined
  items: Map<HTMLElement, Place>
  height: number
  /** Whether it ever held an item. */
  filled: boolean
  /** Of what goes with the last item: the list, or the group around it. */
  radius: string
}

const known = new WeakMap<Element, Known>()
const growing = new WeakMap<Element, Animation>()
/** The copies of the items that are on their way out of a list. */
const gone = new WeakMap<Element, Set<Element>>()
/** The lists that left with their last item, by where they stood: their name, and their copy. */
const emptied = new WeakMap<Node, Map<string | null, Element | undefined>>()

const itemsOf = (list: Element) =>
  [...list.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement &&
      child.localName !== copyTag &&
      // The drop lines of React Aria come and go with a drag: its rows have a key, they do not.
      !child.matches('[role="row"]:not([data-key])') &&
      child.offsetParent !== null,
  )

/** Without transforms, and from the corner of the list, so that scrolling does not count. */
function placeOf(item: HTMLElement, list: HTMLElement): Place {
  const own = item.offsetParent === list
  return {
    x: item.offsetLeft - (own ? 0 : list.offsetLeft),
    y: item.offsetTop - (own ? 0 : list.offsetTop),
    width: item.offsetWidth,
    height: item.offsetHeight,
    radius: getComputedStyle(item).borderRadius,
  }
}

/** A `<details>` around a list goes when the last item of the list does. */
const groupOf = (list: Element) => list.closest('details') ?? list

function remember(list: HTMLElement, filled = false) {
  const items = itemsOf(list)
  known.set(list, {
    shows: list.dataset.motionList,
    items: new Map(items.map((item) => [item, placeOf(item, list)])),
    height: list.offsetHeight,
    filled: filled || items.length > 0 || (known.get(list)?.filled ?? false),
    radius: getComputedStyle(groupOf(list)).borderRadius,
  })
}

export const appear = { duration: 150, easing: easings.calm }
const arrive = { duration: 400, easing: easings.spring }
const follow = { duration: 250, easing: easings.calm }
const leave = { duration: 150, easing: easings.leaving, fill: 'forwards' } as const

/** Fades out, on a phone shrinking too. */
const fadeOut = (element: HTMLElement, full: boolean) =>
  element.animate(full ? { opacity: [1, 0], scale: ['1', '0.8'] } : { opacity: [1, 0] }, leave)

/** A picture of an item that is gone, over its old place. */
function showLeaving(item: HTMLElement, place: Place, list: HTMLElement, full: boolean) {
  // The list around it, for the looks that the item has from there.
  const shell = list.cloneNode(false) as HTMLElement
  const copy = item.cloneNode(true) as HTMLElement
  copy.style.borderRadius = place.radius
  copy.style.height = `${place.height}px`
  shell.append(copy)
  const box = leavingBox(shell)
  shell.style.margin = '0'
  // Beside the list, so from where the list is.
  Object.assign(box.style, {
    position: 'absolute',
    left: `${list.offsetLeft + place.x}px`,
    top: `${list.offsetTop + place.y}px`,
    width: `${place.width}px`,
  })
  list.parentElement?.append(box)
  gone.set(list, (gone.get(list) ?? new Set()).add(box))
  fadeOut(box, full).onfinish = () => box.remove()
}

/** The element shows another list now: what was known of the one before does not count. */
function startOver(list: HTMLElement) {
  growing.get(list)?.cancel()
  growing.delete(list)
  gone.get(list)?.forEach((box) => box.remove())
  known.delete(list)
  remember(list)
}

function listChanged(list: HTMLElement) {
  const before = known.get(list)
  if (!before) return
  if (before.shows !== list.dataset.motionList) return startOver(list)
  const items = itemsOf(list)
  const change = itemChanges([...before.items.keys()], items, before.filled)
  const running = growing.get(list)
  // Halfway a change of height it goes on from where it is.
  const from = running ? list.offsetHeight : before.height
  if (change) {
    running?.cancel()
    growing.delete(list)
  }
  remember(list)
  const level = motionLevel()
  if (!change || level === 'off' || isScreenChanging()) return
  const full = level === 'full'
  // What comes back may be what is still leaving: not both at once.
  if (change.added.length > 0) gone.get(list)?.forEach((box) => box.remove())
  const places = known.get(list)!.items

  for (const item of change.added) {
    item.animate({ opacity: [0, 1] }, appear)
    if (full) item.animate({ scale: ['0.8', '1'] }, arrive)
  }
  for (const item of change.removed)
    if (item.parentElement !== list) showLeaving(item, before.items.get(item)!, list, full)
  if (!full) return

  for (const [item, place] of places) {
    const old = before.items.get(item)
    if (!old || (old.x === place.x && old.y === place.y)) continue
    // A move that is still running goes on from where the item is seen.
    const { translate } = getComputedStyle(item)
    const [x = 0, y = 0] = translate === 'none' ? [] : translate.split(' ').map(parseFloat)
    const start = `${old.x - place.x + x}px ${old.y - place.y + y}px`
    item.animate({ translate: [start, '0px 0px'] }, arrive)
  }
  const height = list.offsetHeight
  if (from === height) return
  // From or to nothing, the gap of the column comes or goes too.
  const grows = list.animate(roomFrames(list, from), follow)
  growing.set(list, grows)
  grows.onfinish = () => {
    growing.delete(list)
    remember(list)
  }
}

/** The last item left, and the list with it: React takes out both at once. */
function listLeft(group: HTMLElement, list: Element, column: Node, next: Node | null) {
  const last = known.get(list)
  if (last?.items.size !== 1 || !column.isConnected) return
  const names = emptied.get(column) ?? new Map<string | null, Element | undefined>()
  emptied.set(column, names)
  const name = list.getAttribute('aria-label')
  names.set(name, undefined)
  const level = motionLevel()
  if (level === 'off' || isScreenChanging()) return
  const copy = group.cloneNode(true) as HTMLElement
  copy.style.borderRadius = last.radius
  const box = leavingBox(copy)
  column.insertBefore(box, next?.parentNode === column ? next : null)
  names.set(name, box)
  const faded = fadeOut(copy, level === 'full')
  if (level === 'full') closeUp(box, follow)
  else faded.onfinish = () => box.remove()
}

/** The list that is, or is in the group that is, `node`. */
function listIn(node: Node) {
  if (!(node instanceof HTMLElement)) return
  if (node.matches(listSelector)) return node
  return node.localName === 'details' ? node.querySelector<HTMLElement>(listSelector) : null
}

/** Watches the lists of the page. Called once, when the app starts. */
export function followLists() {
  // Also what moves the items without a change of the list, such as another width.
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) if (!growing.has(target)) remember(target as HTMLElement)
  })

  function meet(list: HTMLElement) {
    if (known.has(list) || list.closest('[inert], [aria-hidden="true"]')) return
    const column = groupOf(list).parentNode
    // Back after its last item left: what comes now is added, not filled for the first time.
    const names = column && emptied.get(column)
    const name = list.getAttribute('aria-label')
    if (names?.has(name)) {
      names.get(name)?.remove()
      names.delete(name)
      const shows = list.dataset.motionList
      known.set(list, { shows, items: new Map(), height: 0, filled: true, radius: '' })
      listChanged(list)
    } else remember(list)
    sizes.observe(list)
  }

  new MutationObserver((records) => {
    const changed = new Set<HTMLElement>()
    const added: HTMLElement[] = []
    for (const { target, addedNodes } of records) {
      if (target instanceof HTMLElement && target.matches(listSelector)) changed.add(target)
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(listSelector)) added.push(node as HTMLElement)
        added.push(...node.querySelectorAll<HTMLElement>(listSelector))
      }
    }
    for (const { target, removedNodes, nextSibling } of records) {
      for (const node of removedNodes) {
        const list = listIn(node)
        // Not when another list of the same name takes its place: that one shows something else.
        const replaced = added.some(
          (other) => other.getAttribute('aria-label') === list?.getAttribute('aria-label'),
        )
        if (list && !replaced) listLeft(node as HTMLElement, list, target, nextSibling)
      }
    }
    changed.forEach(listChanged)
    added.forEach(meet)
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributeFilter: ['data-motion-list'],
  })
}
