<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import { useMapContext, type ArrowDirection } from '../../composables/useMapContext'
import type { AssetNodeData } from '../../composables/useFlowElements'
import { IconExpand, IconShrink } from '../icons/index'

/**
 * The default map node: a circle with an icon and a label plate beneath it.
 *
 * Circle size follows `nodeSize`, or the node's level — root entities are drawn
 * larger than children. The node's box is as wide as the widest label plate and
 * as tall as the circle, with the circle in the middle: the layout reserves that
 * width for every node, so the circle sits exactly where the layout put it
 * whatever its label says. The plate hangs below the box and does not count
 * towards it, so a label appearing or going away never resizes the node.
 *
 * Interactions go to the map context rather than to VueFlow events, so behaviour
 * does not depend on whether VueFlow's own selection is enabled and works the
 * same for mouse and keyboard.
 *
 * Every part of it can be dropped or replaced without writing a node component:
 * `showNodeStatus`, `showNodeToggle` and `showNodeLabel` remove the status dot,
 * the fold button and the label plate; `#node-{type}` swaps the circle's
 * contents, `#node-status` the dot and `#node-label` the whole plate. A design
 * that shares none of this structure is a `nodeTypes` entry instead.
 */
const props = defineProps<{
  id: string
  data?: AssetNodeData
  /** Passed by VueFlow from the node's own `connectable`. */
  connectable?: boolean
}>()

const map = useMapContext()
const element = ref<HTMLElement>()

const entity = computed(() => (props.data?.variant === 'entity' ? props.data.entity : undefined))

const isRoot = computed(() => map.isRootNode(props.id))

const hasChildren = computed(() => map.hasChildren(props.id) && map.showNodeToggle.value)
const subtreeCollapsed = computed(() => map.isSubtreeCollapsed(props.id))
const hiddenCount = computed(() => (subtreeCollapsed.value ? map.hiddenCountOf(props.id) : 0))

const sublabelItems = computed(() => map.sublabelsOf(props.id))
const sublabels = computed(() => sublabelItems.value.map((item) => item.text))

const badges = computed(() => (map.simplified.value ? [] : (entity.value?.badges ?? [])))

const statusColor = computed(() => map.statusColorOf(entity.value?.status))

/** The status dot: present only while the entity has one and it is not switched off. */
const status = computed(() => (map.showNodeStatus.value ? entity.value?.status : undefined))

/** The label plate: dropped by `showNodeLabel`, the LOD level and `labelMinZoom`. */
const showLabel = computed(
  () => map.showNodeLabel.value && !map.simplified.value && map.isLabelShown(props.id),
)

const markers = computed(() => map.markersFor(props.id))

const threatened = computed(() => map.isThreatened(props.id))

/**
 * On an infected node the dots take the infection color whatever their own is:
 * membership matters, but capture matters more, and the dots must not argue
 * with the rest of the node's coloring.
 */
function markerColor(marker: { color: string }): string {
  return map.isInfected(props.id) ? 'var(--vam-marker-infected)' : marker.color
}

/**
 * A sublabel line steps back while a different marker is in effect: pointing at
 * one network, the addresses in the others are noise.
 */
function sublabelDimmed(marker: string | undefined): boolean {
  const active = map.activeMarker.value
  return active !== undefined && marker !== undefined && marker !== active
}

/** Colour of a sublabel line: its own, or the danger colour on a node under threat. */
function sublabelColor(item: { color?: string }): string | undefined {
  return threatened.value ? 'var(--vam-danger)' : item.color
}

const icon = computed(() => (entity.value ? map.iconFor(entity.value.type) : undefined))

/** `#node-{type}` replaces the contents of the circle. */
const kindSlot = computed(() => {
  const type = entity.value?.type
  return type ? map.slot(`node-${type}`) : undefined
})

const badgeSlot = computed(() => map.slot('node-badge'))

/** `#node-label` replaces the whole plate; `#node-status` replaces the dot. */
const labelSlot = computed(() => map.slot('node-label'))
const statusSlot = computed(() => map.slot('node-status'))

/**
 * What every `node-*` slot receives.
 *
 * Bound as one object rather than attribute by attribute: a template writes
 * `:node-id`, and a slot function is invoked as a functional component with no
 * declared props, so it receives the raw attribute names — the `nodeId` the
 * public `NodeSlotProps` promises would arrive as `node-id` and read as
 * `undefined`. `v-bind` of an object keeps the keys exactly as written here.
 */
