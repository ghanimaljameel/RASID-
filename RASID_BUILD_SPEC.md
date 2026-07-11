# RASID (راصد) — Master Build Specification for Claude Code

> **How to use this file:** Place it in the root of your repository as `RASID_BUILD_SPEC.md`.
> Start each Claude Code session by saying: *"Read RASID_BUILD_SPEC.md. We are on Milestone N. Build the next task."*
> Build milestones **in order** — each one produces a working, testable increment.

---

## 1. What we are building

RASID is a construction site monitoring, safety, and project intelligence platform for Iraq, built by Raqib (رقيب). Phase 1 is **software-only** (no hardware): a foreman mobile field app, an owner web dashboard, an admin panel, a document management system, and an automated reporting engine.

**The three products in Phase 1:**

1. **RASID Field** — mobile app (Android-first) for foremen and site engineers. Arabic-first, RTL, offline-first, voice-note driven.
2. **RASID Owner** — web dashboard for project owners and managers. Live workforce, verified progress, safety feed, earned-value view, document center.
3. **RASID Admin** — internal web panel for Raqib staff to manage clients, projects, users, and generate reports.

**Explicitly OUT of scope for Phase 1** (build interfaces/stubs only, see §12):
- Computer-vision progress models (manual % entry + photo evidence for now)
- Iraqi-dialect speech-to-text fine-tuning (use a pluggable STT interface; integrate a commercial Arabic STT API behind it)
- Wearables/IoT mesh ingestion (define the ingestion API contract only)

---

## 2. Tech stack (decided — do not re-litigate)

| Layer | Choice | Notes |
|---|---|---|
| Monorepo | Turborepo + pnpm workspaces | `apps/` and `packages/` |
| Field app | React Native + Expo | Android priority; iOS later |
| Owner dashboard & Admin | Next.js 14+ (App Router) | Two apps, shared UI package |
| API | NestJS (REST) | OpenAPI spec auto-generated |
| Database | PostgreSQL 16 + Prisma ORM | Single source of truth |
| File/photo storage | S3-compatible (MinIO locally, any S3 in prod) | Pre-signed upload URLs |
| Auth | JWT access + refresh tokens; bcrypt | Phone-number + PIN login for field users; email + password for web |
| Offline sync | Local SQLite (expo-sqlite) + sync queue | See §9 — this is critical |
| Realtime | WebSockets (socket.io) for dashboard live updates | Fallback to polling |
| i18n | i18next; `ar` (default) and `en` | Full RTL support |
| Reports | Server-side docx generation (`docx` npm) + PDF (LibreOffice headless or `puppeteer`) | Template in §8.5 |
| Notifications | Firebase Cloud Messaging (push) + WhatsApp Business API adapter (stub) + email (nodemailer) | |
| Deployment | Docker Compose (api, web, admin, postgres, minio, redis) | Single VPS initially |
| Testing | Vitest/Jest unit; Playwright e2e on web | Every milestone ships tests |

**Repository structure:**

```
rasid/
├── RASID_BUILD_SPEC.md          # this file
├── apps/
│   ├── api/                     # NestJS
│   ├── field/                   # Expo React Native
│   ├── owner/                   # Next.js owner dashboard
│   └── admin/                   # Next.js admin panel
├── packages/
│   ├── ui/                      # shared React components (web)
│   ├── types/                   # shared TypeScript types (generated from Prisma + zod)
│   ├── i18n/                    # translation files ar/en
│   └── config/                  # eslint, tsconfig, tailwind presets
├── infra/
│   ├── docker-compose.yml
│   └── deploy.md
└── seed/                        # demo data seed scripts (§13)
```

---

## 3. Design system

- **Colors:** navy `#1A3A6B` (primary), dark navy `#12294d`, gold `#C8961E` (accent), background `#F2F4F8`, success `#2E7D32`, warning `#B26A00`, danger `#B3261E`. Dark mode: invert surfaces, keep gold accent.
- **Typography:** system fonts. Arabic: `Segoe UI` / `Tahoma` / `Noto Sans Arabic`. Numbers may render Latin (1,247) — acceptable.
- **Direction:** `ar` locale = RTL everywhere. `en` = LTR. Layouts must be direction-agnostic (use logical CSS properties: `margin-inline-start`, not `margin-left`).
- **Field app UX laws:** minimum touch target 48px; max 2 taps to any daily action; voice input offered wherever text input exists; every list item shows sync status if unsynced.
- **Reference mockups:** the interactive HTML foreman app demo and owner dashboard demo already produced (attach them to the repo under `/design/`) are the visual source of truth.

