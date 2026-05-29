// js/app.js — Expense & Budget Visualizer
// All application logic: state, storage, rendering, events, and chart.

// =============================================================================
// SECTION 1: Global State
// =============================================================================

// AppState is the single source of truth for the current session.
// All rendering functions read from this object; nothing reads directly from
// the DOM or Local Storage during a render pass.
var AppState = {
  transactions: [],       // Array<Transaction> — all loaded/added transactions
  spendingLimit: null,    // number | null — per-category budget threshold
  theme: 'light',         // 'light' | 'dark' — current UI theme
  monthFilter: null,      // { year: number, month: number } | null — active month filter (month is 1-based)
  storageLoadError: false // boolean — true when corrupt transaction data was found on load (Req 9.6)
};

// Module-level Chart.js instance. Created once in initChart() and
// updated via pieChart.update() — never destroyed and recreated.
var pieChart = null;

// =============================================================================
// SECTION 2: Local Storage Keys
// =============================================================================

// Namespaced keys to avoid collisions with other apps using the same storage.
var STORAGE_KEY_TRANSACTIONS   = 'ebv_transactions';
var STORAGE_KEY_THEME          = 'ebv_theme';
var STORAGE_KEY_SPENDING_LIMIT = 'ebv_spending_limit';

// =============================================================================
// SECTION 3: Storage Functions
// =============================================================================

/**
 * saveTransactions(transactions) → boolean
 *
 * Serializes the given transaction array to JSON and writes it to Local Storage.
 * Returns true on success, false if the write fails for any reason (e.g. storage
 * quota exceeded, private-browsing restrictions).
 *
 * Requirement 9.1: write must succeed before the UI is updated; caller should
 * revert the UI change if this returns false.
 *
 * @param {Array} transactions - The full array of Transaction objects to persist.
 * @returns {boolean}
 */
function saveTransactions(transactions) {
  try {
    localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
    return true;
  } catch (e) {
    // Storage may be full or unavailable (e.g. private browsing with quota 0).
    return false;
  }
}

/**
 * loadTransactions() → Transaction[] | null
 *
 * Reads and parses the transaction array from Local Storage.
 * Returns null if the key is absent, the value cannot be parsed, or the parsed
 * result is not an array (corrupt data guard — Requirement 9.6).
 *
 * @returns {Array|null}
 */
function loadTransactions() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
    if (raw === null) {
      // Key not present — first run or cleared storage.
      return null;
    }
    var parsed = JSON.parse(raw);
    // Guard against corrupt data: the stored value must be an array.
    if (!Array.isArray(parsed)) {
      return null;
    }
    return parsed;
  } catch (e) {
    // JSON.parse failure or localStorage access error.
    return null;
  }
}

/**
 * saveTheme(theme) → void
 *
 * Writes the theme preference to Local Storage.
 * Silently ignores any failure so the UI is never blocked by a storage error
 * (Requirement 9.2: theme persistence failure must not surface an error).
 *
 * @param {'light'|'dark'} theme
 */
function saveTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY_THEME, theme);
  } catch (e) {
    // Intentionally silent — theme is a preference, not critical data.
  }
}

/**
 * loadTheme() → 'light' | 'dark'
 *
 * Reads the saved theme from Local Storage.
 * Returns 'light' on any failure or if no preference is stored
 * (Requirements 8.4, 8.5: default to light theme when storage is unavailable).
 *
 * @returns {'light'|'dark'}
 */
function loadTheme() {
  try {
    var stored = localStorage.getItem(STORAGE_KEY_THEME);
    // Only accept the two known values; anything else falls back to 'light'.
    if (stored === 'dark') {
      return 'dark';
    }
    return 'light';
  } catch (e) {
    return 'light';
  }
}

/**
 * saveSpendingLimit(limit) → void
 *
 * Serializes the spending limit number to JSON and writes it to Local Storage.
 * Silently ignores any failure (Requirement 9.3: limit persistence failure must
 * not surface an error; the in-memory value continues to apply for the session).
 *
 * @param {number} limit
 */
function saveSpendingLimit(limit) {
  try {
    localStorage.setItem(STORAGE_KEY_SPENDING_LIMIT, JSON.stringify(limit));
  } catch (e) {
    // Intentionally silent — the in-memory limit remains active for this session.
  }
}

/**
 * loadSpendingLimit() → number | null
 *
 * Reads and parses the spending limit from Local Storage.
 * Returns null if the key is absent, the value cannot be parsed, or the parsed
 * result is not a finite number.
 *
 * @returns {number|null}
 */
function loadSpendingLimit() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY_SPENDING_LIMIT);
    if (raw === null) {
      // No limit has been saved yet.
      return null;
    }
    var parsed = JSON.parse(raw);
    // Guard: must be a real finite number, not NaN or Infinity.
    if (typeof parsed !== 'number' || !isFinite(parsed)) {
      return null;
    }
    return parsed;
  } catch (e) {
    return null;
  }
}

// =============================================================================
// SECTION 4: Initialization / Storage Load
// =============================================================================

/**
 * loadFromStorage() → void
 *
 * Reads all persisted data from Local Storage and populates AppState.
 * Called once at startup before any rendering occurs (Req 9.4, 9.5).
 *
 * Handles three scenarios for transactions:
 *   1. Key absent (first run)  → empty array, no warning (Req 9.5)
 *   2. Key present, valid JSON array → restore saved transactions (Req 9.4)
 *   3. Key present, corrupt/non-array → empty array + set error flag (Req 9.6)
 */
