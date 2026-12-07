<script setup lang="ts">
import { computed } from 'vue'
import type { RegionShape } from '../types/cluster'

/**
 * Region outlines, drawn under the nodes.
 *
 * An SVG of its own rather than nodes in VueFlow: an outline is ground, not a
 * thing on it — it must never be dragged, selected or stacked above an edge.
 * It follows the viewport through one transform on a group, so panning costs
 * nothing per shape.
 */
const props = defineProps<{
  regions: readonly RegionShape[]
  /** Current canvas viewport: pan offset in px plus zoom factor. */
  viewport: { x: number; y: number; zoom: number }
}>()

const transform = computed(
  () => `translate(${props.viewport.x} ${props.viewport.y}) scale(${props.viewport.zoom || 1})`,
)
</script>

<template>
  <svg class="vam-regions" aria-hidden="true">
    <g :transform="transform">
      <path
        v-for="region in regions"
        :key="region.id"
        class="vam-regions__shape"
        :d="region.path"
        :data-region="region.id"
      />
    </g>
  </svg>
</template>

<style>
.vam-regions {
  position: absolute;
  z-index: 0;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.vam-regions__shape {
  fill: var(--vam-region-bg);
  stroke: var(--vam-region-border);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}
</style>
