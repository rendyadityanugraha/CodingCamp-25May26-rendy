# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a zero-dependency, client-side single-page application (SPA) that runs directly from a `file://` URL. It lets users log expense transactions, categorize them, and understand their spending through a live-updating pie chart. All state is persisted in the browser's Local Storage — there is no backend, no build step, and no installation.

The design is intentionally minimal: one HTML file, one CSS file, one JavaScript file. All application logic lives in `js/app.js` as a single script. The architecture is event-driven — the DOM is mutated only in response to user actions or the initial page load, never on a timer.

### Key Design Goals

- **Simplicity**: No modules, no bundler, no transpilation. The file opens in any modern browser as-is.
- **Correctness**: State is always derived from or mirrored to Local Storage. The in-memory state is the single source of truth during a session; Local Storage is the durable store.
- **Performance**: All UI updates (add, delete, filter, theme) complete within 300 ms for up to 1,000 transactions.
- **Resilience**: Local Storage failures are caught and surfaced to the user without corrupting the in-memory state.

---

## Architecture

### High-Level Structure

```
index.html          ← HTML skeleton + CDN script tags
css/styles.css      ← All visual styling, CSS custom properties for theming
js/app.js           ← All application logic (state, DOM, events, storage, chart)
```

### Execution Flow

```
Browser opens index.html
  └─ <script> loads Chart.js from CDN
  └─ <script src="js/app.js"> executes
        ├─ initApp()
        │     ├─ loadFromStorage()   → populate in-memory state
        │     ├─ applyTheme()        → set CSS class before first paint
        │     ├─ renderTransactionList()
        │     ├─ renderBalanceDisplay()
        │     ├─ renderChart()
        │     └─ renderSpendingLimitHighlights()
        └─ attachEventListeners()    → wire up all user interactions
```

### State Management Pattern

All mutable state lives in a single plain object (`AppState`). Every user action follows the same cycle:

```
User Action
  → Validate input
  → Update AppState (in-memory)
  → Persist to Local Storage (write-first; revert on failure)
  → Re-render affected UI components
```

This write-first approach (Requirement 9.1) ensures the UI never shows data that isn't durably stored.

### Component Interaction Diagram

```
┌─────────────────────────────────────────────────────────┐
│                        index.html                        │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │  Input_Form  │  │Balance_Display│  │  Theme Toggle │  │
│  └──────┬───────┘  └──────┬───────┘  └───────┬───────┘  │
│         │                 │                   │          │
│  ┌──────▼─────────────────▼───────────────────▼───────┐  │
│  │                    app.js (AppState)                │  │
│  │  transactions[]  spendingLimit  theme  monthFilter  │  │
│  └──────┬──────────────────────────────────────────────┘  │
│         │                                                 │
│  ┌──────▼──────────┐  ┌──────────────┐  ┌─────────────┐  │
│  │ Transaction_List│  │  Chart (PieChart) │  │Local Storage│  │
│  └─────────────────┘  └──────────────┘  └─────────────┘  │
└─────────────────────────────────────────────────────────┘
```

---

## Components and Interfaces

### 1. AppState (in-memory state object)

The central state object. All rendering functions read from this object; no component reads directly from the DOM or Local Storage during a render pass.

```javascript
// Global singleton — no modules, so this is a plain var at script scope
var AppState = {
  transactions: [],    // Array<Transaction>
  spendingLimit: null, // number | null
  theme: 'light',      // 'light' | 'dark'
  monthFilter: null    // { year: number, month: number } | null (month is 1-based)
};
```

### 2. Transaction Object

```javascript
// Transaction shape
{
  id: string,        // crypto.randomUUID() or Date.now().toString() fallback
  name: string,      // 1–100 characters
  amount: number,    // 0.01 – 999,999,999.99
  category: string,  // 'Food' | 'Transport' | 'Fun'
  timestamp: string  // ISO 8601 string (new Date().toISOString())
}
```

### 3. Storage Module (functions in app.js)

All Local Storage access is funneled through a small set of functions that handle serialization, deserialization, and error catching.

| Function | Signature | Description |
|---|---|---|
| `saveTransactions` | `(transactions) → boolean` | Serializes and writes `ebv_transactions`. Returns `false` on failure. |
| `loadTransactions` | `() → Transaction[] \| null` | Reads and parses `ebv_transactions`. Returns `null` on error/corrupt data. |
| `saveTheme` | `(theme) → void` | Writes `ebv_theme`. Silently ignores failures (Req 9.2). |
| `loadTheme` | `() → 'light' \| 'dark'` | Reads `ebv_theme`. Returns `'light'` on any failure (Req 8.4, 8.5). |
| `saveSpendingLimit` | `(limit) → void` | Writes `ebv_spending_limit`. Silently ignores failures (Req 9.3). |
| `loadSpendingLimit` | `() → number \| null` | Reads `ebv_spending_limit`. Returns `null` on failure. |