const slotProps = computed(() => ({
  entity: entity.value,
  nodeId: props.id,
  simplified: map.simplified.value,
}))

const selected = computed(() => map.isSelected(props.id))

const diameter = computed(() => map.diameterOf(props.id))

const classes = computed(() => [
  'vam-node',
  `vam-node--type-${entity.value?.type ?? 'unknown'}`,
  isRoot.value ? 'vam-node--root' : 'vam-node--child',
  {
    'vam-node--selected': selected.value,
    'vam-node--matched': map.isMatched(props.id),
    'vam-node--dimmed': map.isDimmed(props.id),
    'vam-node--highlighted': map.isHighlighted(props.id),
    'vam-node--simplified': map.simplified.value,
    'vam-node--infected': map.isInfected(props.id),
    'vam-node--infection-source': map.isInfectionSource(props.id),
    'vam-node--threat': threatened.value,
    'vam-node--faded': map.isFaded(props.id),
    'vam-node--hovered': map.isHovered(props.id),
  },
])

const ariaLabel = computed(() => {
  const label = entity.value?.label ?? props.id
  const status = entity.value?.status
  return status ? `${label}. ${map.t('node.status', { status })}` : label
})

const toggleLabel = computed(() =>
  subtreeCollapsed.value
    ? `${map.t('node.expandBranch')}. ${map.t('node.hidden', { count: hiddenCount.value })}`
    : map.t('node.collapseBranch'),
)

/**
 * Whether this node offers grab points for drawing a link.
 *
 * Read from the node's own `connectable`, which the map sets from `editable`,
 * rather than from the context: VueFlow reads the per-node flag last, so this is
 * the value that actually decides whether a drag would do anything.
 */
const connectable = computed(() => props.connectable === true)

/**
 * The four sides a link can be drawn from.
 *
 * Four rather than one because the direction someone drags in is a statement
 * about where the link should run, and a single handle would force every link
 * out of the same edge of the circle.
 */
const CONNECTOR_SIDES = [
  { id: 'top', position: Position.Top },
  { id: 'right', position: Position.Right },
  { id: 'bottom', position: Position.Bottom },
  { id: 'left', position: Position.Left },
] as const

const arrowKeys: Readonly<Record<string, ArrowDirection>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    // The keyboard mirrors a click, additive selection included.
    map.onNodeClick(
      props.id,
      new MouseEvent('click', { shiftKey: event.shiftKey, ctrlKey: event.ctrlKey, metaKey: event.metaKey }),
    )
    return
  }

  const direction = arrowKeys[event.key]
  if (direction) {
    event.preventDefault()
    map.onArrowNavigate(props.id, direction)
  }
}

function onToggle(event: MouseEvent): void {
  // Pressing the button must not select the node as well.
  event.stopPropagation()
  map.onToggleSubtree(props.id)
}

function onPointerEnter(event: MouseEvent): void {
  map.onHover({ kind: 'node', id: props.id }, event)
}

function onPointerMove(event: MouseEvent): void {
  map.onHover({ kind: 'node', id: props.id }, event)
}

function onPointerLeave(): void {
  map.onHover(undefined)
}

function onMarkerEnter(markerId: string, event: MouseEvent): void {
  map.onMarkerEnter(markerId)
  map.onHover({ kind: 'marker', id: markerId }, event)
}

function onMarkerLeave(): void {
  map.onMarkerLeave()
  map.onHover({ kind: 'node', id: props.id })
}

watch(element, (next) => map.registerNodeElement(props.id, next), { immediate: true })
onBeforeUnmount(() => map.registerNodeElement(props.id, undefined))
</script>

