<script setup lang="ts">
import { computed } from 'vue'
import { useTranslate } from '../composables/useTranslate'
import type { XY } from '../types/entity'

/**
 * Overview map.
 *
 * Home-grown rather than `@vue-flow/minimap`: that one is a separate npm package
 * with a palette of its own, and "no hardcoded colors, no UI kits" is easier to
 * satisfy with a token-driven SVG than by overriding someone else's styles.
 *
 * A click emits a point in canvas coordinates; centring on it is the map's
 * decision, since the map is the one holding VueFlow's API.
 */
/** One node as drawn on the overview; all coordinates are canvas px. */
export interface MiniMapNode {
  id: string
  x: number
  y: number
  width: number
  height: number
  /** Draw as a search hit. */
  matched?: boolean
  selected?: boolean
  /**
   * Draw as a dot at (`x`, `y`) rather than a box: what an overview of regions
   * shows for the few things outside them. `danger` is a dot in the danger
   * colour, for an asset under threat.
   */
  variant?: 'dot' | 'danger'
}

const props = defineProps<{
  nodes: MiniMapNode[]
  /** Current canvas viewport: pan offset in px plus zoom factor. */
  viewport: { x: number; y: number; zoom: number }
  /** Canvas size in px. */
  canvas: { width: number; height: number }
  /**
   * Overview size in px.
   *
   * @default 180×120, or 200×124 with regions
   */
  size?: { width: number; height: number }
  /** Region outlines, drawn as the ground of the overview. */
  regions?: readonly {
    id: string
    path: string
    bounds: { x: number; y: number; width: number; height: number }
  }[]
}>()

/** `instant` while the pointer is dragged across: the view should follow without easing. */
const emit = defineEmits<{ move: [point: XY, options?: { instant: boolean }] }>()

const t = useTranslate()

const box = computed(
  () => props.size ?? (props.regions?.length ? { width: 200, height: 124 } : { width: 180, height: 120 }),
)

const PADDING = 24

/** Content bounds plus padding, so nodes do not touch the frame. */
const bounds = computed(() => {
  if (props.nodes.length === 0 && !props.regions?.length) {
    return { x: 0, y: 0, width: 1, height: 1 }
  }

  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  for (const node of props.nodes) {
    minX = Math.min(minX, node.x)
    minY = Math.min(minY, node.y)
    maxX = Math.max(maxX, node.x + node.width)
    maxY = Math.max(maxY, node.y + node.height)
  }
  for (const region of props.regions ?? []) {
    minX = Math.min(minX, region.bounds.x)
    minY = Math.min(minY, region.bounds.y)
    maxX = Math.max(maxX, region.bounds.x + region.bounds.width)
    maxY = Math.max(maxY, region.bounds.y + region.bounds.height)
  }

  // The viewport is part of the bounds: pan off into empty space and otherwise
  // its rectangle leaves the overview, stranding the user with no reference.
  const view = viewportRect.value
  minX = Math.min(minX, view.x)
  minY = Math.min(minY, view.y)
  maxX = Math.max(maxX, view.x + view.width)
  maxY = Math.max(maxY, view.y + view.height)

  return {
    x: minX - PADDING,
    y: minY - PADDING,
    width: Math.max(1, maxX - minX + PADDING * 2),
    height: Math.max(1, maxY - minY + PADDING * 2),
  }
})

/** The viewport rectangle, converted from screen px to canvas coordinates. */
const viewportRect = computed(() => {
  const zoom = props.viewport.zoom === 0 ? 1 : props.viewport.zoom
  return {
    x: -props.viewport.x / zoom,
    y: -props.viewport.y / zoom,
    width: props.canvas.width / zoom,
    height: props.canvas.height / zoom,
  }
})

const viewBox = computed(() => {
  const { x, y, width, height } = bounds.value
  return `${x} ${y} ${width} ${height}`
})

// Stroke width is expressed in canvas units so it looks constant on screen
// whatever the overview scale works out to be.
const strokeWidth = computed(() => bounds.value.width / box.value.width)

/**
 * Past this many nodes the overview stops drawing an element per node.
 *
 * A `<rect>` each is fine for a few hundred; for a hundred thousand it is a
 * hundred thousand DOM nodes for a picture 180 px wide. Above the limit every
 * node of one kind goes into a single `<path>` — three elements in all.
 */
const MAX_ELEMENTS = 500

const asPaths = computed(() => props.nodes.length > MAX_ELEMENTS)

/**
 * One path per kind of node: plain, matched and selected.
 *
 * Coordinates are rounded: at the scale of an overview a fraction of a canvas
 * pixel is invisible, and whole numbers keep the path string short.
 */
const paths = computed(() => {
  if (!asPaths.value) return undefined
  const plain: string[] = []
  const matched: string[] = []
  const selected: string[] = []

  for (const node of props.nodes) {
    if (node.variant !== undefined) continue
    const segment = `M${Math.round(node.x)} ${Math.round(node.y)}h${Math.round(node.width)}v${Math.round(node.height)}h${-Math.round(node.width)}z`
    if (node.selected === true) selected.push(segment)
    else if (node.matched === true) matched.push(segment)
    else plain.push(segment)
  }

  return { plain: plain.join(''), matched: matched.join(''), selected: selected.join('') }
})

