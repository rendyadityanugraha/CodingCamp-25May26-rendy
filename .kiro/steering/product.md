# Product: Expense & Budget Visualizer

A client-side personal finance tracker built as a single-page web app. Users can log expense transactions, categorize them, and visualize spending patterns through an interactive pie chart.

## Core Features

- **Transaction management** — add and delete expense entries (name, amount, category)
- **Spending chart** — live-updating pie chart showing spending distribution by category (Food, Transport, Fun)
- **Balance display** — running total shown at the top of the page
- **Spending limit** — user-configurable threshold that highlights over-budget categories
- **Monthly filter** — filter transactions and chart by a selected calendar month
- **Dark/light mode** — theme toggle with persistence
- **Local Storage persistence** — all data (transactions, theme, spending limit) saved in the browser; no backend required

## Constraints

- No server, no build step, no installation — must open directly via `file://` URL
- All data lives in the browser's Local Storage
- Supports up to 1,000 transactions with responsive UI updates within 300ms
