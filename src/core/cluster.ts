import type { AssetEntity, XY } from '../types/entity'
import type { AggregatedLink, CollapsedLink } from '../types/collapse'
import type { DetailLevel, MapCluster } from '../types/cluster'
import { isAggregatedLink } from './collapse'

/**
 * Detail levels: folding the map into clusters by zoom.
 *
 * Runs after layout, on the graph layout was given. Nothing here moves a node:
 * a cluster stands at the centre of its members, so zooming out gathers the
 * picture up instead of rearranging it, and zooming back in lands every node
 * exactly where it was.
 */

/** Smallest and largest cluster radius, in px: big enough to hold a count, small enough to stay a node. */
const MIN_CLUSTER_RADIUS = 22
const MAX_CLUSTER_RADIUS = 48

/** Room kept between a cluster and anything next to it, in px. */
const SEPARATION_GAP = 28
const SEPARATION_ROUNDS = 24

/**
 * Circle diameter of a cluster of `count` entities, in px.
 *
 * Logarithmic: a cluster of 200 is not drawn ten times larger than one of 20,
 * but it is visibly the bigger of the two.
 */
export function clusterDiameter(count: number): number {
  const radius = 17 + 4.6 * Math.log2(Math.max(1, count))
  return 2 * Math.round(Math.min(MAX_CLUSTER_RADIUS, Math.max(MIN_CLUSTER_RADIUS, radius)))
}

/**
 * Index of the level shown at a zoom.
 *
 * Levels are listed closest first; the first whose `minZoom` the zoom reaches
 * wins, and the last one takes whatever is left.
 */
export function levelIndexForZoom(levels: readonly DetailLevel[], zoom: number): number {
  if (levels.length === 0) return -1
  for (let index = 0; index < levels.length - 1; index += 1) {
    const level = levels[index]
    if (level && zoom >= level.minZoom) return index
  }
  return levels.length - 1
}

/**
 * Zoom the ladder flies to for a level, when the level names no number.
 *
 * A little above `minZoom`, so a rounding error in the animation does not leave
 * the map one rung short; between the level's own floor and the next one's for
 * the last level, which has no floor of its own that matters.
 */
export function levelTargetZoom(levels: readonly DetailLevel[], index: number): number | 'fit' {
  const level = levels[index]
  if (!level) return 1
  if (level.zoom !== undefined) return level.zoom
  if (index === levels.length - 1) return 'fit'
  return level.minZoom * 1.15
}

/** Input of {@link clusterGraph}. */
export interface ClusterGraphInput<L> {
  /** Nodes of the collapsed graph that are on the map: entity ids and group ids. */
  nodeIds: readonly string[]
  links: readonly CollapsedLink<L>[]
  level: DetailLevel
  /** The entities behind a node: one for an entity, all members for a group. */
  entitiesOf: (nodeId: string) => readonly AssetEntity[]
  /** Centre of a node's circle, in canvas px. */
  centerOf: (nodeId: string) => XY | undefined
  /** Circle diameter of a node, in px; keeps clusters from landing on top of it. */
  diameterOf: (nodeId: string) => number
  /** Nodes that never fold, whatever their bucket: an asset under threat, say. */
  keep?: (nodeId: string) => boolean
  /**
   * Canvas px per screen px, for keeping clusters apart.
   *
   * Circles drawn at a constant size on screen take more of the canvas the
   * further out the view is; clusters are separated by their size at the zoom
   * this level is seen at, not by their size at zoom 1.
   *
   * @default 1
   */
  unitsPerPixel?: number
}

/** Output of {@link clusterGraph}: the graph the map draws at this level. */
export interface ClusterGraphResult<L> {
  clusters: readonly MapCluster[]
  /** Node of the collapsed graph → the cluster it is folded into. */
  clusterOf: ReadonlyMap<string, string>
  /** What is drawn: nodes left standing plus the clusters, in input order. */
  nodeIds: readonly string[]
  links: readonly CollapsedLink<L>[]
}

interface Bucket {
  key: string
  members: string[]
}

/**
 * Folds the nodes of one detail level into clusters.
 *
 * A node folds when `clusterBy` gives its entity a bucket and the bucket holds at
 * least one other node; with `radius`, a bucket is first split into clumps of
 * nodes standing close together. A cluster of one is not a cluster — that node
 * stays as itself.
 *
 * Links follow their ends: a link inside a cluster disappears, links between
 * the same two things become one edge carrying how many it stands for, and a
 * link whose ends both stand on their own is passed through untouched — it is
 * still the link it was, clickable and editable as such.
 */
