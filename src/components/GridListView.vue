<script setup lang="ts">
import { computed } from 'vue';

type GridCell = {
  key: number;
  label: string;
  isSelected: boolean;
  isCurrent: boolean;
};

const props = defineProps<{
  items: GridCell[];
  label: string;
}>();

const emit = defineEmits<{
  pick: [key: number];
}>();

// Split the flat item list into rows of 4 for the ARIA grid.
const rows = computed<GridCell[][]>(() => {
  const result: GridCell[][] = [];
  for (let i = 0; i < props.items.length; i += 4) {
    result.push(props.items.slice(i, i + 4));
  }
  return result;
});

// Exactly one cell should be keyboard-focusable at a time (roving tabindex).
// Priority: selected > current > first cell.
const focusableKey = computed(() => {
  const list = props.items;
  return (list.find(c => c.isSelected) ?? list.find(c => c.isCurrent) ?? list[0])?.key ?? null;
});
</script>

<template>
  <div class="grid-list">
    <div class="grid-list__grid" role="grid" :aria-label="label">
      <div v-for="(row, rowIndex) in rows" :key="rowIndex" class="grid-list__row" role="row">
        <button
          v-for="cell in row"
          :key="cell.key"
          class="grid-list__cell"
          :class="{
            'grid-list__cell--current': cell.isCurrent,
            'grid-list__cell--selected': cell.isSelected,
          }"
          role="gridcell"
          :aria-selected="cell.isSelected"
          :tabindex="cell.key === focusableKey ? 0 : -1"
          @click="emit('pick', cell.key)"
        >
          {{ cell.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: 100%;
}

.grid-list__grid {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.grid-list__row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2px;
}

.grid-list__cell {
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--dp-cell-size, 2.25rem);
  border: none;
  border-radius: var(--dp-radius, 0.375rem);
  background: transparent;
  color: var(--dp-fg, var(--color-text));
  font-size: var(--dp-font-size-cell);
  cursor: pointer;
  transition: background 120ms ease;
}

.grid-list__cell:hover:not(.grid-list__cell--selected) {
  background: var(--dp-hover-bg, var(--color-background-mute));
}

.grid-list__cell:focus-visible {
  outline: 2px solid var(--dp-selected-bg, var(--vt-c-indigo));
  outline-offset: -2px;
}

.grid-list__cell--current {
  outline: var(--dp-current-outline, 2px solid var(--color-border));
  outline-offset: -2px;
  font-weight: 600;
}

.grid-list__cell--selected {
  background: var(--dp-selected-bg, var(--vt-c-indigo));
  color: var(--dp-selected-fg);
  font-weight: 600;
}

.grid-list__cell--current.grid-list__cell--selected {
  outline-color: var(--dp-selected-fg);
}
</style>
