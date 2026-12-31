import { expect, it } from 'vitest'

// Set in vite.config.ts: every Vitest test runs in one time zone with daylight saving time.
it('runs in a fixed time zone whose clock changes in March and October', () => {
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Amsterdam')
  expect(new Date(2026, 2, 28, 12).getTimezoneOffset()).toBe(-60)
  expect(new Date(2026, 2, 29, 12).getTimezoneOffset()).toBe(-120)
  expect(new Date(2026, 9, 25, 12).getTimezoneOffset()).toBe(-60)
})
