# Implementation Plan: To-Do List Life Dashboard

## Overview

Implement a zero-dependency single-page web application delivered as three flat files (`index.html`, `style.css`, `script.js`) at the workspace root. All modules are defined inside `script.js` using the IIFE factory pattern. State is persisted entirely through `localStorage`. The build order starts with the HTML shell and CSS foundation, then layers in each JavaScript module, and wires everything together in the `App` bootstrap.

---

## Tasks

- [x] 1. Create `index.html` — semantic HTML shell
  - Write the full HTML document as specified in the design, including `<header>`, `.dashboard` grid with `.column--left` and `.column--right`, all widget cards, all input fields, error paragraphs, and `<script src="script.js">` at the end of `<body>`
  - Set `<html lang="en" data-theme="light">` so CSS theme selectors work on first load
  - Include all element IDs required by JavaScript: `#theme-toggle`, `#clock`, `#date-display`, `#greeting`, `#timer-display`, `#timer-start`, `#timer-stop`, `#timer-reset`, `#timer-input`, `#timer-save`, `#timer-error`, `#task-input`, `#task-add`, `#task-error`, `#sort-select`, `#task-list`, `#link-label`, `#link-url`, `#link-add`, `#link-error`, `#link-list`
  - _Requirements: 1.1–1.6, 2.1–2.8, 3.1–3.8, 4.1, 5.1–5.5, 6.1, 7.1–7.3_

- [x] 2. Create `style.css` — visual foundation and theming
  - [x] 2.1 Write CSS custom properties and theme blocks
    - Define `:root, [data-theme="light"]` with all seven `--color-*` variables from the design
    - Define `[data-theme="dark"]` override block with dark-palette values
    - _Requirements: 6.3, 6.4, 6.5_

  - [x] 2.2 Write layout and responsive grid styles
    - Style `.dashboard` as a two-column CSS grid (`grid-template-columns: 1fr 1fr`, `gap: 1.5rem`)
    - Add `@media (max-width: 767px)` block that sets `grid-template-columns: 1fr` for single-column stacking
    - Style `.header` as a flex row with space-between alignment
    - _Requirements: 7.1, 7.2_

  - [x] 2.3 Write card, typography, and component styles
    - Style `.card` with `background: var(--color-surface)`, `box-shadow`, `border-radius`, and `padding`
    - Style `.clock`, `.date`, `.greeting`, `.timer-display` with appropriate font sizes
    - Style `.task-list` and `.link-list` as unstyled `<ul>` items; style each `<li>` with flex layout for checkbox + label + buttons
    - Add `.task--done` rule applying `text-decoration: line-through` and muted colour
    - Style `.btn`, `.btn--primary`, `.btn--secondary`, `.btn--small`, `.btn--icon` variants
    - Style `.input`, `.select`, `.error-msg` (red colour, small font)
    - Add `:focus-visible` outlines on all interactive elements for keyboard accessibility
    - _Requirements: 3.6, 6.4, 6.5, 7.3_

- [x] 3. Create `script.js` — StorageService and uuid helper
  - Write the `uuid` helper function (uses `crypto.randomUUID()` with a `Date.now().toString(36)` fallback)
  - Write `StorageService` as a self-contained IIFE factory exposing `get(key, fallback)`, `set(key, value)`, `remove(key)` — all operations wrapped in try/catch for `localStorage` unavailability and malformed JSON
  - _Requirements: 3.1, 5.1, 7.4_

- [x] 4. Implement `ThemeModule`
  - [x] 4.1 Write ThemeModule IIFE
    - On `init()`: read `"theme"` from `StorageService` (default `"light"`), set `document.documentElement.dataset.theme`, and update the toggle button icon (☀️ for light, 🌙 for dark)
    - On `toggle()`: flip between `"light"` and `"dark"`, write new value via `StorageService.set`, update `dataset.theme` and button icon
    - Wire `#theme-toggle` click event inside `ThemeModule.init()` or via `App`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 4.2 Write property test for ThemeModule — Property 17: Theme Toggle Is an Involution
    - **Property 17: Theme Toggle Is an Involution**
    - **Validates: Requirements 6.2**
    - For any starting theme (`"light"` or `"dark"`), toggling twice SHALL restore `document.documentElement.dataset.theme` and `localStorage["theme"]` to the original value

