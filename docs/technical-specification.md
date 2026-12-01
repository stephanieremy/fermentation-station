# Fermentation Station technical specification

Status: implementation baseline for review. The four mobile flows were reviewed by the project owner in Figma presentation mode. The repository currently contains the product README and this specification. Technology choices below are proposed defaults where the design does not establish a contract.

[Figma product overview and interactive flows](https://www.figma.com/design/Q9UShLFyHz6kH84Uq4beHo?node-id=79-2)

## 1. Product scope

Fermentation Station is called **Carnet de ferments** in the French interface. It helps home fermenters record batches, see what to check next, and keep a history of actions. It targets iOS and Android. The launch interface is French, with message keys and locale-aware formatting so English can be added later. Source code, API names, documentation and Git history are in English.

| Area | Release 1 behavior |
| --- | --- |
| Batch creation | Select a ferment type, name the batch, record its start, and optionally set the first check. Allow a batch without a reminder. |
| To-do | Group pending checks from previous days above today's checks. Sort each group by date, time and ID. Show a neutral label. Keep future checks on the batch detail. Provide distinct empty, loading and sync-error states. |
| Batch library | Keep batch details discoverable even with no reminder or after a check is cleared. List active batches, batches in reserve and opened batches. Keep finished history available. |
| Kombucha | Record a check. Continue the first stage, start an optional second stage, or move the batch to reserve. Let the user change the suggested reminder before confirming either fermentation option. |
| Fermented vegetables | Explicitly confirm the move to the cool phase. Calculate the estimated end range and a single end-of-range event. Track sealed jars and open jars separately. |
| Sourdough | Log refreshments. Use separately configurable room-temperature and fridge intervals. Show the previous refresh and next check, and recalculate after storage changes. |
| Kefir and other ferments | Use the generic configurable stage flow in the first public release. A separate kefir-specific flow can follow based on use. |
| Templates | Include built-in templates. Let users create and version their own ordered stages, duration ranges and check defaults. Existing batches retain their template snapshot. |
| Accounts and sync | Offer an account for synchronizing batches across devices. A new install may start locally and link those batches after sign-in. The app remains usable offline after setup. |

Release 1 includes local notifications, with a single selected notification device per account as the proposed default. Shared batches, social features, server-delivered push and recipe recommendations are outside this release. Estimated dates are tracking milestones derived from the user's settings and confirmed actions.

## 2. Architecture

| Layer | Proposed implementation |
| --- | --- |
| Mobile | Expo, React Native, TypeScript, Expo Router, and native date/time pickers. Use Figma typography, palette, icons and components. |
| Mobile persistence | Expo SQLite with versioned migrations, transactions and an outbox. Render from SQLite so reads and writes work when the API is unavailable. Use Expo SecureStore for session credentials, and namespace account data. |
| Shared domain | Pure TypeScript types, schemas and transition functions used by mobile and API. Inject time and ID generation. Keep the domain independent of React Native, HTTP and MongoDB. |
| API | Node.js LTS, TypeScript, Fastify and the MongoDB driver. Versioned REST and OpenAPI. Node.js is the proposed backend choice, pending review. |
| Remote persistence | MongoDB Atlas, with a dedicated database and service account for this app. The mobile app communicates only with the API. |
| Identity | Managed OpenID Connect provider. Select the provider and account deletion flow before enabling public sign-up. Use Authorization Code with PKCE in the system browser and validate access token issuer, audience, signature and expiration on the API. |
| Deployment | One independent Docker Compose project behind Nginx/HTTPS. Deploy the API from GitHub Actions. Build mobile artifacts independently. Use separate Atlas credentials and app configuration for test and production. |

Suggested repository layout: `apps/mobile`, `apps/api`, `packages/domain`, `docs`. Pin Node, the package manager and the Expo SDK when bootstrapping. Keep production credentials and signing secrets in managed secrets or deployment configuration.

## 3. Domain and stored data

| Record | Core fields and invariants |
| --- | --- |
| Account | `id`, `oidcIssuer`, `oidcSubject`, `notificationDeviceId?`, timestamps. Unique issuer and subject pair. |
| Template | `id`, optional `ownerId` for user templates, `version`, `name`, `fermentType`, ordered `stages[]`. Each stage has a stable key, label, completion mode, optional duration range and optional default reminder offset. A range uses a common unit with validated positive bounds and `min <= max`. |
| Batch | Client-generated UUID, `ownerId` on sync, `version`, `name`, `type`, `templateSnapshot`, `timeZone`, `createdAt`, `updatedAt`, `deletedAt?`, and a discriminated state. Store active stage key and entry time, or reserve/finished state. Type-specific state holds the latest refresh or relevant jar quantities. |
| Jar | A stable ID within a vegetable batch, `sealed\|opened\|finished` state, `openedAt?`, and `finishedAt?`. Count stock from jar states. `OpenNextJar` selects one sealed jar deterministically; it fails if every jar is already open or finished. |
| Check | `id`, `batchId`, stage or jar reference when applicable, `type`, `dueAt`, `status: pending\|completed\|cancelled`, `handledAt?`, optional `supersededBy`. A check's identity stays distinct from a notification scheduled for it. |
| Batch event | `id`, `batchId`, `eventType`, `occurredAt`, `recordedAt` and small typed payload. Persist a check, stage change, refresh, opening or correction as a history event. |
| Notification installation | Local `checkId`, scheduling fingerprint, platform notification ID, and registration state. It is device-specific. A batch or check ID is the only app-specific routing data required in the notification payload. |
| Sync operation | `operationId`, `batchId`, `expectedVersion`, typed command, enqueue time and local status. Local and server operation receipts use the same ID. |

Store instants as UTC and persist IANA zones. An explicit date and time is interpreted in the selected zone, defaulting to the current device zone at creation. Display dates with the user's locale and zone. Define duration in hours as elapsed time and durations in days or weeks as calendar additions in the batch zone. Preserve wall-clock time for day/week offsets across daylight-saving changes. For an ambiguous local time use the earlier occurrence, and move a nonexistent time forward by the DST gap. Use the same date library and rule on mobile and API, with frozen-clock tests. A user correction records when the action happened and when it was logged.

## 4. Screen behavior and transitions

### Create a batch

- Trim the name and require a supported template and non-empty name. Start time defaults to now and can be corrected. Apply the same constraints on the device and the API.
- An optional reminder requires a date and a time together. If one is missing on submit, keep the entered values and show the error beside the missing field. Allow cancelling the picker or removing the reminder.
- On successful save, show the batch plus the scheduled reminder if present. A denied notification permission does not prevent saving. Offer navigation to the saved batch from the batch library.

### To-do and checking a batch

- Only pending checks due by the end of the current local day appear. Determine yesterday/today boundaries in the display zone. Stable sort by due instant, then ID. Resolve notification opens to a batch and optionally highlight its check.
- Completing a check clears it immediately. New future checks remain reachable on the batch. Returning from a detail or confirmation shows the current persisted state. Returning before a confirmation leaves the previous state intact.
- A cleared, superseded or unavailable check resolves to the current batch where possible, or to the to-do list with a brief explanation. Cold start from a notification waits for local database hydration and account resolution.

### Kombucha

| User action | Committed effect |
| --- | --- |
| Note the check | Complete the current check and record when it was done. The project keeps the decision reachable from the batch if the user leaves before choosing. |
| Continue first fermentation | Preserve the stage and schedule one replacement check at the confirmed date/time. |
| Start second fermentation | Set second-stage start to confirmation time and schedule the check at the confirmed date/time using the template suggestion initially. |
| Move to reserve | End the active fermentation stage and cancel its pending checks. |
| Cancel the time picker or decision | Keep the prior selection or prior stage, respectively. Cancelling the picker does not book a reminder. |

The shipping picker permits a real date and time. The Figma prototype offers fixed demonstration choices. Show the chosen reminder on the confirmation screen and batch detail.

### Fermented vegetables

- Keep the first stage and cool phase separate. On explicit confirmation, persist `coldStartedAt`. Compute `windowStartsAt` and `windowEndsAt` from the saved range and show both on the detail. Cancel a first-stage check that no longer applies.
- At the end of the selected range, expose the batch in reserve with one ready event linked to the cool-stage instance. Derive a due transition even if the device was offline or the app was closed. On the next sync, persist it once using an ID derived from that stage instance. Mark it obsolete if the user corrects the dates before the transition.
- Opening one jar records its opening instant and reduces the sealed count by one on the detail and list. Zero sealed jars may coexist with jars still open. Keep the batch visible under opened batches until the last jar is finished. Show an opening reminder only if requested. Use the same optional one-off check mechanism for a later reserve check.
- Provide navigation from the cool-phase detail back to the batch library or the originating list. Keep the date range visible independently of system notifications.

### Sourdough and generic stages

- A refresh sets `lastRefreshAt` to the action time and replaces the previous pending refresh check. Compute the next check from that refresh plus the interval for the currently selected storage mode.
- Changing storage mode recomputes from the same last refresh, so moving to the fridge does not imply a refresh. If a recomputed check falls in the past, show it in the to-do list without replaying a stale notification.
- Generic stages support manual completion and one-check reminders. Require explicit confirmation for manually starting the next stage. Editing a reusable template does not update active batches retrospectively.

## 5. Notifications and permissions

1. Ask for OS permission in context when the user explicitly enables reminders. Detail and to-do remain usable when the OS permission is denied. Display the difference between a saved check and an OS notification that could be scheduled.
2. Schedule a one-off local notification for eligible future checks on the selected installation. Use a neutral title and the batch name, with the specific check as the action. Record the platform ID and fingerprint. Reconcile on app launch, resume and after local or remote changes. Cancel stale platform requests and do not replay due checks merely because the app reopened.
3. Keep one stable logical reminder ID per event, including automatic readiness. Schedule retries reconcile listed platform requests using that ID to recover from interruption between OS scheduling and local ID storage. Pending requested notifications are a device constraint, so maintain a rolling window and keep the full schedule in-app.
4. Delivery time is subject to platform permissions and system scheduling. Use inexact delivery where supported and document the Android behavior for the selected Expo SDK. If a platform scheduling mode is unavailable, show the check in-app and expose the scheduling status.
5. On sign-out or notification-device transfer, cancel owned local requests on reconciliation. A previous device that remains offline can still deliver a notification already registered with its OS. Document that boundary rather than promising exactly-once delivery across disconnected installations. Keep a single local notification installation per logical check on each device.

## 6. API, storage and synchronization

| Endpoint | Contract |
| --- | --- |
| `GET /v1/me` | Read account profile and device settings. |
| `PUT /v1/me/notification-device` | Select or clear the installation authorized to schedule account reminders. |
| `GET /v1/batches?cursor=&limit=` | Bootstrap from a stable cursor; screen listings themselves use local queries. Include a sync high-water mark with the bootstrap response. |
| `GET /v1/batches/{id}` | Retrieve the user's latest batch projection and version for conflict recovery. |
| `POST /v1/operations` | Submit a typed batch or template command with `operationId` and `expectedVersion`. Successful responses include the resulting version and canonical projection. |
| `GET /v1/changes?after=&limit=` | Return ordered account changes, including tombstones, with opaque next cursor. |
| `GET /v1/templates` | Retrieve built-in templates and the authenticated user's templates. |
| `DELETE /v1/me` | Initiate account/data deletion using the selected provider's flow. Provide a completion state and retention policy before release. |

- Keep authoritative records in collections for accounts, templates, batches, checks, batch events, operation receipts and account changes. Index by owner and access pattern. Use a unique owner and operation ID key for receipts, owner and sequence for changes, and owner/status/due time for checks. Stage-ready events have a deterministic ID.
- Apply a command, its affected records, change sequence and receipt in one MongoDB transaction when multiple documents change. Reject writes that fail the expected version or state predicate. Same operation ID and payload returns the prior result; reuse with different content fails. Server validates every command and derives transitions with the same shared domain as the mobile client.
- In SQLite, apply user changes and enqueue the command in one transaction. Retry transient failures with bounded exponential backoff and flush in order per aggregate. Keep the optimistic state on transient errors. On a conflict, display the latest state and the pending action. Do not silently overwrite stage transitions or jar counts. Reapply only after a domain check and user confirmation when it changes the resulting count or state.
- A pull transaction applies updates and advances the cursor together. Serialize per-account change sequences so a committed change cannot be skipped by an advanced cursor. Use a high-water mark before bootstrap pagination, then replay newer changes; never let an older projection overwrite a newer local server version. Expired cursor triggers rebootstrap while preserving the outbox. Tombstones propagate deletions.
- Return problem details with stable codes for invalid input, invalid state, ownership or missing resource, version conflict and rate limit. Scope every query to the authenticated owner. Use HTTPS, request limits, secret rotation, redacted structured logs, and health endpoints. Do not log batch names, reminder payloads or credentials.

## 7. Verification and implementation order

| Milestone | Acceptance checks |
| --- | --- |
| 1. Mobile shell and creation | Build both platforms. Local create with and without a reminder. Error recovery for a partial reminder, safe to-do ordering, no network dependency to read or create. |
| 2. Domain flows and local reminders | Kombucha choices and edited times; vegetables phase transition and one ready event, open from 3 to 2 on both views and then handle zero sealed; sourdough refresh and storage mode recomputation, including a refresh logged retrospectively. Validate timezone and DST cases. |
| 3. API and sync | Account isolation, sign-in migration of local batches, idempotent retry, conflicting opens from two devices, restore after restart, change pagination and tombstones. Test production-like MongoDB transactions in integration CI. |
| 4. Release build | Type checks, lint, shared domain tests, mobile integration tests with a mocked notification adapter, API integration checks and build smoke checks from GitHub Actions. Verify permission-denied and notification-open error paths in the development build before release. |

The owner already tested clicks in the Figma presentation. Platform-specific verification belongs to the implemented app and is separate from design approval.

Open decisions before public release: OIDC provider and account recovery, supported OS versions, exact-alarm policy, device transfer wording, and retention/deletion policy. Keep these decisions in the repository as they are made.

## Technical references

- [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [MongoDB write atomicity](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/)
- [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/)
- [RFC 8252, OAuth 2.0 for Native Apps](https://www.rfc-editor.org/rfc/rfc8252)
