# Headless Date Picker

A fully functional date picker built as a technical challenge. The calendar logic lives in a pure TypeScript engine with zero framework dependencies; Vue 3 is used exclusively as a UI layer.

## How to run

```sh
pnpm install
pnpm dev        # http://localhost:5173
pnpm test:unit  # 36 engine unit tests
pnpm type-check # vue-tsc full type check
pnpm build      # production build
```

## Architecture

The project is divided into three layers with a strict one-directional dependency rule: the UI knows about composables, composables know about the engine contract, and the engine implementation knows nothing about Vue or the DOM.

```
┌─────────────────────────────────┐
│  src/components/  (Vue UI)      │  ← no Temporal imports
└──────────────┬──────────────────┘
               │ uses
┌──────────────▼──────────────────┐
│  src/composables/               │  ← only place that joins engine + Vue
│    useCalendar.ts               │
│    usePopover.ts                │
└──────────────┬──────────────────┘
               │ uses (via interface)
┌──────────────▼──────────────────┐
│  Calendar  (interface/contract) │  ← src/core/calendar/Calendar.ts
│  └─ TemporalCalendar  (impl)    │  ← swappable
└─────────────────────────────────┘
```

### The `Calendar` interface — the engine contract (`src/core/calendar/Calendar.ts`)

`Calendar` is a TypeScript interface that defines everything the engine must know how to do. No Vue, no DOM, no rendering concerns. Any class that implements it becomes a valid calendar engine.

| Group | Methods |
|---|---|
| Selection | `getSelectedDate`, `selectDate`, `clearSelection` |
| Visible anchor | `getVisibleYear`, `getVisibleMonth`, `setVisible` |
| Navigation | `nextMonth`, `prevMonth`, `nextYear`, `prevYear`, `nextYearPage`, `prevYearPage` |
| Data | `getDayGrid`, `getMonthList`, `getYearList` |
| Labels | `getWeekdayLabels`, `getVisibleMonthLabel`, `getYearPageLabel` |
| Reactivity | `subscribe(listener) → unsubscribe` |

The interface also defines the cell shapes (`DayCell`, `MonthCell`, `YearCell`) and the `ISODate` alias (`string` in `YYYY-MM-DD` format) used as the public boundary type.

### `TemporalCalendar` — the current implementation (`src/core/calendar/TemporalCalendar.ts`)

`TemporalCalendar` is a plain TypeScript class that implements `Calendar` using the `Temporal` API. It has no Vue imports and no DOM dependency — it can be instantiated in Node, a browser, a test runner, or any future UI framework without modification.

**Swappability:** because the UI only depends on the `Calendar` interface, switching the date engine is a one-file change.

**Constructor options (`TemporalCalendarOptions`):**

| Option | Type | Default | Purpose |
|---|---|---|---|
| `initialDate` | `ISODate \| null` | `null` | Pre-selected date on mount |
| `weekStartsOn` | `0–6` (Sun–Sat) | `1` (Mon) | First column of the day grid |
| `locale` | `string` | system locale | Language for month/weekday labels |
| `now` | `() => Temporal.PlainDate` | `Temporal.Now.plainDateISO()` | Injectable clock — used in tests for determinism |
| `yearPageSize` | `number` | `12` | How many years appear in the year picker page |

**Internal state — two dates with distinct responsibilities:**

| Field | Type | Purpose |
|---|---|---|
| `selectedDate` | `Temporal.PlainDate \| null` | The user's final pick. The value `v-model` binds to. |
| `visible` | `Temporal.PlainYearMonth` | Navigation anchor. Determines which month/year grid is displayed. Moving through months/years mutates `visible`; only an explicit selection mutates `selectedDate`. |

`selectDate()` updates both: it sets `selectedDate` and moves `visible` to that date's year/month so the grid stays in sync.

**Observer pattern for reactivity:**

```ts
const unsub = engine.subscribe(() => {
  // re-read any getter here
});
// later:
unsub();
```

