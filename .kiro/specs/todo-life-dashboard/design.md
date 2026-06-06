# Design Document — To-Do List Life Dashboard

## Overview

The To-Do List Life Dashboard is a zero-dependency, single-page web application delivered as three flat files: `index.html`, `style.css`, and `script.js`. All state is kept in the browser's `localStorage`. The page is built around a responsive two-column layout that collapses to a single column on narrow viewports.

---

## Architecture

```
index.html          — structure & semantic HTML shell
style.css           — all visual styles, CSS custom properties for theming, media queries
script.js           — all behaviour, split into self-contained modules (IIFE pattern)
localStorage        — sole persistence layer, no network requests
```

### Module Breakdown (script.js)

| Module | Responsibility |
|---|---|
| `StorageService` | Thin wrapper around `localStorage` — `get`, `set`, `remove` with JSON (de)serialisation |
| `ThemeModule` | Reads/writes theme key, toggles `data-theme` attribute on `<html>` |
| `GreetingModule` | Updates time/date display, derives greeting from current hour, drives `setInterval` clock |
| `TimerModule` | Manages timer state machine (idle → running → paused → idle), handles notifications |
| `TaskModule` | CRUD for tasks, in-place edit, sort-view logic, syncs with `StorageService` |
| `QuickLinksModule` | CRUD for quick links, URL validation, syncs with `StorageService` |
| `App` | Bootstraps all modules in DOMContentLoaded, wires shared DOM events |

Each module is an immediately-invoked factory returning a plain object with a public API. Modules communicate only through direct function calls — no global mutable state outside each module's closure.

---

## Data Models

### Task

```js
{
  id:    String,   // crypto.randomUUID() or Date.now().toString()
  label: String,   // user-provided text, trimmed
  done:  Boolean   // completion status, default false
}
```

localStorage key: `"tasks"` — stored as `JSON.stringify(Task[])`.

### Quick Link

```js
{
  id:    String,
  label: String,   // user-provided display name, trimmed
  url:   String    // validated URL string
}
```

localStorage key: `"quickLinks"` — stored as `JSON.stringify(QuickLink[])`.

### Persisted Scalar Keys

| Key | Type | Default |
|---|---|---|
| `"timerDuration"` | Number (minutes) | `25` |
| `"theme"` | `"light"` \| `"dark"` | `"light"` |

---

## Components and Interfaces

### StorageService

```js
const StorageService = (() => {
  const get = (key, fallback = null) => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  };
  const set = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const remove = (key) => localStorage.removeItem(key);
  return { get, set, remove };
})();
```

### ThemeModule

- On init: reads `"theme"` from storage (default `"light"`), sets `document.documentElement.dataset.theme`.
- Toggle: flips between `"light"` and `"dark"`, writes to storage, updates `dataset.theme`.
- The toggle button icon changes (☀️ / 🌙) to reflect the active theme.

### GreetingModule

- `setInterval` ticks every 1 000 ms.
- Time formatter: pads hours, minutes, seconds with `String.padStart(2, '0')`.
- Date formatter: uses `Date.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })`.
- Greeting lookup table by hour range:

```js
const getGreeting = (hour) => {
  if (hour >= 5  && hour <= 11) return 'Good Morning';
  if (hour >= 12 && hour <= 16) return 'Good Afternoon';
  if (hour >= 17 && hour <= 20) return 'Good Evening';
  return 'Good Night'; // 21-23, 0-4
};
```

### TimerModule

State machine with three states: `idle`, `running`, `paused`.

```
idle ──[start]──► running ──[stop]──► paused
 ▲                   │                  │
 └──────[reset]──────┘   ──[start]──► running
 └──────────────────[reset]────────────┘
running ──[00:00 reached]──► idle + alert
```

- Duration is loaded from `"timerDuration"` key (default 25 min → 1 500 s).
- `setInterval` with 1 000 ms tick decrements `remainingSeconds`.
- Reset restores `remainingSeconds = configuredDuration * 60`.
- On expiry: clears interval, calls `Notification.requestPermission()` then `new Notification(...)`, falls back to `window.alert()` if permission denied.
- Duration input validation: `Number.isInteger(Number(value)) && Number(value) > 0`.

### TaskModule

Internal state: `tasks[]` (loaded from storage on init), `sortOrder` (`"none"` | `"alpha"` | `"status"`).

**add(label)**
1. Trim label; if empty → show inline error.
2. Case-insensitive duplicate check; if match → show "Task already exists".
3. Create `{ id: uuid(), label, done: false }`, push to `tasks`, save, re-render.