function loadFromStorage() {
  // --- Transactions ---
  var loadedTransactions = loadTransactions();

  if (loadedTransactions !== null) {
    // Valid array found — restore it.
    AppState.transactions = loadedTransactions;
  } else {
    // loadTransactions() returned null. Distinguish between "key absent" (first
    // run, no warning) and "key present but corrupt" (show one-time warning).
    // We check the raw value directly: if the key exists in storage but
    // loadTransactions() still returned null, the data must be corrupt.
    var rawTransactions = null;
    try {
      rawTransactions = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
    } catch (e) {
      // localStorage itself is unavailable — treat as first run, no warning.
    }

    AppState.transactions = [];

    if (rawTransactions !== null) {
      // Key was present but data was unreadable — flag for the warning banner.
      AppState.storageLoadError = true; // Req 9.6: one-time corrupt-data warning
    }
    // If rawTransactions === null, it's a genuine first run — no flag needed (Req 9.5).
  }

  // --- Theme ---
  // loadTheme() always returns a valid value ('light' or 'dark'), so no null
  // check is needed here. Defaults to 'light' on first run (Req 9.5, 8.4).
  AppState.theme = loadTheme();

  // --- Spending Limit ---
  // loadSpendingLimit() returns null when absent or corrupt, which is the
  // correct default for a first run (Req 9.5).
  AppState.spendingLimit = loadSpendingLimit();
}

// =============================================================================
// SECTION 5: Validation Functions
// =============================================================================

/**
 * validateTransactionForm(name, amount, category) → { valid, errors }
 *
 * Validates the three fields of the transaction input form.
 * Returns a result object where `valid` is true only when all fields pass,
 * and `errors` contains a message for each field that failed.
 *
 * Rules (Requirements 1.3, 1.4):
 *   name     — non-empty string, max 100 characters
 *   amount   — parseable as a finite number, between 0.01 and 999,999,999.99
 *   category — must be one of 'Food', 'Transport', 'Fun'
 *
 * @param {string} name
 * @param {string} amount  — raw string from the input field (not yet a number)
 * @param {string} category
 * @returns {{ valid: boolean, errors: { name?: string, amount?: string, category?: string } }}
 */
function validateTransactionForm(name, amount, category) {
  var errors = {};

  // --- Name validation ---
  // Trim whitespace so a string of only spaces is treated as empty.
  var trimmedName = (typeof name === 'string') ? name.trim() : '';
  if (trimmedName.length === 0) {
    errors.name = 'Item name is required.';
  } else if (trimmedName.length > 100) {
    errors.name = 'Item name must be 100 characters or fewer.';
  }

  // --- Amount validation ---
  // parseFloat accepts leading/trailing whitespace and ignores trailing
  // non-numeric characters (e.g. "12abc" → 12), so we also check that the
  // trimmed string converts cleanly to a finite number.
  var trimmedAmount = (typeof amount === 'string') ? amount.trim() : String(amount);
  var parsedAmount = parseFloat(trimmedAmount);

  if (trimmedAmount === '' || isNaN(parsedAmount) || !isFinite(parsedAmount)) {
    errors.amount = 'Amount must be a valid number.';
  } else if (parsedAmount < 0.01) {
    errors.amount = 'Amount must be at least 0.01.';
  } else if (parsedAmount > 999999999.99) {
    errors.amount = 'Amount must not exceed 999,999,999.99.';
  }

  // --- Category validation ---
  var VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];
  if (!category || VALID_CATEGORIES.indexOf(category) === -1) {
    errors.category = 'Please select a valid category (Food, Transport, or Fun).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors: errors
  };
}

/**
 * validateSpendingLimit(value) → { valid, error? }
 *
 * Validates the spending limit input field.
 * Returns a result object where `valid` is true when the value is acceptable,
 * and `error` contains a message when it is not.
 *
 * Rules (Requirements 6.1, 6.2):
 *   value — parseable as a finite number, greater than 0, max 999,999,999.99
 *
 * @param {string} value  — raw string from the spending-limit input field
 * @returns {{ valid: boolean, error?: string }}
 */
function validateSpendingLimit(value) {
  var trimmed = (typeof value === 'string') ? value.trim() : String(value);
  var parsed = parseFloat(trimmed);

  if (trimmed === '' || isNaN(parsed) || !isFinite(parsed)) {
    return { valid: false, error: 'Spending limit must be a valid number.' };
  }

  if (parsed <= 0) {
    return { valid: false, error: 'Spending limit must be greater than 0.' };
  }

  if (parsed > 999999999.99) {
    return { valid: false, error: 'Spending limit must not exceed 999,999,999.99.' };
  }

  return { valid: true };
}

// =============================================================================
// SECTION 6: Utility / Helper Functions
// =============================================================================

/**
 * applyTheme(theme) → void
 *
 * Sets the <body> class to either 'theme-light' or 'theme-dark', which triggers
 * the CSS custom-property overrides defined in styles.css.
 *
 * Replacing className entirely (rather than toggling individual classes) ensures
 * no stale theme class is ever left on the element.
 *
 * Requirements 8.1, 8.2, 8.3
 *
 * @param {'light'|'dark'} theme
 */
function applyTheme(theme) {
  // Map the logical theme name to the CSS class name used in styles.css.
  document.body.className = (theme === 'dark') ? 'theme-dark' : 'theme-light';
}

