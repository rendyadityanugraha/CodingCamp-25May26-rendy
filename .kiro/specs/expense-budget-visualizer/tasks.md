# Implementation Plan: Expense & Budget Visualizer

## Overview

Build a zero-dependency, client-side SPA that runs from a `file://` URL. The implementation follows the architecture defined in the design document: one `index.html`, one `css/styles.css`, and one `js/app.js`. All logic is vanilla ES2020 with Chart.js loaded via CDN. Tasks are ordered so each step produces a runnable, testable increment.

---

## Tasks

- [x] 1. Create project file structure and HTML skeleton
  - Create `index.html` at project root with semantic HTML5 structure
  - Include `<link>` to `css/styles.css` and `<script src="js/app.js" defer>`
  - Include Chart.js CDN `<script>` tag before `app.js`
  - Add all required DOM elements with their IDs: `#transaction-form`, `#transaction-list`, `#balance-amount`, `#spending-chart`, `#chart-empty-state`, `#month-filter`, `#spending-limit-input`, `#theme-toggle`
  - Add `<span class="error-msg">` elements adjacent to each form field for validation messages
  - Create empty `css/styles.css` and `js/app.js` placeholder files
  - _Requirements: 12.1, 12.2, 12.3_

- [x] 2. Implement CSS theming and base styles
  - [x] 2.1 Define CSS custom properties and base layout
    - Define `:root` CSS custom properties for all color tokens (`--bg-primary`, `--text-primary`, `--bg-card`, `--border-color`, `--accent-color`, etc.)
    - Define `.theme-dark` overrides for all color tokens
    - Write base layout styles: page structure, header, two-column or stacked layout for form and chart
    - Style the `#balance-amount` display at the top of the page
    - _Requirements: 8.1, 8.2, 12.1_

  - [x] 2.2 Style form, transaction list, and controls
    - Style `#transaction-form` fields, labels, submit button, and `.error-msg` spans (hidden by default, visible when non-empty)
    - Style `#transaction-list` as a scrollable container; style individual transaction rows with name, amount, category badge, date, and delete button
    - Style the empty-state message for the transaction list
    - Style `#spending-limit-input`, `#month-filter`, and `#theme-toggle` controls
    - Add `.over-budget` highlight class (e.g., red background/border) for category rows
    - _Requirements: 1.1, 2.1, 2.3, 2.5, 6.3_

  - [x] 2.3 Style chart area and responsive behavior
    - Style the `#spending-chart` canvas container and `#chart-empty-state` placeholder
    - Ensure layout is usable on both desktop and mobile viewport widths (no horizontal scroll)
    - _Requirements: 5.1, 5.5_

- [x] 3. Implement AppState and Local Storage module
  - [x] 3.1 Define AppState and storage functions
    - Declare the global `AppState` object with fields: `transactions`, `spendingLimit`, `theme`, `monthFilter`
    - Implement `saveTransactions(transactions)` → returns `boolean`; wraps `localStorage.setItem` in try/catch
    - Implement `loadTransactions()` → returns `Transaction[] | null`; validates parsed result is an array
    - Implement `saveTheme(theme)` → void; silently ignores failures
    - Implement `loadTheme()` → `'light' | 'dark'`; returns `'light'` on any failure
    - Implement `saveSpendingLimit(limit)` → void; silently ignores failures
    - Implement `loadSpendingLimit()` → `number | null`; returns `null` on failure
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 3.2 Implement `loadFromStorage()` initialization function
    - Call all three `load*` functions and populate `AppState`
    - If `loadTransactions()` returns `null` (corrupt/missing), set `AppState.transactions = []` and set a flag to show the one-time warning (Req 9.6)
    - If no data exists at all, initialize with defaults: empty array, `'light'` theme, `null` spending limit (Req 9.5)
    - _Requirements: 9.4, 9.5, 9.6, 2.4, 2.6_


- [x] 4. Implement validation module
  - [x] 4.1 Implement `validateTransactionForm` and `validateSpendingLimit`
    - Implement `validateTransactionForm(name, amount, category)` returning `{ valid, errors: { name?, amount?, category? } }`
    - Name validation: non-empty string, max 100 characters
    - Amount validation: parseable as a finite number, between 0.01 and 999,999,999.99
    - Category validation: must be one of `'Food'`, `'Transport'`, `'Fun'`
    - Implement `validateSpendingLimit(value)` returning `{ valid, error? }`
    - Spending limit validation: parseable as a finite number, greater than 0, max 999,999,999.99
    - _Requirements: 1.3, 1.4, 6.1, 6.2_


