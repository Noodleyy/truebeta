/** The items with the moved ones, in their own order, before or after the target. */
export function move<T extends { id: string }>(
  items: T[],
  moved: Set<string>,
  targetId: string,
  position: 'before' | 'after',
): T[] {
  if (moved.has(targetId)) return items
  const rest = items.filter((each) => !moved.has(each.id))
  const at = rest.findIndex((each) => each.id === targetId) + (position === 'after' ? 1 : 0)
  return rest.toSpliced(at, 0, ...items.filter((each) => moved.has(each.id)))
}
