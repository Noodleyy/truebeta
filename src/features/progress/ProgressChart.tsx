import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { MeasureType } from '../../data/exercises.ts'
import { stepRuns, type SessionResult } from '../../data/progress.ts'
import { describeValues } from '../../domain-ui/measureTypes.ts'
import { describeAddedWeight, sessionDate } from '../../domain-ui/describeSession.ts'
import { Card } from '../../ui/Card.tsx'

const dayMs = 24 * 60 * 60 * 1000

const axisDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const axis = {
  stroke: 'var(--color-edge)',
  tick: { fill: 'var(--color-muted)' },
  fontSize: '0.875rem',
  tickLine: false,
  tickMargin: 8,
}

/** What the charts and their table both show. */
export interface ResultsProps {
  label: string
  /** Oldest first, and never empty. */
  results: SessionResult[]
  measureType: MeasureType
}

type Shows = 'value' | 'addedWeight'

const openDot = { fill: 'var(--color-card)', stroke: 'var(--color-accent)', strokeWidth: 2 }

/** What a step name takes on the narrowest phone, as a share of the width of the plot. */
const nameShare = (name: string) => (name.length * 7.5 + 8) / 270
const nameRows = 3

interface StepName {
  /** Where its run starts. */
  startedAt: number
  name: string
  /** Counted up from the plot. */
  row: number
  anchor: 'start' | 'end'
}

/**
 * The names of the steps, placed above the plot so that none covers a point or another name. One
 * that fits in no row is left out: the tooltip and the table still say it.
 */
function placeNames(runs: SessionResult[][], first: number, last: number): StepName[] {
  const taken: { row: number; from: number; to: number }[] = []
  return runs.flatMap((run) => {
    const { step, startedAt } = run[0]!
    if (!step) return []
    // A single day is drawn in the middle.
    const at = last === first ? 0.5 : (startedAt - first) / (last - first)
    const share = nameShare(step.name)
    // To the right of where the run starts, unless that runs off the chart.
    const anchor = at + share > 1 && at > 0.5 ? 'end' : 'start'
    const from = anchor === 'start' ? at : at - share
    const to = from + share
    for (let row = 0; row < nameRows; row++) {
      if (taken.some((other) => other.row === row && from < other.to && to > other.from)) continue
      taken.push({ row, from, to })
      return [{ startedAt, name: step.name, row, anchor }]
    }
    return []
  })
}

/** A result as a point of the line: which stretch it is in, and how high it goes. */
interface Point extends SessionResult {
  /** Left out for a Deload week, which is in none. */
  run: number | undefined
  height: number
}

/**
 * The best Set per Session over time, or the Added weight used for it. The line breaks where the
 * Progression step changes, and each stretch is named. Import it lazily: it brings the chart
 * library along (docs/ui.md).
 */
export default function ProgressChart({
  label,
  results,
  measureType,
  shows = 'value',
}: ResultsProps & { shows?: Shows }) {
  const first = results[0]!.startedAt
  const last = results.at(-1)!.startedAt
  const oneDay = axisDate.format(first) === axisDate.format(last)
  // A planned dip: the line and the names of the steps pass a Deload week by.
  const runs = stepRuns(results.filter((result) => !result.deload))
  const runOf = new Map(runs.flatMap((run, index) => run.map((result) => [result, index])))
  const points: Point[] = results.map((result) => ({
    ...result,
    run: runOf.get(result),
    // Without Added weight nothing was added: 0 kg.
    height: result[shows] ?? 0,
  }))
  const names = placeNames(runs, first, last)
  const rows = Math.max(0, ...names.map(({ row }) => row + 1))

  return (
    <Card as="figure" aria-label={label} className="h-64 py-4 pr-4 pl-2 lg:h-88">
      {/* The first size is only for the moment before it is measured, and for jsdom. */}
      <ResponsiveContainer initialDimension={{ width: 320, height: 224 }}>
        <LineChart data={points} aria-label={label} margin={{ top: 8 + rows * 21, right: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--color-fill)" />
          <XAxis
            {...axis}
            dataKey="startedAt"
            type="number"
            scale="time"
            // A single day has no width of its own, so it gets a day on both sides.
            domain={oneDay ? [first - dayMs, last + dayMs] : [first, last]}
            ticks={oneDay ? [first] : [first, last]}
            // By default the first label is dropped: it would stick out on the left.
            interval="preserveStartEnd"
            tickFormatter={(time: number) => axisDate.format(time)}
          />
          <YAxis
            {...axis}
            width="auto"
            // Close around the values, so that a small gain shows, also when they are all the same.
            domain={[
              (low: number) => Math.max(0, Math.floor(low) - 1),
              (high: number) => Math.ceil(high) + 1,
            ]}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ stroke: 'var(--color-edge)' }}
            content={(props) => (
              <ResultTooltip {...props} measureType={measureType} shows={shows} />
            )}
            isAnimationActive={false}
          />
          {names.map(({ startedAt, name, row, anchor }) => (
            <ReferenceLine
              key={startedAt}
              x={startedAt}
              stroke="var(--color-edge)"
              strokeDasharray="4 4"
              label={({ viewBox }) => (
                <text
                  // The box of the line itself: no width, and as high as the plot.
                  x={(viewBox as { x: number }).x}
                  y={(viewBox as { y: number }).y}
                  dy={`${-0.5 - row * 1.5}em`}
                  textAnchor={anchor}
                  className="fill-muted text-sm"
                >
                  {name}
                </text>
              )}
            />
          ))}
          {runs.map((_, index) => (
            <Line
              key={index}
              // Only its own stretch, so that nothing joins it to the next.
              dataKey={(point: Point) => (point.run === index ? point.height : null)}
              stroke="var(--color-accent)"
              strokeWidth={2}
              // Over the Deload weeks within the stretch.
              connectNulls
              dot={{ r: 4, fill: 'var(--color-accent)' }}
              activeDot={{ r: 6, fill: 'var(--color-accent)', stroke: 'var(--color-card)' }}
              isAnimationActive={false}
            />
          ))}
          {results.some((result) => result.deload) && (
            <Line
              dataKey={(point: Point) => (point.deload ? point.height : null)}
              stroke="none"
              dot={{ r: 4, ...openDot }}
              activeDot={{ r: 6, ...openDot }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </Card>
  )
}

/** The Session under the pointer, or picked with the arrow keys. */
function ResultTooltip({
  active,
  payload,
  measureType,
  shows,
}: Pick<TooltipContentProps, 'active' | 'payload'> & { measureType: MeasureType; shows: Shows }) {
  const point = payload[0]?.payload as Point | undefined
  if (!active || !point) return null
  return (
    <p className="flex flex-col rounded-hold-wide border border-edge bg-card px-3 py-2">
      <span className="font-bold">
        {shows === 'value'
          ? describeValues([point.value], measureType)
          : describeAddedWeight(point.height)}
      </span>
      {point.step && <span>{point.step.name}</span>}
      {point.deload && <span>Deload week</span>}
      <span className="text-muted">{sessionDate(point)}</span>
    </p>
  )
}
