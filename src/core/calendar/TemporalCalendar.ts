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
  private static readonly WEEKS_IN_GRID = 6;
  private static readonly DAYS_IN_WEEK = 7;
  private static readonly CELLS_IN_GRID =
    TemporalCalendar.WEEKS_IN_GRID * TemporalCalendar.DAYS_IN_WEEK;

  private selectedDate: Temporal.PlainDate | null;
  private visible: Temporal.PlainYearMonth;
  private readonly weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  private readonly locale: string;
  private readonly now: () => Temporal.PlainDate;
  private readonly yearPageSize: number;
  private readonly listeners = new Set<() => void>();

  private static toYearMonth(date: Temporal.PlainDate): Temporal.PlainYearMonth {
    return Temporal.PlainYearMonth.from({ year: date.year, month: date.month });
  }

  constructor(options: TemporalCalendarOptions = {}) {
    this.weekStartsOn = options.weekStartsOn ?? 1;
    this.locale = options.locale ?? Intl.DateTimeFormat().resolvedOptions().locale;
    this.now = options.now ?? (() => Temporal.Now.plainDateISO());
    this.yearPageSize = options.yearPageSize ?? 12;

    this.selectedDate =
      options.initialDate != null ? Temporal.PlainDate.from(options.initialDate) : null;
    this.visible = TemporalCalendar.toYearMonth(this.selectedDate ?? this.now());
  }

  // ─── Selection ────────────────────────────────────────────────────────────

  getSelectedDate(): ISODate | null {
    return this.selectedDate?.toString() ?? null;
  }

  selectDate(iso: ISODate): void {
    this.selectedDate = Temporal.PlainDate.from(iso);
    this.visible = TemporalCalendar.toYearMonth(this.selectedDate);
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

  private getYearPageRange(): { start: number; end: number } {
    const start = this.visible.year - Math.floor(this.yearPageSize / 2);
    return { start, end: start + this.yearPageSize - 1 };
  }

  getYearList(): YearCell[] {
    const today = this.now();
    const selectedYear = this.selectedDate?.year ?? null;
    const { start } = this.getYearPageRange();

    return Array.from({ length: this.yearPageSize }, (_, i) => {
      const year = start + i;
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
    const fmt = new Intl.DateTimeFormat(this.locale, { month: 'short' });

    return Array.from({ length: 12 }, (_, i) => {
      const month = i + 1;
      return {
        month,
        label: fmt.format(new Date(this.visible.year, i, 1)),
        isSelected: month === selectedMonth && this.visible.year === selectedYear,
        isCurrent: month === today.month && this.visible.year === today.year,
      };
    });
  }

  getDayGrid(): DayCell[][] {
    const todayISO = this.now().toString();
    const selectedISO = this.selectedDate?.toString() ?? null;

    const firstDay = Temporal.PlainDate.from({
      year: this.visible.year,
      month: this.visible.month,
      day: 1,
    });

    // Temporal: dayOfWeek is 1..7 (Mon..Sun). weekStartsOn is 0..6 (Sun..Sat).
    // Map Sunday (0) to ISO 7 so the subtraction lives in the same numeric space.
    const weekStartISO = this.weekStartsOn === 0 ? 7 : this.weekStartsOn;
    const leadingDays = (firstDay.dayOfWeek - weekStartISO + 7) % 7;

    const gridStart = firstDay.subtract({ days: leadingDays });
    const visibleMonth = this.visible.month;

    const cells: DayCell[] = Array.from(
      { length: TemporalCalendar.CELLS_IN_GRID },
      (_, i) => {
        const date = gridStart.add({ days: i });
        const iso = date.toString();
        return {
          iso,
          day: date.day,
          inCurrentMonth: date.month === visibleMonth,
          isCurrent: iso === todayISO,
          isSelected: iso === selectedISO,
        };
      },
    );

    return Array.from(
      { length: TemporalCalendar.WEEKS_IN_GRID },
      (_, row) =>
        cells.slice(
          row * TemporalCalendar.DAYS_IN_WEEK,
          (row + 1) * TemporalCalendar.DAYS_IN_WEEK,
        ),
    );
  }

  // ─── Labels ───────────────────────────────────────────────────────────────

  getWeekdayLabels(): string[] {
    // Any known Monday works as the anchor; 2024-01-01 is a Monday (dayOfWeek=1).
    const monday = Temporal.PlainDate.from('2024-01-01');
    const fmt = new Intl.DateTimeFormat(this.locale, { weekday: 'short' });

    // weekStartsOn uses 0=Sun..6=Sat; convert to a Mon-based offset (Mon=0..Sun=6).
    const offsetFromMonday = (this.weekStartsOn + 6) % 7;

    return Array.from({ length: 7 }, (_, i) => {
      const date = monday.add({ days: offsetFromMonday + i });
      // Intl.DateTimeFormat only accepts a JS Date; convert at the boundary.
      return fmt.format(new Date(date.toString()));
    });
  }

  getVisibleMonthLabel(): string {
    return new Intl.DateTimeFormat(this.locale, { month: 'long', year: 'numeric' }).format(
      new Date(this.visible.year, this.visible.month - 1, 1),
    );
  }

  getYearPageLabel(): string {
    const { start, end } = this.getYearPageRange();
    return `${start} – ${end}`;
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
