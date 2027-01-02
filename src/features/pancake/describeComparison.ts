import type { Comparison } from '../../data/compareMeasurements.ts'

export function describeComparison(comparison: Comparison) {
  switch (comparison.result) {
    case 'deeperByTouch':
      return 'Deeper than last time.'
    case 'deeper':
      return `${comparison.degrees}° deeper than last time.`
    case 'same':
      return 'About the same as last time.'
    case 'less':
      return 'Less deep than last time. That happens, for example when you are not warmed up.'
  }
}