/**
 * matchesMonthFilter(transaction, filter) → boolean
 *
 * Determines whether a transaction falls within the active month filter.
 *
 * When `filter` is null (no filter active), every transaction matches — the
 * full dataset is shown (Requirements 7.4, 7.5).
 *
 * When a filter is set, the transaction's timestamp (an ISO 8601 string) is
 * parsed into a Date object and its UTC full year and 1-based month are compared
 * against `filter.year` and `filter.month` (Requirements 7.2, 7.3).
 *
 * Note: timestamps are stored as UTC ISO strings (new Date().toISOString()), so
 * we compare against UTC year/month to stay consistent with how they were recorded.
 *
 * @param {{ timestamp: string }} transaction - A Transaction object with an ISO 8601 timestamp.
 * @param {{ year: number, month: number }|null} filter - Active month filter, or null for no filter.
 * @returns {boolean}
 */
function matchesMonthFilter(transaction, filter) {
  // No filter active — every transaction is included.
  if (filter === null) {
    return true;
  }

  // Parse the ISO 8601 timestamp string into a Date object.
  var date = new Date(transaction.timestamp);

  // Compare UTC year and 1-based month against the filter values.
  // getUTCMonth() returns 0-based months (0 = January), so we add 1 to
  // convert to the 1-based convention used by the filter shape.
  return date.getUTCFullYear() === filter.year &&
         (date.getUTCMonth() + 1) === filter.month;
}

// =============================================================================
// SECTION 7: Rendering Functions
// =============================================================================

/**
 * renderBalanceDisplay() → void
 *
 * Reads AppState.transactions and AppState.monthFilter, filters the transactions
 * through matchesMonthFilter(), sums all amounts, and writes the formatted total
 * to the #balance-amount element.
 *
 * Format: two decimal places with a '$' prefix (e.g. "$123.45").
 * Shows "$0.00" when no transactions exist or none match the active filter.
 *
 * Requirements 4.1, 4.2, 4.3, 4.4
 */
function renderBalanceDisplay() {
  // Derive the filtered set from the current state.
  var filteredTransactions = AppState.transactions.filter(function (t) {
    return matchesMonthFilter(t, AppState.monthFilter);
  });

  // Sum all amounts in a single pass (O(n)).
  var total = 0;
  for (var i = 0; i < filteredTransactions.length; i++) {
    total += filteredTransactions[i].amount;
  }

  // Format to exactly two decimal places with a '$' prefix.
  // toFixed(2) handles rounding and always produces "0.00" when total is zero (Req 4.4).
  var formatted = '$' + total.toFixed(2);

  var balanceEl = document.getElementById('balance-amount');
  if (balanceEl) {
    balanceEl.textContent = formatted;
  }
}

/**
 * renderTransactionList() → void
 *
 * Reads AppState.transactions and AppState.monthFilter, filters the list using
 * matchesMonthFilter(), then rebuilds the #transaction-list <ul> element.
 *
 * Rendering rules:
 *   - Transactions are displayed in reverse-chronological order (newest first).
 *   - Each row shows: item name, formatted amount ($X.XX), category badge,
 *     formatted date, and a delete button with a data-id attribute.
 *   - When filteredTransactions is empty, an empty-state message is shown.
 *   - When AppState.storageLoadError is true, a one-time corrupt-data warning
 *     banner is shown above the list (Requirement 2.6, 9.6).
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6
 */
function renderTransactionList() {
  var listEl = document.getElementById('transaction-list');
  if (!listEl) return;

  // Clear existing content before re-rendering.
  listEl.innerHTML = '';

  // --- Storage error banner (Req 2.6, 9.6) ---
  // Show a dismissible warning if corrupt data was detected on load.
  if (AppState.storageLoadError) {
    var errorItem = document.createElement('li');
    errorItem.className = 'storage-error-banner';
    errorItem.setAttribute('role', 'alert');

    // Warning text node
    var bannerText = document.createTextNode(
      'Warning: Previously saved transaction data could not be read and was discarded. ' +
      'Your transaction list has been reset.'
    );
    errorItem.appendChild(bannerText);

    // Dismiss button — clicking removes the banner and clears the error flag
    // so it does not reappear on subsequent re-renders (Req 9.6).
    var dismissBtn = document.createElement('button');
    dismissBtn.className = 'banner-dismiss';
    dismissBtn.setAttribute('aria-label', 'Dismiss warning');
    dismissBtn.setAttribute('type', 'button');
    dismissBtn.textContent = '\u00d7'; // × character
    dismissBtn.addEventListener('click', function () {
      AppState.storageLoadError = false;
      errorItem.parentNode && errorItem.parentNode.removeChild(errorItem);
    });
    errorItem.appendChild(dismissBtn);

    listEl.appendChild(errorItem);
  }

  // --- Filter transactions by active month (Req 7.2) ---
  var filteredTransactions = AppState.transactions.filter(function (tx) {
    return matchesMonthFilter(tx, AppState.monthFilter);
  });

  // --- Empty-state message (Req 2.5) ---
  if (filteredTransactions.length === 0) {
    var emptyItem = document.createElement('li');
    emptyItem.className = 'transaction-empty-state';
    emptyItem.textContent = 'No transactions yet.';
    listEl.appendChild(emptyItem);
    return;
  }

  // --- Render rows in reverse-chronological order (Req 2.2) ---
  // The transactions array is stored in insertion order (oldest first), so
  // we iterate from the end to render newest first without mutating the array.
  for (var i = filteredTransactions.length - 1; i >= 0; i--) {
    var tx = filteredTransactions[i];

    var li = document.createElement('li');
    li.className = 'transaction-item';
    // Stamp the category on the row so renderSpendingLimitHighlights() can
    // target it via querySelectorAll('[data-category]') (Requirements 6.3, 6.4).
    li.setAttribute('data-category', tx.category);

    // Item name
    var nameEl = document.createElement('span');
    nameEl.className = 'tx-name';
    nameEl.textContent = tx.name;

    // Formatted amount: two decimal places with $ prefix (Req 2.1)
    var amountEl = document.createElement('span');
    amountEl.className = 'tx-amount';
    amountEl.textContent = '$' + tx.amount.toFixed(2);

    // Category badge — CSS class derived from category name for per-category color styling
    var categoryEl = document.createElement('span');
    categoryEl.className = 'tx-category tx-category--' + tx.category.toLowerCase();
    categoryEl.textContent = tx.category;

    // Formatted date (Req 2.1)
    var dateEl = document.createElement('span');
    dateEl.className = 'tx-date';
    var dateObj = new Date(tx.timestamp);
    dateEl.textContent = dateObj.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    // Delete button — data-id is read by the delegated click listener (Req 3.1, 3.2)
    var deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn-delete';
    deleteBtn.setAttribute('data-id', tx.id);
    deleteBtn.setAttribute('aria-label', 'Delete ' + tx.name);
    deleteBtn.setAttribute('type', 'button');
    deleteBtn.textContent = 'Delete';

    li.appendChild(nameEl);
    li.appendChild(amountEl);
    li.appendChild(categoryEl);
    li.appendChild(dateEl);
    li.appendChild(deleteBtn);

    listEl.appendChild(li);
  }
}

