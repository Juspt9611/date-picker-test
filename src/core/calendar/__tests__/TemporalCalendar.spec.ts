import { describe, it, expect, vi } from 'vitest';
import { Temporal } from '@js-temporal/polyfill';
import { TemporalCalendar } from '../TemporalCalendar';

// Fixed clock: 2026-05-08 (Thursday)
const FIXED_DATE = '2026-05-08';
const fixedNow = () => Temporal.PlainDate.from(FIXED_DATE);

function makeCalendar(opts: ConstructorParameters<typeof TemporalCalendar>[0] = {}) {
  return new TemporalCalendar({ now: fixedNow, ...opts });
}

// ─── Initial state ────────────────────────────────────────────────────────────

describe('initial state', () => {
  it('sets visible to today when no initialDate is provided', () => {
    const cal = makeCalendar();
    expect(cal.getVisibleYear()).toBe(2026);
    expect(cal.getVisibleMonth()).toBe(5);
  });

  it('sets visible and selectedDate from initialDate', () => {
    const cal = makeCalendar({ initialDate: '2024-02-29' });
    expect(cal.getSelectedDate()).toBe('2024-02-29');
    expect(cal.getVisibleYear()).toBe(2024);
    expect(cal.getVisibleMonth()).toBe(2);
  });

  it('starts with no selection when initialDate is null', () => {
    const cal = makeCalendar({ initialDate: null });
    expect(cal.getSelectedDate()).toBeNull();
  });
});

// ─── Selection ────────────────────────────────────────────────────────────────

describe('selectDate', () => {
  it('updates selectedDate and moves visible to the selected month', () => {
    const cal = makeCalendar();
    cal.selectDate('2025-11-15');
    expect(cal.getSelectedDate()).toBe('2025-11-15');
    expect(cal.getVisibleYear()).toBe(2025);
    expect(cal.getVisibleMonth()).toBe(11);
  });

  it('accepts a leap-year date (2024-02-29)', () => {
    const cal = makeCalendar();
    cal.selectDate('2024-02-29');
    expect(cal.getSelectedDate()).toBe('2024-02-29');
  });

  it('marks the selected day in getDayGrid', () => {
    const cal = makeCalendar({ initialDate: '2026-05-08' });
    const allCells = cal.getDayGrid().flat();
    const selected = allCells.filter(c => c.isSelected);
    expect(selected).toHaveLength(1);
    expect(selected[0]?.iso).toBe('2026-05-08');
  });
});

describe('clearSelection', () => {
  it('sets selectedDate to null without moving visible', () => {
    const cal = makeCalendar({ initialDate: '2025-03-10' });
    cal.clearSelection();
    expect(cal.getSelectedDate()).toBeNull();
    expect(cal.getVisibleYear()).toBe(2025);
    expect(cal.getVisibleMonth()).toBe(3);
  });
});

// ─── Navigation ───────────────────────────────────────────────────────────────

describe('nextMonth / prevMonth', () => {
  it('advances month by 1', () => {
    const cal = makeCalendar();
    cal.nextMonth();
    expect(cal.getVisibleMonth()).toBe(6);
    expect(cal.getVisibleYear()).toBe(2026);
  });

  it('rolls over from December to January and increments year', () => {
    const cal = makeCalendar({ initialDate: '2025-12-01' });
    cal.nextMonth();
    expect(cal.getVisibleMonth()).toBe(1);
    expect(cal.getVisibleYear()).toBe(2026);
  });

  it('rolls back from January to December and decrements year', () => {
    const cal = makeCalendar({ initialDate: '2026-01-01' });
    cal.prevMonth();
    expect(cal.getVisibleMonth()).toBe(12);
    expect(cal.getVisibleYear()).toBe(2025);
  });
});

describe('nextYear / prevYear', () => {
  it('advances year by 1', () => {
    const cal = makeCalendar();
    cal.nextYear();
    expect(cal.getVisibleYear()).toBe(2027);
    expect(cal.getVisibleMonth()).toBe(5);
  });

  it('decrements year by 1', () => {
    const cal = makeCalendar();
    cal.prevYear();
    expect(cal.getVisibleYear()).toBe(2025);
  });
});

