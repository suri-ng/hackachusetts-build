<div align="center">
  <img src="public/sprout-logo.png" alt="Sprout logo" width="110" />
  <h1>Sprout (Hackachusetts @ MIT + The Engine)</h1>
  <p><strong>Verified climate-action rewards built with Next.js, TypeScript, Supabase, and Claude Vision.</strong></p>
  <p>
    Turn local environmental action into proof sponsors can count.<br /><br />
    Live demo: https://hackachusetts-build.vercel.app | Source code: https://github.com/suri-ng/hackachusetts-build
  </p>
</div>

## Why Sprout

Environmental programs often struggle to prove that funded actions actually happened. Sprout connects sponsors and participants through a simple **mission → proof → verification → reward** workflow:

- a sponsor backs a cleanup goal;
- a participant takes a before photo, cleans the area, and takes an after photo;
- a completed cleanup advances community progress and earns points;
- participants can revisit their photos and accomplishments in one place.

The current MVP demonstrates this workflow through two tabs, **Clean up** and **Progress**, with real camera capture and explicitly simulated verification, rewards, and campaign content. The Supabase and Claude backend remains implemented for future integration, but the current photo flow does not call it, even when live credentials are configured.

## Core features

- **Camera-first cleanup evidence**
  - capture both photos directly from a live camera preview, with retake and camera-switch controls;
  - no gallery, file picker, or sample-photo action in the current flow;
  - save the before photo first, then show “You can start cleaning now!”;
  - tap **Done cleaning** to open the camera for the after photo;
  - display the actual captured photos together for comparison.

- **Simple, focused navigation**
  - **Clean up** contains camera capture, the cleanup stage, photo review, and the result;
  - **Progress** contains points earned, completed cleanups, community progress, and personal photo history;
  - `/mission` and `/verify` redirect to the cleanup tab;
  - repeated marketing sections and overlapping mission pages are removed from the active UI.

- **Immediate demo results**
  - verification is visibly labeled as simulated; no AI analysis takes place;
  - the result automatically shows points earned and the community count increasing;
  - no extra “Show progress” action is needed;
  - the Progress tab reflects completed cleanups when opened.
  - screen transitions, spring feedback, photo scanning, animated totals, and completion confetti bring motion to the flow while respecting reduced-motion preferences.

- **Owner-visible recovery**
  - photos and unfinished cleanups are saved in this browser using IndexedDB;
  - returning to the cleanup tab resumes the saved before-photo or after-photo stage;
  - storage failures preserve the current photo for retry;
  - camera permission and availability errors explain how to continue without offering a gallery fallback.

- **Local history and demo rewards**
  - retain the latest 20 completed photo pairs alongside lifetime demo points and cleanup totals;
  - completing the same saved cleanup again cannot award it twice;
  - clearing browser site data removes these local photos, drafts, and totals;
  - local results do not update the persistent Supabase ledger.

- **Retained AI-assisted verification backend**
  - a server-side Claude Haiku request compares both private images together;
  - the server combines Claude confidence with perceptual duplicate and EXIF geo/time signals;
  - server-owned `pass`, `review`, and `reject` decisions protect persistent rewards;
  - these APIs are retained separately and are not used by the current camera demo.

- **Retained private evidence, authentication, and human review**
  - Supabase Auth provides cookie-backed accounts when configured;
  - the retained backend supports private Supabase Storage, ownership checks, atomic rewards, and evidence-bound review;
  - `/api/review` requires a server-only bearer token and provides five-minute evidence links;
  - there is no organizer or reviewer dashboard in the current MVP.

## Technical highlights

### 1. Fixed verification pipeline

The active camera demo follows a local flow:

```text
live camera → before-photo review → save before photo
  → cleanup stage → live camera → after-photo review
  → simulated verification → immediate reward and progress
```

The retained server implementation follows the original verification order:

```text
validate owner + state + image + rate
  → perceptual duplicate check
  → EXIF location/time soft scoring
  → Claude before/after comparison
  → server composite outcome: pass | review | reject
```

In that backend, missing EXIF is a soft signal rather than an automatic rejection. Duplicate evidence always rejects. Neither check runs in the active simulated verification flow.

### 2. Evidence-bound review

The retained live review implementation locks a submission, confirms the assessed `after_ref` is still current, stores the exact evidence signals and verdict, and generates a unique `review_id`. Reviewer and owner actions must present that ID so stale decisions cannot resolve a newer photo pair. The current camera UI does not submit claims for human review.

### 3. Atomic approval