/**
 * renderChart() → void
 *
 * Reads AppState.transactions and AppState.monthFilter to compute per-category
 * spending totals, then either:
 *   - Shows the empty-state placeholder and hides the canvas when all totals
 *     are zero (Requirement 5.5).
 *   - Updates the live Chart.js pie chart and hides the placeholder otherwise
 *     (Requirements 5.1, 5.2, 5.3).
 *
 * Depends on matchesMonthFilter() and the module-level `pieChart` variable
 * (initialized in initChart()).
 */
function renderChart() {
  var canvas = document.getElementById('spending-chart');
  var emptyState = document.getElementById('chart-empty-state');
  var loadingEl = document.getElementById('chart-loading');

  // Guard: if Chart.js failed to load, pieChart is still null.
  // Show the loading/error indicator and leave the canvas hidden (Req 11.5).
  if (pieChart === null) {
    if (canvas) canvas.style.display = 'none';
    if (emptyState) emptyState.style.display = 'none';
    if (loadingEl) loadingEl.style.display = 'flex';
    return;
  }

  // Chart is ready — ensure the loading indicator is hidden.
  if (loadingEl) loadingEl.style.display = 'none';

  // Derive filtered transactions from current state.
  var filteredTransactions = AppState.transactions.filter(function (t) {
    return matchesMonthFilter(t, AppState.monthFilter);
  });

  // Compute per-category totals in a single O(n) pass.
  var categoryTotals = { Food: 0, Transport: 0, Fun: 0 };
  for (var i = 0; i < filteredTransactions.length; i++) {
    var tx = filteredTransactions[i];
    if (categoryTotals.hasOwnProperty(tx.category)) {
      categoryTotals[tx.category] += tx.amount;
    }
  }

  // Decide whether there is anything to chart.
  var hasData = categoryTotals.Food > 0 ||
                categoryTotals.Transport > 0 ||
                categoryTotals.Fun > 0;

  if (!hasData) {
    // Hide the canvas and show the placeholder message (Req 5.5).
    if (canvas) canvas.style.display = 'none';
    if (emptyState) emptyState.style.display = '';
    return;
  }

  // Update the Chart.js instance — never destroy and recreate (architecture constraint).
  // Calling pieChart.update() mutates the existing canvas in-place, which is
  // significantly cheaper than destroying and re-creating the Chart object on
  // every data change. Destroying the instance would also cause a brief visual
  // flash and lose any Chart.js internal animation state. The module-level
  // `pieChart` variable is kept alive for the entire session so this path is
  // always available (Req 5.2, 5.3).
  if (canvas) canvas.style.display = '';
  if (emptyState) emptyState.style.display = 'none';

  // Labels order matches the dataset order: ['Food', 'Transport', 'Fun']
  pieChart.data.datasets[0].data = [
    categoryTotals.Food,
    categoryTotals.Transport,
    categoryTotals.Fun
  ];
  pieChart.update();
}

/**
 * renderSpendingLimitHighlights() → void
 *
 * Evaluates each category's total spending against the active spending limit
 * and applies or removes the `.over-budget` CSS class on transaction list rows
 * that carry a `data-category` attribute.
 *
 * Behaviour (Requirements 6.3, 6.4, 6.5):
 *   - When `AppState.spendingLimit` is null, ALL `.over-budget` classes are
 *     removed so no row is highlighted (Req 6.5).
 *   - When a valid limit is set, each category row is highlighted if and only if
 *     the sum of filtered transaction amounts for that category exceeds the limit
 *     (Req 6.3).
 *
 * Targets elements with `[data-category]` inside `#transaction-list`.
 */
