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
import type { SessionResult } from '../../data/progress.ts'
import { describeValues } from '../routine/measureTypes.ts'
import { sessionDate } from '../session/describeSession.ts'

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

/** What the chart and its table both show. */
export interface ResultsProps {
  label: string
  /** Oldest first, and never empty. */
  results: SessionResult[]
  measureType: MeasureType
}

/**
 * The best Set per Session over time. Import it lazily: it brings the chart library along
 * (docs/ui.md).
 */
export default function ProgressChart({ label, results, measureType }: ResultsProps) {
  const first = results[0]!.startedAt
  const last = results.at(-1)!.startedAt
  const oneDay = axisDate.format(first) === axisDate.format(last)

  return (
    <figure aria-label={label} className="h-64 rounded-2xl bg-card py-4 pr-4">
      {/* The first size is only for the moment before it is measured, and for jsdom. */}
      <ResponsiveContainer initialDimension={{ width: 320, height: 224 }}>
        <LineChart data={results} aria-label={label} margin={{ top: 8, right: 8 }}>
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
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ stroke: 'var(--color-edge)' }}
            content={(props) => <ResultTooltip {...props} measureType={measureType} />}
            isAnimationActive={false}
          />
          <Line
            dataKey="value"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={{ r: 4, fill: 'var(--color-accent)' }}
            activeDot={{ r: 6, fill: 'var(--color-accent)', stroke: 'var(--color-card)' }}
            isAnimationActive={false}
          />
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
}: Pick<TooltipContentProps, 'active' | 'payload'> & { measureType: MeasureType }) {
  const result = payload[0]?.payload as SessionResult | undefined
  if (!active || !result) return null
  return (
    <p className="flex flex-col rounded-lg border border-edge bg-card px-3 py-2">
      <span className="font-bold">{describeValues([result.value], measureType)}</span>
      <span className="text-muted">{sessionDate(result)}</span>
    </p>
  )
}
