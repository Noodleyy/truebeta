import { describe, expect, it } from 'vitest'
import { describeTempo } from './tempo.ts'

describe('a tempo in words', () => {
  it('names the way down, the hold and the way up', () => {
    expect(describeTempo('2310')).toBe('2 s down, 3 s hold, 1 s up')
  })

  it('leaves out parts of 0 seconds, and reads the fourth digit as the hold at the top', () => {
    expect(describeTempo('1013')).toBe('1 s down, 1 s up, 3 s hold at the top')
  })

  it('is nothing when every part is 0', () => {
    expect(describeTempo('0000')).toBe('')
  })
})
