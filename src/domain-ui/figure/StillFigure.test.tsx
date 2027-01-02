import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { StillFigure } from './StillFigure.tsx'

it('is decoration, and leaves nothing behind where the device cannot draw', () => {
  const { container, unmount } = render(<StillFigure pose="headDown" />)
  expect(container.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true')
  unmount()
  expect(container.childElementCount).toBe(0)
})
