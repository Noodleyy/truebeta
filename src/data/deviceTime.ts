// Dates that are device-only state: they are not in the Export file.

export function readTime(key: string): number | undefined {
  try {
    return Number(localStorage.getItem(key)) || undefined
  } catch {
    return undefined
  }
}

export function rememberTime(key: string, time: number) {
  try {
    localStorage.setItem(key, String(time))
  } catch {
    // Without web storage it only holds for this visit.
  }
}
