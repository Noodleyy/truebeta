import type { ComponentPropsWithRef, ElementType } from 'react'
import { cardClass, type CardTone } from './cardClass.ts'

/** A raised block that holds things that belong together. */
export function Card<T extends ElementType = 'div'>({
  as,
  tone,
  className,
  ...props
}: { as?: T; tone?: CardTone; className?: string } & Omit<
  ComponentPropsWithRef<T>,
  'as' | 'tone' | 'className'
>) {
  const Element: ElementType = as ?? 'div'
  return <Element className={cardClass(tone, className)} {...props} />
}