function renderSpendingLimitHighlights() {
  var list = document.getElementById('transaction-list');
  if (!list) return;

  // Select every row that carries a data-category attribute.
  var categoryRows = list.querySelectorAll('[data-category]');

  // Case 1: No spending limit active — clear all highlights (Req 6.5).
  if (AppState.spendingLimit === null) {
    for (var i = 0; i < categoryRows.length; i++) {
      categoryRows[i].classList.remove('over-budget');
    }
    return;
  }

  // Case 2: Limit is set — compute per-category totals and highlight.
  var filteredTransactions = AppState.transactions.filter(function (t) {
    return matchesMonthFilter(t, AppState.monthFilter);
  });

  // Sum amounts per category in a single O(n) pass.
  var categoryTotals = { Food: 0, Transport: 0, Fun: 0 };
  for (var j = 0; j < filteredTransactions.length; j++) {
    var tx = filteredTransactions[j];
    if (categoryTotals.hasOwnProperty(tx.category)) {
      categoryTotals[tx.category] += tx.amount;
    }
  }

  // Apply or remove the `.over-budget` class on each row.
  // classList.toggle(name, force) avoids redundant add/remove calls.
  for (var k = 0; k < categoryRows.length; k++) {
    var row = categoryRows[k];
    var cat = row.getAttribute('data-category');
    var isOverBudget = categoryTotals.hasOwnProperty(cat) &&
                       categoryTotals[cat] > AppState.spendingLimit;
    row.classList.toggle('over-budget', isOverBudget);
  }
}

// =============================================================================
// SECTION 8: Event Handlers and App Init
// =============================================================================

/**
 * showSaveError(message) → void
 *
 * Displays an inline error message in the #save-error-banner element and
 * automatically dismisses it after 5 seconds.
 *
 * Replaces alert() calls for Local Storage write failures so the error is
 * non-blocking and accessible (Req 9.1, 3.5).
 *
 * @param {string} message - The error text to display.
 */
function showSaveError(message) {
  var banner = document.getElementById('save-error-banner');
  if (!banner) return;

  // Set the message — the CSS :not(:empty) rule makes the banner visible.
  banner.textContent = message;

  // Auto-dismiss after 5 seconds by clearing the text content.
  // Clearing the text triggers the CSS :not(:empty) rule to hide the banner again.
  setTimeout(function () {
    // Only clear if the message hasn't been replaced by a newer error.
    if (banner.textContent === message) {
      banner.textContent = '';
    }
  }, 5000);
}

/**
 * handleAddTransaction(event) → void
 *
 * Handles the #transaction-form submit event.
 * Reads field values, validates them, and — on success — builds a Transaction
 * object, persists it (write-first, Req 9.1), updates AppState, resets the
 * form, and re-renders all affected UI components.
 *
 * On validation failure: renders error messages into the adjacent .error-msg
 * spans and does NOT add a transaction (Requirements 1.3, 1.4).
 * On save failure: shows an alert and aborts without mutating AppState (Req 9.1).
 *
 * Requirements: 1.2, 1.3, 1.4, 1.5, 9.1
 *
 * @param {Event} event - The form submit event.
 */
function handleAddTransaction(event) {
  // Prevent the default browser form submission (page reload).
  event.preventDefault();

  var form = document.getElementById('transaction-form');

  // --- Read raw field values ---
  var nameInput     = document.getElementById('tx-name');
  var amountInput   = document.getElementById('tx-amount');
  var categoryInput = document.getElementById('tx-category');

  var nameValue     = nameInput     ? nameInput.value     : '';
  var amountValue   = amountInput   ? amountInput.value   : '';
  var categoryValue = categoryInput ? categoryInput.value : '';

  // --- Validate ---
  var result = validateTransactionForm(nameValue, amountValue, categoryValue);

  // --- Render error messages into adjacent .error-msg spans ---
  var nameError     = document.getElementById('tx-name-error');
  var amountError   = document.getElementById('tx-amount-error');
  var categoryError = document.getElementById('tx-category-error');

  if (nameError)     nameError.textContent     = result.errors.name     || '';
  if (amountError)   amountError.textContent   = result.errors.amount   || '';
  if (categoryError) categoryError.textContent = result.errors.category || '';

  // Abort if any field failed validation (Req 1.3, 1.4).
  if (!result.valid) {
    return;
  }

  // --- Build the new Transaction object ---
  // Use crypto.randomUUID() when available; fall back to Date.now() for
  // browsers that don't support crypto.randomUUID (Req 10.2).
  var newId;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    newId = crypto.randomUUID();
  } else {
    // fallback for browsers that don't support crypto.randomUUID
    newId = Date.now().toString();
  }

  var newTx = {
    id:        newId,
    name:      nameValue.trim(),
    amount:    parseFloat(amountValue),
    category:  categoryValue,
    timestamp: new Date().toISOString()
  };

  // --- Write-first: persist before updating the UI (Req 9.1) ---
  var updatedTransactions = AppState.transactions.concat([newTx]);
  var saved = saveTransactions(updatedTransactions);

  if (!saved) {
    // Storage write failed — surface the error and abort (Req 9.1).
    showSaveError('Error: Could not save the transaction. Your browser storage may be full or unavailable. Please try again.');
    return;
  }

  // --- Commit to in-memory state only after a successful write ---
  AppState.transactions.push(newTx);

  // --- Reset the form (Req 1.5) ---
  if (form) {
    form.reset();
  }

  // --- Re-render all affected UI components ---
  renderTransactionList();
  renderBalanceDisplay();
  renderChart();
  renderSpendingLimitHighlights();
}