<template>
  <div
    ref="element"
    :class="classes"
    :style="{ '--vam-node-d': `${diameter}px` }"
    role="button"
    tabindex="0"
    :aria-label="ariaLabel"
    :aria-pressed="selected"
    @click="map.onNodeClick(id, $event)"
    @dblclick="map.onNodeDoubleClick(id, $event)"
    @contextmenu="map.onNodeContextMenu(id, $event)"
    @keydown="onKeydown"
  >
    <div
      class="vam-node__circle"
      @mouseenter="onPointerEnter"
      @mousemove="onPointerMove"
      @mouseleave="onPointerLeave"
    >
      <!-- Handles sit at the centre of the circle: edges run centre to centre,
           or a radial layout would have every line leave from the same edge.
           Declared first on purpose — an edge that names no handle resolves to
           the first of its type, so these stay the anchors for drawn edges even
           once the connectors below exist. -->
      <Handle type="target" :position="Position.Top" class="vam-node__handle" />
      <Handle type="source" :position="Position.Bottom" class="vam-node__handle" />

      <!-- One grab point per side of the circle, revealed on hover. They are
           inside the circle rather than on the node box because the node is
           circle plus label plate: hung off the node, "bottom" would land under
           the text instead of on the ring. -->
      <template v-if="connectable">
        <Handle
          v-for="side in CONNECTOR_SIDES"
          :id="`vam-connect-${side.id}`"
          :key="side.id"
          type="source"
          :position="side.position"
          :class="['vam-node__connector', `vam-node__connector--${side.id}`]"
        />
      </template>
      <component :is="kindSlot" v-if="kindSlot" v-bind="slotProps" />
      <template v-else>
        <component :is="icon" v-if="icon" class="vam-node__icon" />
        <span v-else class="vam-node__initials" aria-hidden="true">
          {{ (entity?.type ?? '?').slice(0, 2) }}
        </span>
      </template>

      <template v-if="status">
        <component :is="statusSlot" v-if="statusSlot" v-bind="{ ...slotProps, status, statusColor }" />
        <span
          v-else
          class="vam-node__status"
          :style="statusColor ? { backgroundColor: statusColor } : undefined"
          :title="map.t('node.status', { status })"
        />
      </template>

      <button
        v-if="hasChildren"
        type="button"
        class="vam-node__toggle"
        :class="{
          'vam-node__toggle--folded': subtreeCollapsed,
          'vam-node__toggle--threat': subtreeCollapsed && map.hidesThreat(id),
        }"
        :aria-label="toggleLabel"
        :aria-expanded="!subtreeCollapsed"
        :title="toggleLabel"
        @click="onToggle"
      >
        <template v-if="subtreeCollapsed && hiddenCount > 0">+{{ hiddenCount }}</template>
        <IconExpand v-else-if="subtreeCollapsed" />
        <IconShrink v-else />
      </button>
    </div>

    <div
      v-if="showLabel || (markers.length > 0 && !map.simplified.value) || badges.length > 0"
      class="vam-node__below"
      @mouseenter="onPointerEnter"
      @mousemove="onPointerMove"
      @mouseleave="onPointerLeave"
    >
      <template v-if="showLabel">
        <component :is="labelSlot" v-if="labelSlot" v-bind="{ ...slotProps, sublabels, sublabelItems }" />
        <div v-else class="vam-node__info">
          <span class="vam-node__label">{{ entity?.label ?? id }}</span>
          <span
            v-for="(item, index) in sublabelItems"
            :key="`${index}:${item.text}`"
            :class="[
              index === 0 && item.color === undefined ? 'vam-node__sublabel' : 'vam-node__sublabel-overlay',
              { 'vam-node__sublabel--dimmed': sublabelDimmed(item.marker) },
            ]"
            :style="sublabelColor(item) ? { color: sublabelColor(item) } : undefined"
          >
            {{ item.text }}
          </span>
        </div>
      </template>

      <span v-if="markers.length > 0 && !map.simplified.value" class="vam-node__markers">
        <button
          v-for="marker in markers"
          :key="marker.id"
          type="button"
          class="vam-node__marker"
          :class="{
            'vam-node__marker--dimmed': map.isMarkerDimmed(marker.id),
            'vam-node__marker--selected': map.isMarkerSelected(marker.id),
          }"
          :aria-label="map.t('marker.membership', { label: marker.label })"
          :aria-pressed="map.isMarkerSelected(marker.id)"
          :title="map.tooltips.value ? undefined : marker.label"
          @mouseenter="onMarkerEnter(marker.id, $event)"
          @mouseleave="onMarkerLeave"
          @focus="map.onMarkerFocus(marker.id)"
          @blur="map.onMarkerLeave()"
          @click.stop="map.onMarkerClick(marker.id)"
        >
          <span class="vam-node__marker-dot" :style="{ backgroundColor: markerColor(marker) }" />
        </button>
      </span>

      <span
        v-if="!map.simplified.value && badges.length > 0"
        class="vam-node__badges"
        :aria-label="map.t('node.badges', { count: badges.length })"
      >
        <template v-for="badge in badges" :key="badge.id">
          <component :is="badgeSlot" v-if="badgeSlot" v-bind="{ ...slotProps, badge }" />
          <span
            v-else
            class="vam-node__badge"
            :style="badge.color ? { backgroundColor: badge.color } : undefined"
            :title="badge.tooltip"
          >
            {{ badge.id }}
          </span>
        </template>
      </span>
    </div>
  </div>
