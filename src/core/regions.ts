import type { EntityId, XY } from '../types/entity'
import type { RegionShape } from '../types/cluster'
import { polygonBounds, polygonPath, regionOutline } from './hull'

/** Default room between a node's centre and its region's outline, in canvas px. */
export const DEFAULT_REGION_PADDING = 90

/** One node as a region sees it. */
export interface RegionMember {
  /** Region key, or nothing for a node outside every region. */
  region: string | null | undefined
  center: XY
  /** Entities the node stands for: one, or a collapsed group's members. */
  entityIds: readonly EntityId[]
}

/**
 * Outlines one shape per region around its members.
 *
 * Regions come out in the order their first member appears, so the drawing
 * order — and with it which outline paints over which — follows the data rather
 * than the hash order of whatever keyed them.
 */
export function buildRegions(
  members: Iterable<RegionMember>,
  options: { padding?: number; labelOf?: (key: string) => string } = {},
): RegionShape[] {
  const padding = options.padding ?? DEFAULT_REGION_PADDING
  const grouped = new Map<string, { centers: XY[]; entityIds: EntityId[] }>()

  for (const member of members) {
    if (member.region === null || member.region === undefined) continue
    let entry = grouped.get(member.region)
    if (!entry) {
      entry = { centers: [], entityIds: [] }
      grouped.set(member.region, entry)
    }
    entry.centers.push(member.center)
    entry.entityIds.push(...member.entityIds)
  }

  const shapes: RegionShape[] = []
  for (const [id, entry] of grouped) {
    const outline = regionOutline(entry.centers, padding)
    if (outline.length === 0) continue
    shapes.push({
      id,
      label: options.labelOf ? options.labelOf(id) : id,
      path: polygonPath(outline),
      bounds: polygonBounds(outline),
      entityIds: entry.entityIds,
    })
  }
  return shapes
}
