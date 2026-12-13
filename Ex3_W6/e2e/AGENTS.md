# AGENTS.md — e2e

Overrides the root `AGENTS.md` for Playwright specs.

- Specs run against the production build (`vite preview` on port 4173), started
  by `playwright.config.ts`. Do not point specs at the dev server.
- Locate elements the way a user does: `getByRole`, `getByLabel`, `getByText`.
  Avoid CSS selectors and test ids unless no accessible name exists.
- Never use `page.waitForTimeout`. Rely on web-first assertions
  (`await expect(locator).toHaveText(…)`), which retry automatically.
- Each spec is independent: it starts from a fresh page and does not depend on
  another spec's state.
- `a11y.spec.ts` must keep reporting zero axe violations for the WCAG 2.2 A/AA
  tags. Fix the markup — never exclude a rule to make it pass.