</template>

<style>
/*
 * The node box: as wide as the widest plate, as tall as the circle.
 *
 * The width is the one the layout reserved, so the circle — centred in it — is
 * where the layout meant it to be whatever the label says. The box itself does
 * not take the pointer: the empty room either side of a small circle belongs to
 * the canvas, or dragging next to a node would drag the node.
 */
.vam-node {
  position: relative;
  display: flex;
  justify-content: center;
  width: var(--vam-node-label-max-width);
  color: var(--vam-fg);
  font-family: var(--vam-font-map);
  font-size: var(--vam-label-font-size);
  line-height: var(--vam-label-line-height);
  text-align: center;
  cursor: pointer;
  pointer-events: none;
  transition: opacity var(--vam-transition);
}

/* VueFlow sets `pointer-events: all` inline on its wrapper; the room around the
   circle has to stay the canvas's. Events from the circle and the plate still
   bubble through the wrapper, so dragging and clicking work as before. */
.vam-canvas .vue-flow__node-vam-node,
.vam-canvas .vue-flow__node-vam-group,
.vam-canvas .vue-flow__node-vam-cluster {
  pointer-events: none !important;
}

.vam-node__circle,
.vam-node__below > * {
  pointer-events: auto;
}

/* The circle and the label plate are outlined separately rather than as one
   rectangle around the node: there is empty space between them, and a shared
   frame would enclose that space too. */
.vam-node:focus-visible {
  outline: none;
}

.vam-node:focus-visible .vam-node__circle,
.vam-node:focus-visible .vam-node__info {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 2px;
}

.vam-node--selected .vam-node__circle {
  border-color: var(--vam-node-strong);
  border-width: 1.5px;
  box-shadow: 0 0 0 6px var(--vam-node-halo);
}

.vam-node--selected .vam-node__info {
  border-color: var(--vam-node-strong);
  box-shadow: 0 0 0 0.5px var(--vam-node-strong);
}

.vam-node--matched .vam-node__circle,
.vam-node--matched .vam-node__info {
  border-color: var(--vam-highlight);
}

.vam-node--matched .vam-node__circle {
  box-shadow: 0 0 0 6px var(--vam-node-halo);
}

.vam-node--highlighted .vam-node__circle,
.vam-node--highlighted .vam-node__info {
  border-color: var(--vam-edge-active);
}

.vam-node--dimmed {
  opacity: var(--vam-dimmed-opacity);
}

.vam-node--faded {
  opacity: var(--vam-faded-opacity);
}

/* Placed after the selection states on purpose: being captured outranks being
   selected, so infection wins the cascade. */
.vam-node--infected .vam-node__circle {
  border-color: var(--vam-infected-border);
  background: var(--vam-infected-bg);
  color: var(--vam-infected-fg);
}

.vam-node--infected .vam-node__info {
  border-color: var(--vam-infected-border);
  background: var(--vam-infected-bg);
}

/* A hand-marked source is drawn heavier than the nodes it captured. */
.vam-node--infection-source .vam-node__circle {
  border-width: 2px;
}

/*
 * Under threat: the danger colour on the ring, the icon and the plate, a soft
 * halo, and a ring that keeps pulsing outwards — the one thing on the map that
 * moves on its own, so the eye finds it without searching.
 */
.vam-node--threat .vam-node__circle {
  border-color: var(--vam-danger);
  border-width: 1.5px;
  box-shadow: 0 0 0 5px var(--vam-danger-soft);
  color: var(--vam-danger);
}

.vam-node--threat .vam-node__circle::after {
  position: absolute;
  inset: -4px;
  border: 1.5px solid var(--vam-danger);
  border-radius: 50%;
  content: '';
  opacity: 0;
  pointer-events: none;
  animation: vam-threat-pulse 1.6s ease-out infinite;
}