/** Boxes drawn as boxes; dots are drawn apart. */
const boxes = computed(() => props.nodes.filter((node) => node.variant === undefined))
const dots = computed(() => props.nodes.filter((node) => node.variant !== undefined))

/** A dot's radius in canvas units, for a constant size on screen. */
const dotRadius = computed(() => strokeWidth.value * 2.5)

/**
 * Where the pointer is, in canvas coordinates.
 *
 * Measured against the frozen bounds of the press, not the live ones: the
 * viewport is part of the bounds, and moving the view under a drag would
 * otherwise move the ground the pointer is measured against.
 */
let pressBounds: { x: number; y: number; width: number; height: number } | undefined

function pointFrom(event: PointerEvent | MouseEvent, element: Element): XY | undefined {
  const rect = element.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return undefined
  const { x, y, width, height } = pressBounds ?? bounds.value
  // `meet` letterboxes the content: the scale is the smaller of the two.
  const scale = Math.min(rect.width / width, rect.height / height)
  const offsetX = (rect.width - width * scale) / 2
  const offsetY = (rect.height - height * scale) / 2
  return {
    x: x + (event.clientX - rect.left - offsetX) / scale,
    y: y + (event.clientY - rect.top - offsetY) / scale,
  }
}

function onPointerDown(event: PointerEvent): void {
  const target = event.currentTarget
  if (!(target instanceof Element)) return
  pressBounds = { ...bounds.value }
  target.setPointerCapture?.(event.pointerId)
  const point = pointFrom(event, target)
  if (point) emit('move', point)
}

function onPointerMove(event: PointerEvent): void {
  if (!pressBounds) return
  const target = event.currentTarget
  if (!(target instanceof Element)) return
  const point = pointFrom(event, target)
  if (point) emit('move', point, { instant: true })
}

function onPointerUp(event: PointerEvent): void {
  pressBounds = undefined
  const target = event.currentTarget
  if (target instanceof Element) target.releasePointerCapture?.(event.pointerId)
}
</script>

<template>
  <svg
    class="vam-minimap"
    :width="box.width"
    :height="box.height"
    :viewBox="viewBox"
    preserveAspectRatio="xMidYMid meet"
    role="img"
    :aria-label="t('minimap.label')"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
  >
    <path v-for="region in regions ?? []" :key="region.id" class="vam-minimap__region" :d="region.path" />

    <template v-if="paths">
      <path class="vam-minimap__node" :d="paths.plain" />
      <path class="vam-minimap__node vam-minimap__node--matched" :d="paths.matched" />
      <path class="vam-minimap__node vam-minimap__node--selected" :d="paths.selected" />
    </template>

    <circle
      v-for="dot in dots"
      :key="dot.id"
      class="vam-minimap__dot"
      :class="{ 'vam-minimap__dot--danger': dot.variant === 'danger' }"
      :cx="dot.x"
      :cy="dot.y"
      :r="dot.variant === 'danger' ? dotRadius * 1.25 : dotRadius"
    />

    <rect
      v-for="node in paths ? [] : boxes"
      :key="node.id"
      class="vam-minimap__node"
      :class="{
        'vam-minimap__node--matched': node.matched === true,
        'vam-minimap__node--selected': node.selected === true,
      }"
      :x="node.x"
      :y="node.y"
      :width="node.width"
      :height="node.height"
    />

    <rect
      class="vam-minimap__viewport"
      :x="viewportRect.x"
      :y="viewportRect.y"
      :width="viewportRect.width"
      :height="viewportRect.height"
      :stroke-width="strokeWidth * 2"
    />
  </svg>
</template>

<style>
.vam-minimap {
  position: absolute;
  right: var(--vam-space-3);
  bottom: var(--vam-space-3);
  border: 1px solid var(--vam-border);
  border-radius: var(--vam-radius-md);
  background: var(--vam-surface);
  box-shadow: var(--vam-shadow-md);
  cursor: pointer;
}

.vam-minimap__node {
  fill: var(--vam-fg-muted);
  opacity: 0.6;
}

.vam-minimap__node--matched {
  fill: var(--vam-highlight);
  opacity: 1;
}

.vam-minimap__node--selected {
  fill: var(--vam-accent);
  opacity: 1;
}

.vam-minimap__viewport {
  fill: var(--vam-node-halo);
  stroke: var(--vam-node-strong);
}

.vam-minimap__region {
  fill: var(--vam-surface-sunken);
  stroke: var(--vam-window-border);
  vector-effect: non-scaling-stroke;
}

.vam-minimap__dot {
  fill: var(--vam-fg-subtle);
}

.vam-minimap__dot--danger {
  fill: var(--vam-danger);
}

/* In the corner row the overview takes its place in the line rather than
   pinning itself to the corner. */
.vam-corner .vam-minimap {
  position: static;
  border: 0;
  border-radius: var(--vam-radius-lg);
  box-shadow: var(--vam-window-shadow);
  cursor: grab;
  touch-action: none;
}
</style>
