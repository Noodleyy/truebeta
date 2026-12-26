import { describe, expect, test } from 'vitest'
import { itemChanges } from './motionLists.ts'

describe('what happened to the items of a list', () => {
  test('one is added', () => {
    expect(itemChanges(['a', 'b'], ['a', 'c', 'b'], true)).toEqual({ added: ['c'], removed: [] })
  })

  test('one is removed', () => {
    expect(itemChanges(['a', 'b'], ['b'], true)).toEqual({ added: [], removed: ['a'] })
  })

  test('they are put in another order', () => {
    expect(itemChanges(['a', 'b'], ['b', 'a'], true)).toEqual({ added: [], removed: [] })
  })

  test('nothing, such as when only the drop lines of a drag come and go', () => {
    expect(itemChanges(['a', 'b'], ['a', 'b'], true)).toBeUndefined()
  })

  test('nothing, when the list fills for the first time', () => {
    expect(itemChanges([], ['a', 'b'], false)).toBeUndefined()
  })

  test('one comes back into a list that was emptied', () => {
    expect(itemChanges([], ['a'], true)).toEqual({ added: ['a'], removed: [] })
  })

  test('nothing, when the list shows something else', () => {
    expect(itemChanges(['a', 'b'], ['c'], true)).toBeUndefined()
  })
})