.vam-node--threat .vam-node__info {
  border-color: var(--vam-danger);
  background-color: var(--vam-label-bg);
  background-image: linear-gradient(var(--vam-danger-soft), var(--vam-danger-soft));
  color: var(--vam-danger);
}

.vam-node--threat .vam-node__label {
  color: var(--vam-danger);
}

@keyframes vam-threat-pulse {
  0% {
    opacity: 0.5;
    transform: scale(1);
  }
  100% {
    opacity: 0;
    transform: scale(1.55);
  }
}

@media (prefers-reduced-motion: reduce) {
  .vam-node--threat .vam-node__circle::after {
    animation: none;
  }
}

.vam-node__circle {
  position: relative;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: var(--vam-node-d, var(--vam-node-size));
  height: var(--vam-node-d, var(--vam-node-size));
  border: 1px solid var(--vam-node-border);
  border-radius: 50%;
  background: var(--vam-node-bg);
  box-shadow: var(--vam-shadow-sm);
  color: var(--vam-node-icon);
  transition:
    box-shadow var(--vam-transition),
    border-color var(--vam-transition);
}

.vam-node:hover .vam-node__circle,
.vam-node--hovered .vam-node__circle {
  border-color: var(--vam-border-strong);
}

.vam-node__icon {
  width: 55%;
  height: 55%;
}

.vam-node__initials {
  font-size: var(--vam-font-size-sm);
  font-weight: var(--vam-font-weight-bold);
  text-transform: uppercase;
}

.vam-node__handle {
  top: 50%;
  left: 50%;
  width: 1px;
  height: 1px;
  min-width: 0;
  min-height: 0;
  border: 0;
  background: transparent;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, -50%);
}

/*
 * Grab points for drawing a link, one per side of the circle.
 *
 * Hidden until the node is hovered or focused: four dots on every node at rest
 * would be four pieces of chrome per node on a map built to hold hundreds.
 * `!important` beats VueFlow's own `.vue-flow__handle` rules, which set position
 * and size inline-equivalent on the same element.
 */
.vam-node__connector {
  position: absolute !important;
  z-index: 5;
  width: var(--vam-connector-size) !important;
  height: var(--vam-connector-size) !important;
  min-width: 0 !important;
  min-height: 0 !important;
  border: 2px solid var(--vam-surface) !important;
  border-radius: 50%;
  background: var(--vam-accent) !important;
  opacity: 0;
  cursor: crosshair;
  transition: opacity var(--vam-transition);
  pointer-events: all !important;
}

.vam-node:hover .vam-node__connector,
.vam-node:focus-within .vam-node__connector {
  opacity: 1;
}

.vam-node__connector:hover {
  background: var(--vam-selection) !important;
  transform: scale(1.25);
}

/* Centred on the ring itself, half the dot outside and half in. The transform
   is repeated per side because VueFlow sets one of its own. */
.vam-node__connector--top {
  top: calc(var(--vam-connector-size) / -2) !important;
  left: 50% !important;
  transform: translateX(-50%);
}

.vam-node__connector--bottom {
  top: auto !important;
  bottom: calc(var(--vam-connector-size) / -2) !important;
  left: 50% !important;
  transform: translateX(-50%);
}

.vam-node__connector--left {
  top: 50% !important;
  left: calc(var(--vam-connector-size) / -2) !important;
  transform: translateY(-50%);
}

.vam-node__connector--right {
  top: 50% !important;
  right: calc(var(--vam-connector-size) / -2) !important;
  left: auto !important;
  transform: translateY(-50%);
}

.vam-node__connector--top:hover,
.vam-node__connector--bottom:hover {
  transform: translateX(-50%) scale(1.25);
}

.vam-node__connector--left:hover,
.vam-node__connector--right:hover {
  transform: translateY(-50%) scale(1.25);
}

/* On the ring at the top-right, where a clock's "1" would be. */
.vam-node__status {
  position: absolute;
  top: calc(var(--vam-node-d, var(--vam-node-size)) * 0.146 - var(--vam-node-status-size) / 2);
  right: calc(var(--vam-node-d, var(--vam-node-size)) * 0.146 - var(--vam-node-status-size) / 2);
  box-sizing: border-box;
  width: var(--vam-node-status-size);
  height: var(--vam-node-status-size);
  border: 1.5px solid var(--vam-node-bg);
  border-radius: 50%;
  background: var(--vam-status-unknown);
}

/* Top-left, opposite the status dot, so the two never overlap. Folded, it
   turns into a count of what the branch hides. */
