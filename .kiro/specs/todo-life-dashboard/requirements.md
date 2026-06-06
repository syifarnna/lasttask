# Requirements Document

## Introduction

The To-Do List Life Dashboard is a single-page web application built with plain HTML, CSS, and Vanilla JavaScript. It provides users with a personal productivity hub accessible entirely in the browser, requiring no server or external dependencies. All state is persisted in the browser's LocalStorage. The layout presents two side-by-side columns: the left column contains the Greeting widget and Focus Timer; the right column contains the To-Do List and Quick Links manager. The application supports a light/dark mode toggle whose preference is also persisted.

## Glossary

- **Dashboard**: The single-page web application described in this document (`index.html`).
- **Greeting Widget**: The UI component that displays the current time, date, and a dynamic greeting message.
- **Focus Timer**: The configurable countdown timer component based on the Pomodoro technique.
- **Timer Duration**: The user-configured length of a Focus Timer session, stored in LocalStorage.
- **Task**: A to-do item consisting of at minimum a text label and a completion status.
- **Task List**: The collection of all Tasks displayed and managed in the Dashboard.
- **Quick Link**: A user-saved favourite website entry consisting of a label and a URL.
- **Quick Links Panel**: The UI component that displays and manages Quick Links.
- **LocalStorage**: The browser's `window.localStorage` API used for all client-side data persistence.
- **Theme**: The visual colour scheme of the Dashboard, either `light` or `dark`.
- **Sort Order**: The current ordering applied to the Task List (`none`, `alpha`, or `status`).

---

## Requirements

### Requirement 1 — Greeting Widget

**User Story:** As a user, I want to see the current time, date, and a contextual greeting so that I have a quick sense of time when I open the Dashboard.

#### Acceptance Criteria

1. THE Greeting Widget SHALL display the current time in HH:MM:SS format, updated every second.
2. THE Greeting Widget SHALL display the current full date (e.g., Monday, 14 July 2025).
3. WHEN the local hour is between 05:00 and 11:59, THE Greeting Widget SHALL display the message "Good Morning".
4. WHEN the local hour is between 12:00 and 16:59, THE Greeting Widget SHALL display the message "Good Afternoon".
5. WHEN the local hour is between 17:00 and 20:59, THE Greeting Widget SHALL display the message "Good Evening".
6. WHEN the local hour is between 21:00 and 04:59, THE Greeting Widget SHALL display the message "Good Night".

---

### Requirement 2 — Focus Timer

**User Story:** As a user, I want a configurable countdown timer so that I can run focused work sessions of my preferred duration.

#### Acceptance Criteria

1. THE Focus Timer SHALL default to a duration of 25 minutes when no user-configured value exists in LocalStorage.
2. WHEN a user enters a positive integer duration (in minutes) and saves it, THE Focus Timer SHALL store the value in LocalStorage under the key `timerDuration` and apply it as the new countdown start value.
3. THE Focus Timer SHALL display the remaining time in MM:SS format.
4. WHEN the user activates the Start control, THE Focus Timer SHALL begin counting down from the current remaining time at one-second intervals.
5. WHEN the user activates the Stop control, THE Focus Timer SHALL pause the countdown and retain the remaining time.
6. WHEN the user activates the Reset control, THE Focus Timer SHALL stop the countdown and restore the remaining time to the configured Timer Duration.
7. WHEN the countdown reaches 00:00, THE Focus Timer SHALL stop automatically and display a browser notification or visible alert indicating the session is complete.
8. IF the user enters a duration that is not a positive integer, THEN THE Focus Timer SHALL display an inline validation error and reject the input without modifying LocalStorage.

---

### Requirement 3 — To-Do List

**User Story:** As a user, I want to add, edit, complete, and delete tasks so that I can track my daily to-dos within the Dashboard.

#### Acceptance Criteria

