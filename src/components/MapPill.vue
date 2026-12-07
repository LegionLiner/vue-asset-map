<script setup lang="ts">
import { useTranslate } from '../composables/useTranslate'
import { IconCross } from './icons/index'

/**
 * A pill over the canvas: a short notice with an optional close button.
 *
 * The map uses one for a pinned network; an application puts its own in the
 * `#top-center` slot — "viewing the map as of 02.11, 11:04", say. `accent`
 * fills it with the accent colour, for a state the whole map is in rather than
 * something on it.
 */
withDefaults(
  defineProps<{
    variant?: 'default' | 'accent'
    closable?: boolean
    closeLabel?: string
  }>(),
  { variant: 'default', closable: false },
)

const emit = defineEmits<{ close: [] }>()

const t = useTranslate()
</script>

<template>
  <div class="vam-pill" :class="`vam-pill--${variant}`" role="status">
    <span v-if="$slots.icon" class="vam-pill__icon"><slot name="icon" /></span>
    <span class="vam-pill__content"><slot /></span>
    <button
      v-if="closable"
      type="button"
      class="vam-pill__close"
      :aria-label="closeLabel ?? t('pill.close')"
      :title="closeLabel ?? t('pill.close')"
      @click="emit('close')"
    >
      <IconCross />
    </button>
  </div>
</template>

<style>
.vam-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--vam-space-2);
  box-sizing: border-box;
  max-width: 100%;
  height: 32px;
  padding: 0 var(--vam-space-3);
  border: 1px solid var(--vam-window-border);
  border-radius: 16px;
  background: var(--vam-surface);
  box-shadow: var(--vam-window-shadow);
  color: var(--vam-fg-subtle);
  font-family: var(--vam-font);
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
}

.vam-pill:has(.vam-pill__close) {
  padding-right: 6px;
}

.vam-pill--accent {
  border-color: var(--vam-accent);
  background: var(--vam-accent);
  color: var(--vam-accent-fg);
}

.vam-pill__icon {
  display: flex;
  flex: 0 0 auto;
}

.vam-pill__content {
  display: flex;
  align-items: center;
  gap: var(--vam-space-2);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.vam-pill__close {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.vam-pill__close:hover {
  background: var(--vam-accent-soft);
}

.vam-pill--accent .vam-pill__close:hover {
  background: var(--vam-accent-soft);
  color: var(--vam-accent-fg);
}

.vam-pill__close:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 1px;
}
</style>