/**
 * handleDeleteTransaction(id) → void
 *
 * Removes the transaction identified by `id` from both Local Storage and
 * AppState, then re-renders all affected UI components.
 *
 * Write-first pattern (Requirement 9.1):
 *   1. Build the updated array without the target transaction.
 *   2. Attempt to persist the updated array via saveTransactions().
 *   3. Only if the write succeeds, commit the change to AppState and re-render.
 *   4. If the write fails, show an error alert and leave AppState untouched so
 *      the UI remains consistent with the stored data (Requirement 3.5).
 *
 * Requirements: 3.2, 3.3, 3.4, 3.5, 9.1
 *
 * @param {string} id - The id of the transaction to delete (from data-id attribute).
 */
function handleDeleteTransaction(id) {
  // --- Locate the transaction to delete ---
  // Store a reference for potential rollback messaging; if not found, bail early.
  var transactionToDelete = null;
  for (var i = 0; i < AppState.transactions.length; i++) {
    if (AppState.transactions[i].id === id) {
      // Shallow copy is sufficient — Transaction objects are plain data (no methods).
      transactionToDelete = AppState.transactions[i];
      break;
    }
  }

  // Guard: if the id doesn't match any transaction, there is nothing to delete.
  if (transactionToDelete === null) {
    return;
  }

  // --- Compute the updated array without the deleted transaction ---
  // Array.prototype.filter produces a new array, leaving AppState.transactions
  // untouched until the write succeeds (write-first pattern, Req 9.1).
  var updatedTransactions = AppState.transactions.filter(function (tx) {
    return tx.id !== id;
  });

  // --- Write-first: persist before updating the UI (Req 9.1) ---
  var saved = saveTransactions(updatedTransactions);

  if (!saved) {
    // Storage write failed — surface the error and abort without mutating state.
    // The UI already reflects AppState, which still contains the transaction,
    // so no rollback render is needed (Req 3.5).
    showSaveError('Error: Could not delete the transaction. Your browser storage may be full or unavailable. Please try again.');
    return;
  }

  // --- Commit to in-memory state only after a successful write ---
  AppState.transactions = updatedTransactions;

  // --- Re-render all affected UI components (Reqs 3.2, 3.3, 3.4) ---
  renderTransactionList();
  renderBalanceDisplay();
  renderChart();
  renderSpendingLimitHighlights();
}

/**
 * handleMonthFilterChange() → void
 *
 * Handles the `change` event on the #month-filter <input type="month"> element.
 *
 * The input returns a string in "YYYY-MM" format when a month is selected, or
 * an empty string "" when the user clears the field.
 *
 * Parses the value into the AppState.monthFilter shape:
 *   { year: number, month: number }  — when a month is selected (month is 1-based)
 *   null                             — when the field is cleared (show all transactions)
 *
 * After updating AppState.monthFilter, re-renders all components that depend on
 * the filter: transaction list, balance, chart, and spending-limit highlights.
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
 */
function handleMonthFilterChange() {
  var filterInput = document.getElementById('month-filter');
  var value = filterInput ? filterInput.value : '';

  if (value === '') {
    // Empty value means the user cleared the filter — show all transactions (Req 7.4, 7.5).
    AppState.monthFilter = null;
  } else {
    // The <input type="month"> always returns "YYYY-MM" when a month is chosen.
    // Split on "-" to separate the year and month parts, then parse each as an
    // integer. The month component from the input is already 1-based (01 = January),
    // matching the { year, month } shape used throughout the app (Req 7.1, 7.2).
    var parts = value.split('-');
    var year  = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10);

    AppState.monthFilter = { year: year, month: month };
  }

  // Re-render every component that reads AppState.monthFilter (Req 7.2, 7.3, 7.6).
  renderTransactionList();
  renderBalanceDisplay();
  renderChart();
  renderSpendingLimitHighlights();
}

/**
 * handleThemeToggle() → void
 *
 * Handles the `click` event on the #theme-toggle button.
 *
 * Toggles AppState.theme between 'light' and 'dark', applies the new theme
 * to the DOM via applyTheme(), persists it via saveTheme(), and updates the
 * toggle button's visual indicator to reflect the active theme.
 *
 * Button indicator rules (Requirement 8.1):
 *   - When the new theme is 'dark': aria-pressed="true", icon "🌙", label "Switch to light mode"
 *   - When the new theme is 'light': aria-pressed="false", icon "☀️", label "Switch to dark mode"
 *
 * The button text shown to the user describes the *action* (what clicking will do next):
 *   - Currently light → button shows "🌙 Dark Mode"  (clicking will switch to dark)
 *   - Currently dark  → button shows "☀️ Light Mode" (clicking will switch to light)
 *
 * Requirements: 8.1, 8.2, 9.2
 */