1. THE Task List SHALL persist all Tasks in LocalStorage under the key `tasks` as a JSON array.
2. WHEN the user submits a non-empty task label, THE Task List SHALL add a new Task with a unique identifier, the provided label, and a completion status of `false`.
3. WHEN the user submits a task label that is identical (case-insensitive) to an existing Task label, THE Task List SHALL reject the input and display the inline error message "Task already exists".
4. IF the user submits an empty task label, THEN THE Task List SHALL display an inline validation error and not add a Task.
5. WHEN the user activates the Edit control on a Task, THE Task List SHALL allow the user to modify the Task label in-place and save the updated label on confirmation.
6. WHEN the user activates the Done toggle on a Task, THE Task List SHALL toggle the Task's completion status between `true` and `false` and visually distinguish completed Tasks (e.g., strikethrough).
7. WHEN the user activates the Delete control on a Task, THE Task List SHALL remove the Task from the Task List and update LocalStorage.
8. THE Task List SHALL update LocalStorage whenever a Task is added, edited, toggled, or deleted.

---

### Requirement 4 — Task Sorting

**User Story:** As a user, I want to sort my tasks alphabetically or by completion status so that I can organise my view without losing any tasks.

#### Acceptance Criteria

1. THE Task List SHALL provide a Sort control with the options: Default (insertion order), Alphabetical (A–Z), and By Status (incomplete first).
2. WHEN the user selects the Alphabetical sort option, THE Task List SHALL render Tasks in case-insensitive ascending alphabetical order by label.
3. WHEN the user selects the By Status sort option, THE Task List SHALL render incomplete Tasks before completed Tasks, preserving insertion order within each group.
4. WHEN the user selects the Default sort option, THE Task List SHALL render Tasks in their original insertion order.
5. THE Task List SHALL apply sorting to the rendered view only and SHALL NOT alter the stored order of Tasks in LocalStorage.

---

### Requirement 5 — Quick Links

**User Story:** As a user, I want to save and access favourite website links so that I can navigate to them quickly from the Dashboard.

#### Acceptance Criteria

1. THE Quick Links Panel SHALL persist all Quick Links in LocalStorage under the key `quickLinks` as a JSON array.
2. WHEN the user submits a Quick Link with a non-empty label and a valid URL, THE Quick Links Panel SHALL add the Quick Link and update LocalStorage.
3. IF the user submits a Quick Link with an empty label or an invalid URL, THEN THE Quick Links Panel SHALL display an inline validation error and not add the Quick Link.
4. WHEN the user activates a Quick Link, THE Dashboard SHALL open the associated URL in a new browser tab.
5. WHEN the user activates the Delete control on a Quick Link, THE Quick Links Panel SHALL remove the Quick Link and update LocalStorage.

---

### Requirement 6 — Light/Dark Mode

**User Story:** As a user, I want to toggle between light and dark colour themes so that the Dashboard is comfortable to use in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a Theme toggle control visible at all times.
2. WHEN the user activates the Theme toggle, THE Dashboard SHALL switch the active Theme between `light` and `dark` and persist the chosen value in LocalStorage under the key `theme`.
3. WHEN the Dashboard loads, THE Dashboard SHALL read the `theme` value from LocalStorage and apply the corresponding Theme before rendering content; if no value exists, THE Dashboard SHALL apply the `light` Theme by default.
4. WHILE the `dark` Theme is active, THE Dashboard SHALL apply a dark background and light foreground colour palette to all UI components.
5. WHILE the `light` Theme is active, THE Dashboard SHALL apply a light background and dark foreground colour palette to all UI components.

---

### Requirement 7 — Layout and Responsiveness

**User Story:** As a user, I want the Dashboard to be readable and usable on both desktop and mobile screen sizes so that I can access it from any device.

#### Acceptance Criteria

1. THE Dashboard SHALL render in a two-column side-by-side layout on viewports 768 px wide or wider, with the Greeting Widget and Focus Timer in the left column and the Task List and Quick Links Panel in the right column.
2. WHEN the viewport width is less than 768 px, THE Dashboard SHALL stack all columns into a single vertical column.
3. THE Dashboard SHALL be implemented using only HTML, CSS, and Vanilla JavaScript with no external frameworks, libraries, or CDN resources.
4. THE Dashboard SHALL store and retrieve all persistent data exclusively through the browser's LocalStorage API with no network requests.