---

## 4. Roles and permissions

| Role | Scope | Can |
|---|---|---|
| `SUPER_ADMIN` | Raqib staff | Everything, all tenants |
| `ORG_ADMIN` | Client organization | Manage org users, projects |
| `OWNER_VIEWER` | Project | View dashboard, reports, documents; comment; approve documents routed to them |
| `PROJECT_MANAGER` | Project | Everything in project: assign tasks, approve permits/logs, manage zones |
| `SITE_ENGINEER` | Project | Create tasks, review logs, raise/close inspections & NCRs |
| `HSE_OFFICER` | Project | Approve/reject permits, manage observations & incidents, SOS response |
| `FOREMAN` | Assigned zone(s) | Daily log, permits requests, observations, tasks, photos, voice notes |

Multi-tenancy: every table carries `orgId`; every project-scoped table carries `projectId`. Enforce with Prisma middleware + Nest guards. **Never leak cross-tenant data — write tests for this.**

---

## 5. Data model (Prisma schema — implement exactly, extend cautiously)

```prisma
model Org        { id, name, nameAr, logoUrl, createdAt; users, projects }
model User       { id, orgId, role, fullName, fullNameAr, phone (unique), email?, pinHash?, passwordHash?, locale (ar|en), fcmToken?, isActive }
model Project    { id, orgId, name, nameAr, code, location, lat, lng, startDate, plannedEndDate, status, currency, workingHoursPerShift (default 8) }
model Zone       { id, projectId, name, nameAr, description, sortOrder, plannedProgressCurve Json? }
model CrewMember { id, projectId, zoneId?, fullName, trade, badgeNo?, dailyRate? }        // roster, not app users
model Attendance { id, projectId, zoneId, date, foremanId, headcount, crewMemberIds Json?, source (MANUAL|GATE|SENSOR), note? }
model Task       { id, projectId, zoneId, title, titleAr, description?, priority (LOW|NORMAL|URGENT), status (OPEN|DONE|VERIFIED), assigneeId (foreman), dueAt?, createdById, completedAt?, verifiedById? }
model DailyLog   { id, projectId, zoneId, foremanId, date, headcount, workDone, workDoneAr?, weather Json (auto), status (DRAFT|SUBMITTED|APPROVED|RETURNED), approvedById?, photos DailyLogPhoto[], voiceNotes VoiceNote[] }
model DailyLogPhoto { id, dailyLogId, fileId, caption?, takenAt, lat?, lng? }
model VoiceNote  { id, ownerType (DAILY_LOG|OBSERVATION|TASK), ownerId, fileId, durationSec, transcript?, transcriptLang?, sttStatus (PENDING|DONE|FAILED) }
model Permit     { id, projectId, zoneId, number (auto: HW-118 style, prefix by type), type (HOT_WORK|LIFTING|CONFINED_SPACE|EXCAVATION|WORK_AT_HEIGHT), description, requestedById, status (REQUESTED|APPROVED|ACTIVE|HELD|CLOSED|REJECTED), validFrom?, validTo?, conditions Json?, fireWatchUserId?, approvedById?, closedById?, timeline PermitEvent[] }
model PermitEvent{ id, permitId, actorId, action, note?, at }
model Observation{ id, projectId, zoneId, number (OBS-####), type (UNSAFE_CONDITION|UNSAFE_ACT|NEAR_MISS), severity (LOW|MEDIUM|HIGH), description?, photos Json?, voiceNoteId?, raisedById, status (OPEN|IN_PROGRESS|CLOSED), assignedToId?, closedAt?, dueAt? }
model Incident   { id, projectId, zoneId?, type (FIRST_AID|RECORDABLE|LTI|SOS), description, occurredAt, responseSeconds?, reportedById, status, investigation Json? }
model SosAlert   { id, projectId, zoneId?, raisedById, raisedAt, lat?, lng?, status (ACTIVE|RESPONDING|RESOLVED), resolvedAt?, respondedById?, note? }
model Inspection { id, projectId, zoneId, number, title, itpRef?, scheduledFor, status (SCHEDULED|PASSED|FAILED), inspectorId, result Json?, ncr Ncr? }
model Ncr        { id, projectId, zoneId, number, inspectionId?, description, severity, status (OPEN|CLOSED), raisedById, closedById?, closedAt? }
model ProgressEntry { id, projectId, zoneId, date, plannedPct, verifiedPct, method (MANUAL|CV), enteredById, evidencePhotoIds Json?, note? }   // CV comes later; MANUAL now
model Document   { id, projectId, folderId?, number?, title, category (DRAWING|RFI|CORRESPONDENCE|METHOD_STATEMENT|CONTRACT|REPORT|OTHER), currentVersionId, status (DRAFT|IN_REVIEW|APPROVED|SUPERSEDED), createdById }
model DocumentVersion { id, documentId, versionNo, fileId, uploadedById, uploadedAt, note? }
model ApprovalFlow    { id, documentId, steps Json (ordered userIds), currentStep, status (PENDING|APPROVED|REJECTED), events Json }
model Rfi        { id, projectId, number, question, raisedById, assignedToOrg?, dueAt, answeredAt?, answer?, status }
model File       { id, orgId, key (s3), mime, sizeBytes, sha256, uploadedById, createdAt }
model Notification { id, userId, type, title, titleAr, body, bodyAr, data Json, readAt?, sentPush, createdAt }
model AuditLog   { id, orgId, projectId?, actorId, action, entity, entityId, before Json?, after Json?, at }   // append-only; write via middleware
model ReportRun  { id, projectId, period (YYYY-MM), generatedById, docxFileId, pdfFileId, stats Json, createdAt }
model SyncCursor { id, userId, deviceId, lastPulledAt }   // offline sync bookkeeping
```

