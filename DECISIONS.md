# RASID — Decisions Log

Per RASID_BUILD_SPEC.md §14.6: when the spec is ambiguous, choose the simplest
interpretation, record it here, and continue.

## Format

`YYYY-MM-DD` — **Milestone** — decision, and why.

---

## M0 — Skeleton

- **2026-07-11** — M0 — **Monorepo tooling.** Turborepo (`turbo@^2`) + pnpm
  workspaces exactly as specced (§2). Node 22 / pnpm 10 pinned via `engines` and
  `packageManager`.
- **2026-07-11** — M0 — **TypeScript module system.** Root `tsconfig.base.json`
  uses `NodeNext`. Each app overrides as its framework requires (Next.js →
  `bundler` resolution, Expo → `react-native`/`react-jsx`). Kept a single shared
  base to avoid drift.
- **2026-07-11** — M0 — **Prisma schema location.** Lives in `apps/api/prisma/`
  (single source of truth per §2/§5). The full §5 data model is defined now in
  M0 so later milestones only add relations/fields, not restructure. Enums and
  models transcribed verbatim from §5; ambiguous scalar types resolved to the
  obvious Postgres-friendly choice (money → `Decimal`, coordinates → `Float`,
  free `Json?` fields kept as `Json?`).
- **2026-07-11** — M0 — **Shared types package.** `@rasid/types` re-exports
  Prisma-generated types plus hand-written zod DTO schemas. In M0 it ships the
  role/enum unions and a health DTO; it grows per milestone.
- **2026-07-11** — M0 — **i18n storage.** `@rasid/i18n` holds flat JSON resource
  bundles (`ar`, `en`) and a tiny helper to build an i18next resource object.
  `ar` is the default locale everywhere (§3).
- **2026-07-11** — M0 — **API base path & docs.** REST under `/api/v1`;
  OpenAPI/Swagger served at `/api/docs` (§6). A `/health` (unguarded) endpoint
  is the M0 "hello" acceptance surface.
- **2026-07-11** — M0 — **Web framework detail.** Next.js App Router for both
  `owner` and `admin`, sharing `@rasid/ui` and the Tailwind preset. Direction is
  driven by the active locale (`dir="rtl"` for `ar`) using logical CSS
  properties only (§3).
- **2026-07-11** — M0 — **Docker Compose scope.** `infra/docker-compose.yml`
  brings up `postgres`, `minio`, `redis` (infra) plus `api`, `owner`, `admin`
  (app services). The Expo `field` app is run via the Expo dev server / device,
  not Compose, since it targets mobile.
- **2026-07-11** — M0 — **Prisma initial-connect is non-fatal.** The API logs a
  warning and boots even if the DB is briefly unreachable; `/health` reports
  `db: down`. Avoids crash-loops; queries reconnect lazily.

## M1 — Auth & tenancy

- **2026-07-11** — M1 — **Password/PIN hashing uses `bcryptjs`** (pure JS) rather
  than native `bcrypt`, to avoid native-build friction in CI/containers. Same
  bcrypt algorithm and hash format; spec §2's intent ("bcrypt") is preserved.
- **2026-07-11** — M1 — **Refresh-token invalidation via `User.tokenVersion`.**
  Access + refresh are stateless JWTs (separate secrets). Refresh tokens embed
  `tv`; logout and PIN-reset increment `tokenVersion`, so outstanding refresh
  tokens stop validating. Simpler than a server-side token store for Phase 1.
- **2026-07-11** — M1 — **Audit via Prisma client extension, not `$use`.** Prisma
  6 removed middleware (`$use`); `PrismaService.db` is a `$extends` client that
  writes an `AuditLog` row after each mutation. Actor/org come from an
  AsyncLocalStorage request context seeded by `RequestContextInterceptor`.
  Audit rows are written through the *base* client so they are never
  self-audited and cannot recurse. Application code uses `prisma.db.*`.
- **2026-07-11** — M1 — **Audit scope in M1.** `before`-images are not captured
  yet (`after` holds the result for single-record ops); `*Many` ops record
  `entityId="(many)"`. Unattributed mutations (seeds/system jobs, no request
  context) are not audited. Richer capture can follow when needed.
