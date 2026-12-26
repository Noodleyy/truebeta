import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  duringScreenChange,
  easings,
  followMotionLevel,
  isScreenChanging,
  motionLevel,
  pageSettled,
  setMove,
  transitionWithin,
} from './motion.ts'
import { desktopQuery } from './useDesktop.ts'

const html = document.documentElement
const reducedQuery = '(prefers-reduced-motion: reduce)'

/** A browser that can move things, on a phone unless changed. jsdom itself cannot. */
function stubBrowser({ linear = true } = {}) {
  const matching = new Set<string>()
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return matching.has(query)
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
  }))
  vi.stubGlobal('CSS', { supports: () => linear })
  Element.prototype.animate = vi.fn<Element['animate']>()
  return (query: string, matches: boolean) => {
    if (matches) matching.add(query)
    else matching.delete(query)
    listeners.forEach((listener) => listener())
  }
}
afterEach(() => void Reflect.deleteProperty(Element.prototype, 'animate'))

describe('the level of movement', () => {
  it('is off in jsdom, which cannot move anything', () => {
    followMotionLevel()

    expect(motionLevel()).toBe('off')
    expect(html.dataset.motion).toBe('off')
  })

  it('is full on a phone, a fade on desktop, and off with reduced motion on both', () => {
    const change = stubBrowser()
    expect(motionLevel()).toBe('full')

    change(desktopQuery, true)
    expect(motionLevel()).toBe('fade')
    change(reducedQuery, true)
    expect(motionLevel()).toBe('off')
    change(desktopQuery, false)
    expect(motionLevel()).toBe('off')
  })

  it('is off in a browser that does not know the spring', () => {
    stubBrowser({ linear: false })

    expect(motionLevel()).toBe('off')
  })

  it('is off in a browser without media queries', () => {
    stubBrowser()
    vi.stubGlobal('matchMedia', undefined)
    followMotionLevel()

    expect(html.dataset.motion).toBe('off')
  })

  it('tells CSS at once when the setting or the width changes', () => {
    const change = stubBrowser()
    followMotionLevel()
    expect(html.dataset.motion).toBe('full')

    change(desktopQuery, true)
    expect(html.dataset.motion).toBe('fade')
    change(reducedQuery, true)
    expect(html.dataset.motion).toBe('off')
    change(reducedQuery, false)
    change(desktopQuery, false)
    expect(html.dataset.motion).toBe('full')
  })
})

describe('the easings', () => {
  it('have a spring that starts at 0, goes about 5% past its end and ends at 1', () => {
    const points = easings.spring.slice('linear('.length, -1).split(', ').map(Number)

    expect(points).toHaveLength(41)
    expect(points[0]).toBe(0)
    expect(points.at(-1)).toBe(1)
    // The overshoot of a spring with damping 0.7 is e^(−0.7π / √0.51), so 4.6%.
    expect(Math.max(...points)).toBeCloseTo(1.046, 3)
  })

  it('are the same in the stylesheet', () => {
    const css = readFileSync('src/ui/motion.css', 'utf8')
      .replaceAll(/\s+/g, ' ')
      .replaceAll('( ', '(')
      .replaceAll(' )', ')')

    for (const [name, value] of Object.entries(easings)) {
      expect(css).toContain(`--ease-${name}: ${value};`)
    }
  })
})

describe('the marker of a screen change', () => {
  it('is set for as long as the change runs', async () => {
    expect(isScreenChanging()).toBe(false)
    const { promise, resolve } = Promise.withResolvers<string>()

    const change = duringScreenChange(() => promise)
    expect(isScreenChanging()).toBe(true)

    resolve('made')
    expect(await change).toBe('made')
    expect(isScreenChanging()).toBe(false)
  })

  it('stays set until the last of two changes is done', async () => {
    const first = Promise.withResolvers<void>()
    const second = Promise.withResolvers<void>()
    const changes = [
      duringScreenChange(() => first.promise),
      duringScreenChange(() => second.promise),
    ]

    first.resolve()
    await changes[0]
    expect(isScreenChanging()).toBe(true)

    second.resolve()
    await changes[1]
    expect(isScreenChanging()).toBe(false)
  })

  it('is taken away when the change fails', async () => {
    const failing = duringScreenChange(() => {
      throw new Error('no')
    })

    await expect(failing).rejects.toThrow('no')
    expect(isScreenChanging()).toBe(false)
  })
})

describe('the name of the running move', () => {
  it('is on the page until it is cleared', () => {
    const clear = setMove('to-right')
    expect(html.dataset.move).toBe('to-right')

    clear()
    expect(html.dataset.move).toBeUndefined()
  })

  it('is not cleared by an earlier move that it cut short', () => {
    const clearFirst = setMove('to-right')
    const clearSecond = setMove('to-right')

    clearFirst()
    expect(html.dataset.move).toBe('to-right')
    clearSecond()
    expect(html.dataset.move).toBeUndefined()
  })
})

describe('a change within a screen, without View Transitions', () => {
  it('is made at once, and has been made when it resolves', async () => {
    stubBrowser()
    const steps: string[] = []

    const done = transitionWithin('to-left', async () => {
      steps.push('started')
      await Promise.resolve()
      steps.push('made')
    })
    expect(steps).toEqual(['started'])
    await done

    expect(steps).toEqual(['started', 'made'])
    expect(html.dataset.move).toBeUndefined()
  })

  it('passes on that the change failed', async () => {
    const failing = transitionWithin('to-left', () => Promise.reject(new Error('not stored')))

    await expect(failing).rejects.toThrow('not stored')
  })
})

describe('waiting for the page to settle', () => {
  const settling = () => {
    const settled = vi.fn()
    void pageSettled().then(settled)
    return settled
  }
  const change = () => document.body.append(document.createElement('p'))
  afterEach(() => document.body.replaceChildren())

  it('takes 24 ms without a change', async () => {
    vi.useFakeTimers()
    const settled = settling()

    await vi.advanceTimersByTimeAsync(20)
    change()
    await vi.advanceTimersByTimeAsync(20)
    expect(settled).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(4)
    expect(settled).toHaveBeenCalled()
  })

  it('takes 150 ms at most', async () => {
    vi.useFakeTimers()
    const settled = settling()

    for (let passed = 0; passed < 140; passed += 10) {
      change()
      await vi.advanceTimersByTimeAsync(10)
    }
    expect(settled).not.toHaveBeenCalled()
    change()
    await vi.advanceTimersByTimeAsync(10)

    expect(settled).toHaveBeenCalled()
  })
})
