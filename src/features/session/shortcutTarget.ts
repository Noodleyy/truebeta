/** What the keys of the logging screen work on (LogShortcuts). */
export type ShortcutTarget = 'number' | 'log' | 'set'

export const shortcutTarget = (target: ShortcutTarget) => ({ 'data-shortcuts': target })
