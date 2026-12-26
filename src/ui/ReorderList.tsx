import { clsx } from 'clsx'
import { GripVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  Button,
  DropIndicator,
  GridList,
  GridListItem,
  useDragAndDrop,
} from 'react-aria-components'
import { buttonClass } from './buttonClass.ts'
import { cardClass, type CardTone } from './cardClass.ts'
import { Tooltipped } from './Tooltipped.tsx'

/**
 * A list to put in order, by dragging its handle or with the keyboard (docs/ui.md). React Aria
 * gives the screen reader alternative.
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
  onMove: (moved: Set<string>, targetId: string, position: 'before' | 'after') => void
  /** Buttons at the end of a row. */
  actions?: (item: T) => ReactNode
  /** What a row shows. Without it, the name. */
  children?: (item: T) => ReactNode
  tone?: CardTone
}) {
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ 'text/plain': String(key) })),
    onReorder: ({ keys, target }) => {
      if (target.dropPosition === 'on') return
      onMove(new Set([...keys].map(String)), String(target.key), target.dropPosition)
    },
    renderDropIndicator: (target) => (
      <DropIndicator
        target={target}
        className="border-t-2 border-transparent data-drop-target:border-accent"
      />
    ),
  })
  return (
    <GridList
      aria-label={label}
      data-motion-list
      items={items}
      // A new function each render would not redraw the rows: React Aria caches them per item.
      dependencies={[actions, children]}
      dragAndDropHooks={dragAndDropHooks}
      className={cardClass(tone, 'divide-y divide-edge')}
    >
      {(item) => (
        <GridListItem
          textValue={item.name}
          aria-label={item.name}
          className={clsx(
            'flex min-h-14 items-center gap-1 pr-1 -outline-offset-2 data-dragging:opacity-50',
            // With a mouse the whole row is there to drag. The corners follow the card.
            'lg:cursor-grab lg:first:rounded-t-[inherit] lg:last:rounded-b-[inherit]',
            tone === 'fill' ? 'lg:hover:bg-card' : 'lg:hover:bg-fill',
            // The row whose content stands beside the list, by a bar and not by colour alone.
            'lg:has-aria-[current=true]:bg-fill lg:has-aria-[current=true]:shadow-[inset_4px_0_0_var(--color-accent)] forced-colors:has-aria-[current=true]:underline',
          )}
        >
          {/* React Aria names the handle itself, "Drag" and the row. */}
          <Tooltipped text={`Drag ${item.name}`} pressable>
            <Button slot="drag" className={buttonClass('quiet')}>
              <GripVertical aria-hidden className="size-6" />
            </Button>
          </Tooltipped>
          {children ? (
            children(item)
          ) : (
            <span className="flex-1 font-bold break-words">{item.name}</span>
          )}
          {actions?.(item)}
        </GridListItem>
      )}
    </GridList>
  )
}
