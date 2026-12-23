const width = 80
const height = 32
/** Room for the dot and the thickness of the line. */
const inset = 4

/**
 * The results of an Exercise as a small line that ends in a dot, broken into the stretches that
 * compare. Drawn by hand, because the list must not load the chart library, and hidden from screen
 * readers: the Exercise has a table.
 */
export function TrendLine({ runs }: { runs: number[][] }) {
  const values = runs.flat()
  const low = Math.min(...values)
  const high = Math.max(...values)
  const place = (value: number, index: number) => ({
    x:
      values.length === 1 ? width / 2 : inset + (index / (values.length - 1)) * (width - 2 * inset),
    // Without a difference the line runs through the middle.
    y: high === low ? height / 2 : inset + ((high - value) / (high - low)) * (height - 2 * inset),
  })
  const lines = runs.map((run, index) => {
    const start = runs.slice(0, index).flat().length
    return run.map((value, at) => place(value, start + at))
  })
  const last = lines.at(-1)!.at(-1)!

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      className="h-8 w-20 shrink-0 fill-none stroke-accent stroke-2"
    >
      {lines.map((points, index) => (
        <polyline
          key={index}
          // Twice for a single point, which is drawn as a dot then, thick enough to be seen.
          className={points.length === 1 ? 'stroke-4' : undefined}
          points={(points.length === 1 ? [...points, ...points] : points)
            .map(({ x, y }) => `${x},${y}`)
            .join(' ')}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={last.x} cy={last.y} r={3} className="fill-accent" />
    </svg>
  )
}
