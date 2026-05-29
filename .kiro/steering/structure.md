# Project Structure

## Directory Layout

```
project-root/
├── index.html          # Single entry point; all HTML structure lives here
├── css/
│   └── styles.css      # Single stylesheet for all UI styling
└── js/
    └── app.js          # Single JavaScript file for all app logic
```

## Rules

- Exactly **one** CSS file in `css/`, exactly **one** JS file in `js/`
- No additional HTML files — dynamic content is rendered via JavaScript
- `index.html`, `css/`, and `js/` must all be siblings at the project root

## Code Style

- Indentation: **2 or 4 spaces** consistently throughout (no tabs)
- Variable and function names: **meaningful and descriptive**
- Non-obvious logic: **inline comments** explaining intent
- All JS uses ES2020 or earlier syntax (no optional chaining `?.` beyond ES2020, no top-level await)

## Architecture Patterns

- **No modules/imports** — all JS runs in a single script loaded by `index.html`
- **Local Storage** is the sole persistence layer; keys should be namespaced to avoid collisions (e.g., `ebv_transactions`, `ebv_theme`, `ebv_spending_limit`)
- UI updates are **event-driven**: DOM mutations happen in response to user actions or app load, never on a timer
- State is derived from Local Storage on load; in-memory state mirrors it during the session
- Chart.js instance should be created once and updated via `.update()` rather than destroyed and recreated on each data change
