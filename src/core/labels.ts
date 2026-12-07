import type { Rect } from './spatial'

/**
 * Label placement: which labels fit on screen without covering one another.
 *
 * Greedy, by priority. The labels someone is reading right now — the selected
 * node, the hovered one, a threat — are placed first and always; then the rest
 * in order of importance, each only if it lands clear of everything already
 * placed and of every node's circle but its own. A label that does not fit is
 * not drawn: a name half-covered by another is worse than no name, since the
 * node is one hover away from showing it.
 */

/** A label that would like to be drawn. Coordinates are screen px. */
export interface LabelCandidate extends Rect {
  id: string
  /** Higher goes first. */
  priority: number
  /** Drawn whatever it covers. */
  forced?: boolean
}

/** Something a label must not cover — a node's circle — owned by `id`. */
export interface LabelObstacle extends Rect {
  id: string
}

/** Room kept between two labels, in px. */
const LABEL_GAP = 3
const CELL = 128

function overlaps(a: Rect, b: Rect, gap: number): boolean {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  )
}

/** Ids of the candidates that get drawn. */
export function placeLabels(
  candidates: readonly LabelCandidate[],
  obstacles: readonly LabelObstacle[] = [],
): Set<string> {
  const grid = new Map<string, LabelObstacle[]>()
  const keysOf = (rect: Rect): string[] => {
    const keys: string[] = []
    const x0 = Math.floor(rect.x / CELL)
    const y0 = Math.floor(rect.y / CELL)
    const x1 = Math.floor((rect.x + rect.width) / CELL)
    const y1 = Math.floor((rect.y + rect.height) / CELL)
    for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) keys.push(`${x},${y}`)
    return keys
  }
  const add = (rect: LabelObstacle): void => {
    for (const key of keysOf(rect)) {
      const bucket = grid.get(key)
      if (bucket) bucket.push(rect)
      else grid.set(key, [rect])
    }
  }
  const blocked = (rect: LabelCandidate): boolean => {
    for (const key of keysOf(rect)) {
      for (const other of grid.get(key) ?? []) {
        if (other.id === rect.id) continue
        if (overlaps(rect, other, LABEL_GAP)) return true
      }
    }
    return false
  }

  for (const obstacle of obstacles) add(obstacle)

  const order = [...candidates].sort(
    (a, b) => Number(b.forced === true) - Number(a.forced === true) || b.priority - a.priority,
  )
  const placed = new Set<string>()
  for (const candidate of order) {
    if (candidate.forced !== true && blocked(candidate)) continue
    placed.add(candidate.id)
    // Placed labels block by a distinct key, so a label of the same node placed
    // later — a second line — is still measured against it.
    add({ ...candidate, id: `label:${candidate.id}` })
  }
  return placed
}