function handleThemeToggle() {
  // --- Toggle the theme in AppState ---
  // Flip between the two valid values; anything unexpected defaults to 'dark'.
  AppState.theme = (AppState.theme === 'light') ? 'dark' : 'light';

  // --- Apply the new theme to the DOM (Req 8.2) ---
  // applyTheme() swaps the <body> class between 'theme-light' and 'theme-dark',
  // which triggers the CSS custom-property overrides defined in styles.css.
  applyTheme(AppState.theme);

  // --- Persist the preference to Local Storage (Req 8.2, 9.2) ---
  // saveTheme() silently ignores any storage failure (Req 9.2).
  saveTheme(AppState.theme);

  // --- Update the toggle button's visual indicator (Req 8.1) ---
  var btn = document.getElementById('theme-toggle');
  if (!btn) return;

  var iconSpan = btn.querySelector('.theme-icon');

  if (AppState.theme === 'dark') {
    // Dark mode is now active.
    // aria-pressed="true" signals the toggle is in its "on" (dark) state.
    btn.setAttribute('aria-pressed', 'true');
    // aria-label describes the action the button will perform next.
    btn.setAttribute('aria-label', 'Switch to light mode');
    // Icon and text show what clicking will do: switch to light.
    if (iconSpan) {
      iconSpan.textContent = '☀️';
    }
    btn.title = '☀️ Light Mode';
  } else {
    // Light mode is now active.
    // aria-pressed="false" signals the toggle is in its "off" (light) state.
    btn.setAttribute('aria-pressed', 'false');
    // aria-label describes the action the button will perform next.
    btn.setAttribute('aria-label', 'Switch to dark mode');
    // Icon and text show what clicking will do: switch to dark.
    if (iconSpan) {
      iconSpan.textContent = '🌙';
    }
    btn.title = '🌙 Dark Mode';
  }
}

/**
 * handleSpendingLimitChange() → void
 *
 * Handles the `input` event on the #spending-limit-input field.
 *
 * Three cases:
 *   1. Empty value — clears any error message, sets AppState.spendingLimit to
 *      null, persists null via saveSpendingLimit(), and re-renders highlights
 *      so all over-budget indicators are removed (Req 6.5).
 *   2. Non-empty, invalid value — renders the validation error message into the
 *      adjacent #spending-limit-error span and does NOT update AppState or
 *      Local Storage (Req 6.2).
 *   3. Non-empty, valid value — clears any error message, updates
 *      AppState.spendingLimit to the parsed number, persists it via
 *      saveSpendingLimit(), and re-renders highlights so all categories are
 *      immediately re-evaluated against the new limit (Req 6.4).
 *
 * Requirements: 6.1, 6.2, 6.4, 6.5, 9.3
 */
function handleSpendingLimitChange() {
  var limitInput = document.getElementById('spending-limit-input');
  var errorSpan  = document.getElementById('spending-limit-error');

  var value = limitInput ? limitInput.value : '';

  // Helper: clear the error message span.
  function clearError() {
    if (errorSpan) errorSpan.textContent = '';
  }

  // Case 1: Empty value — clear the spending limit entirely (Req 6.5).
  if (value === '') {
    clearError();
    AppState.spendingLimit = null;
    saveSpendingLimit(null);          // Persist null so the limit is gone on reload (Req 9.3).
    renderSpendingLimitHighlights();  // Remove all over-budget highlights immediately.
    return;
  }

  // Case 2 & 3: Non-empty value — validate before accepting.
  var result = validateSpendingLimit(value);

  if (!result.valid) {
    // Case 2: Invalid — show the error and leave AppState unchanged (Req 6.2).
    if (errorSpan) errorSpan.textContent = result.error;
    return;
  }

  // Case 3: Valid — commit the new limit and re-evaluate all categories (Req 6.4).
  clearError();
  AppState.spendingLimit = parseFloat(value.trim());
  saveSpendingLimit(AppState.spendingLimit); // Persist the new limit (Req 9.3).
  renderSpendingLimitHighlights();           // Re-evaluate highlights with the new limit.
}

/**
 * attachEventListeners() → void
 *
 * Wires up all user-interaction event listeners for the application.
 * Called once from initApp() after the initial render pass.
 *
 * Listeners attached:
 *   - submit  on #transaction-form   → handleAddTransaction(event)
 *   - click   on #transaction-list   → delegated delete via handleDeleteTransaction(id)
 *   - change  on #month-filter       → handleMonthFilterChange()
 *   - input   on #spending-limit-input → handleSpendingLimitChange()
 *   - click   on #theme-toggle       → handleThemeToggle()
 *
 * Requirements: 1.2, 3.2, 7.1, 8.1, 2.4
 */
function attachEventListeners() {
  // --- Transaction form submit (Req 1.2) ---
  // Pass the event object so handleAddTransaction() can call event.preventDefault().
  var form = document.getElementById('transaction-form');
  if (form) {
    form.addEventListener('submit', function (event) {
      handleAddTransaction(event);
    });
  }

  // --- Delegated delete click on transaction list (Req 3.2) ---
  // A single listener on the list container handles all delete buttons, even
  // those added after the initial render. We use closest('[data-id]') so that
  // clicks on any child element of the button still resolve to the button itself.
  var transactionList = document.getElementById('transaction-list');
  if (transactionList) {
    transactionList.addEventListener('click', function (event) {
      // Walk up the DOM from the click target to find the nearest element
      // carrying a data-id attribute (the delete button or one of its children).
      var target = event.target.closest('[data-id]');
      if (target) {
        var id = target.getAttribute('data-id');
        handleDeleteTransaction(id);
      }
    });
  }

  // --- Month filter change (Req 7.1) ---
  var monthFilter = document.getElementById('month-filter');
  if (monthFilter) {
    monthFilter.addEventListener('change', function () {
      handleMonthFilterChange();
    });
  }

  // --- Spending limit input (Req 6.1) ---
  var spendingLimitInput = document.getElementById('spending-limit-input');
  if (spendingLimitInput) {
    spendingLimitInput.addEventListener('input', function () {
      handleSpendingLimitChange();
    });
  }

  // --- Theme toggle click (Req 8.1) ---
  var themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      handleThemeToggle();
    });
  }
}