export function clusterGraph<L>(input: ClusterGraphInput<L>): ClusterGraphResult<L> {
  const { nodeIds, level, entitiesOf, centerOf, diameterOf, keep } = input
  const present = new Set(nodeIds)

  if (!level.clusterBy) {
    return {
      clusters: [],
      clusterOf: new Map(),
      nodeIds,
      links: input.links.filter((link) => present.has(link.source) && present.has(link.target)),
    }
  }

  const bucketOf = level.clusterBy
  const buckets = new Map<string, Bucket>()
  for (const id of nodeIds) {
    if (keep?.(id)) continue
    const first = entitiesOf(id)[0]
    if (!first) continue
    const key = bucketOf(first)
    if (key === null || key === undefined) continue
    const bucket = buckets.get(key)
    if (bucket) bucket.members.push(id)
    else buckets.set(key, { key, members: [id] })
  }

  const clusters: MapCluster[] = []
  const clusterOf = new Map<string, string>()

  for (const bucket of buckets.values()) {
    const parts =
      level.radius !== undefined ? splitByDistance(bucket.members, level.radius, centerOf) : [bucket.members]
    const split = parts.length > 1 || level.radius !== undefined

    parts.forEach((members, index) => {
      if (members.length < 2) return
      const id = split ? `cluster:${level.id}:${bucket.key}#${index}` : `cluster:${level.id}:${bucket.key}`

      const entities: AssetEntity[] = []
      for (const member of members) entities.push(...entitiesOf(member))

      clusters.push({
        id,
        levelId: level.id,
        key: bucket.key,
        label: level.labelOf ? level.labelOf(bucket.key, entities) : bucket.key,
        showLabel: level.showLabels ?? true,
        memberIds: members,
        entityIds: entities.map((entity) => entity.id),
        center: centroid(members, centerOf),
        size: clusterDiameter(entities.length),
      })
      for (const member of members) clusterOf.set(member, id)
    })
  }

  separate(clusters, nodeIds, clusterOf, centerOf, diameterOf, input.unitsPerPixel ?? 1)

  // Clusters take the place of their first member, so the drawing order stays
  // close to the input's and does not reshuffle on every level change.
  const placed = new Set<string>()
  const out: string[] = []
  for (const id of nodeIds) {
    const owner = clusterOf.get(id)
    if (owner === undefined) {
      out.push(id)
      continue
    }
    if (placed.has(owner)) continue
    placed.add(owner)
    out.push(owner)
  }

  return { clusters, clusterOf, nodeIds: out, links: foldLinks(input.links, present, clusterOf) }
}

/**
 * Greedy clumping: the first member not yet taken gathers every other free
 * member within `radius` of it, and so on.
 *
 * Order-dependent by design — the result must be the same for the same input,
 * and the input order is the data's own. A member with no position cannot be
 * measured from, so it joins the first clump rather than standing alone.
 */
function splitByDistance(
  members: readonly string[],
  radius: number,
  centerOf: (id: string) => XY | undefined,
): string[][] {
  const parts: string[][] = []
  const used = new Set<string>()
  const unplaced: string[] = []

  for (const seed of members) {
    if (used.has(seed)) continue
    const origin = centerOf(seed)
    if (!origin) {
      unplaced.push(seed)
      used.add(seed)
      continue
    }
    const part: string[] = []
    for (const candidate of members) {
      if (used.has(candidate)) continue
      const point = centerOf(candidate)
      if (!point) continue
      if (Math.hypot(point.x - origin.x, point.y - origin.y) <= radius) {
        part.push(candidate)
        used.add(candidate)
      }
    }
    parts.push(part)
  }

  if (unplaced.length > 0) {
    if (parts[0]) parts[0].push(...unplaced)
    else parts.push(unplaced)
  }
  return parts
}

function centroid(ids: readonly string[], centerOf: (id: string) => XY | undefined): XY {
  let x = 0
  let y = 0
  let count = 0
  for (const id of ids) {
    const point = centerOf(id)
    if (!point) continue
    x += point.x
    y += point.y
    count += 1
  }
  return count > 0 ? { x: x / count, y: y / count } : { x: 0, y: 0 }
}

interface Disc {
  id: string
  x: number
  y: number
  r: number
  movable: boolean
}

/**
 * Pushes clusters off whatever they landed on.
 *
 * The centre of a fan of workstations is the switch they hang off, so a
 * cluster put at its members' centroid would sit exactly on top of that switch.
 * Only clusters move: a node standing on its own is where the layout — or a
 * person — put it, and the cluster is the newcomer.
 */