describe('nextYearPage / prevYearPage', () => {
  it('advances visible year by yearPageSize (default 12)', () => {
    const cal = makeCalendar();
    cal.nextYearPage();
    expect(cal.getVisibleYear()).toBe(2038);
  });

  it('decrements visible year by yearPageSize', () => {
    const cal = makeCalendar();
    cal.prevYearPage();
    expect(cal.getVisibleYear()).toBe(2014);
  });

  it('respects a custom yearPageSize', () => {
    const cal = makeCalendar({ yearPageSize: 10 });
    cal.nextYearPage();
    expect(cal.getVisibleYear()).toBe(2036);
  });
});

describe('setVisible', () => {
  it('jumps directly to a given year and month', () => {
    const cal = makeCalendar();
    cal.setVisible(2030, 3);
    expect(cal.getVisibleYear()).toBe(2030);
    expect(cal.getVisibleMonth()).toBe(3);
  });
});

// ─── getDayGrid ───────────────────────────────────────────────────────────────

describe('getDayGrid', () => {
  it('always returns exactly 6 rows of 7 cells', () => {
    const cal = makeCalendar();
    const grid = cal.getDayGrid();
    expect(grid).toHaveLength(6);
    grid.forEach(row => expect(row).toHaveLength(7));
  });

  it('marks today with isCurrent', () => {
    const cal = makeCalendar();
    const allCells = cal.getDayGrid().flat();
    const todayCells = allCells.filter(c => c.isCurrent);
    expect(todayCells).toHaveLength(1);
    expect(todayCells[0]?.iso).toBe(FIXED_DATE);
  });

  it('includes leading days from the previous month (inCurrentMonth=false)', () => {
    // May 2026: first day is Friday (dayOfWeek=5), weekStartsOn=1 → 4 leading days
    const cal = makeCalendar();
    const firstRow = cal.getDayGrid()[0] ?? [];
    const leading = firstRow.filter(c => !c.inCurrentMonth);
    expect(leading.length).toBeGreaterThan(0);
    leading.forEach(c => expect(c.iso.startsWith('2026-04')).toBe(true));
  });

  it('includes trailing days from the next month (inCurrentMonth=false)', () => {
    const cal = makeCalendar();
    const allCells = cal.getDayGrid().flat();
    const trailing = allCells.filter(c => !c.inCurrentMonth && c.iso > '2026-05-31');
    expect(trailing.length).toBeGreaterThan(0);
    trailing.forEach(c => expect(c.iso.startsWith('2026-06')).toBe(true));
  });

  it('includes Feb 29 for a leap year (2024)', () => {
    const cal = makeCalendar({ initialDate: '2024-02-01' });
    const allCells = cal.getDayGrid().flat();
    expect(allCells.some(c => c.iso === '2024-02-29' && c.inCurrentMonth)).toBe(true);
  });

  it('does not include Feb 29 for a non-leap year (2025)', () => {
    const cal = makeCalendar({ initialDate: '2025-02-01' });
    const allCells = cal.getDayGrid().flat();
    expect(allCells.some(c => c.iso === '2025-02-29')).toBe(false);
  });

  it('respects weekStartsOn=0 (Sunday)', () => {
    // May 2026: first day is Friday. weekStartsOn=0 → weekStartISO=7 → leadingDays = 5-7 = -2 +7 = 5
    const cal = makeCalendar({ weekStartsOn: 0 });
    const firstRow = cal.getDayGrid()[0] ?? [];
    const leading = firstRow.filter(c => !c.inCurrentMonth);
    expect(leading).toHaveLength(5);
  });
});

// ─── getYearList ──────────────────────────────────────────────────────────────

