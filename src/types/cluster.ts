import type { AssetEntity, EntityId, XY } from './entity'
import type { AssetView } from './view'

/**
 * One rung of the detail ladder: how much of the map is folded at a range of
 * zoom.
 *
 * Zoomed out, a map of hundreds of assets is a fog of dots; the ladder replaces
 * them with fewer, bigger things — groups, then segments — and hands the
 * individual nodes back as you zoom in. The positions never change: a cluster
 * stands where its members are, so zooming reads as a picture coming into focus
 * rather than as a different picture.
 *
 * The package knows nothing about "racks" or "offices". A level says how to
 * bucket entities (`clusterBy`) and, optionally, how far apart two members of a
 * bucket may stand and still share a cluster (`radius`).
 */
export interface DetailLevel {
  id: string
  /** Caption in the detail ladder. */
  label: string
  /**
   * Lowest zoom at which this level is shown.
   *
   * Levels are listed closest first, each with a lower `minZoom` than the one
   * before it. The last level catches everything below the one above it, so its
   * own `minZoom` is not consulted.
   */
  minZoom: number
  /**
   * Zoom the ladder flies to when this level is picked. `'fit'` fits the whole
   * map instead, capped at the level's zoom range.
   *
   * @default a little above `minZoom`
   */
  zoom?: number | 'fit'
  /**
   * Bucket of an entity at this level. Entities sharing a bucket fold into one
   * cluster; `null` or `undefined` keeps an entity on the map as itself.
   *
   * Omitted, nothing folds — the level shows the plain nodes.
   */
  clusterBy?: (entity: AssetEntity) => string | null | undefined
  /**
   * Split a bucket into clusters no wider than this, in canvas px.
   *
   * A bucket of forty workstations fanned around a switch reads better as five
   * clumps of eight than as one blob: the clumps still show where things are.
   * Omitted, a bucket is one cluster.
   */
  radius?: number
  /** Caption of a cluster. Omitted, the bucket key is used. */
  labelOf?: (key: string, members: readonly AssetEntity[]) => string
  /**
   * Draw a caption under the clusters of this level.
   *
   * A level that splits buckets by `radius` makes many small clusters of the
   * same bucket; captioning each of them would repeat one name a dozen times.
   *
   * @default true
   */
  showLabels?: boolean
}

/** A cluster standing on the map in place of several nodes. */
export interface MapCluster {
  /** `cluster:<levelId>:<key>`, with `#<n>` appended for a part of a split bucket. */
  id: string
  levelId: string
  /** The bucket key `clusterBy` returned. */
  key: string
  label: string
  /** Whether the caption is drawn; see `DetailLevel.showLabels`. */
  showLabel: boolean
  /** Nodes of the collapsed graph folded into it: entity ids and group ids. */
  memberIds: readonly string[]
  /** Entities behind it, with collapsed groups opened up. */
  entityIds: readonly EntityId[]
  /** Centre of the circle, in canvas px. */
  center: XY
  /** Circle diameter, in px. */
  size: number
}

/** One arc of a cluster's ring: how many members it stands for and its colour. */
export interface ClusterRingSegment {
  value: number
  color: string
}

/**
 * Splits a cluster's ring into arcs.
 *
 * The default counts members by `status` and colours each arc with
 * `themeConfig.statusColors`, so a cluster cannot hide that something inside it
 * is down. A view about addresses might colour by subnet instead.
 */
export type ClusterRingFn = (
  members: readonly AssetEntity[],
  context: { view: AssetView | undefined },
) => readonly ClusterRingSegment[]

/** Where a region outline is drawn. */
export interface RegionOptions {
  /**
   * Region of an entity: entities sharing one are outlined together. `null` or
   * `undefined` leaves an entity outside every region.
   */
  of: (entity: AssetEntity) => string | null | undefined
  /**
   * Room left between a node's centre and the outline, in canvas px.
   *
   * @default 90
   */
  padding?: number
  /** Caption of a region, for the overview and screen readers. */
  labelOf?: (key: string) => string
}

/** A region outline, ready to draw: an SVG path in canvas coordinates. */
export interface RegionShape {
  id: string
  label: string
  path: string
  bounds: { x: number; y: number; width: number; height: number }
  /** Entities inside, for counting. */
  entityIds: readonly EntityId[]
}
