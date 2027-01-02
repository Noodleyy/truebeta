/** What follows the seconds of each of the four digits of a tempo, in their order. */
const parts = ['down', 'hold', 'up', 'hold at the top']

/**
 * A stored tempo in words, such as "2 s down, 3 s hold, 1 s up" for 2310. Parts of 0 seconds are
 * left out, so a tempo of only zeros is empty.
 */
export function describeTempo(tempo: string) {
  return parts
    .flatMap((part, index) => {
      const seconds = Number(tempo[index])
      return seconds > 0 ? [`${seconds} s ${part}`] : []
    })
    .join(', ')
}
