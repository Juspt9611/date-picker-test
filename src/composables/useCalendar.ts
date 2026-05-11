import { computed, onScopeDispose, ref } from 'vue';
import { TemporalCalendar, type TemporalCalendarOptions } from '@/core/calendar/TemporalCalendar';
import type { Calendar } from '@/core/calendar/Calendar';

export function useCalendar(options?: TemporalCalendarOptions) {
  const engine: Calendar = new TemporalCalendar(options);
  const tick = ref(0);

  const unsub = engine.subscribe(() => {
    tick.value++;
  });

  onScopeDispose(unsub);

  // Each computed reads `tick.value` to register as a dependency:
  // engine notifies → tick increments → these computeds re-evaluate.
  const selectedDate = computed(() => {
    tick.value;
    return engine.getSelectedDate();
  });
  const visibleYear = computed(() => {
    tick.value;
    return engine.getVisibleYear();
  });
  const visibleMonth = computed(() => {
    tick.value;
    return engine.getVisibleMonth();
  });
  const yearList = computed(() => {
    tick.value;
    return engine.getYearList();
  });
  const monthList = computed(() => {
    tick.value;
    return engine.getMonthList();
  });
  const dayGrid = computed(() => {
    tick.value;
    return engine.getDayGrid();
  });
  const weekdayLabels = computed(() => {
    tick.value;
    return engine.getWeekdayLabels();
  });
  const monthLabel = computed(() => {
    tick.value;
    return engine.getVisibleMonthLabel();
  });
  const yearPageLabel = computed(() => {
    tick.value;
    return engine.getYearPageLabel();
  });

  return {
    // State (reactive)
    selectedDate,
    visibleYear,
    visibleMonth,
    yearList,
    monthList,
    dayGrid,
    weekdayLabels,
    monthLabel,
    yearPageLabel,

    // Mutations (pass-through to engine)
    selectDate:     (iso: string) => engine.selectDate(iso),
    clearSelection: () => engine.clearSelection(),
    setVisible:     (y: number, m: number) => engine.setVisible(y, m),
    nextMonth:      () => engine.nextMonth(),
    prevMonth:      () => engine.prevMonth(),
    nextYear:       () => engine.nextYear(),
    prevYear:       () => engine.prevYear(),
    nextYearPage:   () => engine.nextYearPage(),
    prevYearPage:   () => engine.prevYearPage(),
  };
}

export type UseCalendarReturn = ReturnType<typeof useCalendar>;