### 4. Rendering Functions

Each rendering function is pure with respect to the DOM — it reads from `AppState` and writes to the DOM. They are idempotent: calling them multiple times produces the same result.

| Function | Reads from AppState | Updates DOM element |
|---|---|---|
| `renderTransactionList()` | `transactions`, `monthFilter` | `#transaction-list` |
| `renderBalanceDisplay()` | `transactions`, `monthFilter` | `#balance-amount` |
| `renderChart()` | `transactions`, `monthFilter` | Chart.js canvas |
| `renderSpendingLimitHighlights()` | `transactions`, `spendingLimit`, `monthFilter` | Category rows / chart segments |
| `applyTheme(theme)` | `theme` (param) | `<body>` class attribute |

### 5. Chart Component

Chart.js is loaded via CDN. A single `Chart` instance is created on `initApp()` and stored in a module-level variable `pieChart`. All subsequent data changes call `pieChart.data.datasets[0].data = [...]` followed by `pieChart.update()` — the instance is never destroyed and recreated (per architecture constraint).

```javascript
var pieChart = null; // initialized once in initApp()

function initChart() {
  var ctx = document.getElementById('spending-chart').getContext('2d');
  pieChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: ['Food', 'Transport', 'Fun'],
      datasets: [{
        data: [0, 0, 0],
        backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56']
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: function(context) {
              // Show category name + percentage
            }
          }
        }
      }
    }
  });
}
```

When all category totals are zero, `renderChart()` hides the canvas and shows a `#chart-empty-state` element instead.

### 6. Event Listeners

All event listeners are attached once in `attachEventListeners()` called from `initApp()`.

| Event | Element | Handler |
|---|---|---|
| `submit` | `#transaction-form` | `handleAddTransaction()` |
| `click` (delegated) | `#transaction-list` | `handleDeleteTransaction(id)` |
| `change` | `#month-filter` | `handleMonthFilterChange()` |
| `input` | `#spending-limit-input` | `handleSpendingLimitChange()` |
| `click` | `#theme-toggle` | `handleThemeToggle()` |

Event delegation is used for delete buttons — a single listener on `#transaction-list` reads the `data-id` attribute of the clicked delete button, avoiding the need to attach/detach listeners as the list re-renders.

### 7. Validation Module

Input validation is handled by dedicated functions that return structured results:

```javascript
// Returns { valid: boolean, errors: { name?: string, amount?: string, category?: string } }
function validateTransactionForm(name, amount, category) { ... }

// Returns { valid: boolean, error?: string }
function validateSpendingLimit(value) { ... }
```

Validation errors are rendered into dedicated `<span class="error-msg">` elements adjacent to each field.

---

## Data Models

### Local Storage Keys

| Key | Type | Description |
|---|---|---|
| `ebv_transactions` | JSON string → `Transaction[]` | All persisted transactions |
| `ebv_theme` | `'light'` \| `'dark'` | Last saved theme preference |
| `ebv_spending_limit` | JSON string → `number` | Last saved spending limit |

### Transaction Array

Transactions are stored as a JSON-serialized array. The array is always sorted in insertion order (newest appended last); the UI renders them in reverse order. This avoids re-sorting on every render.

```json
[
  {
    "id": "1717000000000",
    "name": "Lunch",
    "amount": 12.50,
    "category": "Food",
    "timestamp": "2024-05-29T12:00:00.000Z"
  }
]
```

### Derived State (computed at render time, not stored)

| Derived Value | Computation |
|---|---|
| `filteredTransactions` | `transactions.filter(t => matchesMonthFilter(t, monthFilter))` |
| `categoryTotals` | `{ Food: number, Transport: number, Fun: number }` — sum of amounts per category from `filteredTransactions` |
| `balance` | `filteredTransactions.reduce((sum, t) => sum + t.amount, 0)` |
| `overBudgetCategories` | `Object.keys(categoryTotals).filter(cat => categoryTotals[cat] > spendingLimit)` |

These are recomputed on every render call. With up to 1,000 transactions, a single pass is O(n) and well within the 300 ms budget.

### Month Filter Shape

```javascript
// null = no filter (show all)
// { year: 2024, month: 5 } = May 2024 (month is 1-based)
var monthFilter = null;
```

The `<input type="month">` element returns a string in `YYYY-MM` format, which is parsed into this shape.

### Theme Representation

The theme is applied by toggling a CSS class on `<body>`:

```html
<body class="theme-light">  <!-- or class="theme-dark" -->
```

All color values are defined as CSS custom properties on `:root` and overridden under `.theme-dark`, so a single class swap on `<body>` re-themes the entire UI instantly.

```css
:root {
  --bg-primary: #ffffff;
  --text-primary: #1a1a1a;
  /* ... */
}

.theme-dark {
  --bg-primary: #1a1a1a;
  --text-primary: #f0f0f0;
  /* ... */
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