The active demo completes a saved draft in an IndexedDB read/write transaction, updating history and totals together. Repeated completion of the same retained cleanup returns without awarding again.

The retained PostgreSQL functions use submission, campaign, and user row locks to apply persistent progress and rewards exactly once. These database functions are not called by the current UI.

### 4. Reset-safe audit history

The retained backend's `review_audit` stores held, approved, denied, and withdrawn events under stable submission/review UUIDs. It intentionally does not foreign-key active demo submissions, allowing canonical seed rows to be recreated without erasing audit history. The current browser-local photo history is separate from this audit trail.

### 5. Live and demo isolation

The current camera flow stores evidence and simulated rewards locally regardless of Claude configuration. It never sends photos to Claude or changes the Supabase-funded ledger.

The retained API service layer separately supports live/demo fallback and explicit ownership, lifecycle, and malformed-input errors. Configuring those services does not connect them to the new camera flow automatically.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Styling | Custom CSS, mobile-first responsive design |
| Camera | Browser MediaDevices API and canvas capture |
| Animation | Framer Motion transitions and counters, animated progress, CSS effects, canvas-confetti |
| Local data | IndexedDB for photos, drafts, history, and demo totals |
| Backend | Next.js Route Handlers; retained verification APIs |
| Authentication | Optional Supabase Auth |
| Database | Supabase Postgres for the retained backend |
| Storage | Private Supabase Storage for the retained backend |
| AI verification | Retained Anthropic Claude Haiku Vision integration; simulated in the current UI |
| Image processing | Sharp in the retained server upload and verification paths |
| Metadata | exifr in the retained backend |
| Testing | Vitest, Testing Library |

## Architecture

```text
Two product tabs
  / (Clean up)                       /impact (Progress)
        │                                    │
        ▼                                    ▼
Live camera → before → clean → after      Points + counts + history
        │                                    ▲
        ▼                                    │
Simulated verification → immediate result ────┘
        │                                    │
        └───────────────┬────────────────────┘
                        ▼
                Browser IndexedDB
          photos · draft · history · totals

/mission and /verify → redirect to /

Retained backend (not connected to the current photo flow)
  owner-authenticated APIs → verification pipeline
    → Supabase Postgres + private Storage + Claude
  bearer-authenticated /api/review → approve / deny
```

Important files:

- `components/cleanup-client.tsx` — capture stages, cleanup pause, and immediate results
- `components/camera-capture.tsx` — live camera preview, capture, camera switching, and permission handling
- `components/progress-client.tsx` — personal totals, community progress, and photo history
- `components/app-shell.tsx` — Clean up and Progress navigation
- `lib/local-cleanups.ts` — IndexedDB persistence and transactional demo completion
- `lib/claude.ts` — retained image normalization and Claude multimodal request
- `lib/pipeline.ts` — retained server-authoritative verification order
- `lib/verdict.ts` — retained pass/review/reject policy
- `lib/reviewer-auth.ts` — retained operator token validation
- `lib/supabase-store.ts` — retained private evidence and durable review/reward operations
- `lib/services.ts` — retained API live/demo isolation and fallback selection
- `supabase/schema.sql` — private schema, lifecycle, and reset-safe review audit
- `supabase/functions.sql` — atomic finalization, hold, resolution, and withdrawal RPCs

## Local setup

### Requirements

- Node.js **20.9+**
- npm
- A camera-enabled device and browser with site storage enabled
- Localhost or HTTPS for camera access
- Optional Supabase credentials for authentication and the retained backend
- Optional Anthropic API key for the retained verification API; not required by the current UI

### Install and run

```bash
npm ci --cache .npm-cache
npm run dev
```

On Windows PowerShell:

```powershell
npm.cmd ci --cache .npm-cache
npm.cmd run dev
```

Open `http://localhost:3000`. Saving source changes updates the local app through Next.js Fast Refresh, without deploying again. If the dev server is already running, use that server rather than starting another copy. The ignored project-local `.npm-cache` keeps dependency downloads off the Windows system drive when this project lives on another drive.

Allow camera access when prompted after tapping the camera button. A phone accessing the computer through a plain HTTP network address cannot use this camera flow; use an HTTPS development preview for phone testing. Photos and progress remain in the browser where they were created.

No environment file or external credentials are needed for the camera demo. To configure optional authentication or the retained backend, copy `.env.local.example` to `.env.local` and fill in the relevant values below.

### Configure live services

These settings configure optional authentication and the retained live backend. They do not activate AI analysis in the current camera UI.

