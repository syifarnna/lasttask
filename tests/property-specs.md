# Property-Based Test Specifications
# Feature: todo-life-dashboard

This file documents property-based test specifications for the To-Do List Life Dashboard.
These properties are implemented in `tests/tests.js` (Task 11).

---

## Property 1: Time Formatter Produces Valid HH:MM:SS Strings
Feature: todo-life-dashboard
Validates: Requirements 1.1
Description: For 100+ random Date objects, formatTime(date) SHALL match ^\d{2}:\d{2}:\d{2}$ with hours 00–23, minutes 00–59, seconds 00–59.
Generator: Random Date objects spanning full year range (e.g. new Date(Math.random() * 1e13))

## Property 2: Greeting Covers All 24 Hours Without Gap or Overlap
Feature: todo-life-dashboard
Validates: Requirements 1.3, 1.4, 1.5, 1.6
Description: For every integer in [0, 23], getGreeting(hour) SHALL return exactly one of "Good Morning", "Good Afternoon", "Good Evening", "Good Night" — no unhandled values.
Generator: Iterate all 24 integers 0–23 (exhaustive, not random)

## Property 17: Theme Toggle Is an Involution
Feature: todo-life-dashboard
Validates: Requirements 6.2
Description: For any starting theme ("light" or "dark"), toggling twice SHALL restore document.documentElement.dataset.theme and localStorage["theme"] to the original value.
Generator: Iterate over ["light", "dark"] — both starting values

## Property 3: Timer Duration Persistence Round-Trip
Feature: todo-life-dashboard
Validates: Requirements 2.2
Description: For 100+ random positive integers n (minutes), saving n as the timer duration and reading localStorage.getItem("timerDuration") SHALL yield String(n), confirming faithful round-trip storage.
Generator: Random positive integers in range [1, 10000]

## Property 4: Timer Display Produces Valid MM:SS Strings
Feature: todo-life-dashboard
Validates: Requirements 2.3
Description: For 100+ random non-negative integers of seconds, TimerModule.formatDisplay(seconds) SHALL produce a string matching ^\d{2}:\d{2}$ where both minutes and seconds parts are zero-padded to two digits.
Generator: Random non-negative integers in range [0, 86400] (0 to 24 hours)

## Property 5: Invalid Timer Input Is Always Rejected
Feature: todo-life-dashboard
Validates: Requirements 2.8
Description: For any input string that is not a positive integer (empty string, "0", negative numbers, decimals, non-numeric text), the timer-save handler SHALL display a non-empty inline error message and leave localStorage["timerDuration"] unchanged.
Generator: Fixed invalid inputs: ["", "0", "-1", "-5", "1.5", "2.7", "abc", "null", "undefined", " ", "99999999999999999"]