- [x] 5. Implement rendering functions
  - [x] 5.1 Implement `renderBalanceDisplay()`
    - Read `AppState.transactions` and `AppState.monthFilter`
    - Compute `filteredTransactions` using `matchesMonthFilter()`
    - Sum amounts and write formatted value (two decimal places, `$` prefix) to `#balance-amount`
    - Show `$0.00` when no transactions exist
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [x] 5.2 Implement `renderTransactionList()`
    - Read `AppState.transactions` and `AppState.monthFilter`
    - Compute `filteredTransactions`; render in reverse-chronological order
    - Each row: item name, formatted amount, category badge, formatted date, delete button with `data-id` attribute
    - Show empty-state message when `filteredTransactions` is empty
    - Show Local Storage read error message if `loadFromStorage` flagged a corrupt-data error
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [x] 5.3 Implement `renderChart()`
    - Compute `categoryTotals` from `filteredTransactions`
    - If all totals are zero: hide canvas, show `#chart-empty-state`
    - Otherwise: show canvas, hide `#chart-empty-state`, update `pieChart.data.datasets[0].data` and call `pieChart.update()`
    - _Requirements: 5.1, 5.2, 5.3, 5.5_

  - [x] 5.4 Implement `renderSpendingLimitHighlights()`
    - Compute `categoryTotals` from `filteredTransactions`
    - For each category row in the rendered list, add `.over-budget` class if `categoryTotals[cat] > AppState.spendingLimit` and `AppState.spendingLimit` is not null
    - Remove `.over-budget` class from all rows when `AppState.spendingLimit` is null
    - _Requirements: 6.3, 6.4, 6.5_

  - [x] 5.5 Implement `applyTheme(theme)` and `matchesMonthFilter(transaction, filter)`
    - `applyTheme(theme)`: set `document.body.className` to `'theme-light'` or `'theme-dark'`
    - `matchesMonthFilter(transaction, filter)`: return `true` when `filter` is null; otherwise compare transaction's timestamp year/month to `filter.year` / `filter.month`
    - _Requirements: 7.2, 8.1, 8.2, 8.3_


- [~] 6. Checkpoint — wire up initial render
  - Implement `initChart()` to create the single Chart.js `pieChart` instance with labels `['Food', 'Transport', 'Fun']`, colors `['#FF6384', '#36A2EB', '#FFCE56']`, and tooltip callback showing category name + percentage
  - Implement `initApp()`: call `loadFromStorage()`, `applyTheme()`, `renderTransactionList()`, `renderBalanceDisplay()`, `renderChart()`, `renderSpendingLimitHighlights()`, then `attachEventListeners()`
  - Call `initApp()` at the bottom of `app.js` (after all function declarations)
  - Open `index.html` in a browser and verify the page loads without console errors, the chart shows the empty state, and the transaction list shows the empty-state message
  - _Requirements: 2.4, 5.3, 8.3, 9.4, 9.5, 11.1_

- [x] 7. Implement event handlers
  - [x] 7.1 Implement `handleAddTransaction()`
    - Read form field values; call `validateTransactionForm()`
    - On invalid: render error messages into `.error-msg` spans; do not add transaction
    - On valid: clear error messages; build a `Transaction` object with `crypto.randomUUID()` (fallback: `Date.now().toString()`), current ISO timestamp
    - Call `saveTransactions([...AppState.transactions, newTx])`; if it returns `false`, show error and abort
    - On success: push to `AppState.transactions`, reset form, call `renderTransactionList()`, `renderBalanceDisplay()`, `renderChart()`, `renderSpendingLimitHighlights()`
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 9.1_

  - [x] 7.2 Implement `handleDeleteTransaction(id)`
    - Find transaction by `id` in `AppState.transactions`; store a copy for potential rollback
    - Compute updated array without the deleted transaction
    - Call `saveTransactions(updatedArray)`; if it returns `false`, show error and do not mutate `AppState`
    - On success: update `AppState.transactions`, call `renderTransactionList()`, `renderBalanceDisplay()`, `renderChart()`, `renderSpendingLimitHighlights()`
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 9.1_

  - [x] 7.3 Implement `handleMonthFilterChange()`
    - Read `#month-filter` value; parse `YYYY-MM` string into `{ year, month }` or `null` if empty
    - Set `AppState.monthFilter`; call `renderTransactionList()`, `renderBalanceDisplay()`, `renderChart()`, `renderSpendingLimitHighlights()`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [x] 7.4 Implement `handleSpendingLimitChange()`
    - Read `#spending-limit-input` value; call `validateSpendingLimit()`
    - On invalid: render error message; do not update `AppState.spendingLimit`
    - On valid (or empty): clear error; set `AppState.spendingLimit` to parsed number or `null`; call `saveSpendingLimit()`; call `renderSpendingLimitHighlights()`
    - _Requirements: 6.1, 6.2, 6.4, 6.5, 9.3_

  - [x] 7.5 Implement `handleThemeToggle()`
    - Toggle `AppState.theme` between `'light'` and `'dark'`
    - Call `applyTheme(AppState.theme)` and `saveTheme(AppState.theme)`
    - Update the toggle button's visual indicator (icon or label) to reflect the new theme
    - _Requirements: 8.1, 8.2, 9.2_

  - [x] 7.6 Implement `attachEventListeners()`
    - Attach `submit` listener on `#transaction-form` → `handleAddTransaction()`; call `event.preventDefault()`
    - Attach delegated `click` listener on `#transaction-list` → detect clicks on `[data-id]` delete buttons → `handleDeleteTransaction(id)`
    - Attach `change` listener on `#month-filter` → `handleMonthFilterChange()`
    - Attach `input` listener on `#spending-limit-input` → `handleSpendingLimitChange()`
    - Attach `click` listener on `#theme-toggle` → `handleThemeToggle()`
    - _Requirements: 1.2, 3.2, 7.1, 8.1_


