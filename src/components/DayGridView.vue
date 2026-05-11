<script setup lang="ts">
import { computed } from 'vue';
import type { DayCell } from '@/core/calendar/Calendar';

const props = defineProps<{
  grid: DayCell[][];
  weekdayLabels: string[];
}>();

const emit = defineEmits<{
  select: [iso: string];
}>();

// Exactly one cell in the grid should be keyboard-focusable at a time (roving tabindex).
// Priority: selected > today > first cell.
const focusableIso = computed(() => {
  const flat = props.grid.flat();
  return (flat.find(c => c.isSelected) ?? flat.find(c => c.isCurrent) ?? flat[0])?.iso ?? null;
});
</script>

<template>
  <div class="day-grid" role="grid">
    <!-- Weekday headers -->
    <div class="day-grid__headers" role="row">
      <div
        v-for="label in weekdayLabels"
        :key="label"
        class="day-grid__header"
        role="columnheader"
        :aria-label="label"
      >
        {{ label }}
      </div>
    </div>

    <!-- Day rows -->
    <div
      v-for="(row, rowIndex) in grid"
      :key="rowIndex"
      class="day-grid__row"
      role="row"
    >
      <button
        v-for="cell in row"
        :key="cell.iso"
        class="day-grid__cell"
        :class="{
          'day-grid__cell--outside': !cell.inCurrentMonth,
          'day-grid__cell--current': cell.isCurrent,
          'day-grid__cell--selected': cell.isSelected,
        }"
        role="gridcell"
        :aria-label="cell.iso"
        :aria-selected="cell.isSelected"
        :tabindex="cell.iso === focusableIso ? 0 : -1"
        @click="emit('select', cell.iso)"
      >
        {{ cell.day }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.day-grid {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
}

.day-grid__headers,
.day-grid__row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.day-grid__header {
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--dp-cell-size, 2.25rem);
  font-size: var(--dp-font-size-weekday);
  font-weight: 600;
  color: var(--dp-fg-muted, var(--color-text));
  opacity: 0.6;
  user-select: none;
}

.day-grid__cell {
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--dp-cell-size, 2.25rem);
  width: 100%;
  border: none;
  border-radius: var(--dp-radius, 0.375rem);
  background: transparent;
  color: var(--dp-fg, var(--color-text));
  font-size: var(--dp-font-size-cell);
  cursor: pointer;
  transition: background 120ms ease;
}

.day-grid__cell:hover:not(.day-grid__cell--selected) {
  background: var(--dp-hover-bg, var(--color-background-mute));
}

.day-grid__cell:focus-visible {
  outline: 2px solid var(--dp-selected-bg, var(--vt-c-indigo));
  outline-offset: -2px;
}

.day-grid__cell--outside {
  opacity: 0.35;
}

.day-grid__cell--current {
  outline: var(--dp-current-outline, 2px solid var(--color-border));
  outline-offset: -2px;
  font-weight: 600;
}

.day-grid__cell--selected {
  background: var(--dp-selected-bg, var(--vt-c-indigo));
  color: var(--dp-selected-fg);
  font-weight: 600;
}

.day-grid__cell--current.day-grid__cell--selected {
  outline-color: var(--dp-selected-fg);
}
</style>
