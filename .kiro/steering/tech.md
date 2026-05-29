# Tech Stack

## Languages & Standards

- **HTML5** — single `index.html` entry point
- **CSS3** — no preprocessors, no frameworks
- **JavaScript** — vanilla ES2020 (ES11) or earlier; no TypeScript, no transpilation

## Libraries

- **Chart.js** — loaded via CDN for pie chart rendering; no npm, no bundler

## Constraints

- No build tools, no package managers, no compilation step
- No vendor-prefixed CSS properties
- No non-standard or experimental browser APIs
- Must run directly from a `file://` URL without a local server

## Browser Targets

Latest stable release of: Chrome, Firefox, Edge, Safari

## Common Commands

There are no build, test, or compile commands. Open `index.html` directly in a browser:

```
# Windows
start index.html

# macOS
open index.html
```

To verify behavior across browsers, open the file manually in each target browser.