- [x] 5. Implement `GreetingModule`
  - [x] 5.1 Write GreetingModule IIFE
    - Implement `formatTime(date)`: pad hours, minutes, seconds with `String.padStart(2, '0')` → `HH:MM:SS` string
    - Implement `formatDate(date)`: use `Date.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })`
    - Implement `getGreeting(hour)`: lookup table returning `"Good Morning"` (5–11), `"Good Afternoon"` (12–16), `"Good Evening"` (17–20), `"Good Night"` (21–23, 0–4)
    - On `init()`: run tick immediately, then start `setInterval` at 1 000 ms; each tick updates `#clock`, `#date-display`, `#greeting`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

  - [x] 5.2 Write property test for GreetingModule — Property 1: Time Formatter Output
    - **Property 1: Time Formatter Produces Valid HH:MM:SS Strings**
    - **Validates: Requirements 1.1**
    - For 100+ random `Date` objects, `formatTime(date)` SHALL match `^\d{2}:\d{2}:\d{2}$` with hours 00–23, minutes 00–59, seconds 00–59

  - [x] 5.3 Write property test for GreetingModule — Property 2: Greeting Covers All 24 Hours
    - **Property 2: Greeting Covers All 24 Hours Without Gap or Overlap**
    - **Validates: Requirements 1.3, 1.4, 1.5, 1.6**
    - For every integer in [0, 23], `getGreeting(hour)` SHALL return exactly one of the four greeting strings

- [ ] 6. Implement `TimerModule`
  - [x] 6.1 Write TimerModule IIFE — state machine and display
    - Load `timerDuration` from `StorageService` (default 25); initialise `remainingSeconds = timerDuration * 60`; display in `#timer-display` using `MM:SS` pad formatter
    - Implement `start()`: transition to `running` state, create `setInterval` (1 000 ms) that decrements `remainingSeconds` and updates display; on reaching 0 call `onExpiry()`
    - Implement `stop()`: clear interval, transition to `paused` state
    - Implement `reset()`: clear interval, restore `remainingSeconds = configuredDuration * 60`, update display, transition to `idle` state
    - Implement `onExpiry()`: clear interval, transition to `idle`, call `Notification.requestPermission()` then `new Notification('Focus session complete!')` with fallback to `window.alert()`
    - Wire `#timer-start`, `#timer-stop`, `#timer-reset` click events
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [x] 6.2 Write TimerModule duration save handler
    - Read `#timer-input` value; validate with `Number.isInteger(Number(value)) && Number(value) > 0`
    - On valid input: save to `StorageService` under `"timerDuration"`, update `configuredDuration`, reset display, clear error
    - On invalid input: show inline error in `#timer-error`, leave `localStorage` unchanged
    - Clear `#timer-error` when `#timer-input` value changes
    - Wire `#timer-save` click event
    - _Requirements: 2.2, 2.8_

  - [-] 6.3 Write property test for TimerModule — Property 3: Timer Duration Round-Trip
    - **Property 3: Timer Duration Persistence Round-Trip**
    - **Validates: Requirements 2.2**
    - For 100+ random positive integers `n`, saving `n` and reading back `localStorage.getItem("timerDuration")` SHALL yield `String(n)`

  - [-] 6.4 Write property test for TimerModule — Property 4: Timer Display Format
    - **Property 4: Timer Display Produces Valid MM:SS Strings**
    - **Validates: Requirements 2.3**
    - For 100+ random non-negative integers of seconds, the display formatter SHALL produce a string matching `^\d{2}:\d{2}$`

  - [-] 6.5 Write property test for TimerModule — Property 5: Invalid Timer Input Rejected
    - **Property 5: Invalid Timer Input Is Always Rejected**
    - **Validates: Requirements 2.8**
    - For a broad set of invalid inputs (empty string, `"0"`, `"-5"`, `"1.5"`, `"abc"`), the save handler SHALL show a non-empty error and leave `localStorage["timerDuration"]` unchanged