- **2026-07-11** — M1 — **Cross-tenant reads return 404, not 403** (`assertTenantAccess`)
  so resource existence is never leaked across orgs. SUPER_ADMIN bypasses all
  tenant + role checks (Raqib staff, §4).
- **2026-07-11** — M1 — **User deletion is a soft delete** (`isActive=false`) to
  preserve audit/history integrity. Secrets (`pinHash`/`passwordHash`) are never
  returned by user endpoints (explicit safe `select`).

## M2 — Project core

- **2026-07-11** — M2 — **Child-resource authorization via the parent project.**
  Zones/crew/tasks are authorized by loading their project and running
  `assertTenantAccess` on its `orgId` (`ProjectsService.assertAccess`, exported
  and reused). Cross-tenant access → 404, consistent with M1.
- **2026-07-11** — M2 — **Added a real `Task.zone` relation** (+ `Zone.tasks`
  back-ref), revising the M0 "zone refs stay scalar" default for tasks only:
  the field-app Home and admin lists need zone names, so tasks `include` zone.
  Other models keep scalar `zoneId` until a milestone needs the relation.
- **2026-07-11** — M2 — **Task state machine** `OPEN → DONE → VERIFIED`.
  `complete` allowed for the assignee or a task manager (ORG_ADMIN / PM / SE /
  SUPER); `verify` restricted to task managers; illegal transitions → 400.
- **2026-07-11** — M2 — **Route shapes.** Child collections are nested
  (`/projects/:id/zones|crew|tasks`); item operations are flat
  (`/zones/:id`, `/tasks/:id`, …). `/tasks/mine` powers the field-app Home and
  is declared before `/tasks/:id` so it isn't captured as an id.
- **2026-07-11** — M2 — **Field app navigation** is a simple auth-gated screen
  switch (Login ↔ Home), no navigation library yet — keeps M2 dependencies
  minimal; a navigator arrives when more screens land (M3+). Online-only per the
  milestone; offline sync is M4.
- **2026-07-11** — M2 — **Admin is a client-rendered SPA-style panel** (App
  Router client components) calling the API with a bearer token from
  `localStorage`. Server components / SSR data fetching can come later; this
  keeps auth and CRUD simple for the internal tool.

## M3 — Daily logs & photos

- **2026-07-11** — M3 — **Pre-signed direct-to-storage uploads.** `POST
  /files/presign` returns a short-lived (≤15 min, spec §10) PUT URL; the client
  uploads bytes straight to S3/MinIO and then calls the attach endpoint. The API
  never proxies file bytes. `File` rows are created server-side on attach (org
  scoped, `uploadedById` set).
- **2026-07-11** — M3 — **Geotag + timestamp are stored as metadata**
  (`DailyLogPhoto.takenAt/lat/lng`); the field app also overlays them. Burning a
  pixel watermark into the image is deferred (needs a native image lib);
  metadata capture satisfies the geotag/timestamp intent for now.
- **2026-07-11** — M3 — **Weather is a pluggable adapter** (`WeatherProvider` +
  `WEATHER_PROVIDER` token) with a deterministic `StubWeatherProvider` (no
  external key). `WeatherService` caches per rounded location and degrades to the
  last cached value (or null) on failure, so logs can be created offline.
- **2026-07-11** — M3 — **Daily-log state machine** `DRAFT ⇆ RETURNED →
  SUBMITTED → APPROVED`. Authoring (create/edit/attach/submit) is the owning
  foreman or a manager; approve/return is SITE_ENGINEER / PROJECT_MANAGER /
  ORG_ADMIN. Submitted/approved logs are immutable to authors. `returnReason`
  and `submittedAt` added to the schema.
- **2026-07-11** — M3 — **Read endpoints presign photo download URLs** on the
  fly (`GET /daily-logs/:id`), so the owner UI can render images without public
  buckets.
- **2026-07-11** — M3 — **Field bottom nav** now has Home + Daily Log (still a
  simple tab switch); Permits + Safety land in M5. Photo capture uses
  `expo-image-picker` (camera, library fallback) and `expo-location` for geotag.

