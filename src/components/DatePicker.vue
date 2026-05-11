<script setup lang="ts">
import { ref, computed, watch, nextTick, useId } from "vue";
import { useCalendar } from "@/composables/useCalendar";
import { usePopover } from "@/composables/usePopover";
import type { TemporalCalendarOptions } from "@/core/calendar/TemporalCalendar";
import DayGridView from "./DayGridView.vue";
import GridListView from "./GridListView.vue";

type ViewMode = "day" | "month" | "year";

const props = withDefaults(
  defineProps<{
    modelValue?: string | null;
    weekStartsOn?: TemporalCalendarOptions["weekStartsOn"];
    locale?: string;
    placeholder?: string;
  }>(),
  { modelValue: null, placeholder: "Select a date" },
);

const emit = defineEmits<{
  "update:modelValue": [iso: string | null];
}>();

const calendar = useCalendar({
  initialDate: props.modelValue,
  weekStartsOn: props.weekStartsOn,
  locale: props.locale,
});

const viewMode = ref<ViewMode>("day");
const dialogRef = ref<HTMLElement | null>(null);
const dialogId = useId();
const headerId = useId();

const { isOpen, rootRef, inputRef, open, close, onFocusOut } = usePopover();

// Sync external v-model changes into the engine
watch(
  () => props.modelValue,
  (val) => {
    if (val == null) {
      calendar.clearSelection();
    } else if (val !== calendar.selectedDate.value) {
      calendar.selectDate(val);
    }
  },
);

function focusActiveCell() {
  nextTick(() => {
    const first = dialogRef.value?.querySelector<HTMLElement>('[tabindex="0"]');
    (first ?? dialogRef.value)?.focus();
  });
}

function openPicker() {
  if (isOpen.value) return;
  open();
  viewMode.value = "day";
  focusActiveCell();
}

const viewConfig: Record<ViewMode, { label: () => string; prev: () => void; next: () => void }> = {
  day:   { label: () => calendar.monthLabel.value,          prev: calendar.prevMonth,    next: calendar.nextMonth },
  month: { label: () => String(calendar.visibleYear.value), prev: calendar.prevYear,     next: calendar.nextYear },
  year:  { label: () => calendar.yearPageLabel.value,       prev: calendar.prevYearPage, next: calendar.nextYearPage },
};

const headerLabel = computed(() => viewConfig[viewMode.value].label());
function onPrev() { viewConfig[viewMode.value].prev(); }
function onNext() { viewConfig[viewMode.value].next(); }

const monthItems = computed(() =>
  calendar.monthList.value.map(c => ({
    key: c.month,
    label: c.label,
    isSelected: c.isSelected,
    isCurrent: c.isCurrent,
  }))
);

const yearItems = computed(() =>
  calendar.yearList.value.map(c => ({
    key: c.year,
    label: String(c.year),
    isSelected: c.isSelected,
    isCurrent: c.isCurrent,
  }))
);

function escalateView() {
  if (viewMode.value === "day") viewMode.value = "month";
  else if (viewMode.value === "month") viewMode.value = "year";
  focusActiveCell();
}

function onInputKeydown(event: KeyboardEvent) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openPicker();
  } else if (event.key === "Escape" && isOpen.value) {
    close();
  }
}

function onDialogKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.stopPropagation();
    close();
  }
}

function onDaySelect(iso: string) {
  calendar.selectDate(iso);
  emit("update:modelValue", iso);
  close();
}

function onMonthPick(month: number) {
  calendar.setVisible(calendar.visibleYear.value, month);
  viewMode.value = "day";
  focusActiveCell();
}

function onYearPick(year: number) {
  calendar.setVisible(year, calendar.visibleMonth.value);
  viewMode.value = "month";
  focusActiveCell();
}
</script>