- [x] 7. Checkpoint — Verify HTML, CSS, ThemeModule, GreetingModule, TimerModule
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement `TaskModule`
  - [x] 8.1 Write TaskModule IIFE — core CRUD and render
    - On `init()`: load `tasks` array from `StorageService` (default `[]`); call `render()`
    - Implement `add(label)`: trim; if empty → error; case-insensitive duplicate check → "Task already exists" error; create `{ id: uuid(), label, done: false }`, push, save, render, clear error
    - Implement `toggle(id)`: flip `done` on matching task, save, render
    - Implement `delete(id)`: filter out task, save, render
    - Implement `edit(id, newLabel)`: replace `label` on matching task, save, render
    - Implement `getSorted()`: return view copy sorted per `sortOrder` (`"none"` = insertion order, `"alpha"` = case-insensitive `localeCompare`, `"status"` = incomplete first, stable)
    - Implement `render()`: clear `#task-list`, build `<li>` elements from `getSorted()` — each with a checkbox (done toggle), label span (editable on click of edit button), edit button, delete button; completed tasks receive class `task--done`
    - Wire `#task-add` click, `#task-input` keydown (Enter), `#task-input` input (clear error), `#sort-select` change
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 8.2 Write property test for TaskModule — Property 6: Task Persistence Round-Trip
    - **Property 6: Task Persistence Round-Trip**
    - **Validates: Requirements 3.1**
    - For 100+ random arrays of Task objects, stringify → store → parse SHALL yield arrays with identical `id`, `label`, `done`

  - [x] 8.3 Write property test for TaskModule — Property 7: Adding Valid Task Grows List
    - **Property 7: Adding a Valid Task Grows the List**
    - **Validates: Requirements 3.2**
    - For 100+ random non-empty labels that don't match existing tasks, `TaskModule.add(label)` SHALL increase list length by exactly 1 and the new task SHALL have `done === false`

  - [x] 8.4 Write property test for TaskModule — Property 8: Duplicate Labels Rejected
    - **Property 8: Duplicate Labels Are Always Rejected**
    - **Validates: Requirements 3.3**
    - For 100+ existing labels with random casing variants, `add()` SHALL reject them, leave list length unchanged, and display "Task already exists"

  - [x] 8.5 Write property test for TaskModule — Property 9: Done Toggle Is Involution
    - **Property 9: Done Toggle Is an Involution**
    - **Validates: Requirements 3.6**
    - For 100+ tasks with random initial `done` values, toggling twice SHALL restore the original `done` value

  - [x] 8.6 Write property test for TaskModule — Property 10: Deleting Task Removes It
    - **Property 10: Deleting a Task Removes It From the List**
    - **Validates: Requirements 3.7**
    - For 100+ non-empty task lists and randomly chosen tasks, `delete(id)` SHALL remove exactly that task and reduce list length by 1

  - [~] 8.7 Write property test for TaskModule — Property 11: Alphabetical Sort Ordered
    - **Property 11: Alphabetical Sort Produces Correct Ordering**
    - **Validates: Requirements 4.2**
    - For 100+ random task lists, applying alpha sort SHALL produce a list where every adjacent pair satisfies `a.label.toLowerCase() <= b.label.toLowerCase()`

  - [~] 8.8 Write property test for TaskModule — Property 12: Status Sort Incomplete First
    - **Property 12: Status Sort Places All Incomplete Tasks Before Completed Tasks**
    - **Validates: Requirements 4.3**
    - For 100+ task lists with mixed `done` states, status sort SHALL produce a list with no `done === true` task before any `done === false` task

  - [~] 8.9 Write property test for TaskModule — Property 13: Sorting Does Not Mutate LocalStorage
    - **Property 13: Sorting Does Not Mutate LocalStorage Order**
    - **Validates: Requirements 4.5**
    - For 100+ task lists and random sort selections, `localStorage["tasks"]` SHALL always reflect the original insertion order

