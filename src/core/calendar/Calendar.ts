export type ISODate = string; // 'YYYY-MM-DD'

export interface YearCell {
  year: number;
  isSelected: boolean;
  isCurrent: boolean;
}

export interface MonthCell {
  month: number;
  label: string;
  isSelected: boolean;
  isCurrent: boolean;
}

export interface DayCell {
  iso: ISODate;
  day: number;
  inCurrentMonth: boolean;
  isCurrent: boolean;
  isSelected: boolean;
}

export interface Calendar {
  // selection
  getSelectedDate(): ISODate | null;
  selectDate(iso: ISODate): void;
  clearSelection(): void;

  // visible anchor (year/month currently in focus)
  getVisibleYear(): number;
  getVisibleMonth(): number;
  setVisible(year: number, month: number): void;

  // navigation — all mutate the visible anchor
  nextMonth(): void;
  prevMonth(): void;
  nextYear(): void;
  prevYear(): void;
  nextYearPage(): void;
  prevYearPage(): void;

  // data
  getYearList(): YearCell[];
  getMonthList(): MonthCell[];
  getDayGrid(): DayCell[][];

  // locale-formatted labels
  getWeekdayLabels(): string[];
  getVisibleMonthLabel(): string;
  getYearPageLabel(): string;

  // reactivity
  subscribe(listener: () => void): () => void;
}
