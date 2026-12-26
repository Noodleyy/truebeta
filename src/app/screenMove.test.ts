import { describe, expect, it } from 'vitest'
import { screenMove } from './screenMove.ts'

const move = (from: string, to: string, how: Partial<Parameters<typeof screenMove>[0]> = {}) =>
  screenMove({ from, to, ...how })

describe('the direction of a navigation', () => {
  it('is none on the same path', () => {
    expect(move('/sessions/a', '/sessions/a')).toBeUndefined()
    expect(move('/', '/', { delta: -1 })).toBeUndefined()
  })

  it('is forward to a screen that is opened', () => {
    expect(move('/', '/sessions/a')).toBe('forward')
    expect(move('/sessions/a', '/sessions/a/summary')).toBe('forward')
    expect(move('/', '/settings')).toBe('forward')
  })

  it('follows the history when going through it', () => {
    expect(move('/sessions/a', '/', { delta: -1 })).toBe('back')
    expect(move('/', '/sessions/a', { delta: 1 })).toBe('forward')
    expect(move('/history', '/sessions/a/summary', { delta: -2 })).toBe('back')
  })

  it('is back for the Back button', () => {
    expect(move('/settings/about', '/settings', { pressed: 'back' })).toBe('back')
    expect(move('/sessions/a', '/sessions/a/summary', { pressed: 'back' })).toBe('back')
  })

  it("is back for a move to a tab's own screen from below it", () => {
    expect(move('/sessions/a/summary', '/')).toBe('back')
    expect(move('/routines/a', '/')).toBe('back')
    expect(move('/sessions/a/summary', '/history')).toBe('back')
    expect(move('/progress/a', '/progress', { pressed: 'tab' })).toBe('back')
    expect(move('/settings', '/', { pressed: 'tab' })).toBe('back')
  })

  it('goes by the order of the tabs between tabs, also through the history', () => {
    expect(move('/', '/history')).toBe('to-right')
    expect(move('/history', '/progress', { pressed: 'tab' })).toBe('to-right')
    expect(move('/progress', '/')).toBe('to-left')
    expect(move('/history', '/', { delta: -1 })).toBe('to-left')
    expect(move('/', '/history', { delta: -1 })).toBe('to-right')
  })

  it('is a tab switch from a screen of another tab when the tab bar was pressed', () => {
    expect(move('/sessions/a', '/history', { pressed: 'tab' })).toBe('to-right')
    expect(move('/progress/a', '/history', { pressed: 'tab' })).toBe('to-left')
    expect(move('/settings', '/history', { pressed: 'tab' })).toBe('to-right')
  })
})