function separate(
  clusters: MapCluster[],
  nodeIds: readonly string[],
  clusterOf: ReadonlyMap<string, string>,
  centerOf: (id: string) => XY | undefined,
  diameterOf: (id: string) => number,
  unitsPerPixel: number,
): void {
  if (clusters.length === 0) return
  const gap = SEPARATION_GAP * unitsPerPixel

  const discs: Disc[] = []
  let sumX = 0
  let sumY = 0
  for (const id of nodeIds) {
    if (clusterOf.has(id)) continue
    const point = centerOf(id)
    if (!point) continue
    discs.push({ id, x: point.x, y: point.y, r: (diameterOf(id) / 2) * unitsPerPixel, movable: false })
    sumX += point.x
    sumY += point.y
  }
  const movable: Disc[] = clusters.map((cluster) => ({
    id: cluster.id,
    x: cluster.center.x,
    y: cluster.center.y,
    r: (cluster.size / 2) * unitsPerPixel,
    movable: true,
  }))
  for (const disc of movable) {
    sumX += disc.x
    sumY += disc.y
  }
  discs.push(...movable)

  // Where to push from when two centres coincide exactly: away from the middle
  // of the whole picture, which is outwards for a hub on the edge of it.
  const middle = { x: sumX / discs.length, y: sumY / discs.length }
  const maxR = discs.reduce((max, disc) => Math.max(max, disc.r), 0)
  const cell = Math.max(1, 2 * maxR + gap)

  for (let round = 0; round < SEPARATION_ROUNDS; round += 1) {
    const grid = new Map<string, Disc[]>()
    for (const disc of discs) {
      const key = `${Math.floor(disc.x / cell)},${Math.floor(disc.y / cell)}`
      const bucket = grid.get(key)
      if (bucket) bucket.push(disc)
      else grid.set(key, [disc])
    }

    let moved = false
    for (const disc of movable) {
      const cx = Math.floor(disc.x / cell)
      const cy = Math.floor(disc.y / cell)
      for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
        for (let gy = cy - 1; gy <= cy + 1; gy += 1) {
          for (const other of grid.get(`${gx},${gy}`) ?? []) {
            if (other === disc) continue
            const need = disc.r + other.r + gap
            let dx = disc.x - other.x
            let dy = disc.y - other.y
            let distance = Math.hypot(dx, dy)
            if (distance >= need) continue

            if (distance < 1e-6) {
              dx = disc.x - middle.x
              dy = disc.y - middle.y
              distance = Math.hypot(dx, dy)
              if (distance < 1e-6) {
                // Dead centre of everything: any fixed direction will do, as
                // long as it is the same one every time.
                dx = 0
                dy = -1
                distance = 1
              }
              const push = need
              disc.x += (dx / distance) * push
              disc.y += (dy / distance) * push
              moved = true
              continue
            }

            const overlap = need - distance
            const share = other.movable ? overlap / 2 : overlap
            disc.x += (dx / distance) * share
            disc.y += (dy / distance) * share
            if (other.movable) {
              other.x -= (dx / distance) * share
              other.y -= (dy / distance) * share
            }
            moved = true
          }
        }
      }
    }
    if (!moved) break
  }

  const byId = new Map(movable.map((disc) => [disc.id, disc]))
  for (const cluster of clusters) {
    const disc = byId.get(cluster.id)
    if (disc) cluster.center = { x: disc.x, y: disc.y }
  }
}

interface FoldedBundle {
  source: string
  target: string
  layers: Set<string>
  sourceLinkIds: string[]
  types: Map<string, number>
  count: number
}

/** Moves link ends onto clusters and bundles what now joins the same two things. */
function foldLinks<L>(
  links: readonly CollapsedLink<L>[],
  present: ReadonlySet<string>,
  clusterOf: ReadonlyMap<string, string>,
): CollapsedLink<L>[] {
  const out: CollapsedLink<L>[] = []
  const bundles = new Map<string, FoldedBundle>()

  for (const link of links) {
    if (!present.has(link.source) || !present.has(link.target)) continue
    const source = clusterOf.get(link.source) ?? link.source
    const target = clusterOf.get(link.target) ?? link.target
    if (source === target) continue

    if (source === link.source && target === link.target) {
      out.push(link)
      continue
    }

    const [a, b] = source <= target ? [source, target] : [target, source]
    const key = `${a}\u0000${b}`
    let bundle = bundles.get(key)
    if (!bundle) {
      bundle = { source, target, layers: new Set(), sourceLinkIds: [], types: new Map(), count: 0 }
      bundles.set(key, bundle)
    }
    for (const layer of link.layers) bundle.layers.add(layer)
    const originals = isAggregatedLink(link) ? link.sourceLinkIds : [link.id]
    bundle.sourceLinkIds.push(...originals)
    const count = isAggregatedLink(link) ? link.count : 1
    bundle.count += count
    const type = link.type ?? ''
    bundle.types.set(type, (bundle.types.get(type) ?? 0) + count)
  }

  for (const bundle of bundles.values()) {
    let dominant = ''
    let best = -1
    for (const [type, count] of bundle.types) {
      if (count > best) {
        best = count
        dominant = type
      }
    }
    const typeCounts: Record<string, number> = {}
    for (const [type, count] of bundle.types) if (type !== '') typeCounts[type] = count

    const folded: AggregatedLink<L> = {
      id: `cluster-link:${bundle.source}->${bundle.target}`,
      source: bundle.source,
      target: bundle.target,
      layers: [...bundle.layers].sort(),
      aggregated: true,
      count: bundle.count,
      sourceLinkIds: bundle.sourceLinkIds,
      typeCounts,
    }
    if (dominant !== '') folded.type = dominant
    out.push(folded)
  }

  return out
}