describe('getYearList', () => {
  it('returns yearPageSize entries (default 12)', () => {
    const cal = makeCalendar();
    expect(cal.getYearList()).toHaveLength(12);
  });

  it('centers the page around visible year', () => {
    const cal = makeCalendar(); // visible = 2026
    const years = cal.getYearList().map(c => c.year);
    expect(years).toContain(2026);
    expect(years[0]).toBe(2026 - Math.floor(12 / 2)); // 2020
  });

  it('marks the current year with isCurrent', () => {
    const cal = makeCalendar();
    const current = cal.getYearList().filter(c => c.isCurrent);
    expect(current).toHaveLength(1);
    expect(current[0]?.year).toBe(2026);
  });

  it('marks the selected year with isSelected', () => {
    const cal = makeCalendar({ initialDate: '2024-06-15' });
    const selected = cal.getYearList().filter(c => c.isSelected);
    expect(selected).toHaveLength(1);
    expect(selected[0]?.year).toBe(2024);
  });

  it('updates after nextYearPage', () => {
    const cal = makeCalendar();
    cal.nextYearPage();
    const years = cal.getYearList().map(c => c.year);
    expect(years[0]).toBe(2038 - Math.floor(12 / 2));
  });
});

// ─── getMonthList ─────────────────────────────────────────────────────────────

describe('getMonthList', () => {
  it('returns 12 entries', () => {
    const cal = makeCalendar();
    expect(cal.getMonthList()).toHaveLength(12);
  });

  it('month numbers run from 1 to 12', () => {
    const cal = makeCalendar();
    const months = cal.getMonthList().map(c => c.month);
    expect(months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('marks the current month with isCurrent', () => {
    const cal = makeCalendar(); // today = May 2026
    const current = cal.getMonthList().filter(c => c.isCurrent);
    expect(current).toHaveLength(1);
    expect(current[0]?.month).toBe(5);
  });

  it('marks the selected month+year with isSelected', () => {
    const cal = makeCalendar({ initialDate: '2026-05-08' });
    const selected = cal.getMonthList().filter(c => c.isSelected);
    expect(selected).toHaveLength(1);
    expect(selected[0]?.month).toBe(5);
  });

  it('does not mark isSelected when selected year differs from visible year', () => {
    const cal = makeCalendar({ initialDate: '2025-05-01' }); // selected=2025, visible=2025
    cal.nextYear(); // visible → 2026, selected still 2025
    const selected = cal.getMonthList().filter(c => c.isSelected);
    expect(selected).toHaveLength(0);
  });
});

// ─── Labels ───────────────────────────────────────────────────────────────────

describe('getVisibleMonthLabel', () => {
  it('returns a non-empty string', () => {
    const cal = makeCalendar();
    expect(cal.getVisibleMonthLabel().length).toBeGreaterThan(0);
  });
});

describe('getYearPageLabel', () => {
  it('returns a range string containing the visible year', () => {
    const cal = makeCalendar(); // visible = 2026
    const label = cal.getYearPageLabel();
    expect(label).toContain('2020');
    expect(label).toContain('2031');
  });
});

// ─── Subscribe / notify ───────────────────────────────────────────────────────

describe('subscribe', () => {
  it('calls listener on selectDate', () => {
    const cal = makeCalendar();
    const listener = vi.fn();
    cal.subscribe(listener);
    cal.selectDate('2026-06-01');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('calls listener on clearSelection', () => {
    const cal = makeCalendar({ initialDate: '2026-05-08' });
    const listener = vi.fn();
    cal.subscribe(listener);
    cal.clearSelection();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('calls listener on navigation methods', () => {
    const cal = makeCalendar();
    const listener = vi.fn();
    cal.subscribe(listener);
    cal.nextMonth();
    cal.prevMonth();
    cal.nextYear();
    cal.prevYear();
    cal.nextYearPage();
    cal.prevYearPage();
    expect(listener).toHaveBeenCalledTimes(6);
  });

  it('unsubscribe stops further notifications', () => {
    const cal = makeCalendar();
    const listener = vi.fn();
    const unsub = cal.subscribe(listener);
    cal.nextMonth();
    unsub();
    cal.nextMonth();
    cal.nextMonth();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('supports multiple independent listeners', () => {
    const cal = makeCalendar();
    const a = vi.fn();
    const b = vi.fn();
    cal.subscribe(a);
    cal.subscribe(b);
    cal.nextMonth();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });
});