Every mutation writes an `AuditLog` row automatically (Prisma middleware). **The audit trail is a product feature** (claim-grade evidence), not plumbing.

---

## 6. API surface (NestJS modules — one module per bullet)

Base: `/api/v1`. All endpoints JWT-guarded except auth. Auto-generate OpenAPI at `/api/docs`.

- **auth:** `POST /auth/login` (email+password), `POST /auth/field-login` (phone+PIN), `POST /auth/refresh`, `POST /auth/logout`
- **orgs, users:** CRUD; `POST /users/:id/reset-pin`; role assignment
- **projects, zones, crew:** CRUD; `GET /projects/:id/summary` (dashboard KPI bundle)
- **attendance:** `POST /attendance` (foreman daily), `GET` by project/zone/date-range; aggregation endpoint `GET /projects/:id/manhours?from&to` (headcount × shift hours)
- **tasks:** CRUD; `POST /tasks/:id/complete`; `POST /tasks/:id/verify`
- **daily-logs:** `POST` draft, `POST /:id/submit`, `POST /:id/approve|return`; photos via pre-signed upload then attach
- **permits:** `POST` request, `POST /:id/approve|activate|hold|close|reject`; every transition creates PermitEvent + notification; **rule:** HOT_WORK cannot be ACTIVE unless `fireWatchUserId` has an attendance/check-in today in the same zone — if violated, auto-create HIGH Observation + notify HSE (this exact rule powers the demo story)
- **observations, incidents, sos:** CRUD + state transitions; `POST /sos` broadcasts WebSocket + push to HSE_OFFICER and PROJECT_MANAGER instantly; response time recorded on resolve
- **inspections, ncrs, rfis:** CRUD + transitions
- **progress:** `POST /progress` (manual % with evidence photos), `GET /projects/:id/progress-timeline`, `GET /projects/:id/earned-value?period=YYYY-MM` → per-zone `{ hours, plannedPct, verifiedPct, laborEfficiencyIndex }` where LEI = (verified progress delta achieved / planned delta) — this endpoint feeds the flagship dashboard section
- **documents:** folders, upload (pre-signed), versioning, approval flows, full-text search on title/number
- **reports:** `POST /projects/:id/reports/monthly?period=YYYY-MM` → generates docx+pdf (see §8.5), stores ReportRun, notifies OWNER_VIEWERs
- **notifications:** list, mark-read; FCM registration
- **sync:** `POST /sync/pull` and `POST /sync/push` (see §9)
- **stubs (§12):** `POST /ingest/wearables` (accepts defined payload, stores raw), `POST /stt/transcribe` (interface → provider adapter)

---

## 7. RASID Field (mobile) — screens

Mirror the approved HTML mockup. Bottom nav: **Home / Daily Log / Permits / Safety**.