/**
 * initChart() → void
 *
 * Creates the single Chart.js pie chart instance and assigns it to the
 * module-level `pieChart` variable. Called once from initApp().
 *
 * The instance is never destroyed — subsequent data changes call
 * pieChart.data.datasets[0].data = [...] followed by pieChart.update()
 * (architecture constraint, Req 5.3).
 *
 * Chart configuration:
 *   - type: 'pie'
 *   - labels: ['Food', 'Transport', 'Fun']
 *   - backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56']
 *   - responsive: true
 *   - legend position: 'bottom'
 *   - tooltip callback: shows category name + percentage of total (Req 5.1)
 *
 * Requirements: 5.3, 8.3, 9.4, 9.5
 */
function initChart() {
  var canvas = document.getElementById('spending-chart');
  if (!canvas) return;

  // The Chart.js instance is stored in the module-level `pieChart` variable
  // (rather than a local variable) so that renderChart() can call
  // pieChart.update() on every subsequent data change without needing to
  // look up or recreate the instance. A local variable would be out of scope
  // by the time any event handler runs. Storing it at module level also lets
  // renderChart() detect whether Chart.js loaded successfully: if initChart()
  // bailed out early (e.g. CDN failure), `pieChart` remains null and
  // renderChart() shows the loading/error indicator instead of crashing.

  // Guard: if Chart.js failed to load from CDN, show an error in the loading
  // indicator and bail out gracefully without crashing (Req 11.5).
  if (typeof Chart === 'undefined') {
    var loadingEl = document.getElementById('chart-loading');
    if (loadingEl) {
      loadingEl.textContent = 'Chart library could not be loaded. Please check your internet connection.';
      loadingEl.style.display = 'flex';
    }
    return;
  }

  var ctx = canvas.getContext('2d');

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
        legend: {
          position: 'bottom'
        },
        tooltip: {
          callbacks: {
            // Show the category name and its percentage of the total spending.
            // context.dataset.data is the full array of values; context.parsed
            // is the numeric value for the hovered segment (Req 5.1).
            label: function (context) {
              var dataValues = context.dataset.data;
              var total = 0;
              for (var i = 0; i < dataValues.length; i++) {
                total += dataValues[i];
              }
              var value = context.parsed;
              var percentage = total > 0
                ? Math.round(value / total * 100) + '%'
                : '0%';
              return context.label + ': ' + percentage;
            }
          }
        }
      }
    }
  });
}

/**
 * initApp() → void
 *
 * Application bootstrap function. Called once when the script is first
 * executed. Restores persisted state, applies the saved theme before the
 * first paint, initialises the chart, performs the initial render of all
 * UI components, and wires up event listeners.
 *
 * Execution order matters:
 *   1. loadFromStorage()  — populate AppState from Local Storage (Req 9.4, 9.5)
 *   2. applyTheme()       — set <body> class before any visible content renders
 *                           to prevent a flash of the wrong theme (Req 8.3)
 *   3. initChart()        — create the Chart.js instance (must exist before
 *                           renderChart() tries to call pieChart.update())
 *   4. renderTransactionList()        — initial list render
 *   5. renderBalanceDisplay()         — initial balance render
 *   6. renderChart()                  — initial chart render
 *   7. renderSpendingLimitHighlights() — initial highlight pass
 *   8. attachEventListeners()         — wire up all user interactions
 *
 * Requirements: 2.4, 5.3, 8.3, 9.4, 9.5, 11.1
 */
function initApp() {
  // Restore all persisted data into AppState (transactions, theme, spendingLimit).
  loadFromStorage();

  // Apply the saved (or default) theme before any content is painted so there
  // is no flash of the wrong theme (Req 8.3).
  applyTheme(AppState.theme);

  // Create the Chart.js instance. Must happen before renderChart() is called
  // because renderChart() calls pieChart.update() when data is present.
  initChart();

  // Perform the initial render of all UI components.
  renderTransactionList();
  renderBalanceDisplay();
  renderChart();
  renderSpendingLimitHighlights();

  // Wire up all user-interaction event listeners.
  attachEventListeners();

  // Sync the theme toggle button's aria-pressed and aria-label to match the
  // theme that was loaded from storage. The HTML defaults to light-mode values,
  // but if the user had saved dark mode we need to update the button before the
  // first paint so assistive technologies see the correct state (Req 8.3, 10.1).
  var themeToggleBtn = document.getElementById('theme-toggle');
  if (themeToggleBtn) {
    var iconSpan = themeToggleBtn.querySelector('.theme-icon');
    if (AppState.theme === 'dark') {
      themeToggleBtn.setAttribute('aria-pressed', 'true');
      themeToggleBtn.setAttribute('aria-label', 'Switch to light mode');
      themeToggleBtn.title = '☀️ Light Mode';
      if (iconSpan) iconSpan.textContent = '☀️';
    } else {
      // Light theme is the default; HTML already has these values, but set
      // them explicitly to be safe in case the HTML ever changes.
      themeToggleBtn.setAttribute('aria-pressed', 'false');
      themeToggleBtn.setAttribute('aria-label', 'Switch to dark mode');
      themeToggleBtn.title = '🌙 Dark Mode';
      if (iconSpan) iconSpan.textContent = '☀️';
    }
  }
}

// =============================================================================
// Bootstrap — start the application
// =============================================================================

// Kick off the app. Because this script is loaded with `defer`, the DOM is
// fully parsed by the time this line executes, so all getElementById() calls
// inside initApp() are guaranteed to find their targets (Req 11.1).
initApp();