**toggle(id)** — flip `done` boolean, save, re-render.

**edit(id, newLabel)** — replace `label` on matching task, save, re-render.

**delete(id)** — filter out task, save, re-render.

**getSorted()** — returns a copy of `tasks` sorted per `sortOrder`:
- `"alpha"`: `localeCompare` case-insensitive.
- `"status"`: incomplete (`done === false`) first, stable within each group.
- `"none"`: original insertion order.

The sort only affects the rendered list — `tasks[]` in memory and in storage always retains insertion order.

**render()** — clears `<ul>` and appends `<li>` elements from `getSorted()`.  
Each `<li>` contains: checkbox (done toggle), label span, edit button, delete button.  
Completed tasks get class `task--done` (CSS applies `text-decoration: line-through`).

### QuickLinksModule

Internal state: `links[]` (loaded from storage on init).

**add(label, url)**
1. Trim label; if empty → inline error.
2. Validate URL using `new URL(url)` wrapped in try/catch; if throws → inline error.
3. Create `{ id: uuid(), label, url }`, push, save, re-render.

**delete(id)** — filter out link, save, re-render.

**render()** — clears panel, appends `<a target="_blank" rel="noopener noreferrer">` elements plus delete buttons.

---

## HTML Structure

```html
<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Life Dashboard</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="header">
    <span class="header__title">Life Dashboard</span>
    <button id="theme-toggle" class="btn btn--icon" aria-label="Toggle theme">🌙</button>
  </header>

  <main class="dashboard">
    <!-- Left Column -->
    <section class="column column--left">
      <!-- Greeting Widget -->
      <div class="card" id="greeting-widget">
        <div id="clock" class="clock"></div>
        <div id="date-display" class="date"></div>
        <div id="greeting" class="greeting"></div>
      </div>

      <!-- Focus Timer -->
      <div class="card" id="focus-timer">
        <h2 class="card__title">Focus Timer</h2>
        <div id="timer-display" class="timer-display">25:00</div>
        <div class="timer-controls">
          <button id="timer-start" class="btn btn--primary">Start</button>
          <button id="timer-stop"  class="btn btn--secondary">Stop</button>
          <button id="timer-reset" class="btn btn--secondary">Reset</button>
        </div>
        <div class="timer-config">
          <input id="timer-input" type="number" min="1" placeholder="Duration (min)" class="input">
          <button id="timer-save"  class="btn btn--small">Set</button>
        </div>
        <p id="timer-error" class="error-msg" aria-live="polite"></p>
      </div>
    </section>

    <!-- Right Column -->
    <section class="column column--right">
      <!-- To-Do List -->
      <div class="card" id="todo-section">
        <h2 class="card__title">To-Do List</h2>
        <div class="task-input-row">
          <input id="task-input" type="text" placeholder="New task..." class="input input--grow">
          <button id="task-add" class="btn btn--primary">Add</button>
        </div>
        <p id="task-error" class="error-msg" aria-live="polite"></p>
        <div class="sort-row">
          <label for="sort-select" class="label--small">Sort:</label>
          <select id="sort-select" class="select">
            <option value="none">Default</option>
            <option value="alpha">A–Z</option>
            <option value="status">By Status</option>
          </select>
        </div>
        <ul id="task-list" class="task-list" aria-label="Task list"></ul>
      </div>

      <!-- Quick Links -->
      <div class="card" id="quick-links-section">
        <h2 class="card__title">Quick Links</h2>
        <div class="link-input-row">
          <input id="link-label" type="text" placeholder="Label" class="input">
          <input id="link-url"   type="url"  placeholder="https://..." class="input">
          <button id="link-add"  class="btn btn--primary">Add</button>
        </div>
        <p id="link-error" class="error-msg" aria-live="polite"></p>
        <ul id="link-list" class="link-list" aria-label="Quick links list"></ul>
      </div>
    </section>
  </main>

  <script src="script.js"></script>
</body>
</html>
```

---

## CSS Architecture

Uses CSS custom properties on `[data-theme]` for all colours. A single `:root` block sets light-mode values; a `[data-theme="dark"]` block overrides them.

```css
:root, [data-theme="light"] {
  --color-bg:       #f5f5f5;
  --color-surface:  #ffffff;
  --color-text:     #1a1a1a;
  --color-muted:    #666666;
  --color-primary:  #4f6ef7;
  --color-danger:   #e53e3e;
  --color-border:   #e2e8f0;
  --color-shadow:   rgba(0,0,0,0.08);
}

[data-theme="dark"] {
  --color-bg:       #0f1117;
  --color-surface:  #1a1d27;
  --color-text:     #e2e8f0;
  --color-muted:    #a0aec0;
  --color-primary:  #7b93f5;
  --color-danger:   #fc8181;
  --color-border:   #2d3748;
  --color-shadow:   rgba(0,0,0,0.3);
}
```

