# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `.claude/skills/brand/SKILL.md` (the brand skill): the look, for UI work
- `docs/STATUS.md`: what's done so far

## Tests

Run `npm test` before calling any change finished, and fix failures until it passes. It runs every level of tests, even after one fails, and exits with an error if any test failed:

1. Frontend unit tests (Vitest)
2. Backend unit tests (pytest)
3. End-to-end tests in Chrome (Playwright). They start their own copy of the app with its own database, so nothing else needs to be running.

Each level also runs alone: `npm run test:unit`, `npm run test:api`, `npm run test:e2e`.

Update `docs/STATUS.md` when you finish a piece of work