```env
# Server-only Claude settings for the retained verification API
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=

# Supabase Auth and trusted server access
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=

# Server-only operator credential; leave blank to disable review
SPROUT_REVIEW_TOKEN=
# Optional server-owned audit label
SPROUT_REVIEWER_ID=

SPROUT_DATA_MODE=auto
SPROUT_AI_MODE=auto
```

Security rules:

- Never prefix `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SPROUT_REVIEW_TOKEN`, or `SPROUT_REVIEWER_ID` with `NEXT_PUBLIC_`.
- Use a random review token of at least 32 characters and send it only in `Authorization: Bearer <token>`—never in a URL, browser storage, analytics, or logs.
- Leaving `SPROUT_REVIEW_TOKEN` blank disables all review reads and mutations.
- Request bodies cannot select reviewer identity; the server reads optional attribution from `SPROUT_REVIEWER_ID`.
- Never commit `.env.local`.

### Apply schema and seed

This setup is only needed for the retained Supabase backend; it is not required for the browser-local camera demo.

Run these separately, in order, in the Supabase SQL editor:

1. `supabase/schema.sql`
2. `supabase/functions.sql`

Then upload/reset canonical fixtures:

```bash
npm run seed
```

The seed command fails immediately if active-row cleanup cannot complete. Audit history retains stable UUIDs without blocking reset. Seeding Supabase does not reset browser-local photos or progress.

## Human-review operator API

The retained backend provides operator review independently of the current camera demo. There is no reviewer web page, and local demo cleanups do not appear in this queue. Every request requires the configured bearer token.

- `GET /api/review` lists current held claims. Live claims include newly generated read-only evidence URLs valid for five minutes.
- `POST /api/review` accepts:

```json
{
  "action": "approve",
  "submissionId": "<uuid>",
  "reviewId": "<uuid>"
}
```

`action` may be `approve` or `deny`. Approval is atomic and idempotent. Denial awards nothing and reopens the original committed-before submission for a new after photo through the retained backend.

## Validation

```bash
npm test
npm run build
```

On Windows PowerShell, use `npm.cmd` for these commands if script execution policy blocks `npm.ps1`.

Latest local validation: **67/67 tests pass** and the production build succeeds. Tests cover the new cleanup flow, saved-photo recovery, immediate results, camera permission errors, and camera release alongside the retained backend tests. Physical camera capture still needs a manual browser check. SQL contracts are checked statically; apply both SQL files to a disposable Supabase project before using the retained backend in production.

## Demo flows

### Legitimate cleanup

1. Open **Clean up** and tap the large **Take before photo** button.
2. Capture a photo with the live camera, review it, and tap **Use photo**.
3. The app shows **You can start cleaning now!** and saves the before photo on this device.
4. Finish cleaning and tap **Done cleaning** to open the camera again.
5. Capture an after photo from the same angle and tap **Verify cleanup**.
6. Simulated verification automatically reveals earned points and the updated campaign count.
7. Open **Progress** to see totals and before/after history. Returning before completion resumes the saved cleanup.

### Borderline review

This scenario belongs to the retained backend and is not exposed in the current camera demo.

1. Borderline non-duplicate evidence enters `pending_review`.
2. Points, coupon, and funded progress remain unchanged.
3. An authorized operator may inspect the frozen pair using expiring links.
4. Approval awards exactly once; denial or owner withdrawal permits a clearer after photo through the retained backend.

### Fraud rejection

The current UI requires fresh camera capture and offers no gallery upload or staged-fraud sample. Its verification remains simulated, so it does not perform actual fraud detection.

The retained backend supports duplicate-photo rejection, metadata signals, and visual assessment. Duplicate evidence receives no points or sponsor progress and cannot enter human review. Camera-only capture limits casual reuse but does not prove that a cleanup occurred.

## Honest boundaries and future improvements

- Current verification, points, sponsor names, locations, and campaign funding are illustrative; no real payment or redeemability is claimed.
- The camera flow does not call Claude, run the retained fraud checks, or upload photos to Supabase. Connecting that flow to the retained verification backend is future work.
- Camera-only capture does not prevent all fraud. The retained AI and human-review system also cannot prove every aspect of a cleanup.
- Photos and progress are browser-local, do not sync across devices, and are removed when site data is cleared. The latest 20 photo pairs are retained alongside lifetime demo totals.
- Production still needs a published evidence-retention/deletion policy, individual reviewer identities, token rotation/revocation, account recovery/deletion, and distributed rate limiting.
- Future versions may support sponsor-created campaigns, downloadable impact reports, real reward redemption, and additional environmental actions.
- The current MVP intentionally has no sponsor, organizer, or reviewer dashboard.

## License

MIT
