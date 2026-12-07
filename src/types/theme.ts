import type { Component } from 'vue'

/** Theme choice; `'auto'` follows the OS `prefers-color-scheme`. */
export type ThemeMode = 'light' | 'dark' | 'auto'

/** A theme with `'auto'` already resolved against the OS setting. */
export type ResolvedTheme = 'light' | 'dark'

/**
 * Maps the consumer's own vocabulary onto visuals. Everything here is data: the
 * package ships no status names and no type list of its own.
 */
export interface ThemeConfig {
  /** Entity `status` → CSS color or a `var(--vam-*)` reference. */
  statusColors?: Record<string, string>
  /** Entity `type` → icon component. */
  kindIcons?: Record<string, Component>
  /**
   * Entity `type` → human name, for tooltips and the make-up of a cluster.
   * Omitted, the raw `type` is shown.
   */
  kindLabels?: Record<string, string>
  /** Entity `status` → human name, for tooltips. Omitted, the raw `status` is shown. */
  statusLabels?: Record<string, string>
}