## M4 — Offline sync

- **2026-07-11** — M4 — **Portable sync engine in `@rasid/sync`.** The engine,
  LocalStore/SyncApi interfaces and an in-memory store live in a platform-free
  package so the §9 airplane-mode matrix is unit-testable without a device. The
  field app supplies an `expo-sqlite` LocalStore and an HTTP SyncApi; tests
  supply fakes. The four required scenarios (airplane submit→reconnect,
  duplicate submit, token-expiry→re-auth, photo-heavy 2G batching) plus
  SOS-first ordering are automated here.
- **2026-07-11** — M4 — **Idempotency via a `SyncOp` ledger** keyed by
  (userId, opId): a re-pushed op returns its stored result and is never
  re-applied. Client creates carry a client-generated id and upsert, so
  duplicate creates are idempotent too (spec §9).
- **2026-07-11** — M4 — **Conflict policy.** Content edits to a log whose status
  has advanced (SUBMITTED/APPROVED) return `conflict` (server wins on status);
  idempotent actions already in their target state return `duplicate`;
  auth/not-found map to `conflict` so the client re-pulls. One failing op never
  fails the batch — every op yields a result.
- **2026-07-11** — M4 — **Change feed via `@updatedAt`.** Added `updatedAt` to
  Project/Zone/CrewMember/Task/DailyLog; `POST /sync/pull` returns the user's
  scoped rows changed since the cursor and advances `SyncCursor`.
- **2026-07-11** — M4 — **SOS bypasses queue ordering** in the engine's push
  sort (spec §9). The `sos` entity is wired end-to-end in the engine now; the
  server handler for it lands with SOS in M5.
- **2026-07-11** — M4 — **Token refresh on 401.** The field auth context now
  persists the refresh token and exposes `refresh()`, wired as the engine's
  `onReauth` so an expired access token is refreshed and the push retried once.
- **2026-07-11** — M4 — **Field write path.** Task completion is routed through
  the outbox (optimistic local update + queued op) so it works offline; a global
  sync badge shows synced / N queued / offline. Mirror-backed offline *reads*
  (SQLite `mirror` table populated by pull) are in place; moving list screens to
  read from the mirror is an incremental follow-up.

## M5 — Permits & safety

- **2026-07-11** — M5 — **The fire-watch rule (HW-118).** Activating a HOT_WORK
  permit checks that the assigned `fireWatchUserId` is present today in the zone
  (an Attendance row where they are the reporting foreman or in `crewMemberIds`).
  If absent, activation is **blocked**: the permit moves to HELD, a HIGH
  `UNSAFE_CONDITION` observation is auto-raised, HSE + PM are notified, and a
  `permit.violation` event is broadcast. `activate` returns
  `{ permit, fireWatchViolation, observation? }` rather than throwing, so the
  demo surfaces the outcome cleanly.
- **2026-07-11** — M5 — **Every permit transition writes a PermitEvent** (the
  timeline) plus a notification to the requester; approve/activate/hold/close/
  reject enforce their source states.
- **2026-07-11** — M5 — **Auto-numbering.** Permits `PREFIX-{100+n}` per type
  per project (HW/LF/CS/EX/WH); observations `OBS-####`. The seeded HW-118 sets
  its number explicitly.
- **2026-07-11** — M5 — **Realtime via socket.io.** A `SafetyGateway` attaches
  to the API's HTTP server (no extra port); dashboards `join` a `project:<id>`
  room and receive `sos` / `permit.violation` / `sos.update` events. Polling
  remains the fallback.
- **2026-07-11** — M5 — **Notifications are DB rows now** (`NotificationsService`);
  FCM push delivery lands in M9. `notifyRoles` targets active users by role in
  the org (no project-membership model yet, so org+role is the audience).
- **2026-07-11** — M5 — **SOS response time.** `respond` stamps `respondedAt`
  and computes `responseSeconds` from `raisedAt`. Offline SOS replays through
  the sync engine (SOS-first) carrying its original `raisedAt`; `sos.create` and
  `observation.create` op handlers were added server-side.
