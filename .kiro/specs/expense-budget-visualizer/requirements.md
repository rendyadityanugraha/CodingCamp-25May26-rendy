# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application built with HTML, CSS, and vanilla JavaScript. It allows users to track personal expenses by entering transactions, categorizing them, and visualizing spending patterns through an interactive pie chart. All data is persisted in the browser's Local Storage — no backend or server is required. The app supports a clean, minimal UI with dark/light mode, a monthly summary view, a configurable spending limit highlight, and a live-updating total balance.

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Transaction**: A single expense entry consisting of an item name, amount, category, and recorded timestamp.
- **Category**: One of three predefined spending groups: Food, Transport, or Fun.
- **Transaction_List**: The scrollable UI component that displays all recorded transactions.
- **Input_Form**: The UI form used to enter a new transaction.
- **Balance_Display**: The UI element at the top of the page showing the current total balance.
- **Chart**: The pie chart component that visualizes spending distribution by category.
- **Spending_Limit**: A user-configurable monetary threshold above which per-category spending is highlighted.
- **Monthly_Summary**: A filtered view of transactions belonging to the currently selected calendar month.
- **Local_Storage**: The browser's built-in client-side key-value storage API.
- **Theme**: The visual color scheme of the App, either light or dark.

---

## Requirements

### Requirement 1: Transaction Entry

**User Story:** As a user, I want to enter expense transactions through a form, so that I can record my spending.

#### Acceptance Criteria

1. THE Input_Form SHALL contain a text field for item name (max 100 characters), a numeric field for amount (accepting values between 0.01 and 999,999,999.99), and a dropdown selector for Category with exactly three options: Food, Transport, and Fun.
2. WHEN the user submits the Input_Form with all fields filled and the amount is a valid positive number, THE App SHALL add the Transaction to the Transaction_List, record the current date and time as the Transaction's timestamp, and persist it to Local_Storage.
3. WHEN the user submits the Input_Form with one or more empty fields, THE Input_Form SHALL display a validation error message identifying each missing field and SHALL NOT add a Transaction.
4. WHEN the user submits the Input_Form with an amount that is not a valid positive number or exceeds 999,999,999.99, THE Input_Form SHALL display a validation error message for the amount field and SHALL NOT add a Transaction.
5. WHEN a Transaction is successfully added, THE Input_Form SHALL reset all fields to their default empty/unselected state.

---

### Requirement 2: Transaction List Display

**User Story:** As a user, I want to see all my recorded transactions in a scrollable list, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display each Transaction's item name, amount formatted to two decimal places with a currency symbol, category, and recorded date.
2. THE Transaction_List SHALL display Transactions in reverse-chronological order (most recently added first).
3. THE Transaction_List SHALL be scrollable when the number of transactions exceeds the visible area of the list container.
4. WHEN the App loads, THE Transaction_List SHALL render all Transactions previously persisted in Local_Storage.
5. WHEN no Transactions exist, THE Transaction_List SHALL display an empty-state message (e.g., "No transactions yet").
6. IF Local_Storage cannot be read on load, THEN THE Transaction_List SHALL display an error message and render an empty list.

---

### Requirement 3: Transaction Deletion

**User Story:** As a user, I want to delete individual transactions, so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL display a clearly labeled delete control (e.g., a trash icon or "Delete" button) for each Transaction.
2. WHEN the user activates the delete control for a Transaction, THE App SHALL remove that Transaction from the Transaction_List and from Local_Storage.
3. WHEN a Transaction is fully removed, THE Balance_Display SHALL update automatically within 300 milliseconds to reflect the new total.
4. WHEN a Transaction is fully removed, THE Chart SHALL update automatically within 300 milliseconds to reflect the new spending distribution.
5. IF the Local_Storage write fails during deletion, THEN THE App SHALL display an error message and restore the Transaction to the Transaction_List so the UI remains consistent with the stored data.

---

### Requirement 4: Total Balance Display

