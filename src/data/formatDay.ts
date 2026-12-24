const format = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** A day written out, such as "5 Mar 2026". */
export const formatDay = (time: number) => format.format(time)
