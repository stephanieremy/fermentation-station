# Fermentation Station

A mobile app for tracking home fermentation and seeing which batch needs attention next.

Home fermenters can have several batches going at once, from sourdough and kefir to kombucha and fermented vegetables. Each batch has its own stages and timing. Fermentation Station brings the batches and their next checks into one place.

## Product discovery

Discovery began with everyday fermentation routines. The work identified three moments worth supporting: starting a batch, knowing when to check it, and keeping track of its current stage. These needs informed the user flows and mobile mockups.

The home screen was designed around one question: **Which batch should I check next, and when?** Usability testing will help determine whether people can answer that question at a glance and find the right batch from a reminder.

## What the prototype covers

- **Create a batch.** Choose a ferment type, name the batch, and optionally schedule a first reminder with a date and time.
- **See what to check next.** Pending checks from previous days appear first, followed by today's checks in time order. Both groups use the same neutral status so the date and time communicate priority without an overdue warning.
- **Open a batch from a reminder.** Each scheduled reminder is designed to send one notification with the batch name and the check to perform. In the interactive Figma prototype, tapping the notification opens the batch detail.

The Figma design system defines color and typography styles, reusable form controls, status labels, and illustrated ferment icons. A single form field component supports text, date, and time controls, with a persistent label and optional help or error text.

## Project status

The [Figma prototype](https://www.figma.com/design/Q9UShLFyHz6kH84Uq4beHo?node-id=42-78) shows the planned workflows. The mobile app currently opens the French **À faire** screen with an empty notebook. Batch creation and reminders are separate milestones in the [release map](https://github.com/stephanieremy/fermentation-station/issues/3).

## Run locally

Use Node.js 24.24.0, npm 11.21.3 and Expo SDK 58. Install dependencies from the repository root. The first install needs registry access or a populated npm cache.

```sh
nvm install
nvm use
npm install --global npm@11.21.3
npm ci
```

Install an SDK 58-compatible Expo Go client on the target simulator or emulator before going offline. Start one target at a time from the repository root.

| Target | Prerequisite | Command |
| --- | --- | --- |
| iOS | macOS with Xcode and an iOS Simulator | `npm run ios` |
| Android | Android SDK with a running emulator and adb on PATH | `npm run android` |

Both commands start Metro in offline mode. Keep Metro running and reachable locally during development. The notebook needs no internet connection, account, API server or environment variables. Fonts ship with the app.

## Verify changes

```sh
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run verify:coverage
```

GitHub Actions runs the same test suite once with LCOV output and reports a SonarQube Cloud Quality Gate for trusted pull requests. See [CI setup and troubleshooting](docs/ci.md) for the repository variables, secret, first-run sequence and recovery steps.

The storage tests use disposable SQLite files and Node's built-in driver. They cover first launch, reopening, profile isolation, a populated v1 upgrade, interrupted migrations and retry. The component tests exercise loading, an accessible failure message, **Réessayer** and cleanup.

For native checks, use a disposable simulator or emulator on each platform. Start with a fresh database and reopen offline. Repeat with the populated v1 fixture from [the storage tests](apps/mobile/__tests__/storage.test.ts). Check the same profile ID survives migration and restart. Increase text size and use VoiceOver or TalkBack to check the heading, error announcement and retry button. Never reset a real notebook to test recovery.

## Architecture

- `apps/mobile` contains Expo Router screens and the SQLite adapter. A dedicated connection upgrades `fermentation-station.db` and creates or reuses the local profile in one transaction. Failure rolls back the transaction and lets the user retry. A newer schema is never reset.
- `packages/domain` contains pure TypeScript. The device supplies a UUID, clock and IANA time zone. Instants are stored in UTC. Batch reads are scoped to the current profile.

See the [technical specification](docs/technical-specification.md) for the planned data model and sync protocol.