<template>
  <div ref="rootRef" class="dp" @focusout="onFocusOut">
    <!-- Trigger input -->
    <input
      ref="inputRef"
      class="dp__input"
      :value="modelValue ?? ''"
      :placeholder="placeholder"
      readonly
      role="combobox"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      :aria-controls="dialogId"
      @click="openPicker()"
      @keydown="onInputKeydown"
    />

    <!-- Calendar popover -->
    <Transition name="dp-fade">
      <div
        v-if="isOpen"
        :id="dialogId"
        ref="dialogRef"
        class="dp__popover"
        role="dialog"
        :aria-labelledby="headerId"
        @keydown="onDialogKeydown"
      >
        <!-- Header: prev / label (escalates view) / next -->
        <div :id="headerId" class="dp__header">
          <button class="dp__nav" :aria-label="'Previous'" @click="onPrev">
            &#8249;
          </button>

          <button class="dp__header-label" @click="escalateView">
            {{ headerLabel }}
          </button>

          <button class="dp__nav" aria-label="Next" @click="onNext">
            &#8250;
          </button>
        </div>

        <!-- Active view -->
        <DayGridView
          v-if="viewMode === 'day'"
          :grid="calendar.dayGrid.value"
          :weekday-labels="calendar.weekdayLabels.value"
          @select="onDaySelect"
        />

        <GridListView
          v-else-if="viewMode === 'month'"
          :items="monthItems"
          label="Select month"
          @pick="onMonthPick"
        />

        <GridListView
          v-else
          :items="yearItems"
          label="Select year"
          @pick="onYearPick"
        />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
/* ─── Custom properties ──────────────────────────────────────────────────── */
.dp {
  --dp-bg: var(--color-background);
  --dp-fg: var(--color-text);
  --dp-border: var(--color-border);
  --dp-radius: 0.375rem;
  --dp-cell-size: 2.25rem;
  --dp-selected-bg: var(--vt-c-indigo);
  --dp-selected-fg: var(--vt-c-white);
  --dp-hover-bg: var(--color-background-mute);
  --dp-current-outline: 2px solid var(--color-border);
  --dp-popover-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
  --dp-input-radius: var(--dp-radius);
  --dp-font-size-input: 0.9375rem;
  --dp-font-size-header: 0.9375rem;
  --dp-font-size-nav: 1.25rem;
  --dp-font-size-cell: 0.875rem;
  --dp-font-size-weekday: 0.75rem;

  position: relative;
  display: inline-block;
  width: 100%;
  max-width: 20rem;
}

/* ─── Input ──────────────────────────────────────────────────────────────── */
.dp__input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--dp-border);
  border-radius: var(--dp-input-radius);
  background: var(--dp-bg);
  color: var(--dp-fg);
  font-size: var(--dp-font-size-input);
  cursor: pointer;
  outline: none;
  box-sizing: border-box;
}

.dp__input:focus-visible {
  border-color: var(--dp-selected-bg);
  box-shadow: 0 0 0 2px
    color-mix(in srgb, var(--dp-selected-bg) 25%, transparent);
}

/* ─── Popover ────────────────────────────────────────────────────────────── */
.dp__popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 100;
  width: 100%;
  min-width: 18rem;
  padding: 0.75rem;
  background: var(--dp-bg);
  border: 1px solid var(--dp-border);
  border-radius: calc(var(--dp-radius) * 2);
  box-shadow: var(--dp-popover-shadow);
  box-sizing: border-box;
}

/* ─── Header ─────────────────────────────────────────────────────────────── */
.dp__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}

.dp__nav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--dp-cell-size);
  height: var(--dp-cell-size);
  border: none;
  border-radius: var(--dp-radius);
  background: transparent;
  color: var(--dp-fg);
  font-size: var(--dp-font-size-nav);
  cursor: pointer;
  transition: background 120ms ease;
}

.dp__nav:hover {
  background: var(--dp-hover-bg);
}

.dp__nav:focus-visible {
  outline: 2px solid var(--dp-selected-bg);
  outline-offset: -2px;
}

.dp__header-label {
  flex: 1;
  padding: 0.25rem 0.5rem;
  border: none;
  border-radius: var(--dp-radius);
  background: transparent;
  color: var(--dp-fg);
  font-size: var(--dp-font-size-header);
  font-weight: 600;
  cursor: pointer;
  text-align: center;
  transition: background 120ms ease;
}

.dp__header-label:hover {
  background: var(--dp-hover-bg);
}

.dp__header-label:focus-visible {
  outline: 2px solid var(--dp-selected-bg);
  outline-offset: -2px;
}

/* ─── Transition ─────────────────────────────────────────────────────────── */
.dp-fade-enter-active,
.dp-fade-leave-active {
  transition:
    opacity 150ms ease,
    transform 150ms ease;
}

.dp-fade-enter-from,
.dp-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
