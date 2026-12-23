import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { MeasureType } from '../../data/exercises.ts'
import { hasSteps, stepRuns, type SessionResult } from '../../data/progress.ts'
import { describeValues } from '../routine/measureTypes.ts'
import { describeAddedWeight, sessionDate } from '../session/describeSession.ts'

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

/** A result as a point of the line: which stretch it is in, and how high it goes. */
interface Point extends SessionResult {
  run: number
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
  const runs = stepRuns(results)
  const points: Point[] = runs.flatMap((run, index) =>
    // Without Added weight nothing was added: 0 kg.
    run.map((result) => ({ ...result, run: index, height: result[shows] ?? 0 })),
  )
  const stepped = hasSteps(results)

  /** Names the step above the first point of a run, towards the middle of the chart. */
  const stepLabel = (run: SessionResult[], runIndex: number) => {
    const { step, startedAt } = run[0]!
    const start = points.findIndex((point) => point.run === runIndex)
    const late = startedAt - first > (last - first) / 2
    return ({ x, y, index }: { x?: unknown; y?: unknown; index?: number }) =>
      step && index === start ? (
        <text
          x={Number(x)}
          y={Number(y)}
          dy="-0.75em"
          textAnchor={oneDay ? 'middle' : late ? 'end' : 'start'}
          // A halo, so that it stays readable where it crosses a line.
          className="fill-muted stroke-card stroke-4 text-sm [paint-order:stroke]"
        >
          {step.name}
        </text>
      ) : null
  }

  return (
    <figure aria-label={label} className="h-64 rounded-2xl bg-card py-4 pr-4">
      {/* The first size is only for the moment before it is measured, and for jsdom. */}
      <ResponsiveContainer initialDimension={{ width: 320, height: 224 }}>
        <LineChart data={points} aria-label={label} margin={{ top: stepped ? 24 : 8, right: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--color-fill)" />
          <XAxis
            {...axis}
            dataKey="startedAt"
            type="number"
            scale="time"
            // A single day has no width of its own, so it gets a day on both sides.
            domain={oneDay ? [first - dayMs, last + dayMs] : [first, last]}
            ticks={oneDay ? [first] : [first, last]}
            tickFormatter={(time: number) => axisDate.format(time)}
          />
          <YAxis
            {...axis}
            width="auto"
            // Close around the values, so that a small gain shows, also when they are all the same.
            domain={[(low: number) => Math.max(0, low - 1), (high: number) => high + 1]}
            allowDecimals={shows === 'addedWeight'}
          />
          <Tooltip
            cursor={{ stroke: 'var(--color-edge)' }}
            content={(props) => (
              <ResultTooltip {...props} measureType={measureType} shows={shows} />
            )}
            isAnimationActive={false}
          />
          {runs.map((run, index) => (
            <Line
              key={index}
              // Only its own stretch, so that nothing joins it to the next.
              dataKey={(point: Point) => (point.run === index ? point.height : null)}
              stroke="var(--color-accent)"
              strokeWidth={2}
              dot={{ r: 4, fill: 'var(--color-accent)' }}
              activeDot={{ r: 6, fill: 'var(--color-accent)', stroke: 'var(--color-card)' }}
              label={stepLabel(run, index)}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </figure>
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
    <p className="flex flex-col rounded-lg border border-edge bg-card px-3 py-2">
      <span className="font-bold">
        {shows === 'value'
          ? describeValues([point.value], measureType)
          : describeAddedWeight(point.height)}
      </span>
      {point.step && <span>{point.step.name}</span>}
      <span className="text-muted">{sessionDate(point)}</span>
    </p>
  )
}
