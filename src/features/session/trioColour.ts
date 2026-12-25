/** Which of the three colours of docs/colours.md the one at this place takes. */
export const trioColour = (index: number) => ((index % 3) + 1) as 1 | 2 | 3