- [x] 8. Checkpoint — full feature integration
  - Open `index.html` in Chrome, Firefox, Edge, and Safari
  - Add several transactions across different months and categories; verify Transaction_List, Balance_Display, and Chart all update within 300 ms
  - Delete a transaction; verify all three UI areas update and Local Storage reflects the change
  - Set a spending limit; verify over-budget categories are highlighted and highlights clear when limit is removed
  - Select a month filter; verify only matching transactions appear and chart reflects filtered data
  - Toggle theme; verify all UI elements re-theme instantly and preference persists on reload
  - Reload the page; verify all data (transactions, theme, spending limit) is restored from Local Storage
  - Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 10.1, 10.3, 11.1, 11.2, 11.3, 11.4_

- [x] 9. Polish, accessibility, and code quality
  - [x] 9.1 Add accessibility attributes and keyboard support
    - Add `aria-label` or `<label>` associations for all form controls and the theme toggle button
    - Ensure delete buttons have descriptive `aria-label` values (e.g., "Delete Lunch")
    - Ensure the theme toggle button's `aria-pressed` attribute reflects the current state
    - Verify all interactive elements are reachable and operable via keyboard (Tab + Enter/Space)
    - _Requirements: 10.1, 10.2_

  - [x] 9.2 Add loading indicator and finalize error messaging
    - If initial render takes longer than expected (e.g., CDN load delay), show a loading indicator in the chart area until Chart.js is ready (Req 11.5)
    - Ensure the one-time corrupt-data warning (Req 9.6) is displayed as a dismissible banner
    - Ensure Local Storage write-failure error messages (Req 9.1, 3.5) are displayed inline and auto-dismiss or are dismissible
    - _Requirements: 9.6, 11.5, 3.5_

  - [x] 9.3 Code style and inline comments review
    - Verify consistent 2- or 4-space indentation throughout `index.html`, `css/styles.css`, and `js/app.js`
    - Add inline comments to non-obvious logic: month filter parsing, `crypto.randomUUID` fallback, write-first persistence pattern, chart update vs. recreate decision
    - Verify all variable and function names are meaningful and match the design document's naming conventions
    - _Requirements: 12.4_

- [~] 10. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Since there is no build tool, "unit tests" can be implemented as a standalone `tests/test.js` file that exercises pure functions (storage, validation, rendering helpers) using a minimal in-browser test harness or by running with Node.js for pure-function tests
- Each task references specific requirements for traceability
- The write-first persistence pattern (Req 9.1) is critical: always call `saveTransactions` before mutating `AppState`, and revert on failure
- The Chart.js instance (`pieChart`) must be created once in `initChart()` and updated via `pieChart.update()` — never destroyed and recreated
- All UI updates (add, delete, filter, theme) must complete within 300 ms for up to 1,000 transactions (Req 11.2)

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1", "3.1"] },
    { "id": 1, "tasks": ["2.2", "2.3", "3.2", "4.1"] },
    { "id": 2, "tasks": ["3.3", "4.2", "5.1", "5.2", "5.3", "5.4", "5.5"] },
    { "id": 3, "tasks": ["5.6", "7.1", "7.2", "7.3", "7.4", "7.5", "7.6"] },
    { "id": 4, "tasks": ["7.7", "9.1", "9.2", "9.3"] }
  ]
}
```