1. **Login:** phone + 6-digit PIN. Works offline after first login (cached credentials, re-auth on reconnect).
2. **Home:** greeting with name + assigned zone; stat chips (crew present, tasks today, active permits); big voice-note button; task list (tap = complete with optional photo); automated alerts feed (e.g., permit rule violations).
3. **Daily Log:** headcount stepper; work-done text with voice-dictation option; auto weather (cached API, degrade gracefully offline); photo grid (camera → auto geotag + timestamp watermark); Submit or Save Offline; status chip (Draft/Queued/Submitted/Approved/Returned with reason).
4. **Permits:** new request form (type, zone, description, times); my permits list with live status; permit detail with timeline.
5. **Safety:** SOS button (long-press 1.5s to avoid false triggers; works offline → sends immediately on reconnect and marks "delayed"); observation report (type, severity, photo/voice/location, ≤3 taps + speak).
6. **Global:** sync indicator (green synced / amber N items queued / grey offline); Arabic default, EN toggle in settings; all timestamps Baghdad time.

**Voice notes:** record → store locally → upload when online → server calls STT adapter → transcript appears in the log entry. If STT fails, the audio itself remains attached and playable (audio is the record; transcript is convenience).

---

## 8. RASID Owner (web dashboard) — screens

Mirror the approved dashboard demo.

1. **Overview:** KPI cards (workers on site — live via WebSocket; verified progress vs plan; open safety items; avg incident response); zone list with progress bars (tap → zone detail panel: workers, hours this period, verified vs planned, LEI, active permits, auto-insight text); earned-value section (hours consumed vs verified output bars, per §6 endpoint); safety feed (latest events).
2. **Progress:** timeline charts per zone; photo evidence gallery filterable by zone/date; planned-curve upload (CSV or manual points).
3. **Safety:** observations & incidents registers with filters; permit register; SOS history with response times; exportable to Excel.
4. **Documents:** folder tree, upload, version history, approval actions, RFI register with overdue highlighting.
5. **Reports:** list of ReportRuns; generate-now button; download docx/pdf.
6. **Zone insight texts** ("RASID insight: hours 14% above verified progress…") — Phase 1 = rule-based templates (LEI thresholds, permit violations, ahead/behind plan), not LLM. Keep an `InsightRule` abstraction so an LLM provider can slot in later.

**RASID Admin:** org/project/user CRUD, roster import (CSV), seed demo project button, feature flags, audit log viewer.

### 8.5 Monthly report generator

Server-side docx matching the approved sample report exactly: navy/gold theme, sections = Executive Summary, Month at a Glance table, Workforce, Verified Progress by Zone, Labour vs Output (Earned Value) with LEI table and finding paragraphs, HSE (performance table, notable events from Observation/Incident/SosAlert records, open high-priority items), Quality & Documents, Recommendations (rule-generated) & Look-Ahead (from PM-entered notes). All numbers computed from the database for the period — **nothing hand-entered**. Convert to PDF. Store both. This is the product's public face; pixel-fidelity matters.

---

## 9. Offline-first sync (critical — build carefully, test hardest)

- Field app keeps a local SQLite mirror of the user's project scope (zones, tasks, own logs/permits/observations, crew roster).
- All writes go to a local **outbox queue** with client-generated UUIDs and `clientCreatedAt`.
- Background sync when connectivity returns: `POST /sync/push` (batched outbox) then `POST /sync/pull?since=cursor` (server changes).
- Conflict rules: server wins on status transitions; client wins on own draft content; duplicate UUID = idempotent upsert. Photos upload after their parent entity confirms.
- SOS bypasses the queue ordering — always first.
- Test matrix: airplane-mode submit → reconnect; duplicate submit; token expiry offline; photo-heavy log on 2G. **Write automated tests for all four.**

---

## 10. Non-functional requirements

- **Security:** OWASP basics; rate-limit auth; pre-signed URLs expire ≤15 min; all traffic TLS; PII minimal; per-tenant isolation tests; append-only audit; daily encrypted DB backups; secrets via env only.
- **Performance:** dashboard summary endpoint <500ms p95 with 100k attendance rows (index accordingly); field app cold start <3s on low-end Android.
- **Reliability:** Docker Compose healthchecks; API idempotency keys on sync; migrations via Prisma with roll-forward discipline.
- **Localization:** every user-facing string through i18next; Arabic reviewed by a human before any client demo.
- **Time:** store UTC, display Asia/Baghdad.

---