.vam-node__toggle {
  position: absolute;
  top: calc(var(--vam-node-toggle-size) / -3);
  left: calc(var(--vam-node-toggle-size) / -3);
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: var(--vam-node-toggle-size);
  height: var(--vam-node-toggle-size);
  padding: 0;
  border: 1px solid var(--vam-node-border);
  border-radius: calc(var(--vam-node-toggle-size) / 2);
  background: var(--vam-node-bg);
  color: var(--vam-fg-subtle);
  font-family: var(--vam-font-map);
  font-size: 10px;
  font-weight: var(--vam-font-weight-bold);
  line-height: 1;
  cursor: pointer;
}

.vam-node__toggle--folded {
  padding: 0 5px;
  border-color: var(--vam-accent);
  background: var(--vam-accent);
  color: var(--vam-accent-fg);
}

/* The folded branch hides a threat: the count turns to the danger colour. */
.vam-node__toggle--threat {
  border-color: var(--vam-danger);
  background: var(--vam-danger);
}

.vam-node__toggle:hover {
  border-color: var(--vam-border-strong);
}

.vam-node__toggle:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 1px;
}

/* Hangs below the box rather than inside it: the box is the circle, and what
   is under the circle may come and go without the node changing size. */
.vam-node__below {
  position: absolute;
  top: calc(100% + var(--vam-node-label-gap));
  left: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--vam-marker-offset);
  width: max-content;
  max-width: var(--vam-node-plate-max-width);
  pointer-events: none;
  transform: translateX(-50%);
}

.vam-node__info {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  /* Sized by its widest line up to the ceiling. The floor keeps a two-letter
     name from collapsing to a sliver. */
  max-width: var(--vam-node-plate-max-width);
  min-width: var(--vam-node-label-min-width);
  height: var(--vam-node-label-height);
  padding: var(--vam-node-label-padding);
  /* Always present but transparent, so selecting a node cannot shift its
     contents by a pixel. */
  border: 1px solid transparent;
  border-radius: var(--vam-node-label-radius);
  background: var(--vam-label-bg);
  overflow: hidden;
  transition: border-color var(--vam-transition);
}

.vam-node__label {
  max-width: 100%;
  overflow: hidden;
  color: var(--vam-node-label-color);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vam-node__sublabel,
.vam-node__sublabel-overlay {
  max-width: 100%;
  overflow: hidden;
  line-height: var(--vam-node-sublabel-line);
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: opacity var(--vam-transition);
}

.vam-node__sublabel {
  color: var(--vam-node-sublabel-color);
}

/* The overlay address differs from the external one by color: in the logical
   view that is the only way to tell them apart at a glance. */
.vam-node__sublabel-overlay {
  color: var(--vam-node-overlay-color);
}

.vam-node__sublabel--dimmed {
  opacity: var(--vam-dimmed-opacity);
}

.vam-node__markers {
  display: flex;
  justify-content: center;
  gap: var(--vam-marker-gap);
}

.vam-node__marker {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: var(--vam-marker-size);
  height: var(--vam-marker-size);
  padding: 0;
  border: 0;
  border-radius: 50%;
  /* Opaque backing, so a dot reads both over the plate and over the canvas. */
  background: var(--vam-marker-bg);
  cursor: pointer;
  transition: opacity var(--vam-transition);
}

.vam-node__marker:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 1px;
}

/* A pinned marker wears a ring, on every node that carries it. */
.vam-node__marker--selected {
  box-shadow: 0 0 0 1.2px var(--vam-fg);
}

/* Hovering one dot steps every other one back, on this node and on all the
   rest, so the row reads as "this membership, not those". */
.vam-node__marker--dimmed {
  opacity: var(--vam-dimmed-opacity);
}

.vam-node__marker-dot {
  width: var(--vam-marker-dot-size);
  height: var(--vam-marker-dot-size);
  border-radius: 50%;
  background: var(--vam-marker-1);
}

.vam-node__badges {
  display: flex;
  justify-content: center;
  gap: var(--vam-space-1);
}

.vam-node__badge {
  padding: 0 var(--vam-space-1);
  border-radius: var(--vam-radius-sm);
  background: var(--vam-accent-soft);
  color: var(--vam-fg-subtle);
  font-size: var(--vam-font-size-sm);
  line-height: 14px;
}
</style>
