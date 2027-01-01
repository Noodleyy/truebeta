// PROTOTYPE for ticket 202, throwaway. The angle over time. The floor is at the bottom, so the line sinks.
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card } from '../ui/Card.tsx'
import { date, degrees, shortDate, touchText, type Measurement } from './store.ts'

const axis = {
  stroke: 'var(--color-edge)',
  tick: { fill: 'var(--color-muted)' },
  fontSize: '0.875rem',
  tickLine: false,
  tickMargin: 8,
}
export default function AngleChart({
  measurements,
  selected,
  onSelect,
  small = false,
}: {
  measurements: Measurement[]
  selected?: string | undefined
  onSelect?: ((id: string) => void) | undefined
  small?: boolean
}) {
  const points = measurements.toReversed()
  const [first, last] = [points[0]!, points.at(-1)!]
  const top = Math.max(90, ...points.map(({ angle }) => angle ?? 0))
  const low = Math.min(0, ...points.map(({ angle }) => angle ?? 0))
  return (
    <Card as="figure" className={`${small ? 'h-44' : 'h-64'} py-4 pr-4 pl-2`}>
      <ResponsiveContainer initialDimension={{ width: 320, height: small ? 144 : 224 }}>
        <LineChart
          data={points}
          aria-label="Pancake angle over time. Lower is deeper."
          margin={{ top: 22, right: 8 }}
        >
          <CartesianGrid vertical={false} stroke="var(--color-fill)" />
          <XAxis
            {...axis}
            dataKey="at"
            type="number"
            scale="time"
            domain={[first.at, last.at]}
            ticks={[first.at, last.at]}
            interval="preserveStartEnd"
            tickFormatter={(at: number) => shortDate({ at } as Measurement)}
          />
          <YAxis
            {...axis}
            width={48}
            domain={[low, top]}
            ticks={[0, 30, 60, 90]}
            tickFormatter={(value: number) => (value === 0 ? 'Floor' : degrees(value))}
          />
          <ReferenceLine y={0} stroke="var(--color-text)" strokeWidth={3} />
          {points
            .filter(({ angle }) => angle === undefined)
            .map((m) => (
              <ReferenceLine
                key={m.id}
                x={m.at}
                stroke="var(--color-edge)"
                strokeDasharray="4 4"
                label={({ viewBox }) => (
                  <text
                    x={(viewBox as { x: number }).x}
                    y={(viewBox as { y: number }).y - 7}
                    textAnchor="middle"
                    className="fill-muted text-sm"
                  >
                    {m.touch.at(-1)}
                  </text>
                )}
              />
            ))}
          <Tooltip
            cursor={{ stroke: 'var(--color-edge)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const m = payload[0]?.payload as Measurement | undefined
              if (!active || !m) return null
              return (
                <p className="flex max-w-56 flex-col rounded-hold-wide border border-edge bg-card px-3 py-2">
                  {m.angle !== undefined && <span className="font-bold">{degrees(m.angle)}</span>}
                  {m.touch.length > 0 && <span>{touchText(m)}</span>}
                  <span className="text-muted">{date(m)}</span>
                </p>
              )
            }}
          />
          <Line
            dataKey="angle"
            stroke="var(--color-accent)"
            strokeWidth={2}
            connectNulls
            isAnimationActive={false}
            dot={({
              cx,
              cy,
              payload,
            }: {
              cx?: number
              cy?: number | null
              payload: Measurement
            }) =>
              cx === undefined || typeof cy !== 'number' || payload.angle === undefined ? (
                <g key={payload.id} />
              ) : (
                <g key={payload.id} onClick={() => onSelect?.(payload.id)}>
                  {onSelect && (
                    <circle cx={cx} cy={cy} r={16} fill="transparent" className="cursor-pointer" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={selected === payload.id ? 8 : 4}
                    fill={selected === payload.id ? 'var(--color-card)' : 'var(--color-accent)'}
                    stroke="var(--color-accent)"
                    strokeWidth={selected === payload.id ? 4 : 1}
                    pointerEvents="none"
                  />
                </g>
              )
            }
          />
        </LineChart>
      </ResponsiveContainer>
    </Card>
  )
}
