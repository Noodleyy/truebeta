import {
  closestCenter,
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { clsx } from 'clsx'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import {
  useState,
  type KeyboardEvent,
  type MouseEventHandler,
  type ReactNode,
  type TouchEventHandler,
} from 'react'
import { IconButton } from './Button.tsx'
import { cardClass, type CardTone } from './cardClass.ts'
import { easings, motionLevel } from './motion.ts'

// A drag starts after a few pixels, so that a click or a tap stays one. There is no keyboard sensor:
// the keyboard uses "Move up" and "Move down".
const afterAFewPixels = { activationConstraint: { distance: 5 } }

// dnd-kit's own words for screen readers describe its keyboard dragging, which there is none of, and
// the list says the new place itself. So what it writes goes to a box that is not in the page.
const nowhere = document.createElement('div')
const silent = () => undefined
const accessibility = {
  container: nowhere,
  screenReaderInstructions: { draggable: '' },
  announcements: {
    onDragStart: silent,
    onDragOver: silent,
    onDragEnd: silent,
    onDragCancel: silent,
  },
}

/**
 * A list to put in order (docs/ui.md). With a mouse the whole row drags, by touch only its handle.
 * The handle also opens "Move up" and "Move down".
 */
export function ReorderList<T extends { id: string; name: string }>({
  label,
  items,
  onMove,
  actions,
  children,
  tone = 'fill',
}: {
  label: string
  items: T[]
  /** Where the new order is stored later, it answers whether that worked. */
  onMove: (
    moved: Set<string>,
    targetId: string,
    position: 'before' | 'after',
  ) => void | Promise<boolean>
  /** Buttons at the end of a row. */
  actions?: (item: T) => ReactNode
  /** What a row shows. Without it, the name. */
  children?: (item: T) => ReactNode
  tone?: CardTone
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, afterAFewPixels),
    useSensor(TouchSensor, afterAFewPixels),
  )
  const [openId, setOpenId] = useState<string>()
  const [announcement, setAnnouncement] = useState('')
  // Drops so far. After one the rows stand where dnd-kit showed them, so the list counts as another
  // one, and the list animations (motionLists.ts) do not move them again.
  const [drops, setDrops] = useState(0)

  // The order shows at once, also where it is only there after storing it.
  const given = items.map((item) => item.id).join()
  const [pending, setPending] = useState<{ given: string; order: string[] }>()
  if (pending && pending.given !== given) setPending(undefined)
  const shown =
    pending?.given === given
      ? pending.order.flatMap((id) => items.find((item) => item.id === id) ?? [])
      : items
  const ids = shown.map((item) => item.id)

  const moveRow = (from: number, to: number) => {
    const item = shown[from]
    const target = shown[to]
    if (!item || !target || from === to) return false
    setPending({ given, order: arrayMove(ids, from, to) })
    setAnnouncement(`${item.name}, ${to + 1} of ${shown.length}`)
    const stored = onMove(new Set([item.id]), target.id, to > from ? 'after' : 'before')
    void Promise.resolve(stored).then((worked) => {
      if (worked !== false) return
      // Back to what is stored.
      setPending(undefined)
      setAnnouncement('')
    })
    return true
  }

  const drop = ({ active, over }: DragEndEvent) => {
    if (over && moveRow(ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
      setDrops((count) => count + 1)
  }

  /** Closes the buttons, and takes the Escape, so that a sheet around the list stays open. */
  const closeOnEscape = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== 'Escape' || openId === undefined || !ids.includes(openId)) return
    event.preventDefault()
    const row = event.currentTarget.children[ids.indexOf(openId)]
    // Not to be lost with the button that goes.
    if (row?.contains(document.activeElement))
      row.querySelector<HTMLElement>('[aria-expanded]')?.focus()
    setOpenId(undefined)
  }

  return (
    <>
      {/* Before the list, so that what follows the list stays what follows it. */}
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={accessibility}
        onDragEnd={drop}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {/* Escape from the buttons in the list, which are what has the focus. */}
          {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions */}
          <ul
            aria-label={label}
            data-motion-list={drops}
            onKeyDown={closeOnEscape}
            // Clipped, so that a dragged row cannot make the page longer and scroll on for ever.
            className={cardClass(tone, 'divide-y divide-edge overflow-clip')}
          >
            {shown.map((item, index) => (
              <Row
                key={item.id}
                id={item.id}
                name={item.name}
                tone={tone}
                open={openId === item.id}
                onToggle={() => setOpenId(openId === item.id ? undefined : item.id)}
                first={index === 0}
                last={index === shown.length - 1}
                onUp={() => moveRow(index, index - 1)}
                onDown={() => moveRow(index, index + 1)}
              >
                {children ? (
                  children(item)
                ) : (
                  <span className="flex-1 font-bold break-words">{item.name}</span>
                )}
                {actions?.(item)}
              </Row>
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </>
  )
}

function Row({
  id,
  name,
  tone,
  open,
  onToggle,
  first,
  last,
  onUp,
  onDown,
  children,
}: {
  id: string
  name: string
  tone: CardTone
  open: boolean
  onToggle: () => void
  first: boolean
  last: boolean
  onUp: () => void
  onDown: () => void
  children: ReactNode
}) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id,
    // Only while dragging: what a row does after that is for the list animations.
    animateLayoutChanges: () => false,
    transition: motionLevel() === 'full' ? { duration: 200, easing: easings.calm } : null,
  })
  return (
    // The mouse only: the handle and its buttons are what the keyboard uses.
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-element-interactions
    <li
      ref={setNodeRef}
      aria-label={name}
      onMouseDown={listeners?.['onMouseDown'] as MouseEventHandler}
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={clsx(
        'select-none',
        // With a mouse the whole row is there to drag. The corners follow the card.
        'lg:cursor-grab lg:first:rounded-t-[inherit] lg:last:rounded-b-[inherit]',
        tone === 'fill' ? 'lg:hover:bg-card' : 'lg:hover:bg-fill',
        // The row whose content stands beside the list, by a bar and not by colour alone.
        'lg:has-aria-[current=true]:bg-fill lg:has-aria-[current=true]:shadow-[inset_4px_0_0_var(--color-accent)] forced-colors:has-aria-[current=true]:underline',
        isDragging && ['relative z-10 shadow-lg', tone === 'fill' ? 'bg-card' : 'bg-fill'],
      )}
    >
      {/* Room at both ends for the focus ring, which the clipping of the list would cut. */}
      <div className="flex min-h-14 items-center gap-1 px-1">
        <IconButton
          name={`Move ${name}`}
          Icon={GripVertical}
          variant="quiet"
          aria-expanded={open}
          // By touch the handle alone drags, so it alone must not scroll.
          className="touch-none lg:cursor-grab"
          onTouchStart={listeners?.['onTouchStart'] as TouchEventHandler}
          onClick={(event) => {
            // Safari does not focus a button that is clicked, and Escape has to reach the list.
            event.currentTarget.focus()
            onToggle()
          }}
        />
        {children}
      </div>
      {open && (
        <div className="flex gap-2 px-1 pb-2">
          <IconButton name="Move up" Icon={ArrowUp} aria-disabled={first} onClick={onUp} />
          <IconButton name="Move down" Icon={ArrowDown} aria-disabled={last} onClick={onDown} />
        </div>
      )}
    </li>
  )
}
