const width = 80
const height = 32
/** Room for the dot and the thickness of the line. */
const inset = 4

/**
 * The results of an Exercise as a small line that ends in a dot. Drawn by hand, because the list
 * must not load the chart library, and hidden from screen readers: the Exercise has a table.
 */
export function TrendLine({ values }: { values: number[] }) {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const points = values.map((value, index) => ({
    x:
      values.length === 1 ? width / 2 : inset + (index / (values.length - 1)) * (width - 2 * inset),
    // Without a difference the line runs through the middle.
    y: high === low ? height / 2 : inset + ((high - value) / (high - low)) * (height - 2 * inset),
  }))
  const last = points.at(-1)!

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      className="h-8 w-20 shrink-0 fill-none stroke-accent stroke-2"
    >
      <polyline
        points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r={3} className="fill-accent" />
    </svg>
  )
}
