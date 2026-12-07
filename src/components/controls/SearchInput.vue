<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue'
import { useTranslate } from '../../composables/useTranslate'
import { IconSearch } from '../icons/index'

/** One match in the list under the field. */
export interface SearchResultItem {
  id: string
  label: string
  /** Shown on the right: an address, usually. */
  detail?: string
  /** A line under the label: where the match is hidden right now. */
  hint?: string
  icon?: Component
}

/**
 * Search field.
 *
 * Carries no background of its own: in the map toolbar the controls float over
 * the canvas, and the toolbar plate provides the surface.
 *
 * Debouncing lives in `useFilters`, not here: the field has to react to every
 * keystroke or typing feels stuck. Only the graph recomputation is deferred.
 *
 * With `results`, a list of matches opens under the field: arrows move through
 * it, Enter picks, Escape closes it. Picking is the map's business — the field
 * only reports which one.
 */
const model = defineModel<string>({ default: '' })

const props = defineProps<{
  /** Number of direct hits; `undefined` hides the counter. */
  resultCount?: number
  /** Matches to list under the field; `undefined` shows no list. */
  results?: readonly SearchResultItem[]
  /** Matches in all, when the list shows only the first few. */
  total?: number
}>()

const emit = defineEmits<{ pick: [id: string] }>()

const t = useTranslate()

const hasQuery = computed(() => model.value.length > 0)

const focused = ref(false)
const active = ref(0)
/** Escape closes the list until the query changes again. */
const dismissed = ref(false)

watch(model, () => {
  active.value = 0
  dismissed.value = false
})

const listOpen = computed(
  () => focused.value && !dismissed.value && hasQuery.value && props.results !== undefined,
)

const summary = computed(() => {
  if (props.resultCount === undefined || !hasQuery.value || props.results !== undefined) return undefined
  return props.resultCount > 0
    ? t.value('search.results', { count: props.resultCount })
    : t.value('search.empty')
})

function pick(id: string): void {
  emit('pick', id)
  focused.value = false
}

function onKeydown(event: KeyboardEvent): void {
  const list = props.results
  if (!listOpen.value || !list) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    active.value = Math.min(active.value + 1, list.length - 1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    active.value = Math.max(active.value - 1, 0)
  } else if (event.key === 'Enter') {
    const item = list[active.value]
    if (item) {
      event.preventDefault()
      pick(item.id)
    }
  } else if (event.key === 'Escape') {
    // Only the list: the map's own Escape must not also fire for this press.
    event.stopPropagation()
    dismissed.value = true
  }
}

function onBlur(): void {
  // After the click on an item has landed: blur comes first, and closing the
  // list on it would take the item away from under the pointer.
  setTimeout(() => {
    focused.value = false
  }, 120)
}
</script>

<template>
  <div class="vam-search">
    <IconSearch class="vam-search__icon" />

    <input
      v-model="model"
      type="search"
      class="vam-search__input"
      :aria-label="t('search.label')"
      :placeholder="t('search.placeholder')"
      :aria-expanded="listOpen"
      autocomplete="off"
      @focus="focused = true"
      @blur="onBlur"
      @keydown="onKeydown"
    />

    <!-- Live region: keyboard users hear the result without leaving the field. -->
    <span v-if="summary" class="vam-search__summary" role="status" aria-live="polite">
      {{ summary }}
    </span>

    <button
      v-if="hasQuery"
      type="button"
      class="vam-search__clear"
      :aria-label="t('search.clear')"
      @click="model = ''"
    >
      <span aria-hidden="true">×</span>
    </button>

    <div v-if="listOpen" class="vam-search__results" role="listbox" :aria-label="t('search.label')">
      <template v-if="results && results.length > 0">
        <div class="vam-search__caption" role="status" aria-live="polite">
          {{ t('search.results', { count: total ?? results.length }) }}
        </div>
        <button
          v-for="(item, index) in results"
          :key="item.id"
          type="button"
          role="option"
          class="vam-search__result"
          :class="{ 'vam-search__result--active': index === active }"
          :aria-selected="index === active"
          @mousedown.prevent
          @mouseenter="active = index"
          @click="pick(item.id)"
        >
          <component :is="item.icon" v-if="item.icon" class="vam-search__result-icon" />
          <span class="vam-search__result-text">
            <span class="vam-search__result-label">{{ item.label }}</span>
            <span v-if="item.hint" class="vam-search__result-hint">{{ item.hint }}</span>
          </span>
          <span v-if="item.detail" class="vam-search__result-detail">{{ item.detail }}</span>
        </button>
      </template>
      <div v-else class="vam-search__empty" role="status" aria-live="polite">{{ t('search.empty') }}</div>
    </div>
  </div>
</template>

<style>
.vam-search {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: var(--vam-space-2);
  align-self: stretch;
  padding: 6px 10px;
  min-width: 0;
}

.vam-search__input {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--vam-fg);
  font-family: var(--vam-font);
  font-size: var(--vam-font-size);
  line-height: var(--vam-line-height-sm);
}

.vam-search__input::placeholder {
  color: var(--vam-fg-subtle);
}

/* The native type="search" clear button is replaced by our own. */
.vam-search__input::-webkit-search-cancel-button {
  display: none;
}

.vam-search__input:focus {
  outline: none;
}

.vam-search__icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  color: var(--vam-fg-subtle);
}

.vam-search__clear {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: var(--vam-radius-sm);
  background: transparent;
  color: var(--vam-fg-muted);
  font-size: var(--vam-font-size-lg);
  line-height: 1;
  cursor: pointer;
}

.vam-search__clear:hover {
  color: var(--vam-fg-subtle);
}

.vam-search__clear:focus-visible {
  outline: 2px solid var(--vam-focus-ring);
  outline-offset: 1px;
}

.vam-search__summary {
  color: var(--vam-fg-muted);
  font-size: var(--vam-font-size-sm);
  white-space: nowrap;
}

.vam-search__results {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  right: 0;
  left: 0;
  max-height: 380px;
  overflow: auto;
  padding: var(--vam-space-1);
  border: 1px solid var(--vam-window-border);
  border-radius: var(--vam-radius-md);
  background: var(--vam-surface);
  box-shadow: var(--vam-shadow-lg);
}

.vam-search__caption {
  padding: 6px var(--vam-space-2);
  color: var(--vam-fg-subtle);
  font-size: var(--vam-font-size-sm);
}

.vam-search__result {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: var(--vam-space-2);
  border: 0;
  border-radius: var(--vam-radius-sm);
  background: transparent;
  color: var(--vam-fg);
  font-family: var(--vam-font);
  font-size: var(--vam-font-size);
  text-align: left;
  cursor: pointer;
}

.vam-search__result--active {
  background: var(--vam-accent-soft);
}

.vam-search__result-icon {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  color: var(--vam-fg-subtle);
}

.vam-search__result-text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.vam-search__result-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vam-search__result-hint {
  color: var(--vam-fg-muted);
  font-size: var(--vam-font-size-sm);
}

.vam-search__result-detail {
  flex: 0 0 auto;
  color: var(--vam-fg-muted);
  font-size: var(--vam-font-size-sm);
  font-variant-numeric: tabular-nums;
}

.vam-search__empty {
  padding: 10px var(--vam-space-2);
  color: var(--vam-fg-subtle);
}
</style>
