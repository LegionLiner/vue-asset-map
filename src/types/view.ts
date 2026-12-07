import type { AssetEntity } from './entity'
import type { AssetLink } from './link'
import type { LinkTypeDef } from './linkType'

/**
 * A projection of the graph: which entities and links are on screen, and how
 * they are laid out. Views are data — the library ships none of its own.
 */
export interface AssetView {
  id: string
  label: string
  /** @default `link.layers.includes(view.id)` */
  linkFilter?: (link: AssetLink) => boolean
  entityFilter?: (entity: AssetEntity) => boolean
  /** Whether nodes show their `sublabels` in this view. */
  showSublabels?: boolean
  /**
   * Whether nodes draw their membership dots in this view. Pinning a marker from
   * the legend or a details window still lights its members up either way.
   *
   * @default true
   */
  showMarkers?: boolean
  layout?: { engine: string; options?: unknown }
  /** Drop nodes that have no links left after `linkFilter`. */
  hideIsolated?: boolean
  /**
   * Kinds of connection in this view, replacing the map's `linkTypes` while it
   * is open.
   *
   * A logical view colours its lines by the network they run in, not by the
   * cable under them; declaring that here keeps the physical legend and the
   * physical edit form free of networks.
   */
  linkTypes?: LinkTypeDef[]
  /**
   * What the legend explains in this view: the kinds of connection, the
   * membership markers, or nothing.
   *
   * @default 'links'
   */
  legend?: 'links' | 'markers' | false
  /** Legend caption. Falls back to the locale's own for the chosen `legend`. */
  legendTitle?: string
  /** Extra legend entries for this view, replacing the map's `legendItems`. */
  legendItems?: LegendItemDef[]
}

/**
 * A legend entry that is not a kind of connection: a state, a mark, a badge.
 *
 * "Online" and "Under threat" are the consumer's words and the consumer's
 * colours; the legend only draws them next to the lines it explains itself.
 */
export interface LegendItemDef {
  id: string
  label: string
  /** CSS colour or a `var(--vam-*)` reference. */
  color: string
  /**
   * How the swatch is drawn: a filled dot, a ring, or a short line.
   *
   * @default 'dot'
   */
  shape?: 'dot' | 'ring' | 'line'
  /** Dash of a `line` swatch, as SVG `stroke-dasharray`. */
  dash?: string
}

/** What a view lets through. Ids not listed here are not rendered at all. */
export interface ProjectionResult {
  entityIds: ReadonlySet<string>
  linkIds: ReadonlySet<string>
}
