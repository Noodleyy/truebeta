/** Such as "Week 2 of 6": how the week of a Cycle is always written. The last one is the Deload week. */
export const describeWeek = (week: number, weeks: number) =>
  `Week ${week} of ${weeks}${week === weeks ? ' · Deload' : ''}`
