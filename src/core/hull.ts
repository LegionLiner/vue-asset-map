import type { XY } from '../types/entity'

/**
 * Region outlines: a soft shape drawn around the nodes of one region.
 *
 * Built as the convex hull of a circle around every node, then rounded off by
 * corner cutting. A convex outline cannot tangle, does not depend on the order
 * nodes arrive in, and needs no tuning per map — the properties that matter for
 * a shape drawn behind hundreds of things the eye is actually reading.
 */

/** Points per node circle: enough for a round outline, few enough for a big region. */
const CIRCLE_POINTS = 16
/** Passes of corner cutting; each one doubles the vertices. */
const SMOOTHING_PASSES = 3

/** Convex hull by the monotone chain, counter-clockwise, without collinear points. */
export function convexHull(points: readonly XY[]): XY[] {
  if (points.length < 3) return points.map((point) => ({ x: point.x, y: point.y }))
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const cross = (o: XY, a: XY, b: XY): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

  const lower: XY[] = []
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, point) <= 0) {
      lower.pop()
    }
    lower.push(point)
  }

  const upper: XY[] = []
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const point = sorted[index]!
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, point) <= 0) {
      upper.pop()
    }
    upper.push(point)
  }

  upper.pop()
  lower.pop()
  return lower.concat(upper)
}

/**
 * Chaikin's corner cutting on a closed polygon.
 *
 * Every pass replaces each corner with two points a quarter of the way along
 * its edges, so the outline converges on a smooth curve inside the original
 * one — never outside it, which keeps the padding honest.
 */
export function smoothPolygon(points: readonly XY[], passes = SMOOTHING_PASSES): XY[] {
  let current = [...points]
  if (current.length < 3) return current
  for (let pass = 0; pass < passes; pass += 1) {
    const next: XY[] = []
    for (let index = 0; index < current.length; index += 1) {
      const a = current[index]!
      const b = current[(index + 1) % current.length]!
      next.push(
        { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
        { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 },
      )
    }
    current = next
  }
  return current
}

/**
 * Outline around a set of node centres, `padding` away from each of them.
 *
 * One node gives a circle, two a capsule, more the rounded hull of them all.
 */
export function regionOutline(centers: readonly XY[], padding: number): XY[] {
  if (centers.length === 0) return []
  const points: XY[] = []
  for (const center of centers) {
    for (let index = 0; index < CIRCLE_POINTS; index += 1) {
      const angle = (index / CIRCLE_POINTS) * Math.PI * 2
      points.push({ x: center.x + Math.cos(angle) * padding, y: center.y + Math.sin(angle) * padding })
    }
  }
  return smoothPolygon(convexHull(points))
}

/** A closed SVG path through the points, rounded to a tenth of a pixel. */
export function polygonPath(points: readonly XY[]): string {
  if (points.length === 0) return ''
  const round = (value: number): number => Math.round(value * 10) / 10
  const [first, ...rest] = points
  return `M${round(first!.x)} ${round(first!.y)}${rest.map((point) => `L${round(point.x)} ${round(point.y)}`).join('')}Z`
}

/** Bounding box of a set of points. */
export function polygonBounds(points: readonly XY[]): {
  x: number
  y: number
  width: number
  height: number
} {
  if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY
  for (const point of points) {
    minX = Math.min(minX, point.x)
    minY = Math.min(minY, point.y)
    maxX = Math.max(maxX, point.x)
    maxY = Math.max(maxY, point.y)
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}