- [ ] 9. Implement `QuickLinksModule`
  - [~] 9.1 Write QuickLinksModule IIFE — CRUD and render
    - On `init()`: load `links` array from `StorageService` (default `[]`); call `render()`
    - Implement `add(label, url)`: trim label (if empty → error); validate url with `new URL(url)` in try/catch (if throws → inline error); create `{ id: uuid(), label, url }`, push, save, render, clear error
    - Implement `delete(id)`: filter out link, save, render
    - Implement `render()`: clear `#link-list`, build `<li>` elements each containing `<a href="..." target="_blank" rel="noopener noreferrer">label</a>` plus a delete button
    - Wire `#link-add` click, `#link-label` and `#link-url` input events (clear error)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [~] 9.2 Write property test for QuickLinksModule — Property 14: Quick Links Round-Trip
    - **Property 14: Quick Links Persistence Round-Trip**
    - **Validates: Requirements 5.1**
    - For 100+ random QuickLink arrays, stringify → store → parse SHALL yield identical `id`, `label`, `url` fields

  - [~] 9.3 Write property test for QuickLinksModule — Property 15: Adding Valid Link Grows List
    - **Property 15: Adding a Valid Quick Link Grows the List**
    - **Validates: Requirements 5.2**
    - For 100+ valid `{label, url}` pairs (URL accepted by `new URL()`), `add()` SHALL increase list length by exactly 1

  - [~] 9.4 Write property test for QuickLinksModule — Property 16: Deleting Link Removes It
    - **Property 16: Deleting a Quick Link Removes It From the List**
    - **Validates: Requirements 5.5**
    - For 100+ non-empty link lists and randomly chosen links, `delete(id)` SHALL remove exactly that link and reduce list length by 1

- [~] 10. Create `App` bootstrap and wire all modules
  - Write the `App` IIFE that runs inside a `DOMContentLoaded` listener
  - Call `ThemeModule.init()`, `GreetingModule.init()`, `TimerModule.init()`, `TaskModule.init()`, `QuickLinksModule.init()` in order
  - Ensure all module events are active and the page is fully functional after this step
  - _Requirements: all_

- [~] 11. Create `tests/tests.js` — vanilla JS test harness and all tests
  - Write a minimal test runner (no external framework) with `describe`, `it`, `assert`, `property` helpers and a results summary
  - Write unit/example tests for: greeting messages at hours 5, 11, 12, 16, 17, 20, 21, 0, 4; timer default 25 min; state transitions (start → running, stop → paused, reset → idle); expiry alert fallback; empty/whitespace task rejection; in-place edit persistence; quick link `target="_blank"` and `rel` attribute; theme persistence on load; responsive breakpoint CSS assertion
  - Write all 17 property-based tests (P1–P17) with 100+ iterations each, tagged with feature name and property number
  - Create `tests/index.html` that loads `tests/tests.js` and renders the results in the browser
  - _Requirements: all_

- [~] 12. Final checkpoint — Ensure all tests pass
  - Open `tests/index.html` in a browser and confirm all unit and property tests show as passed, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- All three files (`index.html`, `style.css`, `script.js`) are placed directly at `d:\PKL\KIRO\` — no subdirectories for app files
- Test files live in `d:\PKL\KIRO\tests\`
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests (P1–P17) validate universal correctness invariants defined in the design
- Unit tests validate concrete scenarios and edge cases
- The `StorageService` try/catch ensures the app degrades gracefully if `localStorage` is unavailable

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1", "3"] },
    { "id": 1, "tasks": ["1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["4.1", "5.1", "6.1"] },
    { "id": 3, "tasks": ["4.2", "5.2", "5.3", "6.2"] },
    { "id": 4, "tasks": ["6.3", "6.4", "6.5", "8.1"] },
    { "id": 5, "tasks": ["8.2", "8.3", "8.4", "8.5", "8.6", "8.7", "8.8", "8.9", "9.1"] },
    { "id": 6, "tasks": ["9.2", "9.3", "9.4", "10"] },
    { "id": 7, "tasks": ["11"] }
  ]
}
```