**User Story:** As a user, I want to see my total balance at the top of the page, so that I always know my current spending total at a glance.

#### Acceptance Criteria

1. THE Balance_Display SHALL be positioned at the top of the page and SHALL show the sum of all Transaction amounts formatted to two decimal places with a currency symbol (e.g., "$0.00").
2. WHEN a Transaction is added, THE Balance_Display SHALL update to reflect the new total within 300 milliseconds without requiring a page reload.
3. WHEN a Transaction is deleted, THE Balance_Display SHALL update to reflect the new total within 300 milliseconds without requiring a page reload.
4. WHEN no Transactions exist, THE Balance_Display SHALL show a value of "$0.00".

---

### Requirement 5: Spending Category Chart

**User Story:** As a user, I want a pie chart showing my spending by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Chart SHALL render as a pie chart where each segment represents one Category, with a distinct color and label per segment showing the Category name and its percentage of total spending.
2. WHEN a Transaction is added or deleted, THE Chart SHALL update automatically within 300 milliseconds to reflect the current spending distribution.
3. WHEN the App loads, THE Chart SHALL render based on all Transactions currently in Local_Storage.
4. THE App SHALL use Chart.js (loaded via CDN) or an equivalent lightweight chart library to render the Chart.
5. WHEN no Transactions exist or all Category totals are zero, THE Chart SHALL display an empty-state message (e.g., "No data to display") in place of the chart.

---

### Requirement 6: Spending Limit Highlight

**User Story:** As a user, I want to set a spending limit and have categories highlighted when I exceed it, so that I can stay within my budget.

#### Acceptance Criteria

1. THE App SHALL provide a numeric input field where the user can set a Spending_Limit value between 0.01 and 999,999,999.99.
2. WHEN the user enters an invalid value (non-numeric, zero, or negative) in the Spending_Limit field, THE App SHALL display a validation error message and SHALL NOT update the active Spending_Limit.
3. WHEN the sum of all Transaction amounts for a Category exceeds the Spending_Limit, THE App SHALL apply a visually distinct highlight (e.g., a red background or warning color) to that Category's total in the summary or Transaction_List.
4. WHEN the Spending_Limit is updated to a valid value, THE App SHALL re-evaluate all Categories within the same render cycle and update the highlight state for each Category accordingly.
5. WHEN no Spending_Limit is set or the Spending_Limit field is empty, THE App SHALL display no highlights.

---

### Requirement 7: Monthly Summary View

**User Story:** As a user, I want to filter my transactions by month, so that I can review my spending for a specific period.

#### Acceptance Criteria

1. THE App SHALL provide a month selector control that allows the user to choose a year and month combination.
2. WHEN a month is selected, THE Transaction_List SHALL display only the Transactions whose recorded timestamp falls within that selected calendar month and SHALL not display Transactions from other months.
3. WHEN a month is selected, THE Chart SHALL update within 300 milliseconds to reflect only the spending distribution of the Transactions in the selected calendar month.
4. WHILE no month filter is active, THE App SHALL display all Transactions across all months and THE Chart SHALL reflect the full dataset.
5. WHEN the App loads, THE month selector SHALL default to no filter active, showing all Transactions.
6. WHEN a month is selected and no Transactions exist for that month, THE Transaction_List SHALL display the empty-state message and THE Chart SHALL display the empty-state message.

---

### Requirement 8: Dark/Light Mode Toggle

**User Story:** As a user, I want to switch between dark and light mode, so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE App SHALL display a toggle control that switches the Theme between light and dark and SHALL visually indicate the currently active Theme (e.g., a sun/moon icon).
2. WHEN the user activates the toggle, THE App SHALL apply the selected Theme to all UI elements within 100 milliseconds and SHALL persist the selected Theme to Local_Storage.
3. WHEN the App loads, THE App SHALL read the Theme from Local_Storage and apply it before rendering any visible content, so that no flash of the wrong Theme occurs.
4. IF no Theme preference is stored in Local_Storage, THEN THE App SHALL default to the light Theme.
5. IF Local_Storage is unavailable (e.g., private browsing mode), THEN THE App SHALL default to the light Theme for the current session without displaying an error.