Every mutation method (`selectDate`, `nextMonth`, `prevYearPage`, etc.) calls `notify()` internally, which fires all registered listeners. This keeps the engine agnostic about how consumers react — Vue, React, a CLI tool, or a unit test can all subscribe without the engine knowing.

### The Vue bridge (`src/composables/`)

**`useCalendar.ts`** is the only place that imports from both the engine and Vue. It creates one engine instance, subscribes a `ref` counter (`tick`) to its notifications, and exposes each getter as a `computed` that depends on `tick`:

```ts
const dayGrid = computed(() => {
    tick.value;
    return engine.getDayGrid();
  });
```

When `notify()` fires, `tick` increments, all computed values invalidate, and Vue schedules a re-render. The engine never knows Vue exists.

**`usePopover.ts`** manages DOM-level focus and click-outside detection. It provides `isOpen`, `rootRef`, `inputRef`, `open`, `close`, and an `onFocusOut` handler that defers via `requestAnimationFrame` to tolerate focus blips caused by view transitions.

### The UI (`src/components/`)

`DatePicker.vue` owns purely presentational state:
- `isOpen` — whether the popover is visible
- `viewMode` — which of the three calendar levels is shown (`'day' | 'month' | 'year'`)

The three sub-views are stateless — they receive data as props and emit user interactions as events. No engine imports, no composables.

| Component | Role |
|---|---|
| `DayGridView.vue` | 6×7 day grid with weekday header row and roving tabindex |
| `GridListView.vue` | Reusable 4-column grid used for **both** month and year picking |

**Drill-down cascade (all UI, engine-unaware):**

```
Header click → day → month → year

pickYear(y)   → engine.setVisible(y, month) + viewMode = 'month'
pickMonth(m)  → engine.setVisible(year, m)  + viewMode = 'day'
select(iso)   → engine.selectDate(iso)      + emit update:modelValue + close
```

## Temporal API

`Temporal` is not a third-party date library — it is a new JavaScript standard (TC39, currently Stage 3) designed to replace the legacy `Date` object. The engine uses [`@js-temporal/polyfill`](https://github.com/js-temporal/temporal-polyfill), the official TC39 reference implementation, because V8, Node, and Safari do not yet expose the `Temporal` global natively.

**Where Temporal pays off in this project:**

- `PlainYearMonth.add({ months: 1 })` handles December → January rollover automatically. No manual modulo math.
- `PlainDate.dayOfWeek` returns ISO 8601 weekday (1 = Monday, 7 = Sunday), making the leading-days calculation for the grid straightforward.
- `PlainDate.daysInMonth` gives the correct day count for any month including leap years without any special-casing.
- `PlainYearMonth` (year + month, no day) is the exact right type for `visible` — it avoids the month-boundary overflow that would occur storing a `PlainDate` with day 31 and advancing to a shorter month.

**`TemporalCalendar` isolates this dependency behind the `Calendar` interface** — no Vue component or composable imports `@js-temporal/polyfill` directly. Replacing Temporal with another library only requires writing a new `Calendar` implementation.

## Theming

All colors, sizes, and radii are CSS custom properties defined on the `.dp` root element, with fallbacks to the semantic variables from `base.css`:

```css
.dp {
  --dp-selected-bg: var(--vt-c-indigo, #3451b2);
  --dp-cell-size: 2.25rem;
  --dp-radius: 0.375rem;
  /* ... */
}
```

To retheme the component, override any `--dp-*` variable on a parent selector. Dark mode works automatically because the base-layer variables flip on `prefers-color-scheme: dark`.

## Keyboard support

| Key | Behavior |
|---|---|
| `Enter` / `Space` on input | Open picker |
| `Esc` | Close picker, return focus to input |
| `Click` on cell | Select day / month / year |
| `Tab` | Natural focus order within the open popover |
| Header `‹` / `›` buttons | Navigate prev/next in the active view |
| Header label click | Escalate view: day → month → year |

## What's intentionally out of scope

- Range selection
- Min / max date constraints
- Time picking
- Full keyboard arrow-key navigation within the grid (arrow keys move through months via the header buttons; cell-level roving focus is a post-MVP addition)
- Right-to-left locale support
