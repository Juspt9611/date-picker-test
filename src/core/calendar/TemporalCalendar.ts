import { Temporal } from '@js-temporal/polyfill';
import type { Calendar, ISODate, YearCell, MonthCell, DayCell } from './Calendar';

export interface TemporalCalendarOptions {
  initialDate?: ISODate | null;
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6; 
  locale?: string;
  now?: () => Temporal.PlainDate; // injectable clock for deterministic tests
  yearPageSize?: number;
}

export class TemporalCalendar implements Calendar {
  private selectedDate: Temporal.PlainDate | null;
  private visible: Temporal.PlainYearMonth;
  private readonly weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  private readonly locale: string;
  private readonly now: () => Temporal.PlainDate;
  private readonly yearPageSize: number;
  private readonly listeners = new Set<() => void>();

  constructor(options: TemporalCalendarOptions = {}) {
    this.weekStartsOn = options.weekStartsOn ?? 1;
    this.locale = options.locale ?? Intl.DateTimeFormat().resolvedOptions().locale;
    this.now = options.now ?? (() => Temporal.Now.plainDateISO());
    this.yearPageSize = options.yearPageSize ?? 12;

    if (options.initialDate != null) {
      this.selectedDate = Temporal.PlainDate.from(options.initialDate);
      this.visible = Temporal.PlainYearMonth.from({
        year: this.selectedDate.year,
        month: this.selectedDate.month,
      });
    } else {
      this.selectedDate = null;
      const today = this.now();
      this.visible = Temporal.PlainYearMonth.from({ year: today.year, month: today.month });
    }
  }

  // ─── Selection ────────────────────────────────────────────────────────────

  getSelectedDate(): ISODate | null {
    return this.selectedDate?.toString() ?? null;
  }

  selectDate(iso: ISODate): void {
    this.selectedDate = Temporal.PlainDate.from(iso);
    this.visible = Temporal.PlainYearMonth.from({
      year: this.selectedDate.year,
      month: this.selectedDate.month,
    });
    this.notify();
  }

  clearSelection(): void {
    this.selectedDate = null;
    this.notify();
  }

  // ─── Visible anchor ───────────────────────────────────────────────────────

  getVisibleYear(): number {
    return this.visible.year;
  }

  getVisibleMonth(): number {
    return this.visible.month;
  }

  setVisible(year: number, month: number): void {
    this.visible = Temporal.PlainYearMonth.from({ year, month });
    this.notify();
  }

  // ─── Navigation ───────────────────────────────────────────────────────────

  nextMonth(): void {
    this.visible = this.visible.add({ months: 1 });
    this.notify();
  }

  prevMonth(): void {
    this.visible = this.visible.subtract({ months: 1 });
    this.notify();
  }

  nextYear(): void {
    this.visible = this.visible.add({ years: 1 });
    this.notify();
  }

  prevYear(): void {
    this.visible = this.visible.subtract({ years: 1 });
    this.notify();
  }

  nextYearPage(): void {
    this.visible = this.visible.add({ years: this.yearPageSize });
    this.notify();
  }

  prevYearPage(): void {
    this.visible = this.visible.subtract({ years: this.yearPageSize });
    this.notify();
  }

  // ─── Data ─────────────────────────────────────────────────────────────────

  getYearList(): YearCell[] {
    const today = this.now();
    const selectedYear = this.selectedDate?.year ?? null;
    const startYear = this.visible.year - Math.floor(this.yearPageSize / 2);

    return Array.from({ length: this.yearPageSize }, (_, i) => {
      const year = startYear + i;
      return {
        year,
        isSelected: year === selectedYear,
        isCurrent: year === today.year,
      };
    });
  }

  getMonthList(): MonthCell[] {
    const today = this.now();
    const selectedYear = this.selectedDate?.year ?? null;
    const selectedMonth = this.selectedDate?.month ?? null;

    return Array.from({ length: 12 }, (_, i) => {
      const month = i + 1;
      const label = new Intl.DateTimeFormat(this.locale, { month: 'short' }).format(
        new Date(this.visible.year, month - 1, 1),
      );
      return {
        month,
        label,
        isSelected: month === selectedMonth && this.visible.year === selectedYear,
        isCurrent: month === today.month && this.visible.year === today.year,
      };
    });
  }

  getDayGrid(): DayCell[][] {
    const today = this.now();
    const todayISO = today.toString();
    const selectedISO = this.selectedDate?.toString() ?? null;

    const firstDay = Temporal.PlainDate.from({
      year: this.visible.year,
      month: this.visible.month,
      day: 1,
    });

    const weekStartISO = this.weekStartsOn === 0 ? 7 : this.weekStartsOn;
    let leadingDays = firstDay.dayOfWeek - weekStartISO;
    if (leadingDays < 0) leadingDays += 7;

    const cells: DayCell[] = [];

    for (let i = leadingDays; i > 0; i--) {
      const date = firstDay.subtract({ days: i });
      const iso = date.toString();
      cells.push({ iso, day: date.day, inCurrentMonth: false, isCurrent: iso === todayISO, isSelected: iso === selectedISO });
    }

    for (let d = 1; d <= firstDay.daysInMonth; d++) {
      const date = firstDay.with({ day: d });
      const iso = date.toString();
      cells.push({ iso, day: d, inCurrentMonth: true, isCurrent: iso === todayISO, isSelected: iso === selectedISO });
    }

    const lastDay = firstDay.with({ day: firstDay.daysInMonth });
    for (let i = 1; cells.length < 42; i++) {
      const date = lastDay.add({ days: i });
      const iso = date.toString();
      cells.push({ iso, day: date.day, inCurrentMonth: false, isCurrent: iso === todayISO, isSelected: iso === selectedISO });
    }

    return Array.from({ length: 6 }, (_, row) => cells.slice(row * 7, (row + 1) * 7));
  }

  // ─── Labels ───────────────────────────────────────────────────────────────

  getWeekdayLabels(): string[] {
    // Jan 4, 2026 is a Sunday — use it as a fixed reference for day-of-week math
    const sundayRef = new Date(2026, 0, 4);
    const fmt = new Intl.DateTimeFormat(this.locale, { weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) => {
      const dayIndex = (this.weekStartsOn + i) % 7; // 0=Sun offset from reference
      const date = new Date(sundayRef);
      date.setDate(sundayRef.getDate() + dayIndex);
      return fmt.format(date);
    });
  }

  getVisibleMonthLabel(): string {
    return new Intl.DateTimeFormat(this.locale, { month: 'long', year: 'numeric' }).format(
      new Date(this.visible.year, this.visible.month - 1, 1),
    );
  }

  getYearPageLabel(): string {
    const startYear = this.visible.year - Math.floor(this.yearPageSize / 2);
    const endYear = startYear + this.yearPageSize - 1;
    return `${startYear} – ${endYear}`;
  }

  // ─── Reactivity ───────────────────────────────────────────────────────────

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach(l => l());
  }
}