- **2026-07-11** — M5 — **Minimal Attendance API** (`POST /projects/:id/attendance`)
  landed early because the fire-watch rule needs it; man-hour aggregation and
  the rest of attendance are M6.

## M6 — Attendance, progress & earned value

- **2026-07-11** — M6 — **Man-hours = Σ headcount × workingHoursPerShift**,
  grouped by zone (`GET /projects/:id/manhours?from&to`). "Workers on site" in
  the summary KPI is today's summed headcount.
- **2026-07-11** — M6 — **LEI = verified delta / planned delta** over the period
  (`earned-value.ts`). Baseline is the last progress entry before the period; the
  period value is the last entry within it. Null when planned didn't move. Seed
  uses a 0/0 end-May baseline so the June delta equals the demo snapshot and LEI
  = verified/planned (e.g. Zone 4 = 58/63 = 0.92).
- **2026-07-11** — M6 — **Insights are a pluggable `InsightProvider`** (rule-based
  `RuleInsightProvider` now, `INSIGHT_PROVIDER` token, LLM-ready per §12).
  Precedence: open HIGH observations (danger) → behind plan ≥5 pts (warn, "hours
  X% above verified progress") → slightly behind (info) → on/ahead (ok).
- **2026-07-11** — M6 — **Progress evidence photos** reuse the M3 presign→attach
  flow: `POST /progress` registers evidence keys as File rows, stores their ids
  on `ProgressEntry.evidencePhotoIds`.
- **2026-07-11** — M6 — **Dashboard charts are hand-built (no chart lib)** to keep
  the bundle self-contained, following the dataviz skill: single-hue (navy)
  magnitude bars with a gold planned-target marker on the same 0–100 axis,
  reserved status colors shown with a label (never color-alone), values in ink
  tokens, tabular-nums. The dashboard reads the seeded `2026-06` period so the
  demo numbers (workers 1,247; per-zone LEI; 1m40s response) render from live
  API data.

## M7 — DMS & RFIs

- **2026-07-11** — M7 — **Added a `DocumentFolder` model** (self-referencing tree)
  — the spec's `Document.folderId` implied it. Documents get `updatedAt` for
  search ordering.
- **2026-07-11** — M7 — **Documents carry versions;** create makes v1 and sets
  `currentVersionId`; a new version resets status to DRAFT (re-approval) and
  becomes current. Read presigns the current version's download URL.
- **2026-07-11** — M7 — **Search is `ILIKE`-contains on title/number** (Prisma
  `contains`, insensitive) rather than a Postgres tsvector — adequate for the
  register; a full-text index can be added under load.
- **2026-07-11** — M7 — **Ordered approval flow.** `ApprovalFlow.steps` is an
  ordered `userId[]`; only the current-step approver may act (SUPER_ADMIN may
  override); each action appends to `events`. Final approval → document
  APPROVED; reject → back to DRAFT. The Prisma audit extension records every
  mutation, so the flow has a claim-grade trail (§5).
- **2026-07-11** — M7 — **RFI overdue is computed** (`status=OPEN && dueAt < now`)
  and returned as an `overdue` flag; numbers auto as `RFI-####`.

## M8 — Reporting engine

- **2026-07-11** — M8 — **Two artifacts, one model.** `ReportBuilder` computes the
  whole §8.5 `ReportModel` from the DB for a period (nothing hand-entered). The
  `.docx` is built with the `docx` library; the PDF is rendered from an HTML
  template (`report.html.ts`) — both share the navy/gold theme and the same
  numbers.
- **2026-07-11** — M8 — **PDF via headless Chromium** (`ChromiumPdfConverter`,
  the spec's "puppeteer" option) behind a `PDF_CONVERTER` interface. Reason:
  LibreOffice (`soffice`) is present but non-functional in this sandbox (it
  fails to load *any* source file, incl. plain text), so a docx→pdf path can't
  be verified here. A `soffice --convert-to pdf` converter is a drop-in
  alternative where a browser isn't available. `CHROMIUM_EXECUTABLE_PATH` (or a
  scan of `PLAYWRIGHT_BROWSERS_PATH`) locates the binary.
- **2026-07-11** — M8 — **PDF generation degrades gracefully:** if the browser
  is unavailable the ReportRun is still created with the docx (pdfFileId null),
  logged as a warning — a report is never lost over a rendering failure.
- **2026-07-11** — M8 — **Reports stored server-side.** `StorageService.putBuffer`
  uploads generated bytes; both artifacts become `File` rows referenced by
  `ReportRun` (with `stats`). Generation notifies OWNER_VIEWERs (spec §6).

## M9 — Notifications & polish

- **2026-07-12** — M9 — **Push behind a `PushProvider` interface.** The binding is
  chosen at boot: `FcmPushProvider` (FCM legacy HTTP; swap to HTTP v1/OAuth when
  a Firebase project exists) when `FCM_SERVER_KEY` is set, otherwise
  `LogPushProvider`, which records/logs sends so the flow is verifiable without
  Firebase credentials. Pushes are localized to the recipient's stored locale;
  `Notification.sentPush` is set per delivery.
- **2026-07-12** — M9 — **Email via nodemailer behind `EmailService`:** real SMTP
  when `SMTP_URL` is set, JSON transport otherwise. Report generation emails
  OWNER_VIEWERs who have an address.
- **2026-07-12** — M9 — **Notification center endpoints** under `/notifications`
  (list ±unread, mark-read, read-all, `POST /notifications/fcm-token`). Mark-read
  uses `updateMany` scoped by userId so foreign ids no-op (no existence leak).
  Owner web gets a notifications page linked from the dashboard.
- **2026-07-12** — M9 — **Device-side push registration:** the field API client
  exposes `registerFcmToken`; obtaining a real device token needs
  `expo-notifications` on a physical device with a Firebase project, so that
  wiring is deferred to device provisioning. Server-side flow is fully
  verifiable (acceptance ran against the log provider).
- **2026-07-12** — M9 — **Dark mode is class-strategy** (`.dark` on `<html>`,
  persisted in localStorage via a ThemeToggle) per the preset's `darkMode:
  "class"`; surfaces invert to navy variants, gold accent retained (spec §3).

## M10 — Hardening & deploy

- **2026-07-12** — M10 — **Quality module landed here.** Inspections (schedule/
  pass/fail, auto-NCR on fail) and NCR close weren't named in any earlier
  milestone but §13's seed and the §8.5 report need them; M10's "seed script
  final" was the natural home. Seed now includes 58 inspections (52 passed) and
  6 NCRs — §13 is complete.
- **2026-07-12** — M10 — **Seed fix: dedicated fire-watch user.** M6's
  "workers on site today" attendance made أبو علي present in Zone 4, which
  would have satisfied HW-118's fire-watch check and killed the demo story.
  HW-118's fire watch is now كريم (+9647702222222, PIN 222222), who has no
  attendance rows — the violation reproduces on every fresh seed (smoke-tested).
- **2026-07-12** — M10 — **Auth rate limiting** via `@nestjs/throttler`,
  applied on the auth controller only (10 req/min/IP per route) so API traffic
  and the load tests are unaffected (spec §10 "rate-limit auth"). Verified: 429
  after the window fills.
- **2026-07-12** — M10 — **Load test recorded.** With 100,008 attendance rows:
  `GET /projects/:id/summary` p50 4.7 ms / **p95 8.1 ms** (budget 500 ms),
  `manhours` p95 7.0 ms, `earned-value` p95 7.4 ms (local Postgres 16, warm).
  The `attendance(projectId, date)` / `(projectId, zoneId, date)` indexes carry
  the aggregations.
- **2026-07-12** — M10 — **Smoke suite is the committed e2e** (`tools/smoke/
  smoke.mjs`, dependency-free Node): health, both logins + bad-PIN, cross-tenant
  404, sync idempotency, log lifecycle, fire-watch violation, Zone 4 LEI,
  notification center. Runs in CI against a Postgres service (`smoke` job) and
  post-deploy per the runbook. Browser-level e2e remains ad hoc (Playwright
  scripts used during milestones) — promoting them to CI needs the web apps
  built in CI, deferred.
- **2026-07-12** — M10 — **Backups:** `infra/backup.sh` (pg_dump → gzip →
  openssl AES-256, retention window), cron'd per the runbook; restore command
  documented and required quarterly. **TLS:** Caddy in front of the compose
  stack (`infra/Caddyfile`), ports 80/443 only. The actual staging VPS deploy is
  an operator step — this sandbox has no public host — but every artifact it
  needs (compose, Caddyfile, backup.sh, runbook, smoke gate) is in `infra/`.

## Post-M10 — §12 sockets completed

- **2026-07-14** — §12 — **STT socket.** `SttProvider.transcribe(audioUrl,
  langHint) → {text, confidence, lang?} | null` with two bindings chosen by
  env: `HttpSttProvider` (generic commercial-API adapter via `STT_API_URL` /
  `STT_API_KEY`) or `NullSttProvider`. Voice notes API: `POST /voice-notes`
  (register uploaded audio → transcribe immediately), `POST /stt/transcribe`
  (re-run, §6), `GET /voice-notes/:id` (playable pre-signed audio URL). A null
  transcription marks the note FAILED but the audio remains attached — the
  audio is the record, the transcript is convenience (spec §7). Tenant access
  is checked through the owning entity's project.
- **2026-07-14** — §12 — **Wearables ingestion contract.** `POST
  /ingest/wearables` accepts the §12 payload plus `projectId` (device→project
  mapping doesn't exist until the hardware phase) and stores the raw body in
  `WearableEvent`; 202, no processing. JWT-guarded for now; a device-key scheme
  arrives with real devices.
- **2026-07-14** — §12 — **ProgressVerifier socket.** `verify(zoneId, photos[],
  manualPct) → {pct, confidence, method}` behind `PROGRESS_VERIFIER`;
  `ManualProgressVerifier` passes the engineer's figure through (confidence 1,
  MANUAL). `ProgressService.create` now routes through it, so a CV verifier is
  a binding swap. Seed adds the §13 harness-observation Arabic voice note
  (`vn-harness`, transcript DONE). Field-side mic recording (expo-av) is
  device-dependent and deferred with the same rationale as FCM device tokens.

## i-BoQ — integrated bill-of-quantities repository

Implements Martínez-Rojas, Marín & Vila, *An intelligent system for the
acquisition and management of information from bill of quantities in building
projects*, Expert Systems with Applications 63 (2016) 284–294, as a RASID
module: `apps/api/src/boq` (engine + API) and `apps/owner/app/boq` (UI).

- **2026-11-22** — i-BoQ — **Three modules, as in the paper.** Acquisition
  (import + classify), edition (validate/correct with a colour scale),
  retrieval (cross-project query, aggregates, export). The engine
  (`src/boq/engine`) is framework-free TypeScript so it is unit-testable and
  reusable by the seed and CLI.
- **2026-11-22** — i-BoQ — **Reference structure** = paper Fig. 4: project (L1)
  → chapter (L2) → sub-chapter (L3) → work description (L4). Chapters C02–C15
  are the paper's expert-panel chapters; C01 and C16–C19 (preliminaries,
  safety, waste, testing, external works) complete it for Iraqi BoQs. 19
  chapters / 61 sub-chapters, names in English and Arabic. Code constant, not a
  DB table: a per-org editable structure is a later step.
- **2026-11-22** — i-BoQ — **Classifier follows §4.2.1.** Terms → I_f
  (frequency), I_p = 1 − i/k (position), I_e (expert keywords, strong 1 / weak
  0.5, sub-chapter vocabulary counts 0.8 for its chapter) → I_δ = OWA[0.5, 0.4,
  0.1] (the paper's vector; reproduces its 0.90 travertine example) → node score
  = OWA[0.5, 0.25, 0.15, 0.1] over terms → best chapter, then best sub-chapter
  inside it. Choices the paper leaves open:
  - I_f is the geometric mean of *typicality* p(t|n)/max_s p(t|s) and
    *exclusivity* p(t|n)/Σ_s p(t|s) over the siblings — 1 for a term exclusive
    to the node, 1/√k for one spread evenly over k siblings.
  - A term with I_f = I_e = 0 for a node contributes 0 to it: position alone is
    not evidence.
  - OWA weights are truncated and renormalised when a description has fewer
    terms than weights, so scores are comparable across description lengths.
  - Extension: the item's original headings in the source BoQ are appended as
    context terms with I_p = 0.25 (helps "Concrete" under "Foundations").
- **2026-11-22** — i-BoQ — **Colour scale.** reliability = s1 · (0.5 + 0.5 ·
  min(1, relMargin/0.5)), relMargin = (s1 − s2)/s1, combined over both levels
  (chapter weighs more). Five bands, deliberately cautious as the paper asks.
  On the held-out set green (5) placements are 97 % right, yellow (3) 50 %.
- **2026-11-22** — i-BoQ — **Learning stage.** No public labelled BoQ corpus
  exists, so `seed-corpus.ts` holds 239 hand-written English/Arabic work
  descriptions covering every sub-chapter. Per org, validated placements are
  added on top (`BoqTrainingSample`): every correction, and confirmations of
  placements at colour ≤ 3. Bulk "confirm all green" adds no samples (it would
  only reinforce what the model already believes). This is the paper's first
  future-work item ("incorporate feedback from users").
- **2026-11-22** — i-BoQ — **Accuracy** (`pnpm --filter @rasid/api boq:eval`):
  91.0 % chapter / 88.1 % sub-chapter on 67 held-out descriptions (paper: 92.4 /
  91.1 on 50 real projects). The held-out set is small and self-written, so
  treat this as a regression guard, not a published result; the edition module
  measures real accuracy per document on validated items (Table 2 style).
  Vocabulary was **not** tuned against the held-out misses.
- **2026-11-22** — i-BoQ — **Import, layout-agnostic.** Excel (.xlsx via
  exceljs), CSV/TSV (own RFC-4180 parser, delimiter sniffing) and XML
  (fast-xml-parser). Tables: header row found by EN/AR/ES role synonyms;
  without a header, columns are inferred from content (longest text =
  description, unit vocabulary, numeric triple with qty·rate ≈ amount). Rows are
  items / headings / totals (skipped) / continuations; split descriptions are
  re-joined; the source hierarchy comes from codes (2 → 2.1 → 2.1.3), bold,
  indent, CAPITALS, "Bill No."/"الباب", and row order. XML: an item is any
  element with a description-like field plus a quantity/unit/price-like field
  (attribute or child, however deeply wrapped — GAEB DA XML works unmodified).
  A user-supplied **schema** (the paper's "schemata": header row, column
  letters, XML item tag/fields) overrides detection. Legacy .xls is rejected
  with a "save as .xlsx" message. Numbers: 1,234.5 / 1.234,5 / Arabic-Indic
  digits with ٬ ٫ / currency affixes.
- **2026-11-22** — i-BoQ — **Uploads are base64 JSON** (15 MB file cap, JSON
  body limit raised to 25 MB) — same request helper as the rest of the owner
  app, no multipart plumbing. Preview endpoint reads + classifies without
  saving so users can check the detected layout first.
- **2026-11-22** — i-BoQ — **Retrieval.** `searchText` stores the normalised
  description (Arabic letter forms folded) so "الارضيات" finds "الأرضيات".
  Aggregates are also grouped **by unit** — an average rate across m², m³ and
  No. is meaningless. Exports (CSV/XLSX/XML) lay items out in the reference
  structure; CSV cells are neutralised against formula injection; an XLSX
  export re-imports cleanly.
- **2026-11-22** — i-BoQ — **Model cache** is per API instance, per org, with a
  10-minute TTL and invalidation on new samples. With several API replicas a
  correction reaches the other replicas within the TTL — acceptable for a
  classifier; move to a shared cache if it ever matters.
- **2026-11-22** — i-BoQ — **Roles.** Read/search: any org member (tenant
  scoped, SUPER_ADMIN all). Import/edit/delete: PROJECT_MANAGER, SITE_ENGINEER,
  ORG_ADMIN. Seed adds five demo BoQs in five layouts; smoke suite gained an
  i-BoQ section.