## 11. Build order — milestones (do these strictly in sequence)

Each milestone = branch → build → tests pass → tag. Tell Claude Code the milestone number and paste the relevant spec sections.

- **M0 — Skeleton:** monorepo, Docker Compose (postgres/minio/redis), NestJS hello, Prisma connected, Next.js apps boot, Expo app boots, shared packages wired, CI lint+test. *Accept: `docker compose up` + all apps run.*
- **M1 — Auth & tenancy:** users, orgs, roles, both login flows, guards, tenant isolation tests, admin user CRUD. *Accept: cross-tenant access impossible in tests.*
- **M2 — Project core:** projects, zones, crew roster, tasks; admin panel CRUD; field app login→home→tasks (online only). *Accept: foreman completes a task from the phone.*
- **M3 — Daily logs & photos:** log lifecycle, photo pre-signed upload with geotag watermark, weather adapter, approve/return flow, owner sees submitted logs. *Accept: full log round-trip with photos.*
- **M4 — Offline sync:** SQLite mirror, outbox, sync endpoints, conflict rules, sync status UI. *Accept: airplane-mode test matrix passes.*
- **M5 — Permits & safety:** permit lifecycle + fire-watch rule + auto-observation; observations; SOS with WebSocket broadcast + push; incident register. *Accept: the HW-118 demo story reproducible end-to-end.*
- **M6 — Attendance, progress & earned value:** attendance entry, man-hour aggregation, manual progress entries with evidence, planned curves, earned-value endpoint + dashboard section + zone insights (rule-based). *Accept: dashboard matches demo visuals with live data.*
- **M7 — DMS & RFIs:** folders, versioning, approvals, RFI register, search. *Accept: document approved through a 2-step flow with full audit trail.*
- **M8 — Reporting engine:** monthly docx+pdf per §8.5 from seeded data. *Accept: generated report visually matches the approved sample.*
- **M9 — Notifications & polish:** FCM push, email, notification center, empty states, Arabic copy review, dark mode dashboard. *Accept: permit approval pushes to foreman's phone.*
- **M10 — Hardening & deploy:** load test summary endpoints, backups, deploy runbook, seed script final, e2e suite green. *Accept: staging deployment on a VPS reachable over TLS.*

---

## 12. Future-proofing stubs (build the sockets, not the appliances)

- `SttProvider` interface (`transcribe(file, langHint) → {text, confidence}`) with a commercial-API adapter and a `NullProvider`. Iraqi-dialect fine-tune plugs in later.
- `ProgressVerifier` interface (`verify(zoneId, photos[]) → {pct, confidence}`) — Phase 1 returns MANUAL entries only; CV model plugs in later.
- `POST /ingest/wearables` accepting `{deviceId, ts, zoneHint?, lat?, lng?, event: HEARTBEAT|SOS|ZONE_ENTER|ZONE_EXIT}` — store raw in a `WearableEvent` table, no processing yet. This is the Phase 2 contract.
- `InsightProvider` interface — rule-based now, LLM-ready later.

---

## 13. Seed data (demo mode)

A `pnpm seed:demo` script must create the exact demo world used in sales materials: org "Karbala Grand Development", project "Package 2", zones 1/2/4/5 with the known numbers (workers 186/298/412/351; June hours 4,310/7,860/12,040/9,215; verified 92/81/58/34% vs planned 90/80/63/33%), foreman "أبو علي" (rebar, Zone 4), permit HW-118 hot work with missing fire-watch event, the SOS heat-exhaustion incident (1m40s response), harness observation with Arabic voice-note record, 41 June observations (34 closed), 58 inspections (52 passed, 6 NCRs), 214 documents, 3 overdue RFIs. **Every client demo and the sample owner report must be reproducible from this seed.**

---

## 14. Working agreements for Claude Code sessions

1. Read this file first, every session. State which milestone and task you're on.
2. Never skip milestones or merge unfinished ones.
3. Every entity mutation → AuditLog. Every user-facing string → i18n key with `ar` + `en`.
4. Write tests with the feature, not after. Tenant-isolation and offline-sync tests are non-negotiable.
5. Prefer boring, maintainable code over clever code. A junior Iraqi engineer will inherit this codebase.
6. When the spec is ambiguous, choose the simplest interpretation, note the decision in `DECISIONS.md`, and continue.
7. Update `DECISIONS.md` and the OpenAPI spec as you go; they are part of the deliverable.