---

### Requirement 9: Data Persistence

**User Story:** As a user, I want my transactions and preferences to be saved automatically, so that my data is available when I return to the app.

#### Acceptance Criteria

1. WHEN a Transaction is added or deleted, THE App SHALL write the updated Transaction collection to Local_Storage before updating the UI; IF the write fails, THEN THE App SHALL display an error message and revert the UI change.
2. WHEN the Theme is changed, THE App SHALL attempt to persist the selected Theme value to Local_Storage; IF the persistence operation fails, THEN THE App SHALL continue to apply the selected Theme for the current session without displaying an error to the user.
3. WHEN the Spending_Limit is changed to a valid value, THE App SHALL persist the Spending_Limit value to Local_Storage; IF the persistence operation fails, THEN THE App SHALL continue to apply the Spending_Limit for the current session.
4. WHEN the App loads and persisted data exists in Local_Storage, THE App SHALL restore the Transaction_List, Theme, and Spending_Limit to their last saved state.
5. WHEN the App loads for the first time (no persisted data), THE App SHALL initialize with an empty Transaction_List, light Theme, and no Spending_Limit.
6. IF Local_Storage data is corrupt or unreadable on load, THEN THE App SHALL discard the corrupt data, initialize with defaults, and display a one-time warning message to the user.

---

### Requirement 10: Browser Compatibility

**User Story:** As a developer, I want the app to work across all modern browsers, so that users are not restricted to a specific browser.

#### Acceptance Criteria

1. THE App SHALL satisfy all acceptance criteria in Requirements 1–9 when tested in the latest stable release of Chrome, Firefox, Edge, and Safari at the time of testing.
2. THE App SHALL use only standard HTML5, CSS3, and ECMAScript 2020 (ES11) or earlier APIs, and SHALL NOT use vendor-prefixed CSS properties or non-standard JavaScript APIs.
3. THE App SHALL be openable via a `file://` URL in any of the supported browsers without requiring a local server, build tool, or installation step.

---

### Requirement 11: Performance

**User Story:** As a user, I want the app to respond quickly to my interactions, so that I can enter and review data without frustration.

#### Acceptance Criteria

1. WHEN the App is opened on a device with at least 4 GB RAM and a network connection of at least 10 Mbps, THE App SHALL complete initial render and display all persisted data (up to 1,000 transactions) within 2 seconds, measured from navigation start to the point where the Transaction_List and Chart are visible.
2. WHEN a Transaction is added or deleted (with up to 1,000 transactions in the dataset), THE App SHALL update the Transaction_List, Balance_Display, and Chart within 300 milliseconds.
3. WHEN the Theme toggle is activated, THE App SHALL apply the new Theme within 100 milliseconds.
4. WHEN a month filter is applied or cleared, THE App SHALL update the Transaction_List and Chart within 300 milliseconds.
5. IF the initial load exceeds 2 seconds, THEN THE App SHALL display a loading indicator until all data is rendered.

---

### Requirement 12: File and Code Structure

**User Story:** As a developer, I want the project to follow a clean, predictable file structure, so that the codebase is easy to navigate and maintain.

#### Acceptance Criteria

1. THE App SHALL contain exactly one CSS file located in a `css/` directory that is a sibling of `index.html`.
2. THE App SHALL contain exactly one JavaScript file located in a `js/` directory that is a sibling of `index.html`.
3. THE App SHALL use a single `index.html` file as the sole entry point; all other HTML content SHALL be rendered dynamically via JavaScript or included inline.
4. THE App's source code SHALL use consistent indentation of either 2 or 4 spaces (not tabs), meaningful variable and function names, and inline comments explaining non-obvious logic.
