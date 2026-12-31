/** One up or down from the number on screen, or from the suggestion without one. Never below 1. */
export const stepped = (value: number | undefined, suggestion: number, by: 1 | -1) =>
  String(Math.max(1, (value ?? suggestion) + by))
