# Fermentation Station

## Check the target before writing

- Work only in [stephanieremy/fermentation-station](https://github.com/stephanieremy/fermentation-station). Check the repository root, remote, branch and working tree before changing files. With a connector, verify the full repository name and target ref. Preserve unrelated work.
- The [Kanban](https://github.com/users/stephanieremy/projects/1) belongs to the **user** `stephanieremy`, project **1**, titled **Fermentation Station**. Verify the owner, project number, title and linked issue URL before updating a card. Issue numbers alone are ambiguous across repositories.
- If the checkout, board, issue or design belongs to another project, stop the affected operation and report the mismatch. Never use another project's settings, credentials or assets.
- Keep tokens, local MCP configuration and environment secrets out of Git, logs and PR descriptions.

## Start a ticket

1. Read the full issue, discussion, acceptance criteria, verification scenario and dependencies. Check the [release map](https://github.com/stephanieremy/fermentation-station/issues/3) and the relevant sections of the [technical specification](docs/technical-specification.md). Issue #3 tracks the release. Never close it from an implementation PR.
2. Follow the ticket requested by the owner. When asked to pick the next ticket, choose the first unblocked `Ready` item in release order. Check that prerequisites are merged. Flag unresolved decisions before implementing dependent work. [Issue #23](https://github.com/stephanieremy/fermentation-station/issues/23) tracks the API and identity choices.
3. For implementation, start one dedicated branch from current `main`, for example `feat/4-mobile-foundation`. Resume an existing branch for the same work when appropriate. Keep one ticket per PR and never push directly to `main`.
4. When development starts, move the exact card from `Ready` to `In Progress`. Leave the board unchanged for planning, read-only reviews and setup checks. Keep work in progress through review.

## Update the Kanban safely

Use the project's **Status** field for progress. Repository labels are separate and may be stale.

- With GitHub Projects MCP, use `projects_get` and `projects_list` to resolve the project item, Status field and options by name. Check all necessary pages. Match the full issue URL and use the project item ID for the update.
- Use `projects_write` only for the intended status change. Skip an update if the status already matches. Read back the card after writing and before retrying an uncertain result.
- If access is missing, the match is ambiguous or the status is unexpected, leave the card untouched and report the outstanding step. Continue independent work in the verified repository. Never create a duplicate ticket or substitute a label change.
- Moving an issue to `Done` closes it. Leave this transition to GitHub after merge.

## Keep changes consistent

- Write code, identifiers, tests, documentation, commits and PRs in English. Use French for the interface of **Carnet de ferments**, with message keys and locale-aware formatting.
- Map each acceptance criterion to an observable outcome before coding. Identify what must remain unchanged.
- Follow the repository's configured rules, then the conventions of a comparable module and its tests. Keep each PR focused on one goal. Avoid unrelated formatting, dependency upgrades and speculative abstractions.
- Keep domain rules in pure, strict TypeScript with injectable time and IDs. Keep React Native, SQLite and HTTP details in adapters. Reuse shared components, tokens and localized messages. Preserve offline operation and existing data.
- Give each value one owner. Derive display values when possible. Keep drafts separate when users can cancel. Use descriptive names and extract complex decisions from render code.
- Preserve strict typing. Use the installed library's callback types. Narrow untrusted data from `unknown` before use. Never hide a defect by weakening checks, suppressing a diagnostic or casting without validation.
- For UI work, start with the issue's linked frame in the [Fermentation Station design](https://www.figma.com/design/Q9UShLFyHz6kH84Uq4beHo?node-id=79-2). Check the file key and node. Review existing assets and styles first. Fetch only the context and screenshots needed, reuse them, and leave the design unchanged unless asked to edit it.
- Match the approved components, typography, colors, spacing and interactions. Compare actual renders with the reference. Check French text wrapping, safe areas, text scaling, focus, accessible names and applicable empty, loading and error states.

## Prove the behavior

- For fixes, add a regression test that reproduces the bug through the affected entry point. Run the smallest relevant test against the faulty behavior, confirm the expected assertion fails, then rerun after the fix. If the test passes with the bug, improve it. If reproduction is unavailable, state why and provide repeatable verification steps.
- For forms, exercise rendered controls with React Native Testing Library. Check visible values, validation and the submitted payload. Mock external boundaries only where needed. Never mock the behavior under test.
- For native controls, check the installed callback contract. Handle confirmation, cancellation and dismissal explicitly when supported. Exercise empty and populated inputs, clearing and independent edits in both orders where relevant. A value can accompany dismissal.
- For time-sensitive flows, fix the clock, use distinct dates and assert local display and stored instants. Cover time-zone transitions when the changed logic depends on them.
- For persisted changes, reopen SQLite offline and verify exact saved values and related row counts, including zero where applicable. Exercise failure and retry for multi-step writes. Check for partial writes and duplicates.
- For code changes, use the repository's pinned package manager and lockfile. Run `npm run lint`, `npm run typecheck`, `npm test` and `git diff --check` from the repository root. Run relevant integration checks. Verify affected native interactions on iOS and Android. Report unavailable checks separately.
- For documentation-only changes, check the diff, Markdown and references. Keep installable mobile builds and publishing on `main` only. Follow [issue #33](https://github.com/stephanieremy/fermentation-station/issues/33) for CI scope.

## Submit for review

- Inspect the final diff for unrelated changes, weakened tests, unintended side effects and secrets. Use short, imperative English commit messages. Update the specification when an approved decision changes a contract.
- Open a PR targeting `main`. Summarize the change, commands, results and limitations. Include screenshots for UI changes. Identify platforms actually tested. Distinguish mocked events, real storage, simulators and physical devices.
- For each acceptance criterion, give a test name or observation and the result. For fixes, include the before/after result. Report failures, skipped checks and unverified criteria explicitly.
- Keep a PR in draft if a required criterion fails or remains unverified, unless the owner explicitly accepts the gap.
- Use a closing keyword such as `Closes #4` only for the implementation ticket the PR fully resolves. Use a non-closing reference for partial work or planning. Check the linked issue and CI results.
- Address review comments on the same branch and rerun affected checks. Leave formal review and merge to the project owner. Never enable auto-merge or close the issue manually. When checking a merged PR, verify issue closure and `Done` status and report discrepancies.