### Responsive Layout

```css
.dashboard {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
  padding: 1.5rem;
}

@media (max-width: 767px) {
  .dashboard {
    grid-template-columns: 1fr;
  }
}
```

Cards use `box-shadow`, `border-radius`, and `padding` for a clean elevated look. All interactive elements have `:focus-visible` outlines for keyboard accessibility.

---

## Error Handling

| Scenario | Behaviour |
|---|---|
| `localStorage` unavailable | `StorageService.get` returns fallback; `set` fails silently (app still works in-memory) |
| Malformed JSON in storage | `JSON.parse` in try/catch returns fallback array/value |
| Invalid timer duration | Inline `<p id="timer-error">` shows message; localStorage unchanged |
| Empty/duplicate task | Inline `<p id="task-error">` shows message; tasks array unchanged |
| Invalid quick-link URL | Inline `<p id="link-error">` shows message; links array unchanged |
| Notification permission denied | Falls back to `window.alert()` |

Inline error messages are cleared on the next successful action or when the input field changes.

---

## UUID Generation

```js
const uuid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Time Formatter Produces Valid HH:MM:SS Strings

*For any* `Date` object, the time-formatting function SHALL produce a string matching the pattern `^\d{2}:\d{2}:\d{2}$` where hours are 00–23, minutes 00–59, and seconds 00–59.

**Validates: Requirements 1.1**

---

### Property 2: Greeting Covers All 24 Hours Without Gap or Overlap

*For any* integer hour in [0, 23], the `getGreeting` function SHALL return exactly one of `"Good Morning"`, `"Good Afternoon"`, `"Good Evening"`, or `"Good Night"` — every hour maps to exactly one greeting with no unhandled values.

**Validates: Requirements 1.3, 1.4, 1.5, 1.6**

---

### Property 3: Timer Duration Persistence Round-Trip

*For any* positive integer `n` (in minutes), saving `n` as the timer duration and then reading `localStorage.getItem("timerDuration")` SHALL yield `String(n)`, confirming the value is faithfully stored and retrievable.

**Validates: Requirements 2.2**

---

### Property 4: Timer Display Produces Valid MM:SS Strings

*For any* non-negative integer number of seconds `s`, the timer-display formatter SHALL produce a string matching `^\d{2}:\d{2}$` where minutes and seconds are each zero-padded to two digits.

**Validates: Requirements 2.3**

---

### Property 5: Invalid Timer Input Is Always Rejected

*For any* input string that is not a positive integer (empty string, `"0"`, negative numbers, decimals, non-numeric text), the timer-save handler SHALL display a non-empty inline error message and leave `localStorage["timerDuration"]` unchanged.

**Validates: Requirements 2.8**

---

### Property 6: Task Persistence Round-Trip

*For any* array of Task objects, serialising the array into `localStorage["tasks"]` via `JSON.stringify` and then reading it back via `JSON.parse(localStorage.getItem("tasks"))` SHALL produce an array of tasks with identical `id`, `label`, and `done` fields.

**Validates: Requirements 3.1**

---

### Property 7: Adding a Valid Task Grows the List

*For any* existing task list and any non-empty task label that does not (case-insensitively) match an existing label, calling `TaskModule.add(label)` SHALL increase the rendered task list length by exactly 1 and the new task SHALL have `done === false` with a non-empty `id`.

**Validates: Requirements 3.2**

---

### Property 8: Duplicate Labels Are Always Rejected

*For any* task label already present in the task list, submitting the same label in any casing variant (upper, lower, mixed) SHALL be rejected: the task list length SHALL remain unchanged and the inline error message SHALL equal `"Task already exists"`.

**Validates: Requirements 3.3**

---

### Property 9: Done Toggle Is an Involution (Double-Toggle Returns to Original)

*For any* task, toggling its `done` status twice in succession SHALL leave the task with its original `done` value — confirming the toggle is its own inverse.

**Validates: Requirements 3.6**

---

### Property 10: Deleting a Task Removes It From the List

*For any* non-empty task list and any task `t` in that list, calling `TaskModule.delete(t.id)` SHALL result in a task list that does not contain a task with `id === t.id` and has exactly one fewer item than before.

**Validates: Requirements 3.7**

---

### Property 11: Alphabetical Sort Produces Correct Ordering

*For any* task list, applying the alphabetical sort option SHALL produce a rendered list where for every adjacent pair of tasks `(tasks[i], tasks[i+1])`, `tasks[i].label.toLowerCase() <= tasks[i+1].label.toLowerCase()`.

**Validates: Requirements 4.2**

---

### Property 12: Status Sort Places All Incomplete Tasks Before Completed Tasks

*For any* task list, applying the By Status sort option SHALL produce a rendered list where no task with `done === true` appears before any task with `done === false`.

**Validates: Requirements 4.3**

---

### Property 13: Sorting Does Not Mutate LocalStorage Order

*For any* task list and any sort option selected, the JSON array stored in `localStorage["tasks"]` SHALL preserve the original insertion order regardless of which sort view is active.

**Validates: Requirements 4.5**

---

### Property 14: Quick Links Persistence Round-Trip

*For any* array of Quick Link objects, serialising to `localStorage["quickLinks"]` and deserialising back SHALL produce an array with identical `id`, `label`, and `url` fields.

**Validates: Requirements 5.1**

---

### Property 15: Adding a Valid Quick Link Grows the List

*For any* non-empty label and valid URL string (accepted by `new URL()`), calling `QuickLinksModule.add(label, url)` SHALL increase the quick links list length by exactly 1.

**Validates: Requirements 5.2**

---

### Property 16: Deleting a Quick Link Removes It From the List

*For any* non-empty quick links list and any link `l` in it, calling `QuickLinksModule.delete(l.id)` SHALL result in a list that does not contain `l.id` and has exactly one fewer item.

**Validates: Requirements 5.5**

---

### Property 17: Theme Toggle Is an Involution

*For any* active theme (`"light"` or `"dark"`), toggling the theme twice SHALL restore `document.documentElement.dataset.theme` to its original value and write the original value back to `localStorage["theme"]`.

**Validates: Requirements 6.2**


---

## Testing Strategy

### Dual Testing Approach

Both unit/example-based tests and property-based tests are used to achieve comprehensive coverage.

**Unit / Example Tests** — verify specific, concrete scenarios:
- Greeting messages for representative hours (5, 11, 12, 16, 17, 20, 21, 0, 4)
- Timer default duration when no localStorage value exists
- Timer state transitions: start → running, stop → paused, reset → idle
- Timer expiry at exactly 00:00 triggers notification fallback
- Empty task label rejected; whitespace-only label rejected
- In-place task edit persists the updated label
- Quick link opens with `target="_blank"` and `rel="noopener noreferrer"`
- Theme persistence on page load (stored value applied; missing value defaults to `"light"`)
- Responsive layout: CSS grid changes from two columns to one at 767 px breakpoint

**Property-Based Tests** — verify universal invariants across generated inputs (minimum 100 iterations per property):

| Property | Module | Generator |
|---|---|---|
| P1 — Time formatter output matches `HH:MM:SS` | GreetingModule | Random `Date` objects |
| P2 — Greeting covers all 24 hours | GreetingModule | Random integer in [0, 23] |
| P3 — Timer duration round-trip | TimerModule | Random positive integer minutes |
| P4 — Timer display output matches `MM:SS` | TimerModule | Random non-negative integer seconds |
| P5 — Invalid timer input rejected | TimerModule | Random non-positive / non-integer strings |
| P6 — Task persistence round-trip | TaskModule | Random arrays of Task objects |
| P7 — Adding valid task grows list by 1 | TaskModule | Random non-empty labels |
| P8 — Duplicate label always rejected | TaskModule | Random labels + casing variants |
| P9 — Done toggle is involution | TaskModule | Random task + random initial state |
| P10 — Deleting task removes it | TaskModule | Random non-empty task lists |
| P11 — Alphabetical sort ordered | TaskModule | Random task lists |
| P12 — Status sort incomplete-first | TaskModule | Random task lists with mixed done states |
| P13 — Sort does not mutate localStorage | TaskModule | Random task lists + random sort choice |
| P14 — Quick links persistence round-trip | QuickLinksModule | Random arrays of QuickLink objects |
| P15 — Adding valid link grows list by 1 | QuickLinksModule | Random valid {label, url} pairs |
| P16 — Deleting link removes it | QuickLinksModule | Random non-empty link lists |
| P17 — Theme toggle is involution | ThemeModule | Random initial theme value |

Each property-based test should be tagged: **Feature: todo-life-dashboard, Property N: \<property_text\>**

### Test File Location

All tests reside in a single `tests/` directory at the project root (or inline in a `tests.js` file) using a minimal vanilla JS test harness — no external test framework required. Property tests use a simple shrinking-free random generator seeded from `Math.random`.
