# TurfBook

**Find your turf. Book your game.**

TurfBook is a sports turf booking platform for **players**, **turf owners** and **admins**.
The repository currently contains **Stage 1 — Foundation**, **Stage 2 — Database Models &
Authentication**, **Stage 3 — Turf Management & Full CRUD**, **Stage 4 — Slot Management
& Booking System**, **Stage 5 — Stripe Payments (test mode)** and **Stage 6 — Role
Dashboards & Admin Management**:

- a modular Express 5 + MongoDB API with health checks, five Mongoose models, full
  email/password + Google authentication, complete turf CRUD with server-side search,
  filters, sorting and pagination, hourly slot management plus an owner-approved
  booking lifecycle with overlap and double-booking protection, webhook-verified
  Stripe Checkout payments, live MongoDB dashboard statistics and an admin-only
  user-management API;
- a responsive Next.js 16 landing page, login/registration, role-protected dashboards, a
  public turf directory with detailed venue pages, owner/admin turf management and slot
  management, a public slot picker and booking confirmation page, player **My bookings**,
  owner/admin booking-request queues with approve/reject/cancel/complete actions, and
  **Pay now** + payment history pages for players and admins;
- three role dashboards with real statistics, charts and recent activity, plus an admin
  user-management table with server-side search, filters, pagination, role changes and
  block/unblock controls.

> Payments run in Stripe **test mode** (no real money). The server holds the secret keys,
> verifies every webhook signature on the raw body, and only a verified Stripe event can
> mark a booking as paid — the browser redirect is never trusted. See
> [Scope](#scope) and [Stripe payment setup](#stripe-payment-setup-stage-5-test-mode).

---

## Tech stack

| Layer              | Technology                                                                 |
| ------------------ | -------------------------------------------------------------------------- |
| Frontend           | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4              |
| Backend            | Node.js, Express 5, TypeScript (`tsx` in development)                       |
| Database           | MongoDB with Mongoose 9                                                     |
| Auth               | bcrypt password hashes, JWT in an HttpOnly cookie, Google Identity Services |
| Security           | Double-submit CSRF cookie, `express-rate-limit`, strict Zod validation      |
| Validation         | Zod (server environment variables, request bodies, params and query strings) |
| Tests              | `node:test` + Supertest + `mongodb-memory-server`                           |
| Lint / types       | ESLint (flat config), `tsc --noEmit`                                        |
| Bookings (Stage 4) | Atomic conditional slot reservation, optional MongoDB transactions, IST date rules |
| Payments (Stage 5) | Stripe Checkout in test mode, signature-verified webhooks, idempotent payment records |
| Dashboards (Stage 6) | MongoDB aggregations for live stats, SVG/CSS charts, admin user management |

The project root (`TurfBook/`) plays the role of `turfbook/` from the brief and contains
two independent apps: `client/` and `server/`.

---

## Scope

### Included in Stage 1 — Foundation

- Independently initialized `client` and `server` projects with their own `package.json`.
- TypeScript, Tailwind CSS v4 and ESLint configured for the client.
- TypeScript, ESLint and a modular folder structure configured for the server.
- Express app with CORS, JSON parsing, 404 handler and central error handler.
- `.env` loading and validation with Zod, plus `.env.example` files.
- MongoDB connection through Mongoose with connection status reporting.
- `GET /api/health` endpoint that reports API and database status.
- Clean, responsive, sports-themed landing page (dark navy, green, white).

### Included in Stage 2 — Database Models & Authentication

- **Mongoose models** with validation, timestamps and indexes: `User`, `Turf`, `Slot`,
  `Booking` and `Payment`.
- **Email/password auth**: registration (always creates an active `player`), login,
  logout and current-user lookup. Passwords are hashed with bcrypt and never returned
  by the API.
- **Google sign-in**: Google Identity Services in the browser sends an ID token to the
  API, which verifies it server-side with `google-auth-library`. Existing verified-email
  accounts are linked; new users become active players. Ships with a disabled fallback
  button and server-side 503 when Google is not configured.
- **Sessions**: signed JWT stored in an HttpOnly cookie (`turfbook_token`) plus a
  readable CSRF cookie (`turfbook_csrf`) for double-submit CSRF protection. The token is
  rotated on every login/registration/Google sign-in.
- **Role and account-status guards**: `verifyToken`, `checkBlocked` and
  `authorizeRoles(...)`. Roles and status are read from the database on every request,
  never trusted from the client or the JWT payload.
- **Rate limiting** on the credential endpoints (`register`, `login`, `google`).
- **Consistent JSON error shape** across validation, auth, CSRF, duplicate-key and
  unexpected errors.
- **Seed script** (`npm run seed`) that creates/updates one demo user per role.
- **Client pages**: `/login`, `/register`, `/dashboard` (role redirect) and
  `/dashboard/player`, `/dashboard/owner`, `/dashboard/admin`.
- **Client auth state**: an `AuthProvider` bootstraps the session from `GET /api/auth/me`,
  an auth-aware navbar, protected-route redirects that remember the intended page, and
  role-safe post-login redirects that reject open redirects.
- **Automated backend tests** (51 tests) and a verified browser walkthrough.

### Included in Stage 3 — Turf Management & Full CRUD

- **Turf REST API** under `/api/turfs`:
  - public `GET /api/turfs` and `GET /api/turfs/:id` expose **active** turfs only;
  - owner/admin `GET /api/turfs/manage`, `GET /api/turfs/manage/:id`,
    `POST /api/turfs`, `PATCH /api/turfs/:id` and `DELETE /api/turfs/:id` are protected
    by `verifyToken → checkBlocked → authorizeRoles("owner", "admin")`.
- **Server-side search, filtering, sorting and pagination**: text search across name,
  description, address and amenities; exact case-insensitive city filter; sport and
  inclusive price-range filters; six sort orders; numbered pages with metadata.
- **Ownership enforcement**: owners only see and manage their own turfs; admins can
  view and manage every turf. Turf ownership is always taken from the session — client
  `ownerId`/`owner` fields are rejected, never trusted.
- **Strict Zod validation** for turf bodies, Mongo ObjectId params and list query
  strings, with consistent `400` field errors. Admin management lists also support a
  `status=all|active|inactive` visibility filter.
- **Safe turf DTO** (`toPublicTurf`) returning only public fields and the owner's
  `{ id, name }` — never emails, `__v` or internal document fields.
- **Demo seed data**: the seed script now also creates four demo turfs for
  `owner@turfbook.dev` (three active, one hidden) idempotently.
- **Public directory UI**: `/turfs` with URL-driven search, city, sport, price, sort
  and pagination, plus loading, empty and error states; `/turfs/[id]` with a photo
  gallery, description, sports, amenities, location, hours and price.
- **Owner & admin management UI**: `/dashboard/owner/turfs` and
  `/dashboard/admin/turfs` with filters, visibility status, delete confirmation, a
  create form and an edit form with inline validation and API error mapping.
- **Updated dashboards and landing page** for Stage 3, with responsive layouts and the
  existing navy/pitch-green design system.
- **Automated backend tests** for all turf CRUD, authorization, ownership, validation
  and list query behavior (31 new tests; 82 total).

### Included in Stage 4 — Slot Management & Booking System

- **Slot REST API**:
  - public `GET /api/turfs/:id/slots?date=YYYY-MM-DD` (available slots for one day of an
    active turf) and `GET /api/slots/:id` (slot details for the confirmation page);
  - owner/admin `GET /api/slots/manage`, `GET /api/slots/manage/:id`, `POST /api/slots`,
    `PATCH /api/slots/:id` and `DELETE /api/slots/:id` behind
    `verifyToken → checkBlocked → authorizeRoles("owner", "admin")`.
- **Slot rules**: hourly slots live inside the turf's opening hours; `endTime` must be
  after `startTime`; the date must be a real `YYYY-MM-DD` calendar day and cannot be in
  the past (IST); overlapping slots for the same turf/date are rejected with `409`, with a
  unique `{ turf, date, startTime }` index as the final guard. Price defaults to the
  turf's `pricePerHour`. Booked or actively-booked slots are locked from edits, and slots
  with booking history cannot be deleted.
- **Booking REST API**:
  - `POST /api/bookings` (player only, strict body `{ slotId }`), `GET /api/bookings`,
    `GET /api/bookings/:id` and `PATCH /api/bookings/:id/cancel` for the player's own
    bookings (admins can view any booking and cancel any);
  - owner/admin `GET /api/bookings/manage`, `GET /api/bookings/manage/:id`,
    `PATCH /api/bookings/:id/approve`, `/reject` and `/complete`, with owners scoped to
    their own turfs and admins covering every booking.
- **Booking lifecycle** — `pending → approved | rejected | cancelled` and
  `approved → completed`; terminal states reject further transitions with `409`. Rejecting
  or cancelling releases the slot back to `available`; approving or completing keeps it
  `booked`. Players can cancel pending/approved bookings up to the slot day (past
  bookings return `409`).
- **Server-authoritative totals & concurrency safety**: the client sends only `slotId`.
  The server reads the slot, reserves it with one atomic conditional write
  (`status: "available"` → `"booked"`) inside `runInTransaction`, then creates the
  `Booking` with `totalAmount = slot.price`, `currency = "INR"` and `status = "pending"`.
  Transactional deployments roll back on failure; standalone MongoDB falls back to a
  compensating slot release. Concurrent requests for the same slot yield exactly one
  `201` and the rest `409`.
- **Booking list responses** include a status summary `{ total, pending, approved,
  rejected, cancelled, completed }` alongside pagination, with URL-driven status/turf
  filters.
- **Slot management UI**: `/dashboard/owner/slots` and `/dashboard/admin/slots` with
  filters (turf, date, status), pagination, a create-slot panel, inline edit, block/unblock
  and delete confirmation; booked slots are visibly locked.
- **Player booking UI**: slot availability picker with a date selector on `/turfs/[id]`,
  a booking confirmation page at `/turfs/[id]/book`, `/dashboard/player/bookings` (filters
  + cancel dialog) and `/dashboard/player/bookings/[id]` details.
- **Owner/admin booking UI**: `/dashboard/owner/bookings` and `/dashboard/admin/bookings`
  request queues with status filters, summary counters, pagination, approve/reject/cancel/
  complete actions and `/dashboard/owner/bookings/[id]` or `/dashboard/admin/bookings/[id]`
  detail pages.
- **Demo seed** now also adds idempotent upcoming demo slots (tomorrow and the day after,
  IST) for the active demo turfs — three available windows and one blocked window per turf
  per day — without overwriting existing/booked slots.
- **Automated backend tests** for slots, bookings, lifecycle rules, role/ownership
  boundaries and concurrency (17 new tests; 99 total).

### Included in Stage 5 — Stripe Payments (Test Mode)

- **Stripe Checkout in test mode**: `POST /api/payments/checkout` (player only, strict
  body `{ bookingId }`) opens a Stripe Checkout session for one of the player's own
  payable bookings. The amount and currency always come from the stored booking — the
  client never sends a price, so amount tampering is impossible.
- **Duplicate-charge protection**: one `Payment` document is kept per booking as attempts.
  An open Checkout session is re-used (`sessions.retrieve`), so clicking *Pay now* twice
  returns the same Stripe page instead of creating a second charge; if Stripe already
  holds a completed session the API answers `409` until the webhook lands; a booking that
  is already `paid` can never start another checkout.
- **Webhook verification** (`POST /api/payments/webhook`, mounted before
  `express.json()`/CSRF): the raw request body is verified against
  `STRIPE_WEBHOOK_SECRET` with `stripe.webhooks.constructEvent`. Only a verified
  `checkout.session.completed` with `payment_status: "paid"` may mark a payment — after
  re-checking amount (minor units), currency, booking link and payment status.
  `checkout.session.expired` marks the attempt `failed` (the player can retry), every
  other event type is acknowledged with `200`. Duplicate deliveries are idempotent
  (atomic `pending/failed → paid` transition, `paidAt` never rewritten), and
  amount/currency/booking mismatches return `400` without touching any data. The browser
  success redirect is **never** treated as proof of payment.
- **Payment records**: `Payment` stores `booking`, `user`, `amount`, `currency`,
  `provider`, `providerPaymentId` (Stripe session id), `transactionId` (PaymentIntent
  `pi_…`), `status` (`pending | paid | failed | refunded`), `paidAt` and timestamps.
  `Booking.paymentStatus` flips to `paid` only after webhook verification. A partial
  unique index guarantees at most one `paid` payment per booking.
- **Read APIs**: `GET /api/payments` (own history, status filter + pagination +
  summary), `GET /api/payments/manage` (admin, every record), `GET /api/payments/:id`
  (owner or admin) and `GET /api/payments/booking/:bookingId` (latest attempt).
- **Pay Now UI**: `PaymentPanel` on `/dashboard/player/bookings/[id]` shows the payment
  status (not paid / checkout open / failed attempt / paid with `paidAt` and
  transaction id), a *Pay now · ₹amount* button with loading and error states, and a
  *Pay now* shortcut plus paid badge on `/dashboard/player/bookings`.
- **Result pages**: Stripe returns to `/payments/success?paymentId=…` and
  `/payments/cancelled?bookingId=…`. The success page re-reads the payment from the API
  and renders paid / still-confirming / failed states — it never trusts the redirect.
- **Payment history pages**: `/dashboard/player/payments` (own records) and
  `/dashboard/admin/payments` (all records) with status summary chips, URL filters,
  pagination, transaction ids and links back to the booking.
- **Security**: `verifyToken → checkBlocked` on every payment route, `authorizeRoles`
  where needed, ownership checks on every read, Zod strict bodies/query, secret keys
  only in server env (never bundled into the client), test-key-only validation
  (`sk_test_…` / `rk_test_…`; live keys are rejected at startup), and an optional
  configuration model: with no `STRIPE_SECRET_KEY` the API still boots and payment
  endpoints answer `503`.
- **Automated backend tests** for checkout creation, session reuse, tampering,
  authorization, webhook success, duplicate events, bad signatures, amount/currency
  mismatch, expired checkout, unknown events and payment history scoping (17 new
  tests; 116 total).

### Included in Stage 6 — Role Dashboards & Admin Management

- **Live dashboard statistics**: `GET /api/dashboard/:role` now returns `stats` and
  `recent` alongside the existing `role`/`title`/`message`/`upcoming`/`user` fields.
  Every number is counted by MongoDB aggregations when the request arrives — no
  hardcoded totals and nothing computed or cached in the browser.
  - **Player** — total/pending/approved/completed bookings, total amount paid
    (only payments Stripe confirmed as `paid`) and the five most recent bookings.
  - **Owner** — total turfs, total bookings, pending requests, approved/completed,
    total verified earnings (paid payments for bookings on the owner's turfs) and
    recent booking requests with the player's name.
  - **Admin** — total users/players/owners/turfs/bookings, pending/approved/completed
    bookings, total successful payments, total revenue, plus recent users, bookings
    and payments.
- **Admin user management API** (`/api/users/manage*`, all admin-only behind
  `verifyToken → checkBlocked → authorizeRoles("admin")`):
  - `GET /api/users/manage` — server-side search (name/email), role and status
    filters, 1-based pagination and a `summary` (totals per role plus active/blocked)
    that honours the search but not the role/status filters;
  - `GET /api/users/manage/:id` — one account's safe profile with `bookingCount` and
    `turfCount` (never password hashes, `googleId` or other secrets);
  - `PATCH /api/users/manage/:id/role` — change a role; an admin can never change
    their own role (`409`) and a no-op change is rejected (`409`);
  - `PATCH /api/users/manage/:id/status` — block or unblock; an admin can never block
    themselves (`409`), blocking ends the target's sessions immediately (every check
    reads MongoDB), and a no-op change is rejected (`409`).
  - Every mutation is logged server-side as
    `[admin] <ISO timestamp> <actor email> <action>` for an audit trail.
- **Role dashboards (UI)** — `RoleDashboard` fetches the matching endpoint, narrows on
  the payload's literal `role` and renders the Stage 6 panel for that role: `StatCard`
  grids, dependency-free SVG/CSS charts (`BarChart`, `DonutChart`), recent-activity
  lists, a combined **What you can do now** checklist with role quick actions, an
  account summary and a session-security note. Loading skeletons, error/retry states
  and empty states are included.
- **Admin user management (UI)** — `/dashboard/admin/users` (`UserManager`): summary
  chips (all/players/owners/admins/active/blocked), search + role/status filters
  stored in the URL, server-side pagination, a responsive table with a per-row role
  dropdown, Block/Unblock and a read-only **Details** dialog. Role changes and
  block/unblock go through confirmation dialogs (role change includes an inline role
  select), the signed-in admin's own row is disabled and labelled **You**, and 409/404
  responses refresh the list so it always shows the real state.
- **Navigation** — the admin dashboard shell gained a **Users** link; the dashboard
  footer and landing copy were updated for Stage 6.
- **Automated backend tests**: `dashboards.test.ts` (10 tests — role-scoped dashboard
  access, every statistic computed from seeded MongoDB data, revenue/earnings only
  from `paid` payments, recent-list scoping and shapes) and `admin.users.test.ts`
  (16 tests — list/search/filter/pagination/summary, detail safety, role changes,
  block/unblock, self-protection `409`s, no-op `409`s, CSRF, guests/players/owners
  blocked from the API and registration never creating admins). 26 new tests; 142
  total.

### Not included (by design)

- No live Stripe keys, real money movement, refunds or owner payouts — Stage 5 runs in
  Stripe **test mode** only, and the server refuses `sk_live_…`/`rk_live_…` keys.
- No password reset, email verification, refresh tokens or account settings pages.
- No recurring slot generation or bulk slot creation UI — owners create slots one at a time.
- No image upload/storage service; owners paste optional http(s) image URLs and broken
  or missing images fall back to a branded placeholder.
- No mock listings in the UI. Only `npm run seed` creates demo accounts, turfs and slots.

---

## Project structure

```text
TurfBook/
├── client/                              # Next.js 16 App Router frontend
│   ├── public/
│   │   └── .gitkeep
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   │   ├── layout.tsx           # Shared login/register frame + glow background
│   │   │   │   ├── login/page.tsx       # /login (form wrapped in Suspense)
│   │   │   │   └── register/page.tsx    # /register
│   │   │   ├── (public)/
│   │   │   │   ├── layout.tsx           # Navbar (Suspense) + Footer for public pages
│   │   │   │   ├── payments/
│   │   │   │   │   ├── success/page.tsx # Stripe return: paid / confirming / failed
│   │   │   │   │   └── cancelled/page.tsx # Stripe return: nothing charged
│   │   │   │   └── turfs/
│   │   │   │       ├── page.tsx         # /turfs directory (Suspense boundary)
│   │   │   │       └── [id]/
│   │   │   │           ├── page.tsx     # /turfs/[id] details + slot picker (Suspense)
│   │   │   │           └── book/page.tsx # /turfs/[id]/book player booking confirmation
│   │   │   ├── dashboard/
│   │   │   │   ├── layout.tsx           # Session-protected shell (header + logout)
│   │   │   │   ├── page.tsx             # Redirects to the user's role dashboard
│   │   │   │   ├── player/
│   │   │   │   │   ├── page.tsx         # Player dashboard overview
│   │   │   │   │   ├── payments/page.tsx # Own payment history
│   │   │   │   │   └── bookings/
│   │   │   │   │       ├── page.tsx     # My bookings (filters, cancel dialog)
│   │   │   │   │       └── [id]/page.tsx # Booking details
│   │   │   │   ├── owner/
│   │   │   │   │   ├── page.tsx         # Owner dashboard overview
│   │   │   │   │   ├── turfs/
│   │   │   │   │   │   ├── page.tsx     # Manage own turfs
│   │   │   │   │   │   ├── new/page.tsx # Create a turf
│   │   │   │   │   │   └── [id]/edit/page.tsx
│   │   │   │   │   ├── slots/page.tsx   # Manage own turfs' slots
│   │   │   │   │   └── bookings/
│   │   │   │   │       ├── page.tsx     # Booking requests for own turfs
│   │   │   │   │       └── [id]/page.tsx # Booking request details + actions
│   │   │   │   └── admin/
│   │   │   │       ├── page.tsx         # Admin dashboard overview
│   │   │   │       ├── users/page.tsx   # Manage users: search, roles, block/unblock (Stage 6)
│   │   │   │       ├── payments/page.tsx # Every payment record
│   │   │   │       ├── turfs/
│   │   │   │       │   ├── page.tsx     # Manage every turf
│   │   │   │       │   ├── new/page.tsx
│   │   │   │       │   └── [id]/edit/page.tsx
│   │   │   │       ├── slots/page.tsx   # Manage every turf's slots
│   │   │   │       └── bookings/
│   │   │   │           ├── page.tsx     # All bookings overview
│   │   │   │           └── [id]/page.tsx # Any booking details + actions
│   │   │   ├── globals.css              # Tailwind import, design tokens, motion
│   │   │   ├── icon.svg                 # Favicon (pitch mark)
│   │   │   ├── layout.tsx               # Root layout, fonts, metadata, AuthProvider
│   │   │   └── page.tsx                 # Landing page composition
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   │   ├── AuthCard.tsx         # Card shell + loading placeholder
│   │   │   │   ├── AuthProvider.tsx     # Session state, login/register/logout actions
│   │   │   │   ├── FormField.tsx        # Labelled input with inline error/hint
│   │   │   │   ├── GoogleSignInButton.tsx # Google Identity Services + disabled fallback
│   │   │   │   ├── LoginForm.tsx        # Login form + intended-page redirect
│   │   │   │   ├── RegisterForm.tsx     # Registration form + validation
│   │   │   │   ├── RequireAuth.tsx      # Client-side session/role guard (keeps query in next)
│   │   │   │   └── formErrors.ts        # Maps API errors to field/form messages
│   │   │   ├── bookings/
│   │   │   │   ├── BookingConfirm.tsx   # Booking confirmation page (server-priced summary)
│   │   │   │   ├── BookingDetailsPage.tsx # Shared player/owner/admin details + actions
│   │   │   │   ├── BookingManager.tsx   # Owner requests / admin all-bookings list
│   │   │   │   ├── BookingStates.tsx    # Booking/slot skeletons and empty/error states
│   │   │   │   ├── BookingStatusBadge.tsx # Status pills with literal Tailwind classes
│   │   │   │   ├── MyBookings.tsx       # Player bookings list + cancel dialog
│   │   │   │   └── TurfSlots.tsx        # Public date picker + available slot grid
│   │   │   ├── slots/
│   │   │   │   ├── SlotForm.tsx         # Create slot form + inline SlotEditForm
│   │   │   │   └── SlotManager.tsx      # Owner/admin slot dashboard (create/edit/block/delete)
│   │   │   ├── dashboard/
│   │   │   │   ├── AdminPanel.tsx       # Admin stats, charts and recent feeds (Stage 6)
│   │   │   │   ├── Charts.tsx           # Dependency-free SVG bar + donut charts
│   │   │   │   ├── DashboardShell.tsx   # Protected header, section nav, user badge, logout
│   │   │   │   ├── OwnerPanel.tsx       # Owner stats, earnings and recent requests
│   │   │   │   ├── PlayerPanel.tsx      # Player booking stats and recent bookings
│   │   │   │   ├── RecentLists.tsx      # Recent booking / user / payment feeds
│   │   │   │   ├── RoleDashboard.tsx    # Fetches by role, narrows payload, quick actions
│   │   │   │   ├── Section.tsx          # Panel section heading shell
│   │   │   │   └── StatCard.tsx         # Stat card + responsive stat grid
│   │   │   ├── landing/                 # Hero, how it works, features, roles, FAQ, roadmap
│   │   │   ├── layout/
│   │   │   │   ├── Footer.tsx
│   │   │   │   └── Navbar.tsx           # Auth-aware sticky navbar + mobile menu + fallback
│   │   │   ├── payments/
│   │   │   │   ├── PaymentHistory.tsx    # Shared player/admin history (URL filters)
│   │   │   │   ├── PaymentPanel.tsx      # Pay now button + payment status on a booking
│   │   │   │   ├── PaymentResult.tsx     # /payments/success + /payments/cancelled states
│   │   │   │   └── PaymentStatusBadge.tsx # Status pills with literal Tailwind classes
│   │   │   ├── turfs/
│   │   │   │   ├── ManagedTurfCard.tsx  # Owner/admin listing row with actions
│   │   │   │   ├── Pagination.tsx       # Page links + result summary
│   │   │   │   ├── TurfBrowse.tsx       # Public directory (URL-driven state)
│   │   │   │   ├── TurfCard.tsx         # Public directory card
│   │   │   │   ├── TurfDetails.tsx      # Public details page (gallery, info, slots, 404)
│   │   │   │   ├── TurfFilters.tsx      # Search / city / sport / price / sort / status
│   │   │   │   ├── TurfForm.tsx         # Five-section create/edit form
│   │   │   │   ├── TurfFormPage.tsx     # Create directly; edit loader with 403/404 states
│   │   │   │   ├── TurfImage.tsx        # Photo with branded fallback when missing/broken
│   │   │   │   ├── TurfManager.tsx      # Owner/admin management list + delete dialog
│   │   │   │   └── TurfStates.tsx       # Skeletons, empty states and error states
│   │   │   ├── users/
│   │   │   │   └── UserManager.tsx      # Admin table: search, filters, role/block dialogs (Stage 6)
│   │   │   └── ui/
│   │   │       ├── ConfirmDialog.tsx    # Accessible confirm dialog (delete/cancel/booking actions)
│   │   │       ├── Fields.tsx           # SelectField and TextareaField primitives
│   │   │       ├── Icons.tsx            # Inline SVG icon set
│   │   │       ├── Logo.tsx             # TurfBook brand mark
│   │   │       └── PageLoader.tsx       # Centered spinner / session-check state
│   │   ├── lib/
│   │   │   ├── api.ts                   # fetch wrapper, CSRF header, typed ApiError
│   │   │   ├── auth.ts                  # Role labels, safe redirect helpers
│   │   │   ├── bookings.ts              # Slot/booking types, IST date helpers, filters, API calls
│   │   │   ├── dashboard.ts             # Dashboard payload types, loaders, chart data (Stage 6)
│   │   │   ├── payments.ts              # Payment types, status meta, formatters, API calls
│   │   │   ├── turfForm.ts              # Form values, validation, payload, error mapping
│   │   │   ├── turfs.ts                 # Turf types, limits, formatters, URL + API helpers
│   │   │   ├── ui.ts                    # Shared button class constants
│   │   │   └── users.ts                 # User filters, URL helpers and admin API calls (Stage 6)
│   │   └── types/
│   │       └── google.d.ts              # Minimal Google Identity Services typings
│   ├── .env.example                     # NEXT_PUBLIC_API_URL, NEXT_PUBLIC_GOOGLE_CLIENT_ID
│   ├── eslint.config.mjs
│   ├── next.config.ts
│   ├── package.json
│   ├── tsconfig.json
│   ├── AGENTS.md                        # Generated by create-next-app (AI tooling notes)
│   └── .gitignore
│
├── server/                              # Express 5 + Mongoose API
│   ├── src/
│   │   ├── __tests__/                   # node:test suites (compiled to dist/__tests__)
│   │   │   ├── helpers.ts               # In-memory Mongo app boot + CSRF helpers
│   │   │   ├── turfTestUtils.ts         # Turf user factories and valid body factory
│   │   │   ├── bookingTestUtils.ts      # Slot/booking factories and future-date helpers
│   │   │   ├── auth.test.ts             # CSRF, registration, login, me, logout, Google 503
│   │   │   ├── auth.google.test.ts      # Google flow with mocked token verification
│   │   │   ├── auth.guards.test.ts      # Role/status guards, blocked users, role changes
│   │   │   ├── auth.rateLimit.test.ts   # Shared 429 rate limit on credential endpoints
│   │   │   ├── models.test.ts           # Schema validation, defaults, indexes, secrets
│   │   │   ├── turfs.test.ts            # Turf CRUD, ownership, role/CSRF/id validation
│   │   │   ├── turfs.query.test.ts      # Search, filters, sort, pagination, scope
│   │   │   ├── slots.test.ts            # Slot CRUD, overlaps, hours, public listing, locks
│   │   │   ├── bookings.test.ts         # Booking creation, lifecycle, ownership, filters
│   │   │   ├── bookings.concurrency.test.ts # Parallel book/approve/reject race tests
│   │   │   ├── payments.test.ts         # Checkout, webhook, idempotency, permissions (Stage 5)
│   │   │   ├── dashboards.test.ts       # Role dashboard stats, scoping, recent lists (Stage 6)
│   │   │   └── admin.users.test.ts      # Admin user list, role change, block/unblock (Stage 6)
│   │   ├── config/
│   │   │   ├── database.ts              # Mongoose connect/disconnect + status helper
│   │   │   ├── env.ts                   # dotenv + Zod validation of environment
│   │   │   ├── google.ts                # Server-side Google ID token verification
│   │   │   └── stripe.ts                # Lazy Stripe client (test keys only) (Stage 5)
│   │   ├── constants/                   # Shared enums: user roles/status, sports, statuses, sorts
│   │   ├── middleware/
│   │   │   ├── authRateLimiter.ts       # express-rate-limit for credential POSTs
│   │   │   ├── authorizeRoles.ts        # Role-based access guard
│   │   │   ├── checkBlocked.ts          # Rejects blocked accounts (403)
│   │   │   ├── csrfProtection.ts        # Double-submit CSRF check on /api
│   │   │   ├── errorHandler.ts          # Central JSON error handler
│   │   │   ├── notFoundHandler.ts       # JSON 404 handler
│   │   │   ├── validateRequest.ts       # Zod body/params/query validation middleware
│   │   │   └── verifyToken.ts           # JWT cookie → fresh DB user on req.user
│   │   ├── models/
│   │   │   ├── User.ts                  # Account, role/status, bcrypt hash, Google id
│   │   │   ├── Turf.ts                  # Venue listing owned by an owner
│   │   │   ├── Slot.ts                  # Dated time slot for a turf
│   │   │   ├── Booking.ts               # Player booking for a slot
│   │   │   ├── Payment.ts               # Payment record for a booking
│   │   │   └── index.ts                 # Model exports
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.ts   # Cookie session, HTTP responses
│   │   │   │   ├── auth.routes.ts       # /api/auth/* routes + middleware chain
│   │   │   │   ├── auth.service.ts      # Registration, login, Google account linking
│   │   │   │   └── auth.validation.ts   # Strict Zod schemas
│   │   │   ├── dashboard/
│   │   │   │   ├── dashboard.controller.ts # Role overview HTTP handlers
│   │   │   │   ├── dashboard.routes.ts     # GET /api/dashboard/{player|owner|admin}
│   │   │   │   └── dashboard.service.ts    # MongoDB stats + recent lists (Stage 6)
│   │   │   ├── turfs/
│   │   │   │   ├── turf.controller.ts   # HTTP handlers for public + management routes
│   │   │   │   ├── turf.routes.ts       # Route order, auth chain, validation wiring
│   │   │   │   ├── turf.service.ts      # Ownership checks, filters, sort, pagination, CRUD
│   │   │   │   └── turf.validation.ts   # Zod body, params and query schemas + limits
│   │   │   ├── slots/
│   │   │   │   ├── slot.controller.ts   # Public + management slot handlers
│   │   │   │   ├── slot.routes.ts       # /api/slots routes (static /manage before /:id)
│   │   │   │   ├── slot.service.ts      # Hours, overlap, past-date, locking, CRUD
│   │   │   │   └── slot.validation.ts   # Strict Zod slot body/params/query schemas
│   │   │   ├── bookings/
│   │   │   │   ├── booking.controller.ts # Player + management booking handlers
│   │   │   │   ├── booking.routes.ts    # /api/bookings routes + role middleware chains
│   │   │   │   ├── booking.service.ts   # Atomic reservation, lifecycle, scope, summaries
│   │   │   │   └── booking.validation.ts # Strict `{ slotId }`, list query, id schemas
│   │   │   ├── payments/
│   │   │   │   ├── payment.controller.ts  # Checkout, history and webhook handlers
│   │   │   │   ├── payment.routes.ts      # paymentRouter + stripeWebhookRouter
│   │   │   │   ├── payment.service.ts     # Session reuse, webhook verification, summaries
│   │   │   │   └── payment.validation.ts  # Strict checkout body, list query, id schemas
│   │   │   ├── users/
│   │   │   │   ├── user.controller.ts     # Admin list, detail, role and status handlers
│   │   │   │   ├── user.routes.ts         # /api/users/manage* (admin-only chain)
│   │   │   │   ├── user.service.ts        # Search, filters, pagination, role/status rules
│   │   │   │   └── user.validation.ts     # Strict Zod query, body and params schemas
│   │   │   └── health/
│   │   │       ├── health.controller.ts
│   │   │       ├── health.routes.ts
│   │   │       └── health.service.ts
│   │   ├── routes/
│   │   │   └── index.ts                 # Mounts health, auth, dashboard, turfs, slots, bookings, payments, users
│   │   ├── scripts/
│   │   │   └── seed.ts                  # Demo users + turfs + upcoming demo slots (idempotent)
│   │   ├── types/
│   │   │   └── express.d.ts             # Adds `req.user` to Express Request
│   │   ├── utils/
│   │   │   ├── AppError.ts              # Error class with status code + field errors
│   │   │   ├── bookingTime.ts           # YYYY-MM-DD parsing, IST "today"/past checks
│   │   │   ├── cookies.ts               # Auth/CSRF cookie options and helpers
│   │   │   ├── duration.ts              # "7d" / "12h" → milliseconds
│   │   │   ├── jwt.ts                   # Sign/verify auth tokens
│   │   │   ├── password.ts              # bcrypt hash/compare
│   │   │   ├── publicBooking.ts         # Safe booking shape (player, turf, slot)
│   │   │   ├── publicPayment.ts         # Safe payment shape + booking/user summaries
│   │   │   ├── publicSlot.ts            # Safe slot shape + turf { id, name }
│   │   │   ├── publicTurf.ts            # Safe turf + owner shape sent to clients
│   │   │   ├── publicUser.ts            # Safe user shape sent to clients
│   │   │   └── transaction.ts           # runInTransaction with standalone fallback
│   │   ├── app.ts                       # Express app (CORS, parsers, CSRF, routes)
│   │   └── server.ts                    # Startup, DB connect, graceful shutdown
│   ├── .env.example                     # Safe template for environment variables
│   ├── .gitignore                       # Ignores node_modules, dist, .env…
│   ├── eslint.config.js
│   ├── package.json
│   └── tsconfig.json
│
├── .gitignore
└── README.md
```

> Note: Tailwind CSS v4 is wired through `next.config.ts` and `globals.css`, so there is no
> `tailwind.config.*` file.

---

## Prerequisites

- **Node.js 20.19 or newer** (developed and tested on Node `v24.12.0`) and npm.
- **MongoDB** reachable through `MONGODB_URI` — either a local MongoDB server
  (`mongodb://127.0.0.1:27017/turfbook`) or a MongoDB Atlas cluster
  (`mongodb+srv://<user>:<password>@<cluster>/turfbook?retryWrites=true&w=majority`).
- Optional: a **Google Cloud OAuth Web client** for Google sign-in. Everything else
  works without it.
- No global installations are needed; every tool is a local dev dependency.

If MongoDB is not running, the API still starts and `GET /api/health` returns `503` with
`"status": "degraded"`, so setup problems are easy to spot.

---

## Quick start

Run the two apps in **two separate terminals**, from the project root (`TurfBook/`).

### 1. Start the API server

```bash
cd server
cp .env.example .env     # skip if server/.env already exists
npm install
npm run seed             # optional: creates demo users + demo turfs + upcoming demo slots
npm run dev
```

`server/.env` needs a real `JWT_SECRET` (at least 32 characters). Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Expected output:

```text
MongoDB connected
TurfBook API running at http://localhost:5001
Health check:  http://localhost:5001/api/health
Environment:   development
```

Check it in another terminal:

```bash
curl http://localhost:5001/api/health
```

### 2. Start the web client

```bash
cd client
cp .env.example .env.local   # skip if client/.env or .env.local already exists
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

### Demo accounts

After `npm run seed`, you can log in at **http://localhost:3000/login** with:

| Role   | Email                  | Password     |
| ------ | ---------------------- | ------------ |
| Player | `player@turfbook.dev`  | `Demo@1234`  |
| Owner  | `owner@turfbook.dev`   | `Demo@1234`  |
| Admin  | `admin@turfbook.dev`   | `Demo@1234`  |

### Demo turfs

The same seed run also creates **four demo turfs** owned by `owner@turfbook.dev`:

| Turf                        | City   | Sports                | Price / hr | Visibility        |
| --------------------------- | ------ | --------------------- | ---------- | ----------------- |
| Greenfield Football Arena   | Pune   | football, cricket     | ₹1,200     | Active (public)   |
| SmashPoint Badminton Club   | Pune   | badminton, pickleball | ₹600       | Active (public)   |
| Marina Cricket Ground       | Mumbai | cricket               | ₹1,800     | Active (public)   |
| Aces Tennis Academy         | Pune   | tennis, pickleball    | ₹900       | Hidden (inactive) |

The hidden turf is visible only in the owner/admin management pages — the public directory
shows the three active turfs.

### Demo slots

The seed also adds **upcoming demo slots** for the three active demo turfs on **tomorrow**
and **the day after** (calculated in IST from the day you run the seed):

| Window        | Status      | Notes                                  |
| ------------- | ----------- | -------------------------------------- |
| `07:00–08:00` | `available` | Bookable by players                    |
| `08:00–09:00` | `available` | Bookable by players                    |
| `09:00–10:00` | `available` | Bookable by players                    |
| `10:00–11:00` | `blocked`   | Visible in management as blocked       |

That is 4 windows × 3 turfs × 2 days = 24 seeded slots, inserted with
`$setOnInsert` keyed by `{ turf, date, startTime }`, so re-running the seed **never
overwrites** an existing slot (including booked ones). Re-run `npm run seed` on a later day
to add fresh upcoming slots for that day.

The seed script is **idempotent**: re-running it updates the three demo users and four demo
turfs in place without creating duplicates. Set `SEED_DEMO_PASSWORD` to choose a different
password when running the seed. These credentials are for local development only — do not
use the default password in production.

### URLs

| Service                         | URL                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------- |
| Landing page                    | http://localhost:3000                                                        |
| Turf directory                  | http://localhost:3000/turfs                                                  |
| Turf details + slot picker      | http://localhost:3000/turfs/&lt;turf id&gt;                                  |
| Booking confirmation            | http://localhost:3000/turfs/&lt;turf id&gt;/book?slotId=&lt;slot id&gt;      |
| Login / registration            | http://localhost:3000/login, `/register`                                     |
| Role dashboards                 | http://localhost:3000/dashboard/player, `/owner`, `/admin`                   |
| Player bookings                 | http://localhost:3000/dashboard/player/bookings                              |
| Owner turf / slot / bookings    | `/dashboard/owner/turfs`, `/dashboard/owner/slots`, `/dashboard/owner/bookings` |
| Admin turf / slot / bookings    | `/dashboard/admin/turfs`, `/dashboard/admin/slots`, `/dashboard/admin/bookings` |
| API health check                | http://localhost:5001/api/health                                             |

> **Why port 5001?** On macOS, port 5000 is commonly taken by the AirPlay Receiver.
> 5001 avoids that conflict; change `PORT` in `server/.env` if you prefer another port.

---

## Environment variables

### Server (`server/.env`)

Copy `server/.env.example` to `server/.env` and adjust as needed. Never commit `.env`.
The server validates everything with Zod at startup and exits with a readable error if
something is missing or invalid.

| Variable                          | Required | Default                 | Purpose                                                                 |
| --------------------------------- | -------- | ----------------------- | ----------------------------------------------------------------------- |
| `NODE_ENV`                        | No       | `development`           | `development`, `production` or `test`                                   |
| `PORT`                            | No       | `5001`                  | Port the Express API listens on                                         |
| `MONGODB_URI`                     | **Yes**  | —                       | MongoDB connection string, including the database name                  |
| `CLIENT_URL`                      | No       | `http://localhost:3000` | The only origin allowed by CORS (must match the client URL)             |
| `JWT_SECRET`                      | **Yes**  | —                       | Signs/verifies JWTs; at least 32 characters. Use a random value         |
| `JWT_EXPIRES_IN`                  | No       | `7d`                    | Session lifetime; format `7d`, `12h`, `30m` or `3600s`                  |
| `GOOGLE_CLIENT_ID`                | No       | `""`                    | Google OAuth **Web** client id. Empty disables Google sign-in (503)     |
| `BCRYPT_SALT_ROUNDS`              | No       | `10`                    | bcrypt cost factor, 4–15; higher is slower and stronger                 |
| `AUTH_RATE_LIMIT_WINDOW_MINUTES`  | No       | `15`                    | Rate-limit window for credential endpoints                              |
| `AUTH_RATE_LIMIT_MAX`             | No       | `10`                    | Max requests per IP per window shared by `register`, `login`, `google`  |
| `STRIPE_SECRET_KEY`               | No       | `""`                    | Stripe **test** secret key (`sk_test_…`/`rk_test_…`). Empty disables payments (503) |
| `STRIPE_WEBHOOK_SECRET`           | No       | `""`                    | Signing secret (`whsec_…`) used to verify the Stripe-Signature header  |
| `SEED_DEMO_PASSWORD`              | No       | `Demo@1234`             | Used only by `npm run seed`; not read by the API at runtime             |

In production (`NODE_ENV=production`) cookies become `SameSite=None; Secure`, and Express
trusts one proxy hop so rate limiting and secure cookies see the real client IP. Serve
the API over HTTPS.

### Client (`client/.env.local` or `client/.env`)

Copy `client/.env.example` to `client/.env.local`. Only `NEXT_PUBLIC_*` variables reach
the browser — never put secrets here.

| Variable                       | Required | Default                 | Purpose                                                               |
| ------------------------------ | -------- | ----------------------- | --------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`          | No       | `http://localhost:5001` | Base URL of the Express API                                           |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | No       | `""`                    | Same Google client id as the server; when empty the Google button is disabled |

`NEXT_PUBLIC_*` values are baked in at build time, so restart `npm run dev` or rebuild
after changing them.

---

## Google sign-in setup (optional)

Google sign-in uses **Google Identity Services (One Tap / button)** — no redirect URI or
client secret is needed. The browser receives a signed ID token (JWT) and sends it to
`POST /api/auth/google`, where the server verifies it.

1. Open the [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and
   create (or select) a project.
2. Configure the **OAuth consent screen** (External is fine). While the app is in
   *Testing* mode, add the Google accounts you want to sign in with as test users.
3. Go to **Credentials → Create credentials → OAuth client ID → Web application**.
4. Under **Authorized JavaScript origins**, add `http://localhost:3000` (and later your
   production client origin). Redirect URIs can stay empty for this flow.
5. Copy the **Client ID** (it is a public identifier, not a secret) into:
   - `server/.env` → `GOOGLE_CLIENT_ID=<client id>`
   - `client/.env.local` (or `.env`) → `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<same client id>`
6. Restart the API (`npm run dev`) and restart/rebuild the client.

What happens when Google is **not** configured:

- `POST /api/auth/google` responds `503` (`"Google sign-in is not configured..."`).
- The login/register pages show a disabled **Continue with Google** button with a short
  hint explaining that `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is needed.

What the API does after verifying a Google token:

- Existing user with that Google account id → logs in.
- Existing email/password account with the same **verified** email → links the Google
  account to it and logs in (password login keeps working).
- New user → creates an **active player** account.
- Unverified Google email, invalid/expired/wrong-audience token, or a blocked account →
  rejected (`401`/`403`); no session cookies are set.
- Custom claims inside the token (e.g. a `role` claim) are ignored; roles always come
  from the server.

---

## Stripe payment setup (Stage 5, test mode)

Payments use **Stripe Checkout in test mode** — no real money moves, and the server
rejects live keys on purpose.

1. Create a free [Stripe account](https://dashboard.stripe.com/register) and stay in
   **Test mode** (the dashboard shows a orange "Test mode" badge).
2. Copy your test secret key (**Developers → API keys**, starts with `sk_test_`) into
   `server/.env`:
   ```bash
   STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxxxxx
   ```
3. Create the webhook signing secret with the Stripe CLI (local development):
   ```bash
   stripe listen --forward-to localhost:5001/api/payments/webhook
   ```
   Copy the printed `whsec_…` into `server/.env`:
   ```bash
   STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxxxxx
   ```
   Restart the API after changing `.env`.
4. In production, add the same endpoint in **Stripe → Developers → Webhooks**
   (`https://your-api-domain/api/payments/webhook`, events
   `checkout.session.completed` and `checkout.session.expired`) and copy its signing
   secret into `STRIPE_WEBHOOK_SECRET`.

Test cards: `4242 4242 4242 4242` (succeeds), `4000 0000 0000 9995` (declined). Any
future expiry and any CVC work in test mode.

What happens when Stripe is **not** configured:

- The API still boots (the same optional pattern as `GOOGLE_CLIENT_ID`).
- `POST /api/payments/checkout` and the read endpoints respond `503` with a message
  telling you to add `STRIPE_SECRET_KEY`.
- The **Pay now** button then shows that error inline instead of redirecting.

How a payment actually becomes "paid":

```text
player clicks Pay now → POST /api/payments/checkout → Stripe Checkout page
                     → player pays → Stripe redirects to /payments/success
Stripe (server)     → POST /api/payments/webhook (signature verified on raw body)
                     → amount/currency/booking re-checked → Payment paid,
                       Booking.paymentStatus = "paid" (idempotent on retries)
```

The success page only *displays* what the API reports; it can never mark a booking as
paid by itself.

---

## Available scripts

### Client (`cd client`)

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Start the Next.js dev server on port 3000      |
| `npm run build`     | Create an optimized production build           |
| `npm run start`     | Serve the production build                     |
| `npm run lint`      | Run ESLint                                     |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`)  |

### Server (`cd server`)

| Command             | What it does                                                                 |
| ------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`       | Start the API with `tsx watch` (auto-restarts on edits)                      |
| `npm run build`     | Compile TypeScript into `dist/`                                              |
| `npm run start`     | Run the compiled server (`node dist/server.js`)                              |
| `npm run lint`      | Run ESLint                                                                   |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`)                                |
| `npm run seed`      | Create/update the demo accounts, four demo turfs and upcoming demo slots     |
| `npm test`          | Build, then run all 142 backend tests against an in-memory MongoDB           |

`npm test` downloads a MongoDB binary for `mongodb-memory-server` the first time it runs
(cached under `~/.cache/mongodb-binaries`); no local MongoDB is required for tests.

---

## API reference

All routes live under `http://localhost:5001/api`. Request and response bodies are JSON.
Successful responses use:

```json
{ "success": true, "message": "...", "data": { } }
```

Errors always use:

```json
{
  "success": false,
  "message": "Human-readable message",
  "errors": [{ "field": "email", "message": "Please enter a valid email address" }]
}
```

`errors` is included only for field-level validation failures. `date` values are ISO
strings. User objects never include `passwordHash` or `googleId`.

### Authentication basics

- **Session cookie** — `turfbook_token`: a signed JWT (`{ sub: userId }`) stored in an
  **HttpOnly** cookie. JavaScript on the page cannot read it.
- **CSRF cookie** — `turfbook_csrf`: a random 64-character hex token, readable by the
  browser. The client must echo the same value in the **`X-CSRF-Token`** header on every
  non-GET `/api` request (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Getting a token** — call `GET /api/auth/csrf` (reuses an existing valid token or
  creates one and sets the cookie). Login, registration and Google sign-in also rotate
  the CSRF token and return the new value in `data.csrfToken`.
- **Using curl** — cookie jar + CSRF header:

  ```bash
  curl -c jar.txt http://localhost:5001/api/auth/csrf
  TOKEN=$(curl -s -b jar.txt -c jar.txt http://localhost:5001/api/auth/csrf | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.csrfToken')
  curl -b jar.txt -c jar.txt -X POST http://localhost:5001/api/auth/login \
    -H "Content-Type: application/json" -H "X-CSRF-Token: $TOKEN" \
    -d '{"email":"player@turfbook.dev","password":"Demo@1234"}'
  curl -b jar.txt http://localhost:5001/api/auth/me
  ```

### `GET /api/health`

Returns API status, uptime and MongoDB connection state. `200` when connected; `503` with
`"status": "degraded"` when the database is unavailable. See Stage 1 behavior — unchanged.

### `GET /api/auth/csrf`

Read-only. Returns the current CSRF token (creating one if needed) and sets the
`turfbook_csrf` cookie. Not rate limited.

**`200 OK`**

```json
{
  "success": true,
  "message": "CSRF token ready",
  "data": { "csrfToken": "9f2c…64 hex characters…" }
}
```

### `POST /api/auth/register`

Creates a new account and logs in immediately. CSRF-protected and rate limited.
**Only `name`, `email` and `password` are accepted** — extra keys such as `role` or
`status` are rejected with `400`. Public registration always creates an active `player`.

Request:

```json
{
  "name": "Alex Morgan",
  "email": "alex@example.com",
  "password": "Password123"
}
```

Validation: `name` 2–80 characters (trimmed), `email` valid (trimmed and lowercased),
`password` 8–72 characters with at least one letter and one number.

**`201 Created`** — also sets `turfbook_token` (HttpOnly) and `turfbook_csrf` cookies:

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "id": "6759…",
      "name": "Alex Morgan",
      "email": "alex@example.com",
      "role": "player",
      "status": "active",
      "avatarUrl": null,
      "createdAt": "2026-12-23T07:10:00.000Z"
    },
    "csrfToken": "a1b2…rotated token…"
  }
}
```

Other responses: `400` validation failed (with `errors`), `403` missing/invalid CSRF
token, `409` an account with this email already exists, `429` rate limit exceeded.

### `POST /api/auth/login`

Logs in with email and password. CSRF-protected and rate limited. The same generic
`401` message is returned for an unknown email and a wrong password. Blocked accounts
receive `403` only after a correct password is provided.

Request: `{ "email": "player@turfbook.dev", "password": "Demo@1234" }`

**`200 OK`** — sets fresh auth + rotated CSRF cookies; response shape is the same as
registration with `"message": "Logged in successfully"`.

Other responses: `400` validation failed, `401` `"Invalid email or password."`, `403`
account blocked or bad CSRF, `429` rate limit exceeded.

### `POST /api/auth/google`

Signs in or registers with a Google ID token (the `credential` value returned by Google
Identity Services in the browser). CSRF-protected and rate limited.

Request: `{ "credential": "<Google ID token>" }`

**`200 OK`** — sets fresh auth + rotated CSRF cookies:

```json
{
  "success": true,
  "message": "Account created with Google",
  "data": {
    "user": { "id": "…", "name": "…", "email": "…", "role": "player", "status": "active", "avatarUrl": "…", "createdAt": "…" },
    "csrfToken": "…",
    "isNewUser": true
  }
}
```

`message` is `"Logged in with Google"` and `isNewUser` is `false` for existing accounts.

Other responses: `400` validation failed (strict body), `401` token failed verification /
unverified Google email / incomplete payload, `403` account blocked or bad CSRF, `429`
rate limit exceeded, `503` Google sign-in is not configured on the server.

### `POST /api/auth/logout`

Clears the `turfbook_token` and `turfbook_csrf` cookies. Requires a valid CSRF token but
not a valid session, so expired or blocked sessions can always clear their cookies.

**`200 OK`** — `{ "success": true, "message": "Logged out successfully", "data": null }`

### `GET /api/auth/me`

Returns the currently logged-in user. Requires a valid auth cookie; role and status are
loaded fresh from MongoDB.

**`200 OK`** — `{ "success": true, "message": "Current user fetched successfully", "data": { "user": { … } } }`

Other responses: `401` not logged in / invalid / expired token / account no longer
exists, `403` account blocked.

### `GET /api/dashboard/:role`

Role-protected overview endpoints: `:role` is `player`, `owner` or `admin`. Each
requires a valid session, an active account and **that exact role**; any other role gets
`403` `"You do not have permission to access this resource."`.

Every `stats` value is computed by MongoDB when the request arrives (counts and `$group`
sums — never hardcoded), money fields only sum payments with `status: "paid"`, and each
`recent` list is capped at **5 rows** ordered newest first.

**`200 OK`** (example for `/api/dashboard/owner`):

```json
{
  "success": true,
  "message": "Owner dashboard access granted",
  "data": {
    "role": "owner",
    "title": "Owner dashboard",
    "message": "Create and manage your venues, publish hourly slots and review booking requests from one place. Players pay online through Stripe Checkout. Payouts arrive in a later phase.",
    "upcoming": [
      "Add and publish your turfs",
      "Create, edit, block or remove hourly slots",
      "Approve, reject or complete player booking requests"
    ],
    "user": { "id": "…", "name": "Demo Owner", "email": "owner@turfbook.dev", "role": "owner", "status": "active", "avatarUrl": null, "createdAt": "…" },
    "stats": {
      "totalTurfs": 4,
      "totalBookings": 6,
      "pendingRequests": 2,
      "approvedBookings": 2,
      "completedBookings": 1,
      "totalEarnings": 2400
    },
    "recent": {
      "bookings": [
        {
          "id": "…",
          "status": "pending",
          "paymentStatus": "unpaid",
          "totalAmount": 600,
          "currency": "INR",
          "createdAt": "2026-12-24T09:00:00.000Z",
          "turfName": "Greenfield Football Arena",
          "slotDate": "2026-12-26",
          "slotStartTime": "18:00",
          "slotEndTime": "19:00",
          "playerName": "Demo Player"
        }
      ]
    }
  }
}
```

`stats` per role:

| Role     | Fields                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| `player` | `totalBookings`, `pendingBookings`, `approvedBookings`, `completedBookings`, `totalAmountPaid` (paid payments only)  |
| `owner`  | `totalTurfs`, `totalBookings`, `pendingRequests`, `approvedBookings`, `completedBookings`, `totalEarnings`           |
| `admin`  | `totalUsers`, `totalPlayers`, `totalOwners`, `totalTurfs`, `totalBookings`, `pendingBookings`, `approvedBookings`, `completedBookings`, `totalPayments`, `totalRevenue` |

`recent` contains `bookings` for all three roles (`playerName` is `null` for players,
filled in for owners/admins), plus `users` and `payments` (safe payment shape with
booking/user summaries) for admins only.

Other responses: `401` no/invalid/expired token, `403` blocked account or wrong role.

### Turf endpoints

Turf endpoints return the **safe turf shape** (`toPublicTurf`):

- `id`, `owner: { id, name }`, `name`, `description` (always a string, empty when not
  set), `address` (`line`, `city`, optional `state`/`pincode` omitted when empty),
  `sports`, `pricePerHour`, `openTime`, `closeTime`, `amenities`, `images`, `isActive`,
  `createdAt`, `updatedAt`.
- Owner emails, `__v` and internal Mongoose fields are never returned.
- List responses wrap the results as
  `data: { turfs: Turf[], pagination: { page, limit, total, totalPages, hasNextPage, hasPrevPage } }`.
- List pagination is 1-based. `totalPages` is `0` when no turfs match.

#### Access rules

| Endpoint                         | Access                         | Scope                                                        |
| -------------------------------- | ------------------------------ | ------------------------------------------------------------ |
| `GET /api/turfs`                 | Public                         | Active turfs only                                            |
| `GET /api/turfs/:id`             | Public                         | One active turf; inactive/hidden turfs return `404`          |
| `GET /api/turfs/manage`          | `owner` or `admin`             | Owners: own turfs (active + hidden). Admins: every turf      |
| `GET /api/turfs/manage/:id`      | `owner` or `admin`             | Owner's own turf, or any turf for an admin                   |
| `POST /api/turfs`                | `owner` or `admin` (+ CSRF)    | Owner is always the logged-in session user                   |
| `PATCH /api/turfs/:id`           | `owner` or `admin` (+ CSRF)    | Owner's own turf, or any turf for an admin                   |
| `DELETE /api/turfs/:id`          | `owner` or `admin` (+ CSRF)    | Owner's own turf, or any turf for an admin                   |

Management routes run `verifyToken → checkBlocked → authorizeRoles("owner", "admin")`.
Guests get `401`; players, blocked accounts and owners targeting another owner's turf get
`403`. Roles and status are read fresh from MongoDB on every request.

#### List query parameters

Used by both `GET /api/turfs` and `GET /api/turfs/manage`. Query schemas are strict:
unknown parameters and repeated scalar parameters return `400`.

| Parameter  | Rules                                                                                     | Default   |
| ---------- | ----------------------------------------------------------------------------------------- | --------- |
| `search`   | Text, ≤100 chars, trimmed. Case-insensitive literal match against name, description, address line, city, state and amenities. Regex characters are escaped. | —         |
| `location` | Text, ≤80 chars, trimmed. Case-insensitive **exact** city match (`pune` matches `Pune`).   | —         |
| `sport`    | One of `football`, `cricket`, `badminton`, `tennis`, `basketball`, `pickleball`, `volleyball` | —         |
| `minPrice` | Number, `0`–`1,000,000`. Inclusive lower bound on `pricePerHour`.                           | —         |
| `maxPrice` | Number, `0`–`1,000,000`. Inclusive upper bound; must be `>= minPrice`.                     | —         |
| `sort`     | `newest`, `oldest`, `price_asc`, `price_desc`, `name_asc`, `name_desc`                      | `newest`  |
| `page`     | Whole number, `1`–`100000`                                                                 | `1`       |
| `limit`    | Whole number, `1`–`50`                                                                     | `12`      |
| `status`   | **Management list only**: `all`, `active`, `inactive`. Sending it to `/api/turfs` is `400`. | `all`     |

Empty values such as `?search=&page=` fall back to defaults/omitted. Invalid values
return `400` with field-level `errors`.

#### `GET /api/turfs`

Public directory of active turfs. Supports search, filters, sorting and pagination above.
Always restricted to `isActive: true` regardless of other parameters.

**`200 OK`** — example `GET /api/turfs?location=Pune&sport=football&sort=price_asc`:

```json
{
  "success": true,
  "message": "Turfs fetched successfully",
  "data": {
    "turfs": [
      {
        "id": "6b2b81e5a66fd503a688d63b",
        "owner": { "id": "6759…", "name": "Demo Owner" },
        "name": "Greenfield Football Arena",
        "description": "A full-size 7-a-side football turf with FIFA-quality artificial grass…",
        "address": {
          "line": "Survey 42, Baner Road",
          "city": "Pune",
          "state": "Maharashtra",
          "pincode": "411045"
        },
        "sports": ["football", "cricket"],
        "pricePerHour": 1200,
        "openTime": "06:00",
        "closeTime": "23:00",
        "amenities": ["Floodlights", "Changing rooms", "Free parking"],
        "images": ["https://images.unsplash.com/…"],
        "isActive": true,
        "createdAt": "2026-12-23T08:10:00.000Z",
        "updatedAt": "2026-12-23T08:10:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 12,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

Other responses: `400` invalid query or field errors.

#### `GET /api/turfs/:id`

Returns one active turf by its 24-character hexadecimal id.

**`200 OK`** — `{ "success": true, "message": "Turf fetched successfully", "data": { "turf": { … } } }`

Other responses: `400` `"Invalid turf ID"` (malformed ObjectId), `404` `"Turf not found."`
(unknown id **or** an inactive/hidden turf).

#### `GET /api/turfs/manage`

Owner/admin listing. Accepts every list query parameter above plus `status` (default
`all`). Owner results are always scoped to `owner = req.user.id`; admin results cover
every turf. Response shape is identical to `GET /api/turfs`.

Other responses: `400` invalid query, `401` not logged in, `403` blocked account or not
an owner/admin.

#### `GET /api/turfs/manage/:id`

Reads one turf for editing, including hidden turfs. Owners can read only their own
turfs; admins can read any turf.

**`200 OK`** — `{ "success": true, "message": "Turf fetched successfully", "data": { "turf": { … } } }`

Other responses: `400` invalid id, `401` not logged in, `403` blocked account, wrong role
or another owner's turf (`"You do not have permission to manage this turf."`), `404`
unknown id.

#### `POST /api/turfs`

Creates a turf owned by the logged-in user. CSRF-protected. The request body uses a
**strict schema** — `ownerId`, `owner`, `_id` and any other unknown keys are rejected with
`400`; the owner is always `req.user.id`.

Request (only `name`, `address`, `sports` and `pricePerHour` are required; the rest show
their defaults):

```json
{
  "name": "Riverside Sports Park",
  "description": "Two floodlit five-a-side pitches with covered seating.",
  "address": {
    "line": "12 Riverside Road",
    "city": "Pune",
    "state": "Maharashtra",
    "pincode": "411001"
  },
  "sports": ["football"],
  "pricePerHour": 1000,
  "openTime": "06:00",
  "closeTime": "23:00",
  "amenities": ["Floodlights", "Parking"],
  "images": ["https://example.com/pitch.jpg"],
  "isActive": true
}
```

Field rules (create; also used for update subsets):

| Field         | Required on create | Rules                                                                                               |
| ------------- | ------------------ | --------------------------------------------------------------------------------------------------- |
| `name`        | Yes                | String, trimmed, 2–120 characters                                                                   |
| `description` | No                 | String, trimmed, ≤1000 characters                                                                   |
| `address`     | Yes                | Strict object: `line` required 1–200 chars; `city` required 1–80; optional `state` ≤80, `pincode` ≤12 |
| `sports`      | Yes                | Non-empty array of supported sports, no duplicates, at most 7                                       |
| `pricePerHour`| Yes                | Number, `0`–`1,000,000`                                                                             |
| `openTime`    | No                 | `HH:mm` 24-hour time, default `"06:00"`                                                             |
| `closeTime`   | No                 | `HH:mm` 24-hour time, default `"23:00"`; must be later than `openTime`                              |
| `amenities`   | No                 | Array of ≤30 trimmed strings, each 1–50 chars; default `[]`                                         |
| `images`      | No                 | Array of ≤10 valid `http://` or `https://` URLs, each ≤500 chars; default `[]`                      |
| `isActive`    | No                 | Boolean, default `true` (active/public; `false` hides it from the public API and directory)          |

**`201 Created`** — `{ "success": true, "message": "Turf created successfully", "data": { "turf": { … } } }`

Other responses: `400` validation errors / unknown keys, `401` not logged in, `403` bad
CSRF, blocked account or wrong role.

#### `PATCH /api/turfs/:id`

Partially updates a turf. CSRF-protected. Body is a strict object containing a non-empty
subset of the editable fields above (the same rules apply; an empty body is `400`).
`owner` can never be changed. If only one of `openTime`/`closeTime` is sent, the combined
result must still have `closeTime > openTime`. Owners may update only their own turfs;
admins may update any turf.

**`200 OK`** — `{ "success": true, "message": "Turf updated successfully", "data": { "turf": { … } } }`

Other responses: `400` invalid id or body / validation errors / unknown keys, `401` not
logged in, `403` bad CSRF, blocked account, wrong role or another owner's turf, `404`
unknown id.

#### `DELETE /api/turfs/:id`

Permanently deletes a turf. CSRF-protected. Owners may delete only their own turfs;
admins may delete any turf.

**`200 OK`** — `{ "success": true, "message": "Turf deleted successfully", "data": null }`

Other responses: `400` invalid id, `401` not logged in, `403` bad CSRF, blocked account,
wrong role or another owner's turf, `404` unknown id.

### Slot endpoints

Slots use the **safe slot shape** (`toPublicSlot`):

```json
{
  "id": "6b2c0f1e9a1b2c3d4e5f6a7b",
  "turf": { "id": "6b2b81e5a66fd503a688d63b", "name": "Greenfield Football Arena" },
  "date": "2026-12-24",
  "startTime": "07:00",
  "endTime": "08:00",
  "price": 1200,
  "status": "available",
  "createdAt": "2026-12-23T08:20:00.000Z",
  "updatedAt": "2026-12-23T08:20:00.000Z"
}
```

- `date` is always a `YYYY-MM-DD` calendar key (stored internally as midnight UTC so one
  day is one exact value in MongoDB). All "today"/"past" checks are done in **IST
  (UTC+05:30)**.
- `status` is `available`, `booked` or `blocked`. `booked` is managed by the booking
  lifecycle; owners/admins may only set `available` or `blocked` manually.
- `price` is in INR. When a slot is created without `price`, the server copies the turf's
  `pricePerHour`.
- List responses wrap results as
  `data: { slots: Slot[], pagination: { page, limit, total, totalPages, hasNextPage, hasPrevPage } }`
  (the public `GET /api/turfs/:id/slots` response is `data: { slots: Slot[] }` — no
  pagination).
- Single-slot responses are `data: { slot: Slot }`; delete returns `data: null`.

#### Access rules

| Endpoint                              | Access                                       | Scope / notes                                                        |
| ------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------- |
| `GET /api/turfs/:id/slots?date=…`     | Public                                       | Active turf only; `available` slots for that date; `?date=` required |
| `GET /api/slots/:id`                  | Public                                       | Any slot whose turf is active; hidden/removed turf slots return `404` |
| `GET /api/slots/manage`               | `owner` or `admin`                           | Owners: slots of own turfs. Admins: every slot                       |
| `GET /api/slots/manage/:id`           | `owner` or `admin`                           | Own-turf slot, or any slot for an admin                              |
| `POST /api/slots`                     | `owner` or `admin` (+ CSRF)                  | Turf ownership verified in the service; `turfId` required            |
| `PATCH /api/slots/:id`                | `owner` or `admin` (+ CSRF)                  | Blocked from changing booked / actively-booked slots (`409`)         |
| `DELETE /api/slots/:id`               | `owner` or `admin` (+ CSRF)                  | Refused (`409`) if the slot is booked or has any booking history     |

Management routes run `verifyToken → checkBlocked → authorizeRoles("owner", "admin")`.
Guests get `401`; players, blocked accounts and owners targeting another owner's turf get
`403` (`"You do not have permission to manage slots for this turf."`). `slot.routes.ts`
registers `/manage` and `/manage/:id` before `/:id`, and the public turf-slot route is
registered last in `turf.routes.ts` so `:id` never swallows `/manage`.

#### Management list query parameters

Used by `GET /api/slots/manage`. Query schema is strict; unknown or repeated parameters
return `400`. Empty values fall back to defaults/omitted.

| Parameter | Rules                                                              | Default |
| --------- | ------------------------------------------------------------------ | ------- |
| `turfId`  | 24-hex ObjectId of a turf the caller can manage                    | —       |
| `date`    | `YYYY-MM-DD` real calendar date                                    | —       |
| `status`  | `all`, `available`, `booked`, `blocked`                            | `all`   |
| `page`    | Whole number, `1`–`100000`                                         | `1`     |
| `limit`   | Whole number, `1`–`100`                                            | `50`    |

Results are sorted by `date` ascending, then `startTime` ascending. Passing a `turfId`
that does not exist returns `404`; passing another owner's turf id returns `403`.

#### `GET /api/turfs/:id/slots`

Public availability lookup. Requires `?date=YYYY-MM-DD` (strict query; unknown parameters
return `400`).

- Active turf + valid upcoming date → `200` with `available` slots only, sorted by
  `startTime`.
- A valid **past** date simply returns `200` with `"slots": []` (nothing is bookable).
- Unknown id, malformed id or an inactive/hidden turf returns `404` / `400` without
  revealing anything about hidden venues.

**`200 OK`** — `{ "success": true, "message": "Available slots fetched successfully", "data": { "slots": [ … ] } }`

Other responses: `400` invalid turf id or missing/invalid `date`.

#### `GET /api/slots/:id`

Returns one slot of an active turf (used by the booking confirmation page to show a
server-priced summary). The slot's `status` is included; only `available` slots can
actually be booked.

**`200 OK`** — `{ "success": true, "message": "Slot fetched successfully", "data": { "slot": { … } } }`

Other responses: `400` invalid slot id, `404` unknown slot or a slot belonging to a hidden
turf.

#### `GET /api/slots/manage`

Owner/admin listing with optional `turfId`, `date`, `status`, `page` and `limit` filters
above. Owners are always scoped to slots belonging to turfs they own unless an explicit
owned `turfId` is given; admins see every slot.

**`200 OK`** — `{ "success": true, "message": "Slots fetched successfully", "data": { "slots": [ … ], "pagination": { … } } }`

Other responses: `400` invalid query, `401` not logged in, `403` blocked account, wrong
role or another owner's turf, `404` unknown `turfId`.

#### `GET /api/slots/manage/:id`

Reads one slot for editing, including hidden turfs. Owners may read only slots of their
own turfs; admins may read any slot.

**`200 OK`** — `{ "success": true, "message": "Slot fetched successfully", "data": { "slot": { … } } }`

Other responses: `400` invalid slot id, `401` not logged in, `403` blocked account, wrong
role or another owner's turf, `404` unknown slot.

#### `POST /api/slots`

Creates an hourly slot for a turf. CSRF-protected. The body is a **strict object** —
unknown keys are rejected with `400`. The turf must exist and be owned by the caller (or
the caller is an admin).

```json
{
  "turfId": "6b2b81e5a66fd503a688d63b",
  "date": "2026-12-24",
  "startTime": "07:00",
  "endTime": "08:00",
  "price": 1200,
  "status": "available"
}
```

| Field       | Required | Rules                                                                                      |
| ----------- | -------- | ------------------------------------------------------------------------------------------ |
| `turfId`    | Yes      | 24-hex ObjectId of an existing turf                                                         |
| `date`      | Yes      | `YYYY-MM-DD`, real calendar date, not in the past (IST)                                     |
| `startTime` | Yes      | `HH:mm` 24-hour time                                                                        |
| `endTime`   | Yes      | `HH:mm` 24-hour time, must be after `startTime`                                             |
| `price`     | No       | Number `0`–`1,000,000`; defaults to the turf's `pricePerHour` when omitted                  |
| `status`    | No       | `available` or `blocked` (default `available`); `booked` is rejected                        |

Slot rules enforced on create:

- the whole slot must fit inside the turf's `openTime`–`closeTime`
  (`400` with field `startTime` otherwise);
- the date cannot be in the past (`400` with field `date`);
- the time range cannot **overlap** an existing slot on the same turf/date (`409` with
  field `startTime`, message naming the conflicting window). Adjacent slots such as
  `07:00–08:00` and `08:00–09:00` are allowed;
- the unique `{ turf, date, startTime }` index rejects duplicate start times (`409`).

**`201 Created`** — `{ "success": true, "message": "Slot created successfully", "data": { "slot": { … } } }`

Other responses: `400` validation errors / unknown keys / past date / outside opening
hours, `401` not logged in, `403` bad CSRF, blocked account, wrong role or another owner's
turf, `404` unknown turf, `409` overlapping slot or duplicate start time.

#### `PATCH /api/slots/:id`

Partially updates a slot. CSRF-protected. The body is a strict object containing a
non-empty subset of `date`, `startTime`, `endTime`, `price`, `status` (same rules as
create; an empty body is `400`).

- A slot with `status: "booked"` or an active booking (`pending`/`approved`) is locked:
  any edit returns `409` (`"This slot is booked and can't be changed. Manage the booking
  instead."`).
- The slot's date cannot be moved into the past (`400`); an already-past slot may still be
  blocked or repriced.
- If only one of `startTime`/`endTime` is sent, the combined range must still be valid and
  inside the turf's opening hours.
- When timing or date changes, overlap is re-checked against every other slot of the same
  turf/day (the slot itself is excluded); conflicts return `409`.

**`200 OK`** — `{ "success": true, "message": "Slot updated successfully", "data": { "slot": { … } } }`

Other responses: `400` invalid id/body/past date/outside hours, `401` not logged in, `403`
bad CSRF, blocked account, wrong role or another owner's turf, `404` unknown slot, `409`
booked slot, overlapping slot or duplicate start time.

#### `DELETE /api/slots/:id`

Permanently deletes an unbooked slot. CSRF-protected. Owners may delete only slots of
their own turfs; admins may delete any slot.

- If the slot has **any** booking (pending, approved, rejected, cancelled or completed),
  deletion is refused with `409` so booking history stays intact — block the slot instead.
- A slot marked `booked` is refused with `409` as well.

**`200 OK`** — `{ "success": true, "message": "Slot deleted successfully", "data": null }`

Other responses: `400` invalid id, `401` not logged in, `403` bad CSRF, blocked account,
wrong role or another owner's turf, `404` unknown slot, `409` slot is booked or has
booking history.

### Booking endpoints

Bookings use the **safe booking shape** (`toPublicBooking`), which includes only the
fields the UI needs — never internal document fields:

```json
{
  "id": "6b2c1a2b3c4d5e6f7a8b9c0d",
  "status": "pending",
  "totalAmount": 1200,
  "currency": "INR",
  "cancelledAt": null,
  "user": { "id": "6759…", "name": "Demo Player", "email": "player@turfbook.dev" },
  "turf": {
    "id": "6b2b81e5a66fd503a688d63b",
    "name": "Greenfield Football Arena",
    "address": {
      "line": "Survey 42, Baner Road",
      "city": "Pune",
      "state": "Maharashtra",
      "pincode": "411045"
    },
    "images": ["https://images.unsplash.com/…"],
    "owner": { "id": "6759…", "name": "Demo Owner" }
  },
  "slot": {
    "id": "6b2c0f1e9a1b2c3d4e5f6a7b",
    "date": "2026-12-24",
    "startTime": "07:00",
    "endTime": "08:00",
    "price": 1200,
    "status": "booked"
  },
  "createdAt": "2026-12-23T09:00:00.000Z",
  "updatedAt": "2026-12-23T09:00:00.000Z"
}
```

- `totalAmount` and `currency` are always calculated on the server: the amount is the
  slot's `price` at the moment of reservation and the currency is fixed to `"INR"`.
- `status` is one of `pending`, `approved`, `rejected`, `cancelled`, `completed`.
- List responses wrap results as
  `data: { bookings: Booking[], pagination: { page, limit, total, totalPages, hasNextPage, hasPrevPage }, summary: { total, pending, approved, rejected, cancelled, completed } }`.
  `summary` counts every booking in the caller's scope (turf scope when `turfId` is
  supplied), independent of the `status` filter, and powers the overview cards.
- Single-booking responses are `data: { booking: Booking }`.

#### Access rules

| Endpoint                            | Access                              | Scope / notes                                                        |
| ----------------------------------- | ----------------------------------- | -------------------------------------------------------------------- |
| `POST /api/bookings`                | `player` only (+ CSRF)              | Any signed-in user may read lists below, but only players book       |
| `GET /api/bookings`                 | Signed-in user (`verifyToken`)      | The caller's own bookings (`user = req.user.id`)                     |
| `GET /api/bookings/:id`             | Booking's player or `admin`         | Owners must use `/api/bookings/manage/:id` for their turfs           |
| `PATCH /api/bookings/:id/cancel`    | Booking's player or `admin` (+ CSRF)| Pending/approved bookings before the slot day; releases the slot     |
| `GET /api/bookings/manage`          | `owner` or `admin`                  | Owners: bookings for own turfs. Admins: every booking                |
| `GET /api/bookings/manage/:id`      | `owner` or `admin`                  | Own-turf booking, or any booking for an admin                        |
| `PATCH /api/bookings/:id/approve`   | `owner` or `admin` (+ CSRF)         | `pending → approved`; slot stays `booked`                            |
| `PATCH /api/bookings/:id/reject`    | `owner` or `admin` (+ CSRF)         | `pending → rejected`; slot is released to `available`                |
| `PATCH /api/bookings/:id/complete`  | `owner` or `admin` (+ CSRF)         | `approved → completed`; slot stays `booked`                          |

Player-authenticated routes run `verifyToken → checkBlocked`; management routes add
`authorizeRoles("owner", "admin")`. Players get `403` on management routes; owners
targeting another owner's turf or booking get `403` (`"You do not have permission to
manage this booking."`). `booking.routes.ts` registers `/manage` and `/manage/:id`
before `/:id`, so `manage` is never treated as a booking id. Roles and account status are
read fresh from MongoDB on every request.

#### Booking list query parameters

Used by `GET /api/bookings` and `GET /api/bookings/manage`. Query schemas are strict;
unknown or repeated parameters return `400`. Empty values fall back to defaults/omitted.

| Parameter | Rules                                                                 | Default |
| --------- | --------------------------------------------------------------------- | ------- |
| `status`  | `all`, `pending`, `approved`, `rejected`, `cancelled`, `completed`    | `all`   |
| `page`    | Whole number, `1`–`100000`                                            | `1`     |
| `limit`   | Whole number, `1`–`50`                                                | `10`    |
| `turfId`  | **Management list only**: ObjectId of a turf the caller can manage    | —       |

Booking lists are sorted newest first (`createdAt` descending, then `_id`). On the
management list, an unknown `turfId` returns `404`, and an owner passing another owner's
turf id returns `403`.

#### `POST /api/bookings`

Books an available slot for the logged-in **player**. CSRF-protected. The body is a
**strict object with only `slotId`** — any attempt to send `price`, `totalAmount`,
`userId`, `ownerId`, `status`, `currency` or other keys is rejected with `400`.

```json
{ "slotId": "6b2c0f1e9a1b2c3d4e5f6a7b" }
```

Server-side flow:

1. Load the slot and its turf; the turf must be active and the slot date must not be in
   the past (IST).
2. Reserve the slot with **one atomic conditional update** matching the slot's `_id`,
   `turf`, `date`, `startTime`, `endTime`, `price` and `status: "available"`, setting
   `status: "booked"`. If the write does not match (already booked, blocked, or changed by
   the owner in the meantime), return `409`.
3. Create the booking with `user = req.user.id`, `turf`, `slot`, `status: "pending"`,
   `totalAmount = reserved.price` and `currency = "INR"`.
4. Steps 2–3 run inside `runInTransaction`. On a replica-set/sharded MongoDB a failure in
   step 3 rolls the reservation back; on standalone MongoDB (no transactions) the service
   compensates by restoring the slot to `available` before rethrowing.

Because the conditional write is atomic, simultaneous requests for the same slot can
never both succeed: **exactly one returns `201` and all others receive `409`**.

**`201 Created`** — `{ "success": true, "message": "Booking created successfully", "data": { "booking": { … } } }`

Other responses:

- `400` validation errors / unknown keys / malformed `slotId` / slot date is in the past;
- `401` not logged in;
- `403` bad CSRF, blocked account or not a player (`"Only player accounts can book slots."`);
- `404` unknown slot (or its turf no longer exists);
- `409` slot no longer available, slot already booked/blocked, turf inactive
  (`"This turf is not currently accepting bookings."`), or losing a concurrent race
  (`"This slot is no longer available. Please pick another slot."`).

#### `GET /api/bookings`

Returns the signed-in user's own bookings (`user = req.user.id`) with status filter,
pagination and a status summary scoped to that user.

**`200 OK`** — `{ "success": true, "message": "Bookings fetched successfully", "data": { "bookings": [ … ], "pagination": { … }, "summary": { … } } }`

Other responses: `400` invalid query, `401` not logged in, `403` blocked account.

#### `GET /api/bookings/:id`

Returns one booking for the player who made it, or for an admin. Owners read bookings for
their turfs through `GET /api/bookings/manage/:id`.

**`200 OK`** — `{ "success": true, "message": "Booking fetched successfully", "data": { "booking": { … } } }`

Other responses: `400` invalid booking id, `401` not logged in, `403` another player's
booking (`"You do not have permission to view this booking."`) or blocked account, `404`
unknown booking.

#### `PATCH /api/bookings/:id/cancel`

Cancels a `pending` or `approved` booking. CSRF-protected, no request body. The booking's
player can cancel their own booking; an admin can cancel any booking (`"You can only
cancel your own bookings."` otherwise).

- The slot date must not be in the past (IST): past bookings return `409` (`"Past bookings
  cannot be cancelled. Please contact the turf owner."`).
- Bookings already `rejected`, `cancelled` or `completed` return `409`.
- Inside `runInTransaction`, the booking is conditionally moved to `cancelled` with
  `cancelledAt = now` (only if still `pending`/`approved`) and the slot is restored to
  `available`, so another player can book it. A lost race returns `409`.

**`200 OK`** — `{ "success": true, "message": "Booking cancelled successfully", "data": { "booking": { … } } }`

Other responses: `400` invalid booking id, `401` not logged in, `403` not the booking's
player/admin, blocked account or bad CSRF, `404` unknown booking, `409` booking not
cancellable / past booking / concurrent state change.

#### `GET /api/bookings/manage`

Owner/admin listing with optional `status`, `turfId`, `page` and `limit` filters.
Owners see only bookings whose turf they own (and must own `turfId` if supplied); admins
see every booking. The summary covers the caller's full scope (or the selected turf), not
just the current page or status filter.

**`200 OK`** — `{ "success": true, "message": "Bookings fetched successfully", "data": { "bookings": [ … ], "pagination": { … }, "summary": { … } } }`

Other responses: `400` invalid query, `401` not logged in, `403` blocked account, wrong
role or another owner's turf, `404` unknown `turfId`.

#### `GET /api/bookings/manage/:id`

Reads one booking for the owner of its turf or an admin.

**`200 OK`** — `{ "success": true, "message": "Booking fetched successfully", "data": { "booking": { … } } }`

Other responses: `400` invalid booking id, `401` not logged in, `403` blocked account,
wrong role or another owner's booking, `404` unknown booking.

#### `PATCH /api/bookings/:id/approve`

Moves a `pending` booking to `approved`. CSRF-protected, no request body. The slot stays
`booked`. Only the turf's owner or an admin may approve.

**`200 OK`** — `{ "success": true, "message": "Booking approved successfully", "data": { "booking": { … } } }`

Other responses: `400` invalid id, `401` not logged in, `403` bad CSRF, blocked account,
wrong role or another owner's booking, `404` unknown booking, `409`
`"Only pending bookings can be approved."` (already approved/rejected/cancelled/completed
or a lost concurrent race).

#### `PATCH /api/bookings/:id/reject`

Moves a `pending` booking to `rejected` and releases the slot back to `available`, inside
`runInTransaction` (with a standalone fallback). CSRF-protected, no request body. Only the
turf's owner or an admin may reject.

**`200 OK`** — `{ "success": true, "message": "Booking rejected successfully", "data": { "booking": { … } } }`

Other responses: `400` invalid id, `401` not logged in, `403` bad CSRF, blocked account,
wrong role or another owner's booking, `404` unknown booking, `409`
`"Only pending bookings can be rejected."`

#### `PATCH /api/bookings/:id/complete`

Moves an `approved` booking to `completed`. CSRF-protected, no request body. The slot
remains `booked` to preserve the venue's history. Only the turf's owner or an admin may
complete.

**`200 OK`** — `{ "success": true, "message": "Booking marked as completed", "data": { "booking": { … } } }`

Other responses: `400` invalid id, `401` not logged in, `403` bad CSRF, blocked account,
wrong role or another owner's booking, `404` unknown booking, `409`
`"Only approved bookings can be marked as completed."`

#### Booking lifecycle

```text
                 approve (owner/admin)        complete (owner/admin)
   pending ─────────────────────────────► approved ─────────────────────► completed
      │                                       │
      │ reject (owner/admin)                  │ cancel (player/admin, before slot day)
      ▼                                       ▼
   rejected                               cancelled
   (slot released)                        (slot released)
      ▲
      └── cancel (player/admin, before slot day) also allowed from pending
```

| From       | Action   | Who                       | To          | Slot after action |
| ---------- | -------- | ------------------------- | ----------- | ----------------- |
| —          | book     | `player`                  | `pending`   | `booked`          |
| `pending`  | approve  | turf's `owner` or `admin` | `approved`  | `booked`          |
| `pending`  | reject   | turf's `owner` or `admin` | `rejected`  | `available`       |
| `pending`  | cancel   | booking's player or admin | `cancelled` | `available`       |
| `approved` | cancel   | booking's player or admin | `cancelled` | `available`       |
| `approved` | complete | turf's `owner` or `admin` | `completed` | `booked`          |

`rejected`, `cancelled` and `completed` are terminal: any further action returns `409`.
Cancelling is only allowed before the slot's calendar day (IST); past bookings cannot be
cancelled. All transitions use conditional `findOneAndUpdate` filters, so a concurrent
second action on the same booking fails cleanly with `409`.

### Payment endpoints (Stage 5)

Payments use the safe payment shape (`toPublicPayment`):

```json
{
  "id": "6b2d2f4a5c6e7a8b9c0d1e2f",
  "bookingId": "6b2c1a2b3c4d5e6f7a8b9c0d",
  "userId": "6759a1b2c3d4e5f6a7b8c9d0",
  "amount": 1200,
  "currency": "INR",
  "provider": "stripe",
  "status": "pending",
  "transactionId": null,
  "paidAt": null,
  "createdAt": "2026-12-24T09:00:00.000Z",
  "updatedAt": "2026-12-24T09:00:00.000Z",
  "booking": {
    "id": "6b2c1a2b3c4d5e6f7a8b9c0d",
    "status": "pending",
    "paymentStatus": "unpaid",
    "totalAmount": 1200,
    "currency": "INR",
    "turfName": "Greenfield Football Arena",
    "slotDate": "2026-12-24",
    "slotStartTime": "07:00",
    "slotEndTime": "08:00"
  },
  "user": { "id": "6759…", "name": "Demo Player", "email": "player@turfbook.dev" }
}
```

- `status` is `pending`, `paid`, `failed` or `refunded`; `transactionId` (Stripe
  PaymentIntent `pi_…`) and `paidAt` are only set once the webhook confirms payment.
- `booking` and `user` summaries appear only when the query populated them (the list
  endpoints always populate both; `GET /api/payments/:id` populates both).
- List responses wrap results as
  `data: { payments: Payment[], pagination: { … }, summary: { total, pending, paid, failed, refunded } }`.

#### Access rules

| Endpoint                         | Access                                | Scope / notes                                                     |
| -------------------------------- | ------------------------------------- | ----------------------------------------------------------------- |
| `POST /api/payments/checkout`    | `player`                              | Own booking only; amount always read from the booking             |
| `GET /api/payments`              | any authenticated user                | Only the caller's own payments                                    |
| `GET /api/payments/manage`       | `admin`                               | Every payment record                                              |
| `GET /api/payments/:id`          | payment's owner or `admin`            | `403` for anyone else                                             |
| `GET /api/payments/booking/:id`  | booking's player or `admin`           | Latest attempt for that booking, `null` if none                   |
| `POST /api/payments/webhook`     | Stripe (signature, no cookies/CSRF)   | Verified on the raw body; mounted before JSON/CSRF parsing        |

#### Payment list query parameters

| Parameter | Values                                        | Default | Notes                       |
| --------- | --------------------------------------------- | ------- | --------------------------- |
| `status`  | `all`, `pending`, `paid`, `failed`, `refunded` | `all`   | Anything else is a `400`    |
| `page`    | 1 … 100000                                    | `1`     | Out-of-range pages return an empty list |
| `limit`   | 1 … 50                                        | `10`    |                             |

#### `POST /api/payments/checkout`

Starts (or re-uses) a Stripe Checkout session. The body is **strict** and accepts only
`{ "bookingId": "…" }` — never an amount or currency, so the price cannot be tampered
with. CSRF-protected.

**`201 Created`**

```json
{
  "success": true,
  "message": "Checkout session created",
  "data": {
    "payment": { "id": "…", "status": "pending", "amount": 1200, "currency": "INR", "…": "…" },
    "url": "https://checkout.stripe.com/c/pay/cs_test_…"
  }
}
```

The client redirects the browser to `url`. Other responses: `400` invalid body,
`401` not logged in, `403` bad CSRF/blocked/non-player/someone else's booking,
`404` unknown booking, `409` booking not payable, already paid, no amount due, or a
Stripe session that is already complete ("still being confirmed"), `503` Stripe not
configured on the server.

#### `GET /api/payments`

The signed-in user's own payment history. **`200 OK`** with
`data: { payments, pagination, summary }`.

#### `GET /api/payments/manage`

Admin-only list of every payment. Same response shape; `403` for players and owners,
`401` for guests.

#### `GET /api/payments/:id`

One payment for its owner (or an admin). **`200 OK`** with `data: { payment }`;
`400` malformed id, `404` unknown payment, `403` another user's payment.

#### `GET /api/payments/booking/:bookingId`

Latest payment attempt for one booking (its player or an admin). **`200 OK`** with
`data: { payment }` — `payment` is `null` when nothing was attempted.

#### `POST /api/payments/webhook`

Stripe calls this endpoint directly. Mounted in `app.ts` **before** `express.json()`
and the CSRF middleware so `req.body` is still the raw signed buffer.

- Missing/invalid `Stripe-Signature` → `400` (generic message, nothing is changed).
- `STRIPE_WEBHOOK_SECRET` missing → `503`.
- `checkout.session.completed` with `payment_status: "paid"` → amount, currency and
  booking link are re-checked against our records; a mismatch returns `400` and leaves
  everything untouched. A match performs one atomic `pending/failed → paid` update
  (sets `transactionId` + `paidAt`) and then flips `Booking.paymentStatus` to `"paid"`.
- Duplicate/replayed events → `200` with `handled: false` and no second write.
- `checkout.session.expired` → the attempt becomes `failed`; the booking stays unpaid
  and the player may start a fresh checkout.
- Any other event type → `200` with `handled: false`.

**`200 OK`** — `{ "success": true, "message": "Webhook processed", "data": { "handled": true, "message": "Payment recorded and booking updated." } }`

### User management endpoints (Stage 6)

All four endpoints are **admin-only**: `verifyToken → checkBlocked → authorizeRoles("admin")`
runs before any validation or query, so guests get `401` and players/owners get `403`
with the standard message. Roles and status are read fresh from MongoDB on every
request, and mutation bodies are `z.strictObject` (unknown keys are `400`). Responses
use the safe user shape (`toPublicUser`: `id`, `name`, `email`, `role`, `status`,
`avatarUrl`, `createdAt`) — password hashes, `googleId` and other internals are never
returned. Mutations are CSRF-protected (`X-CSRF-Token`).

| Endpoint                          | Method | Body / query                                       | Success                         |
| --------------------------------- | ------ | -------------------------------------------------- | ------------------------------- |
| `/api/users/manage`               | `GET`  | `search`, `role`, `status`, `page`, `limit`        | `200` `data: { users, pagination, summary }` |
| `/api/users/manage/:id`           | `GET`  | —                                                  | `200` `data: { user }`          |
| `/api/users/manage/:id/role`      | `PATCH`| `{ "role": "player" \| "owner" \| "admin" }`       | `200` `data: { user }`          |
| `/api/users/manage/:id/status`    | `PATCH`| `{ "status": "active" \| "blocked" }`              | `200` `data: { user }`          |

#### `GET /api/users/manage`

Server-side search, filtering and pagination over every account. Query schemas are
strict: unknown or repeated scalar parameters return `400`.

| Parameter | Values                                   | Default | Notes                                            |
| --------- | ---------------------------------------- | ------- | ------------------------------------------------ |
| `search`  | text, max 100 chars                      | —       | Matches `name` **or** `email`, case-insensitive; regex-escaped before querying |
| `role`    | `all`, `player`, `owner`, `admin`        | `all`   | Anything else is a `400`                         |
| `status`  | `all`, `active`, `blocked`               | `all`   | Anything else is a `400`                         |
| `page`    | 1 … 100000                               | `1`     | Out-of-range pages return an empty `users` list  |
| `limit`   | 1 … 50                                   | `10`    |                                                    |

Rows are sorted newest first (`createdAt` descending). `pagination` is the usual
`{ page, limit, total, totalPages, hasNextPage, hasPrevPage }` for the **filtered**
list, while `summary` (`{ total, players, owners, admins, active, blocked }`) only
applies the `search` — so each summary chip shows how many rows it would switch to.

**`200 OK`**

```json
{
  "success": true,
  "message": "Users fetched successfully",
  "data": {
    "users": [
      { "id": "…", "name": "Demo Player", "email": "player@turfbook.dev", "role": "player", "status": "active", "avatarUrl": null, "createdAt": "2026-12-24T08:00:00.000Z" }
    ],
    "pagination": { "page": 1, "limit": 10, "total": 4, "totalPages": 1, "hasNextPage": false, "hasPrevPage": false },
    "summary": { "total": 4, "players": 2, "owners": 1, "admins": 1, "active": 4, "blocked": 0 }
  }
}
```

#### `GET /api/users/manage/:id`

One account's safe profile for the detail dialog: the public user shape plus
`bookingCount` (bookings the account has made; always 0 for owners/admins) and
`turfCount` (turfs it owns; always 0 for players). **`200 OK`** with
`data: { user }`; `400` malformed id, `404` unknown user.

#### `PATCH /api/users/manage/:id/role`

Changes an account's role. The body is strict and accepts only `role`. **`200 OK`**
with `data: { user }` (the updated account) and `message: "Role updated to <role>"`.

- `409` — changing **your own** role ("You cannot change your own role.") or a no-op
  change ("This account already has the … role.").
- `404` unknown user, `400` malformed id or invalid/extra body keys, `403` non-admin,
  `401` guest or blocked.

Role changes take effect immediately: `verifyToken` re-reads the user from MongoDB on
every request, so the target's existing session picks up the new permissions (or loses
them) on its next call.

#### `PATCH /api/users/manage/:id/status`

Blocks (`"blocked"`) or unblocks (`"active"`) an account. The body is strict and
accepts only `status`. **`200 OK`** with `data: { user }` and
`message: "Account blocked"` / `"Account unblocked"`.

- `409` — blocking **your own admin account** ("You cannot block your own admin
  account.") or a no-op change ("This account is already …").
- `404` unknown user, `400` malformed id or invalid/extra body keys, `403` non-admin,
  `401` guest or blocked.

Blocking is enforced everywhere at once: `checkBlocked` runs on every authenticated
endpoint, so a blocked user's existing tokens immediately return `403` (and
`/api/auth/me` too), and login is refused with `403` after the correct password.

Every successful role/status change is written to the server log as
`[admin] <ISO timestamp> <actor email> <action>` so administrative actions can be
audited.

### Status codes at a glance

| Status | When                                                                                     |
| ------ | ---------------------------------------------------------------------------------------- |
| `200`  | Successful read, update, delete, login, logout, Google sign-in, dashboard, slot/booking action, payment read or webhook processing |
| `201`  | Registration created a user, or a turf, slot, booking or Stripe checkout session was created |
| `400`  | Zod validation failed (field `errors`), malformed JSON, invalid id/query, slot outside opening hours, past slot/booking date, invalid webhook signature or amount/currency mismatch |
| `401`  | Not logged in, invalid/tampered/expired token, wrong credentials, invalid Google token   |
| `403`  | Missing/invalid CSRF token, blocked account, role not allowed, non-admin calling `/api/users/manage*`, turf/slot/booking/payment not owned by caller |
| `404`  | Unknown route or resource, hidden turf through a public endpoint, hidden turf's slot, unknown slot/booking/turf/payment/user id |
| `409`  | Duplicate email, overlapping slot or duplicate start time, slot/booked lock, slot deletion with bookings, slot unavailable/double booking, invalid booking transition, a booking that is already paid / has a checkout in progress, or an admin changing their own role, blocking themselves, or sending a no-op user role/status change |
| `429`  | Too many authentication attempts (shared limit across `register`, `login`, `google`)     |
| `500`  | Unexpected error (generic message in production; details logged server-side)              |
| `503`  | Health check database disconnected, Google sign-in not configured, or payments not configured (`STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` missing) |

Rate-limited responses include standard `RateLimit-*` headers. `GET` requests are exempt
from CSRF checks; all `/api` request methods other than `GET`, `HEAD` and `OPTIONS` must
carry a matching cookie + header pair.

CORS allows only `CLIENT_URL`, with credentials enabled and `Content-Type` +
`X-CSRF-Token` as allowed headers.

---

## Database models

All models live in `server/src/models/` and are exported from `models/index.ts`. Every
schema uses `{ timestamps: true }` (so `createdAt`/`updatedAt` are automatic) and is
created with `_id` as a MongoDB `ObjectId`. Unique indexes are initialised with
`Model.init()` in tests and are created by MongoDB in normal operation.

### `User`

| Field          | Type / rules                                                                 |
| -------------- | ---------------------------------------------------------------------------- |
| `name`         | String, required, trimmed, 2–80 characters                                   |
| `email`        | String, required, trimmed, lowercased, valid email, **unique index**         |
| `passwordHash` | String, bcrypt hash; `select: false` and stripped from JSON/objects           |
| `googleId`     | String; `select: false`, **unique + sparse index** (many users may omit it)   |
| `avatarUrl`    | String, trimmed, default `null`                                              |
| `role`         | `"player" \| "owner" \| "admin"`, default `"player"`                          |
| `status`       | `"active" \| "blocked"`, default `"active"`                                   |

Sensitive fields are excluded from normal queries and also removed by `toJSON` /
`toObject` transforms. `toPublicUser()` produces the safe shape sent to clients.

### `Turf`

| Field          | Type / rules                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------- |
| `owner`        | ObjectId ref `User`, required, indexed                                                      |
| `name`         | String, required, trimmed, 2–120 characters                                                 |
| `description`  | String, optional, trimmed, max 1000 characters                                              |
| `address`      | Embedded object (no `_id`): `line` required (≤200) and `city` required (≤80); optional `state` (≤80), `pincode` (≤12) |
| `sports`       | Non-empty array of `football \| cricket \| badminton \| tennis \| basketball \| pickleball \| volleyball` |
| `pricePerHour` | Number, required, minimum 0                                                                  |
| `openTime`     | `HH:mm` 24-hour string, required, default `"06:00"`                                         |
| `closeTime`    | `HH:mm` 24-hour string, required, default `"23:00"`, must be later than `openTime`          |
| `amenities`    | Array of strings, default `[]`                                                               |
| `images`       | Array of strings, default `[]`                                                               |
| `isActive`     | Boolean, default `true`                                                                      |

Indexes: `{ owner: 1 }`, `{ "address.city": 1, sports: 1 }`, `{ owner: 1, isActive: 1 }`.
The API layer adds stricter rules on top of the schema (for example the `1,000,000` price
cap, unique sports, amenity/image counts and URL checks). The safe API shape is built by
`utils/publicTurf.ts`.

### `Slot`

| Field       | Type / rules                                                                 |
| ----------- | ---------------------------------------------------------------------------- |
| `turf`      | ObjectId ref `Turf`, required                                                |
| `date`      | Date, required                                                               |
| `startTime` | `HH:mm`, required                                                            |
| `endTime`   | `HH:mm`, required, must be later than `startTime`                            |
| `price`     | Number, required, minimum 0                                                  |
| `status`    | `"available" \| "booked" \| "blocked"`, default `"available"`                |

Indexes: `{ turf: 1, date: 1, startTime: 1 }` **unique** (one slot per turf/date/start
time), `{ turf: 1, date: 1, status: 1 }`.

### `Booking`

| Field         | Type / rules                                                                   |
| ------------- | ------------------------------------------------------------------------------ |
| `user`        | ObjectId ref `User`, required                                                  |
| `turf`        | ObjectId ref `Turf`, required                                                  |
| `slot`        | ObjectId ref `Slot`, required                                                  |
| `status`      | `"pending" \| "approved" \| "rejected" \| "cancelled" \| "completed"`, default `"pending"` |
| `totalAmount` | Number, required, minimum 0; set by the booking service from the slot's price  |
| `currency`    | 3-letter uppercase ISO code, default `"INR"` (lowercase input is uppercased)   |
| `paymentStatus` | `"unpaid" \| "paid"`, default `"unpaid"`; flipped to `"paid"` only by the verified Stripe webhook (Stage 5) |
| `cancelledAt` | Date, default `null`; set when a booking is cancelled                          |

Indexes: `{ user: 1, createdAt: -1 }`, `{ turf: 1, createdAt: -1 }`, `{ slot: 1, status: 1 }`.
`ACTIVE_BOOKING_STATUSES` (`pending`, `approved`) are the statuses that still hold a slot,
and `PAYABLE_BOOKING_STATUSES` (`pending`, `approved`) are the ones a player may pay for.
The booking service always writes `currency: "INR"` and `totalAmount = reservedSlot.price`.

### `Payment`

| Field               | Type / rules                                                                 |
| ------------------- | ---------------------------------------------------------------------------- |
| `booking`           | ObjectId ref `Booking`, required                                             |
| `user`              | ObjectId ref `User`, required                                                |
| `amount`            | Number, required, minimum 0                                                  |
| `currency`          | 3-letter uppercase ISO code, default `"USD"` (payments copy the booking's `"INR"`) |
| `provider`          | `"stripe"`, default `"stripe"`                                               |
| `providerPaymentId` | String, trimmed, optional; Stripe Checkout session id (`cs_test_…`); **unique + sparse index** |
| `transactionId`     | String, trimmed, optional; Stripe PaymentIntent id (`pi_…`) set by the webhook; **unique + sparse index** |
| `status`            | `"pending" \| "paid" \| "failed" \| "refunded"`, default `"pending"`         |
| `paidAt`            | Date, default `null`; set once when the webhook confirms the payment         |

Indexes: `{ providerPaymentId: 1 }` unique + sparse, `{ transactionId: 1 }` unique +
sparse, `{ booking: 1 }` **unique with `partialFilterExpression: { status: "paid" }`**
(so several attempts may exist per booking but at most one can ever be `paid`),
`{ user: 1, createdAt: -1 }`.

`User`, `Turf`, `Slot`, `Booking` and `Payment` are all exposed through the API
(auth/dashboard, turf, slot, booking, payment and admin user-management endpoints).
Payments are read through
`toPublicPayment()`, which returns only safe fields plus populated booking/user
summaries — gateway secrets never leave the server.

Slot dates are stored as midnight UTC; the API converts to/from the `YYYY-MM-DD` key and
evaluates "today" and "past" in IST. The `Slot` unique index
`{ turf: 1, date: 1, startTime: 1 }` is the last line of defence against duplicate slots.

---

## Roles & access control

| Role     | Dashboard URL / UI                                                                                                                            | API access                                                                                                                              | How it is assigned                                          |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `player` | `/dashboard/player`; `/dashboard/player/bookings` (+ `/[id]`), `/dashboard/player/payments`; browse `/turfs`, `/turfs/[id]` and book via `/turfs/[id]/book` | Public browsing + public slots; own role dashboard; `POST /api/bookings`; own bookings, details and cancellation; `POST /api/payments/checkout`; own payments, payment details and booking payment lookup | Default for all public registrations and new Google users   |
| `owner`  | `/dashboard/owner`; `turfs` (+ `/new`, `/[id]/edit`), `slots`, `bookings` (+ `/[id]`)                                                          | Public browsing + `/api/turfs/manage*`, `/api/slots/manage*` and `/api/bookings/manage*` scoped to own turfs; approve/reject/complete own-turf bookings | Demo seed, a direct DB update, or an admin role change from `/dashboard/admin/users` |
| `admin`  | `/dashboard/admin`; `users`, `turfs` (+ `/new`, `/[id]/edit`), `slots`, `bookings` (+ `/[id]`), `payments`                                    | Public browsing + management endpoints for every turf, slot and booking; can view any booking, cancel any booking, approve/reject/complete any booking; `GET /api/payments/manage` and any payment/booking payment lookup; `/api/users/manage*` (search, detail, role change, block/unblock) | Demo seed, a direct DB update, or an admin role change from `/dashboard/admin/users` |

- Public registration and Google sign-up **never** assign `owner` or `admin`: the
  register/login/Google bodies are `z.strictObject`, so a client-supplied `role` or
  `status` is rejected with `400` instead of being ignored, and Google sign-in always
  creates an active `player`.
- Admin user management (`/api/users/manage*`) is admin-only end to end: the role check
  runs before validation or any query, an admin can never change their own role or
  block themselves (`409`), and no-op changes are rejected (`409`) so the audit log
  only records real actions.
- `verifyToken` reads the user from MongoDB on every request, so role changes and
  account blocking take effect immediately — even for tokens issued earlier.
- Blocked users get `403` on every authenticated endpoint, including `/api/auth/me`.
- The browser enforces the same rules for UX (`RequireAuth` redirects guests to
  `/login?next=<path>`, sends wrong-role visitors to their own dashboard and guards every
  turf, slot and booking page), but the API is the source of truth.
- Turf ownership is never taken from request bodies or query strings: owners are scoped
  by `req.user.id`, and turf/slot management reads/updates/deletes verify the turf's
  owner. Owner booking lists and actions verify that the booking's turf belongs to the
  caller.
- Booking ownership is never trusted from the client: `POST /api/bookings` accepts only
  `slotId` and sets `user` from the session. Players can only read/cancel their own
  bookings; owners can only manage bookings for their own turfs; admins can manage all.
- Deleting an account immediately invalidates its existing tokens (`401`).

---

## Security notes & limitations

- **Password storage** — bcrypt with configurable cost (`BCRYPT_SALT_ROUNDS`, default
  10). Plain passwords are never logged or stored. Passwords are capped at 72 characters
  (bcrypt's effective input limit).
- **No secret leakage** — `passwordHash` and `googleId` use `select: false` and are
  stripped by serialization transforms. Register/login/Google bodies use
  `z.strictObject`, so unknown fields (`role`, `status`, …) are rejected instead of
  ignored.
- **Turf ownership enforcement** — `POST /api/turfs` always sets `owner` from the verified
  session. Turf create/update schemas use `z.strictObject`, so `ownerId`, `owner`, `_id`
  and unknown keys are rejected with `400`. Updates copy only an explicit allow-list of
  fields, so ownership can never be reassigned. Owners only list and manage turfs where
  `owner === req.user.id`; admins can manage any turf. Attempts by one owner to access
  another owner's turf return `403`.
- **Public exposure** — public list/detail endpoints are hard-wired to active turfs;
  inactive turfs return `404` publicly so hidden venues are not revealed. Responses use
  `toPublicTurf()`, which includes only the owner's `{ id, name }` — never emails or
  internal fields.
- **Turf input validation** — Zod checks every body, id param and list query. ObjectIds
  must be 24 hex characters (`400 "Invalid turf ID"`), review text lengths and array caps
  are enforced, image URLs must be `http(s)`, and unknown/duplicate query parameters are
  rejected.
- **Search safety** — search text is regex-escaped before being used in a MongoDB query,
  so user input is matched literally (for example `.` or `(`) and cannot inject regular
  expression behavior.
- **Session cookies** — `turfbook_token` is `HttpOnly`, `Path=/`, `SameSite=Lax` in
  development and `SameSite=None; Secure` in production, with `Max-Age` matching
  `JWT_EXPIRES_IN`. Cross-site requests therefore only succeed from the CORS-approved
  client origin with credentials.
- **CSRF** — double-submit cookie: state-changing requests need the `turfbook_csrf`
  cookie and a matching `X-CSRF-Token` header (compared in constant time). The token is
  rotated on login/register/Google; the client keeps the latest token in memory and
  retries once if the server reports a stale token. All state-changing requests are
  CSRF-protected, including turf, slot, booking and payment `POST`/`PATCH`/`DELETE`
  calls — the single exception is `POST /api/payments/webhook`, which Stripe calls
  server-to-server (no cookies exist there) and which is protected instead by the
  `Stripe-Signature` check on the raw body.
- **Slot integrity** — slot creation checks opening hours, ordering, past dates (IST) and
  overlapping ranges before writing; the unique `{ turf, date, startTime }` index catches
  duplicate start times even under concurrent requests. Booked or actively-booked slots
  are rejected for edits (`409`), and slots with any booking history cannot be deleted.
- **Server-authoritative bookings** — `POST /api/bookings` uses a `z.strictObject` with
  only `slotId`; price, currency, user, turf, slot and initial `pending` status come from
  the server. The slot is reserved with an atomic conditional update
  (`status: "available"` → `"booked"` with all expected slot fields in the filter), then
  the booking is created inside `runInTransaction`; standalone MongoDB falls back to a
  compensating slot release. This prevents double booking under concurrent requests.
- **Booking transitions** — every status change uses a conditional
  `findOneAndUpdate({ _id, status: <expected> })`, so two concurrent actions (for example
  approve and reject) cannot both succeed; the loser receives `409`. Reject/cancel release
  the slot in the same transaction as the booking update.
- **Date handling** — slot `date` values are validated as real calendar days
  (`YYYY-MM-DD`) and stored at midnight UTC; past-date checks use IST (`UTC+05:30`).
  Past-date slot creation, past-date booking and cancellation of past bookings are
  rejected (`400`/`409`). Public slot listings for past dates return an empty list.
- **Rate limiting** — `POST /api/auth/register`, `/login` and `/google` share a per-IP
  limit (default 10 per 15 minutes). Read-only `/csrf` and `/me` are not counted.
- **Google verification** — the ID token signature, issuer, expiry and `aud` (our
  `GOOGLE_CLIENT_ID`) are verified server-side before trusting the email or subject.
  Unverified Google emails are rejected and are not linked to existing accounts.
- **Error hygiene** — login uses the same message for unknown email and wrong password;
  Google/library internals are not forwarded to clients; unexpected `500`s return a
  generic message in production.
- **Stateless JWT limitation** — there is no server-side session/revocation list.
  Logout clears the cookies, but a copy of a valid JWT remains usable until it expires.
  To revoke sessions immediately, block the account (all checks read the DB) or rotate
  `JWT_SECRET`. Token blacklisting/refresh tokens are out of scope for Stage 4.
- **Payments are server-authoritative** — `POST /api/payments/checkout` accepts only
  `bookingId`; the amount, currency and user are read from the stored booking, so a
  client can never set a price. Only the booking's owner (a player) may pay, and a
  booking that is already `paid` — or whose Stripe session is already complete — is
  refused with `409`. Repeated *Pay now* clicks re-use the open Checkout session, so a
  double charge cannot be created from the UI.
- **Webhook trust** — `POST /api/payments/webhook` is mounted before `express.json()`
  and the CSRF middleware, verifies `Stripe-Signature` against the **raw body** with
  `STRIPE_WEBHOOK_SECRET`, and returns a generic `400` on any signature failure.
  Payment status, amount (minor units), currency and the booking link are re-checked
  against our own records before anything is written; mismatches return `400` with no
  state change. Duplicate deliveries are absorbed by an atomic
  `pending/failed → paid` update. The browser success redirect is never trusted.
- **No card data on our side** — card numbers are entered only on Stripe's hosted
  Checkout page; TurfBook stores amounts, statuses and Stripe references
  (`cs_…`/`pi_…`), never PANs or secrets. `STRIPE_SECRET_KEY` and
  `STRIPE_WEBHOOK_SECRET` live in `server/.env` only (never in `NEXT_PUBLIC_*`), and
  the server refuses live keys (`sk_live_…`/`rk_live_…`) so Stage 5 cannot move real
  money. With Stripe unconfigured the API still boots and payment routes answer `503`.
- **Payment visibility** — `GET /api/payments` is scoped to the caller, `GET /api/payments/manage`
  is admin-only, and single-payment lookups return `403` to anyone who is neither the
  payer nor an admin.
- **Admin-only user management** — `/api/users/manage*` sits behind
  `verifyToken → checkBlocked → authorizeRoles("admin")`, so the role decision always
  comes from MongoDB, never from the request. The list/detail responses go through
  `toPublicUser`, so password hashes, `googleId` and internal fields never leave the
  server, and the detail endpoint only adds cheap `bookingCount`/`turfCount` counters.
  Mutations accept a single strict field (`role` or `status`), an admin cannot change
  their own role or block themselves (`409`), no-op changes are rejected (`409`), and
  each successful change is logged as
  `[admin] <ISO timestamp> <actor email> <action>`. Search text is regex-escaped
  before it reaches MongoDB, so user input is matched literally. Registration bodies
  remain strict, so no public endpoint can ever mint an `owner` or `admin` account.
- **No slot cleanup job** — past slots remain in the database for booking history; the
  public API simply stops offering them and past bookings cannot be cancelled.
- **Image URLs** — owners paste arbitrary `http(s)` image URLs; the client renders them
  with a plain `<img>` and falls back to a branded placeholder on error. There is no
  upload pipeline, moderation or image optimisation yet.
- **Demo seed** — `npm run seed` writes known credentials, demo turfs and demo slots. Use
  it only for local development or demos; set `SEED_DEMO_PASSWORD` or skip seeding in
  production.
- **Secrets** — keep `JWT_SECRET`, database credentials and the Stripe keys
  (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) in `.env` files only. `.env.example`
  files are templates and must not contain secrets.

---

## Frontend overview

### Routes

| Route                                    | Access             | Behavior                                                                                              |
| ---------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------- |
| `/`                                      | Public             | Landing page; navbar shows **Log in / Get started** for guests and **Dashboard** when signed in       |
| `/turfs`                                 | Public             | Live turf directory; search, city, sport, price, sort and pagination are stored in the URL            |
| `/turfs/[id]`                            | Public             | Details for one active turf (gallery, sports, amenities, hours, price, address) plus the date picker and available slot list (`?date=`); hidden/unknown shows a 404 state |
| `/turfs/[id]/book`                       | `player` only      | Booking confirmation for `?slotId=`: server-loaded slot summary, price and turf details, confirm button, redirect to booking details |
| `/login`                                 | Guests             | Email/password form, Google button, link to `/register`; honors safe `?next=` (including its query string) |
| `/register`                              | Guests             | Name/email/password form with validation, Google button, link to `/login`                             |
| `/dashboard`                             | Signed-in users    | Forwards to the user's role dashboard; guests are sent to `/login?next=/dashboard`                    |
| `/dashboard/player`                      | `player` only      | Player overview: booking stats, total paid, recent bookings, charts and My bookings / Browse turfs CTAs |
| `/dashboard/player/bookings`             | `player` only      | My bookings: status filter, summary, pagination, cancel dialog, links to details                      |
| `/dashboard/player/bookings/[id]`        | `player` only      | Booking details: slot, turf, price, status timeline, **Pay now** panel with payment status, cancel action when eligible |
| `/dashboard/player/payments`             | `player` only      | Payment history: status summary chips, URL filters, pagination, transaction ids, links to bookings                      |
| `/payments/success`                      | Public             | Stripe return URL: re-reads `?paymentId=` from the API and shows paid / confirming / failed states (never trusts the redirect) |
| `/payments/cancelled`                    | Public             | Stripe return URL: explains that nothing was charged and links back to the booking (`?bookingId=`)                      |
| `/dashboard/owner`                       | `owner` only       | Owner overview: turf and booking stats, verified earnings, recent requests, charts and Manage slots / Booking requests CTAs |
| `/dashboard/owner/slots`                 | `owner` only       | Slot management: filters (turf/date/status), create, inline edit, block/unblock, delete; booked slots locked |
| `/dashboard/owner/bookings`              | `owner` only       | Booking requests for own turfs: summary cards, status filter, pagination, approve/reject/cancel actions |
| `/dashboard/owner/bookings/[id]`         | `owner` only       | Booking request details with owner actions and player/turf/slot context                               |
| `/dashboard/admin`                       | `admin` only       | Admin overview: platform-wide user/turf/booking stats, revenue, two charts, recent activity and quick actions |
| `/dashboard/admin/users`                 | `admin` only       | User management: summary chips, search + role/status filters, pagination, role change and block/unblock confirmation dialogs, per-user details |
| `/dashboard/admin/slots`                 | `admin` only       | Slot management across every venue (same tools as owner, admin scope)                                 |
| `/dashboard/admin/bookings`              | `admin` only       | All bookings overview: summary cards, status/turf filters, pagination, every lifecycle action         |
| `/dashboard/admin/bookings/[id]`         | `admin` only       | Any booking's details with admin actions (approve, reject, complete, cancel) and its payment status  |
| `/dashboard/admin/payments`              | `admin` only       | Every payment record: summary cards, status filter, pagination, player/booking/transaction details    |
| `/dashboard/owner/turfs`                 | `owner` only       | Manage own turfs: filters, visibility status, sorting, pagination, edit / view / delete               |
| `/dashboard/owner/turfs/new`             | `owner` only       | Create a turf (five-section form with inline validation)                                              |
| `/dashboard/owner/turfs/[id]/edit`       | `owner` only       | Edit an own turf; shows clear 403/404/error states instead of an empty form                           |
| `/dashboard/admin/turfs`                 | `admin` only       | Manage every turf on TurfBook (same tools, plus owner names)                                          |
| `/dashboard/admin/turfs/new`             | `admin` only       | Create a turf as an admin                                                                             |
| `/dashboard/admin/turfs/[id]/edit`       | `admin` only       | Edit any turf                                                                                         |

Next.js 16 `cacheComponents` is enabled: routes that read `usePathname()` or
`useSearchParams()` (`Navbar`, `TurfBrowse`, `TurfManager`, `SlotManager`,
`BookingManager`, `MyBookings`, `BookingConfirm`, `TurfSlots`, `PaymentHistory`,
`PaymentResult`, `UserManager`, filter controls) are
wrapped in `<Suspense>` boundaries with static fallbacks, and dynamic route pages resolve
`params` (and `searchParams` where needed) inside a `<Suspense>` child. The home page and
public layout wrap the path-aware `Navbar` with a static `NavbarFallback`; every dashboard
page and the public booking page wrap `RequireAuth` in a page-level `<Suspense>` with
skeleton fallbacks.

### Auth state & redirects

- `AuthProvider` (wraps the whole app in `app/layout.tsx`) calls `GET /api/auth/me` on
  load with cookies included. Status is `loading`, `authenticated` or
  `unauthenticated`; it exposes `login`, `register`, `loginWithGoogle`, `logout` and
  `clearSession`.
- `RequireAuth` (used by the dashboard layout and each protected page) shows a loader
  while the session is checked. Guests are redirected to `/login?next=<pathname>` —
  including the current query string, so a guest opening a booking confirmation link
  returns to it after login. A logged-in user visiting another role's page is redirected
  to their own dashboard.
- After a successful login/registration, `getPostAuthPath()` sends the user to a safe
  relative `next` path. It rejects absolute URLs, protocol-relative URLs (`//evil.example`),
  backslashes, `/login` and `/register`, and ignores `next` targets that belong to a
  different role's dashboard.
- `DashboardShell` displays the signed-in user, role, avatar initial and a logout button,
  plus role-specific section links: players get Overview, **My bookings** and Browse
  turfs; owners get Overview, Manage turfs, **Slots**, **Booking requests** and Browse
  directory; admins get Overview, **Users**, Manage turfs, Slots, All bookings,
  Payments and Browse directory. Logging out clears the session state and returns to
  `/login`; on narrow screens the logout control collapses to an icon.
- `RoleDashboard` calls `GET /api/dashboard/<role>` with the HttpOnly cookie to prove
  server-side access, narrows the payload on its literal `role` field, then renders the
  Stage 6 panel (statistics, charts, recent activity), a **What you can do now** list
  with role quick actions and the account/session summary. A `401` (or `403` from the
  blocked-account check) clears the local session so `RequireAuth` redirects to login;
  other errors show a retry button.

### Turf directory & management (Stage 3)

- **Shared domain helpers** — `src/lib/turfs.ts` holds turf types, sports/sort/status
  options, display formatters (INR pricing, `HH:mm` → `h:mm AM/PM`, address, dates),
  validation limits that mirror the server, URL ↔ filter conversion, API calls
  (`getPublicTurfs`, `getPublicTurf`, `getManagedTurfs`, `getManagedTurf`, `createTurf`,
  `updateTurf`, `deleteTurf`) and `isSessionEndingError()`. `src/lib/turfForm.ts` converts
  between turf records and editable string fields, validates the form, builds the create/
  update payload and maps server field errors back to inputs.
- **Public directory (`TurfBrowse`)** — reads filters from the URL via
  `useSearchParams`; search, city, sport, price and filters are applied with a form
  submission while sort changes apply immediately. Pagination links keep all active
  filters, requests abort when the query changes, retries are manual, and an
  out-of-range page (for example after turfs are hidden) redirects to the last real page.
  Loading, empty ("no turfs listed" vs "no turfs match"), and error states are separate.
- **Filters (`TurfFilters`)** — rendered with `key={appliedQueryString}` so its draft
  state resets when the applied URL changes (reset, back/forward) without effects.
  Management mode adds a visibility dropdown (`all` / `active` / `inactive`).
- **Details page (`TurfDetails`)** — validates the id client-side, fetches only active
  turfs, swaps gallery photos, shows amenities/hours/location/pricing, and renders
  distinct not-found and retryable error states.
- **Management (`TurfManager`)** — shared by owner and admin dashboards, role-aware
  copy and links, URL-driven filters/status/sort/pagination, a success banner after
  create/update (`?notice=created|updated`), and an accessible `ConfirmDialog` before
  deletion. Deleting the last turf on a page steps back a page; session-ending API
  errors clear the local session.
- **Forms (`TurfForm`, `TurfFormPage`)** — a controlled five-section form (basics,
  location, sports/price/hours, amenities/photos, visibility) with inline client
  validation, a focusable error summary, sport checkbox chips, newline-separated
  amenities and photo URLs, and server field-error mapping. The payload never includes
  an owner field. Edit mode loads the turf through `GET /api/turfs/manage/:id` and
  handles forbidden, not-found and retryable errors. On success it returns to the
  management list with a notice.
- **Images (`TurfImage`)** — renders owner-supplied URLs with `object-cover` and remem-
  bers which URL failed (so switching gallery photos retries automatically), falling
  back to a branded pitch placeholder when the image is missing or broken.
- **States (`TurfStates`)** — shared card/row/grid skeletons, details/form/browse
  skeletons, `EmptyState` and `ErrorState` used across every turf page.

### Slots & bookings (Stage 4)

- **Shared domain helpers** — `src/lib/bookings.ts` holds slot and booking types, status
  metadata (`SLOT_STATUS_META`, `BOOKING_STATUS_META`), client limits that mirror the
  server (`MAX_SLOT_PRICE = 1_000_000`, `DEFAULT_SLOT_PAGE_SIZE = 50`,
  `DEFAULT_BOOKING_PAGE_SIZE = 10`), IST date-key helpers (`todayDateKey`,
  `dateKeyOffset`, `upcomingDateKeys`, `isPastDateKey`, `isValidDateKey`,
  `relativeDayLabel`), slot/booking display formatters (12-hour times, durations, INR
  amounts via `formatPrice`, dates/timestamps), URL ↔ filter conversion
  (`parseSlotFilters`, `slotFiltersToHref`, `parseBookingFilters`,
  `bookingFiltersToHref`), `canCancelBooking()`, `isSlotBookable()`,
  `validateSlotTimes()` and all API calls (`getPublicTurfSlots`, `getPublicSlot`,
  `getManageableTurfs`, `getManagedSlots`, `getManagedSlot`, `createSlot`, `updateSlot`,
  `deleteSlot`, `createBooking`, `getMyBookings`, `getMyBooking`, `cancelBooking`,
  `getManagedBookings`, `getManagedBooking`, `approveBooking`, `rejectBooking`,
  `completeBooking`). `isSessionEndingError` is reused from `lib/turfs.ts`.
- **Public slot picker (`TurfSlots`)** — rendered on `/turfs/[id]`. Players pick a date
  with a native date input plus quick choices for the next five days (starting today,
  IST), and the component loads only `available` slots for that day via
  `GET /api/turfs/:id/slots`. Each slot shows its time window, duration and price; slots
  link to `/turfs/[id]/book?slotId=…`. Request-keyed state ignores stale responses,
  refreshes are manual, and loading (skeleton grid), empty ("no open slots for this
  date"), past-date and error states are distinct. The chosen date is reflected in the
  URL `?date=` so it survives refresh/back.
- **Booking confirmation (`BookingConfirm`)** — `/turfs/[id]/book?slotId=…`, guarded by
  `RequireAuth allowedRole="player"`. It validates the turf id and slot id, loads the slot
  from `GET /api/slots/:id` and the turf from `GET /api/turfs/:id`, and shows the
  server-priced summary (turf, address, date, time window, duration, price in INR) with
  a **Confirm booking** action. Non-available or past slots are rejected client-side with
  a clear message and a link back to the turf. `createBooking(slotId)` sends only the slot
  id. On success the player is redirected to
  `/dashboard/player/bookings/<id>?notice=created`; `409` conflicts explain that the slot
  was just taken and offer the slot picker again.
- **My bookings (`MyBookings` + `/dashboard/player/bookings`)** — URL-driven status filter
  (`all` + five statuses), status summary cards from `data.summary`, pagination, and
  booking cards with status badge, turf, date/time window, total and a **View details**
  link. Eligible `pending`/`approved` future bookings offer **Cancel booking** behind a
  `ConfirmDialog`; cancelling calls `PATCH /api/bookings/:id/cancel`, shows a success
  banner and refreshes the list. If the current page empties, it steps back a page.
  Loading, empty ("no bookings yet" vs "no bookings match") and error states are
  separate; session-ending errors clear the local session.
- **Booking details (`BookingDetailsPage`)** — shared by player, owner and admin detail
  routes. Shows a status badge, booking reference, key facts (player, turf, address,
  slot date/time, duration, total in INR, created/updated, cancelled date when present),
  a status timeline and role-appropriate actions:
  - player: **Cancel booking** when `canCancelBooking()` allows it, plus the
    `?notice=created` success banner after confirmation;
  - owner/admin: **Approve**, **Reject**, **Complete** and (for admins, or eligible
    owner-side cases) **Cancel**, each confirmed with `ConfirmDialog`, with inline error
    feedback for `409` races (e.g. "already approved") and a refresh of the booking on
    success;
  - forbidden/not-found/error states link back to the right bookings list.
- **Booking manager (`BookingManager` + owner/admin booking pages)** — shared owner
  "Booking requests" queue and admin "All bookings" overview. Summary cards
  (`total`, `pending`, `approved`, `rejected`, `cancelled`, `completed`), URL-driven
  status filter, optional turf filter (admin: any manageable turf; owner: own turfs),
  pagination, and cards showing player name/email, turf, slot, total and inline quick
  actions (approve/reject on pending, complete on approved, cancel on eligible) with a
  confirmation dialog and success/error feedback. Clicking through opens the booking
  details page. The `turfId` query parameter (for example from a booked slot card in the
  slot manager) pre-filters the list.
- **Slot management (`SlotManager` + `SlotForm` + owner/admin slot pages)** — shared
  owner/admin slot dashboard at `/dashboard/owner/slots` and `/dashboard/admin/slots`.
  - Role-aware copy; admin sees every slot, owner only slots for own turfs.
  - Collapsible **Create slot** panel (`SlotForm`): turf select (loaded through
    `GET /api/turfs/manage`), date, start/end times (defaulting to the selected turf's
    opening hour and one hour later), optional price (blank = use turf's hourly price) and
    status (`available` / `blocked`). Client validation mirrors server rules (valid
    date, `endTime > startTime`, within turf hours, non-negative price) and server field
    errors map back to inputs; `409` overlaps show the conflict message clearly.
  - URL-driven filters (turf, date, status), pagination, and slot cards grouped/displayed
    with date, time window, turf, price and status badge.
  - **Inline edit** (`SlotEditForm`) for non-booked slots, **Block/Unblock** quick
    action, and **Delete** behind a `ConfirmDialog`. Booked or actively-booked slots are
    visibly locked (no edit/delete), with a link to the filtered bookings list for that
    turf; slots with booking history show the server's `409` explanation on delete.
  - Loading (skeletons), empty (no slots yet vs no matches) and error states are
    separate; session-ending errors clear the local session.
- **Shared booking UI** — `BookingStatusBadge` renders status pills using literal
  Tailwind class strings (so the classes are generated), `BookingStates` provides
  booking list/detail/slot/slot-manager skeletons and empty/error blocks, and
  `ConfirmDialog` gained configurable labels, busy state and inline error support for
  cancel/approve/reject/complete/delete confirmations.

### Payments (Stage 5)

- **`src/lib/payments.ts`** — payment types, `PAYMENT_STATUS_META` (label, description
  and badge classes for `pending/paid/failed/refunded`), `formatAmount()` (Intl currency
  formatting), URL filter helpers and the API calls: `createCheckoutSession`,
  `getMyPayments`, `getAllPayments`, `getPayment` and `getBookingPayment`.
  `lib/bookings.ts` gained `Booking.paymentStatus` and `canPayForBooking()` (payable
  while `pending`/`approved` and not yet `paid`).
- **Pay now (`PaymentPanel`)** — rendered inside the payment summary card of
  `BookingDetailsPage`. Players see the latest attempt (`not paid yet`, `checkout
  started`, `last attempt not completed`, or `paid` with amount, `paidAt` and
  `transactionId`), a **Pay now · ₹amount** button that calls
  `POST /api/payments/checkout` and performs a full-page redirect to Stripe's `url`, an
  inline `InlineError` for API failures (including the `503` "payments not configured"
  message) and an explanatory note that only the webhook confirms payments. Owners and
  admins get a read-only status line instead.
- **List shortcut** — `MyBookings` rows show a **Paid** pill or a **Pay now** link for
  eligible bookings, so payment status is visible without opening the details page.
- **Result pages (`PaymentResult`)** — `/payments/success` re-reads `?paymentId=` from
  the API (signed in) and renders paid / still confirming / failed states plus amount,
  transaction id and booking reference; `/payments/cancelled` explains that nothing was
  charged and links back to the booking. Guests, invalid links and API failures all get
  explicit cards instead of a blank page.
- **History (`PaymentHistory`)** — shared by `/dashboard/player/payments`
  (`scope="mine"`) and `/dashboard/admin/payments` (`scope="all"`): status summary
  cards driven by `summary`, URL-driven `status`/`page` filters, pagination, loading
  skeletons, empty/error states, and rows with status badge, amount, turf, slot window,
  created/paid timestamps, transaction id (and player name/email for admins).
- **`PaymentStatusBadge`** — same pill pattern as `BookingStatusBadge`, using the
  literal Tailwind classes from `PAYMENT_STATUS_META`.

### Dashboards & user management (Stage 6)

- **`src/lib/dashboard.ts`** — the three dashboard payload types (each envelope carries
  a literal `role`, so `RoleDashboard` can narrow the union), the loaders
  (`getPlayerDashboard`, `getOwnerDashboard`, `getAdminDashboard`), shared
  `ChartDatum`, `bookingStatusChartData()` (always shows pending/approved/completed,
  adds rejected/cancelled only when > 0) and the dependency-free chart colours.
- **Panels** — `PlayerPanel`, `OwnerPanel` and `AdminPanel` render a `StatGrid` of
  `StatCard`s (value + hint), SVG/CSS charts (`BarChart`, `DonutChart`) with every
  value written as visible text next to its bar/segment, and `RecentLists`
  (`RecentBookingList`, `RecentUserList`, `RecentPaymentList`) with empty states for
  each feed. All numbers come straight from the API — the client never totals anything.
- **`RoleDashboard`** — chooses the loader by role, shows a Stage 6 skeleton while
  loading, an error card with retry otherwise, and otherwise the matching panel plus a
  combined **What you can do now** section (the server's `upcoming` checklist and
  role-specific quick-action buttons) and an account/session-aside.
- **`src/lib/users.ts`** — `UserFiltersState`, URL helpers (`parseUserFilters`,
  `userFiltersToHref`, `isDefaultUserFilters`) and the API calls `getUsers`, `getUser`,
  `updateUserRole` and `updateUserStatus`.
- **`UserManager`** (`/dashboard/admin/users`, wrapped in `<Suspense>` + `RequireAuth`)
  — summary chips that write `role`/`status` to the URL, a search box (submitted as a
  form) plus role/status selects keyed by the query string so drafts reset when filters
  change from outside, server-side pagination, and a responsive `<table>` where role and
  status columns collapse into badges on narrow screens. Each row has a role dropdown
  (disabled and labelled **You** on the signed-in admin's row), Block/Unblock and a
  **Details** dialog (loads on open, Escape/backdrop close, focus management, booking
  and turf counters, and a note that secrets are never sent). Role changes and
  block/unblock open a `ConfirmDialog` (the role dialog embeds a role select), disable
  every row while busy, surface API errors inline, and on `409`/`404` refresh the list
  so it reflects the real state again.

### API client & CSRF

`src/lib/api.ts` is a small `fetch` wrapper:

- `credentials: "include"` and `cache: "no-store"` on every request;
- `Content-Type: application/json` for bodies;
- attaches `X-CSRF-Token` from the latest token in memory, falling back to the
  `turfbook_csrf` cookie and finally `GET /api/auth/csrf`;
- on login/register/Google success it stores the rotated token via `setCsrfToken()`;
- if a non-GET request fails with `403` and a CSRF message, it refreshes the token and
  retries once;
- throws a typed `ApiError` (`status`, `message`, `errors`) used by forms to show inline
  field messages and a form-level alert.

### Google button

`GoogleSignInButton` loads `https://accounts.google.com/gsi/client` once, initializes
Google Identity Services with `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, renders Google's official
button and re-renders it when its container width changes. The returned `credential` is
passed to `AuthProvider.loginWithGoogle()` → `POST /api/auth/google`. Without a client
id (or if the script cannot load) the component shows a disabled fallback button with an
explanatory hint, so email/password login always works.

### Landing page

The Stage 1 landing page is preserved and updated for Stage 5:

1. **Sticky, auth-aware navbar** — logo, **Browse turfs** link (`/turfs`), section links,
   and **Log in** / **Get started** for guests or **Dashboard** when signed in (also in
   the mobile menu).
2. **Hero** — headline, Stage 5 copy (pick an open slot, pay securely, owner confirms),
   highlights ("Verified turf listings", "Live slot availability", "Payments by Stripe
   Checkout"), **Browse turfs** and **For owners** CTAs, and SVG pitch preview.
3. **Sports marquee** — scrolling green ticker (disabled for reduced motion).
4. **How it works**, **Features**, **Roles**, **For turf owners** — updated for live slot
   availability, booking requests, owner approvals and Stripe Checkout; **Features** now
   includes "Payments with Stripe Checkout" and "Payment history for players and admins".
5. **FAQ** — native `<details>` accordion with Stage 5 answers (how bookings work, how
   payments work, slot rules, what owners and admins can do, stage roadmap).
6. **Get started** — build roadmap: Stage 1 Foundation **live**, Stage 2 Accounts &
   Access **live**, Stage 3 Turfs & Directory **live**, Stage 4 Slots & Bookings **live**,
   Stage 5 Stripe Payments **live**, plus CTAs to create an account and browse turfs.
7. **Footer** — brand copy, links to `/turfs`, `/dashboard/owner`, `/register`, owner
   links, and stage status "Stage 5 · Stripe payments live".

Design tokens and fonts are unchanged from Stage 1 (navy/pitch green palette defined in
`client/src/app/globals.css` under `@theme`; Barlow Condensed display, Geist body, Geist
Mono labels). `src/lib/ui.ts` centralizes the shared button class strings used across the
turf, slot, booking and payment pages. Dashboard content (`DashboardShell`, `RoleDashboard`)
is updated for Stage 5 role actions, navigation and payment history.

---

## How the server is organised

```text
Request
  → app.ts (CORS, JSON/cookie parsers, /api CSRF middleware)
  → routes/index.ts
      ├── /api/health    → health module
      ├── /api/auth      → auth module (rate limit → Zod validation → controller → service → MongoDB)
      ├── /api/dashboard → verifyToken → checkBlocked → authorizeRoles(...) → controller
      │                    → service computes stats + recent lists from MongoDB aggregations
      ├── /api/users     → /manage, /manage/:id, /manage/:id/role, /manage/:id/status:
      │                    verifyToken → checkBlocked → authorizeRoles("admin") → Zod → controller → service
      ├── /api/turfs     → public GETs (active only) + GET /:id/slots (public availability)
      │                  → management routes: verifyToken → checkBlocked → authorizeRoles("owner", "admin")
      │                    → Zod validation (body / params / query) → controller → service → MongoDB
      ├── /api/slots     → public GET /:id
      │                  → /manage, /manage/:id, POST /, PATCH /:id, DELETE /:id:
      │                    verifyToken → checkBlocked → authorizeRoles("owner", "admin") → Zod → controller → service
      ├── /api/bookings  → POST / (player only), GET /, GET /:id, PATCH /:id/cancel (signed-in)
                         → /manage, /manage/:id, PATCH /:id/approve|reject|complete:
                           verifyToken → checkBlocked → authorizeRoles("owner", "admin") → Zod → controller → service
      └── /api/payments  → POST /checkout (player only), GET /, GET /:id, GET /booking/:bookingId (signed-in)
                         → /manage (admin only): verifyToken → checkBlocked → authorizeRoles(...) → Zod → controller → service
                         → POST /webhook: mounted in app.ts BEFORE express.json()/CSRF — raw Buffer →
                           stripe.webhooks.constructEvent → controller → service (no cookies, no CSRF)
  → success: { success: true, message, data }
  → unknown route: notFoundHandler (404)
  → thrown error: errorHandler (AppError | Zod | Mongoose | duplicate key | 500)
```

- **`config/`** — environment validation (`env.ts`), database lifecycle (`database.ts`),
  Google token verification (`google.ts`) and the lazy Stripe client (`stripe.ts`, with
  `setStripeForTests()` so tests can stub network calls).
- **`constants/`** — shared enums (`USER_ROLES`, `USER_STATUSES`, `SPORTS`,
  `TURF_SORT_OPTIONS`, `TURF_STATUS_FILTERS`, `SLOT_STATUSES`, `BOOKING_STATUSES`,
  `ACTIVE_BOOKING_STATUSES`, `PAYABLE_BOOKING_STATUSES`, `BOOKING_CURRENCY`,
  `PAYMENT_STATUSES`, …) used by models
  and validators.
- **`models/`** — Mongoose schemas. `User` hides secrets by default; `Turf`, `Slot`,
  `Booking` and `Payment` are exposed through their modules.
- **`middleware/`** — `csrfProtection` (global on `/api`), `authRateLimiter`,
  `verifyToken` (JWT → fresh DB user), `checkBlocked`, `authorizeRoles`,
  `validateRequest` (body, params and query; parsed query is stored on
  `res.locals.query` because Express 5 `req.query` is read-only) and the central
  `errorHandler`.
- **`modules/<feature>/`** — each feature owns its routes, controller, service and
  validation. The app has `auth`, `turfs`, `slots`, `bookings`, `payments`, `dashboard`
  and `users` modules
  alongside `health`. `turf.routes.ts`, `slot.routes.ts` and `booking.routes.ts` register
  static `/manage` routes before `/:id` so `manage` is never treated as a resource id,
  and the public turf-slot route is registered last in `turf.routes.ts`.
- **`payment.routes.ts`** exports two routers: `paymentRouter` (session-guarded routes,
  static paths registered before `/:id`) and `stripeWebhookRouter`, which `app.ts` mounts
  at `/api/payments/webhook` before the JSON parser and CSRF middleware.
- **`slot.service.ts`** — validates turf ownership, past dates (IST), opening-hours
  bounds, ordering and overlaps (`startTime < newEnd && endTime > newStart`); maps the
  unique-index duplicate-key error to a friendly `409`; locks booked slots from edits and
  blocks deletion when booking history exists.
- **`booking.service.ts`** — loads the slot/turf, enforces active turf, future date and
  `available` status, reserves the slot atomically (matching every expected slot field),
  creates the booking inside `runInTransaction`, computes `totalAmount`/`INR` on the
  server, exposes scoped list queries with `$group` summary counts, and performs every
  transition with a conditional `findOneAndUpdate` on the expected current status.
- **`payment.service.ts`** — checks Stripe readiness (`503` when unconfigured), loads the
  player's payable booking, prices it server-side, re-uses an open Checkout session (or
  blocks with `409` when Stripe already completed one), keeps one `Payment` per booking as
  attempts, serves the scoped list/detail queries with `$group` summaries, and processes
  verified webhook events (`completed` → verify amount/currency/booking, atomic
  `pending/failed → paid`, then flip `Booking.paymentStatus`; `expired` → `failed`).
  It also exports `getRecentPayments(limit)`, reused by the admin dashboard.
- **`dashboard.service.ts`** (Stage 6) — builds each role's payload from MongoDB
  aggregations: booking status counts (`$group`), paid-payment totals
  (`status: "paid"` only), owner earnings scoped by turf → booking ids, admin totals
  across users/turfs/bookings/payments, and the five-row `recent` lists (bookings for
  every role, plus users and payments for admins). Money fields never count
  pending/failed/refunded payments.
- **`user.service.ts`** (Stage 6) — admin list with regex-escaped search over
  name/email, role/status filters, `skip`/`limit` pagination and a `$group` summary that
  honours only the search; safe detail with `bookingCount`/`turfCount`;
  `changeUserRole`/`changeUserStatus` with the self-protection and no-op `409` rules,
  immediate effect (session checks re-read the DB) and an audit line via
  `logAdminAction()`.
- **`utils/`** — `AppError`, `bookingTime` (`parseDateOnly`, `formatDateOnly`,
  `todayDateOnly`, `isPastDateOnly` — IST calendar rules), cookie helpers, JWT helpers,
  bcrypt helpers, duration parsing, `toPublicUser`, `toPublicTurf`, `toPublicSlot`,
  `toPublicBooking`, `toPublicPayment`, and `transaction.ts` (`runInTransaction`, which detects replica-set/
  sharded support via `hello` and falls back to no session on standalone MongoDB).
- **`scripts/seed.ts`** — CLI seed script; run via `npm run seed`. It upserts the demo
  users and demo turfs with `findOne` + `save`/`create` so full document validation runs
  (the `closeTime > openTime` rule needs the document), then inserts upcoming demo slots
  for the active demo turfs using `updateOne` with `$setOnInsert` keyed by
  `{ turf, date, startTime }` so existing/booked slots are never overwritten.
- **`app.ts`** — builds the Express app (exported for tests without listening).
- **`server.ts`** — runtime entry point: connect DB, listen, handle `SIGINT`/`SIGTERM`.

Import note: the server uses native ES modules with `"module": "NodeNext"`, so relative
imports end in `.js` (for example `./config/env.js`) even though the source files are
`.ts`. That is what lets the compiled `dist/` output run directly with plain Node.

---

## Verification performed

### Automated checks (final run)

| Check                                                            | Result                                                        |
| ---------------------------------------------------------------- | ------------------------------------------------------------- |
| `server`: `npm run lint`, `npm run typecheck`                    | Pass (including the Stage 6 dashboard and users modules)      |
| `server`: `npm test` (builds first)                              | **142 / 142 tests pass** (in-memory MongoDB, sequential; 16 payment/webhook, 10 dashboard and 16 admin user-management tests) |
| `client`: `npm run lint`, `npm run typecheck`, `npm run build`    | Pass with no warnings; production build generates 34 page/route entries, including `/turfs/[id]/book`, player bookings, owner/admin slot and booking routes, the `/payments/success`, `/payments/cancelled`, `/dashboard/player/payments` and `/dashboard/admin/payments` routes, and the new `/dashboard/admin/users` route (dynamic routes partially prerendered) |
| Seed script against the local development database (Stage 3 run) | First run created 3 users + 4 turfs; second run updated the same 4 turfs (no duplicates) |
| Public API after seeding (`GET /api/turfs`, Stage 3 run)         | Returned 3 active turfs, excluded the hidden one, owner shape `{ id, name }` |
| Page smoke checks against local dev servers (Stage 3 run)        | `/`, `/turfs`, `/turfs/<id>`, `/turfs/not-a-valid-id`, `/dashboard/owner/turfs`, `/dashboard/owner/turfs/new`, `/dashboard/admin/turfs` all returned `200` with expected titles and no error markup |

For the final Stage 6 run, local MongoDB was not running, so the seed script was verified
with typecheck/lint rather than executed against a local database. All payment logic
(creation, amount calculation, webhook verification, idempotency and permissions), all
dashboard calculations and the admin user-management rules are covered end-to-end by the
in-memory MongoDB test suite below (the payment tests use a fake Stripe client with real
signature generation). Stage 6 UI was verified through lint, typecheck and the
production build; a full Stage 6 browser walkthrough was not automated in this
environment.

Backend test coverage by file:

- **`auth.test.ts`** — health + credentialed CORS + `X-CSRF-Token` preflight; CSRF token
  issue/reuse and rejection cases; malformed JSON and 404 shape; registration validation,
  hashing, cookie flags, safe user shape, rotation, rejected extra fields (`role`,
  `status`, unknown keys) and duplicate email `409`; login success/rotation, identical
  generic `401` for wrong password and unknown email, strict body; `/me` with missing,
  wrong-name, tampered, wrong-secret, expired, deleted-user, bad-subject and no-subject
  tokens; logout CSRF requirement + cookie clearing; Google `503` when unconfigured and
  body validation.
- **`auth.google.test.ts`** — new Google user becomes an active player (custom `role`
  claim ignored), returning user is not duplicated, email-prefix name fallback, linking
  an existing password account with a verified email (password login still works),
  verification failures, missing payload, unverified/missing `email_verified`, blocked
  Google and blocked linked accounts, strict body validation with no verification call.
- **`auth.guards.test.ts`** — blocked login (`403` after correct password, generic `401`
  for wrong password); each of the three roles can access only its own dashboard and
  API while the other two return `403`; guests get `401`; garbage/expired tokens; blocked
  users rejected with an existing valid token; blocking after login takes effect
  immediately; role changes in the database take effect without a new token; deleted
  accounts invalidate sessions; freshly registered players can only open the player
  dashboard.
- **`auth.rateLimit.test.ts`** — shared limit across `login`, `register` and `google`:
  requests 1–3 succeed/fail normally, the fourth returns `429` with the standard message,
  all three endpoints are blocked afterwards, read-only `/csrf`, `/me` and `/health`
  remain available.
- **`models.test.ts`** — for all five models: defaults, normalisation, timestamps,
  references and populate, validation errors per field (required, enums, ranges, time
  format, `endTime > startTime`, currency, etc.), unique/sparse/compound indexes, the
  slot uniqueness rule (same turf/date/start rejected, variants allowed), booking statuses
  (`pending`/`approved`/`rejected`/`cancelled`/`completed`, default `pending`, default
  currency `INR`), payment `providerPaymentId` sparse uniqueness, and that
  `User.passwordHash`/`googleId` are not selected or serialised by default.
- **`turfs.test.ts`** (16 tests) — public list/detail only show active turfs with safe
  shapes (no owner email/`__v`); invalid ids rejected with `400` on every id-based
  endpoint; guests and players blocked from management endpoints while guests can browse;
  CSRF required for turf mutations; blocked owner loses access immediately; owners create
  turfs with ownership from the session and defaults applied; client-supplied `ownerId`/
  `owner`/unknown keys rejected; full Zod validation of every field; owners can read,
  update and delete their own turfs including hidden ones; update rules (`closeTime >
  openTime`, non-empty body, strict keys); owners cannot read/update/delete another
  owner's turfs; admins can view, create, update and delete every turf; deleting an owner
  invalidates their management session.
- **`turfs.query.test.ts`** (15 tests) — search matches name, description, city and
  amenities case-insensitively; search text is escaped and never treated as a regex;
  city filter is case-insensitive and exact; sport filter alone and combined; inclusive
  price filters; combined search/location/sport/price; invalid query parameters return
  `400`; duplicate scalar parameters rejected; empty values fall back to defaults;
  sorting verified for all six orders; pagination slices and metadata (`total`,
  `totalPages`, `hasNextPage`, `hasPrevPage`); management list scoping (owners see only
  their own, admins see all); management status filter; management combined query;
  management rejects invalid and unknown params.
- **`slots.test.ts`** (7 tests) — owner creates, lists, updates and deletes a slot for an
  own turf (price defaults to the turf's hourly rate, safe shape, pagination metadata);
  management list status filters and pagination; overlapping slots rejected (`409`) while
  adjacent slots and other turfs/days are allowed; validation rejects bad dates, past
  dates, malformed times, `endTime <= startTime`, slots outside the turf's opening hours
  and unknown fields; slot permissions for guests, players, other owners and admins
  (including CSRF and blocked accounts); public listing exposes only `available` slots of
  active turfs for a date, returns `[]` for past dates and hides inactive turfs; booked
  slots and slots with an active booking are locked from edits, and slots with booking
  history (or booked status) cannot be deleted.
- **`bookings.test.ts`** (7 tests) — a player books an available slot with the
  server-calculated price, `INR` currency and `pending` status (strict `{ slotId }` body
  rejects price/status/user/owner keys); booking rejects unknown/blocked/booked slots,
  inactive turfs, past dates and bad input; double booking the same slot is prevented
  (`409`, slot remains booked and only one booking exists); players see only their own
  bookings with status filters, pagination and summary, and cannot read another player's
  booking; players cancel eligible pending/approved bookings (slot released,
  `cancelledAt` set), cannot cancel others' bookings, terminal or past bookings (`409`),
  and other roles cannot cancel; owners view and manage bookings only for their own turfs
  (approve, reject, complete transitions; `403` for another owner's bookings/turf,
  `409` for invalid transitions or wrong-role access); admins can view and manage every
  booking, including cancelling any eligible booking.
- **`bookings.concurrency.test.ts`** (3 tests) — parallel booking requests from different
  players for one slot yield exactly one success and no double booking; concurrent
  requests from the same player cannot double book; concurrent approve and reject on the
  same pending booking let exactly one win while the slot and booking stay consistent.
- **`payments.test.ts`** (16 tests) — Stripe unconfigured returns `503` on every payment
  endpoint; a player creates a checkout session for their own eligible booking with a
  server-calculated amount (client-supplied amounts are ignored), a `pending` payment and
  safe public shapes; guests, players paying someone else's booking, unknown bookings,
  inactive turfs and non-payable bookings are rejected; creating a second checkout for an
  already-paid booking returns `409` while an open session is reused; a completed session
  webhook flips `pending → paid`, marks the booking `paid` and is idempotent for duplicate
  deliveries; amount, currency and booking mismatches are rejected with `400` and change no
  state; `checkout.session.expired` marks the attempt `failed` and releases the booking for
  retry; tampered/invalid webhook signatures are rejected before any state change; players
  see only their own payment history and payment details while admins see all; refunds,
  `unknown` statuses and management routes are role-restricted.
- **`dashboards.test.ts`** (10 tests) — each role reaches only its own
  `GET /api/dashboard/:role` (wrong role `403`, guest `401`, blocked account `403`); the
  response keeps the Stage 5 envelope (`role`/`title`/`message`/`upcoming`/`user`) plus
  `stats` and `recent`; player totals count only that player's bookings and
  `totalAmountPaid` only sums `paid` payments; owner stats are scoped to the owner's
  turfs (including `totalEarnings` from paid payments for those bookings only); admin
  stats aggregate every user/turf/booking/payment with revenue from `paid` payments
  only (pending/failed/refunded excluded); recent lists are capped at 5 rows, newest
  first, scoped correctly per role and never expose secrets (admin `recent.users` is
  the safe user shape).
- **`admin.users.test.ts`** (16 tests) — guests `401` and players/owners `403` on all
  four endpoints; the admin list supports server-side search (name/email,
  regex-escaped), role and status filters, pagination and a search-only summary;
  responses use the safe user shape (no `passwordHash`/`googleId`); the detail endpoint
  adds `bookingCount`/`turfCount` and returns `404` for unknown ids; role changes and
  block/unblock work and take effect immediately on existing sessions; changing your own
  role or blocking yourself returns `409`; no-op changes return `409`; invalid ids,
  bad enum values and unknown body keys return `400`; mutations require CSRF; and
  public registration (email/password and Google) can never create an `owner` or
  `admin` account even when `role`/`status` are injected.

### Browser walkthrough (Stage 2)

A temporary Puppeteer harness (not committed) drove real Chrome against a production
build of the client and the built API backed by an in-memory MongoDB seeded with the
demo accounts. **25 browser checks passed**:

- guest landing page, auth-aware navbar, no console/page errors or horizontal overflow;
- guest `/dashboard/owner` → `/login?next=/dashboard/owner`, then owner login returns to
  `/dashboard/owner`;
- disabled Google button fallback with configuration hint when no client id is set;
- wrong-password error message; registration client-side validation (empty fields, weak
  password) and successful sign-up → `/dashboard/player`;
- auth cookie is `HttpOnly`; `document.cookie` exposes only `turfbook_csrf`;
- owner/player/admin API access matrices on the real server (`200` own, `403` others,
  no `passwordHash` in responses);
- wrong-role dashboard visits redirect to the visitor's own dashboard; `/dashboard`
  forwards to the role dashboard; `/register` while signed in forwards away;
- role-safe `next` handling (`/dashboard/admin` for a player → `/dashboard/player`) and
  open-redirect rejection (`next=//evil.example`);
- logout clears cookies, `/api/auth/me` returns `401`, and mobile logout works;
- responsive checks at 390px and 320px: no horizontal overflow on landing, login,
  register, and player dashboard; mobile menu shows the right guest/signed-in actions and
  hides desktop-only header buttons.

Stage 3 UI was verified through lint, typecheck, the production build, the API test
suite and server-rendered page smoke checks listed above. Stage 4 UI was verified through
lint, typecheck, the production build (all route entries including the new slot and
booking pages) and the full backend test suite (slot, booking, authorization and
concurrency coverage). Stage 5 UI was verified through lint, typecheck, the production
build (route entries including the payment result and history pages) and the full
backend test suite (checkout, webhook, idempotency, amount-mismatch and authorization
coverage). Stage 6 UI was verified through lint, typecheck, the production build (all 34
route entries including `/dashboard/admin/users`) and the full backend test suite (142
tests, including dashboard calculations and admin user management). A full Stage 3 to
Stage 6 browser walkthrough was not automated in this environment.

Not covered by automation: a real Google account consent flow (needs live Google
credentials and a human) and a real Stripe Checkout redirect (needs live Stripe test
credentials and a human). The server-side Google flow is covered by mocked
`verifyIdToken` tests, and the unconfigured fallback is covered in the browser. The
payment flow is covered by the webhook test suite, which uses a fake Stripe client with
real signature generation.

---

## Troubleshooting

- **Server exits with "Invalid environment variables"** — `JWT_SECRET` must be at least
  32 characters and `JWT_EXPIRES_IN` must look like `7d`, `12h`, `30m` or `3600s`. Copy
  `server/.env.example` to `server/.env` and fill in the values.
- **`503` from `/api/health` with `"database": "disconnected"`** — MongoDB is not
  reachable. Start your local MongoDB service or check `MONGODB_URI` in `server/.env`.
  Restart the server after fixing the URI.
- **The directory says "No turfs listed yet"** — no active turfs exist yet. Run
  `npm run seed` in `server/` to load the demo turfs, or log in as an owner/admin and add
  one from the dashboard. Inactive (hidden) turfs never appear publicly.
- **A turf page shows "Turf not found"** — the id is invalid, the turf was deleted, or
  it is currently inactive. Owners/admins can still open it from `/dashboard/owner/turfs`
  or `/dashboard/admin/turfs` and switch visibility on in Edit.
- **`403` "You do not have permission to manage this turf."** — you are logged in as an
  owner trying to open, edit or delete another owner's turf. Use the owner account that
  owns it (for the demo turfs, `owner@turfbook.dev`) or an admin account. The same rule
  applies to `403` messages about managing slots or bookings for another owner's turf.
- **`409` "This slot overlaps an existing slot (…)"** — the new or edited slot's time
  range intersects another slot on the same turf and date. Pick a free window; adjacent
  windows (for example `07:00–08:00` and `08:00–09:00`) are allowed. A `409` about a start
  time already existing comes from the unique `{ turf, date, startTime }` index.
- **`409` "This slot is booked and can't be changed. Manage the booking instead."** —
  booked slots (or slots with a pending/approved booking) are locked so a reservation
  never moves. Use the linked booking in `/dashboard/owner/bookings` or
  `/dashboard/admin/bookings` to reject/cancel it first.
- **`409` "This slot has booking history and can't be deleted. Block it instead."** —
  slots referenced by any booking (even cancelled/completed) are kept for history. Set
  the slot's status to `blocked` instead of deleting it.
- **`409` "This slot is no longer available. Please pick another slot."** — the slot was
  booked, blocked or changed before the request completed (including losing a concurrent
  race). Go back to the turf page and pick another open slot; the list refreshes
  availability.
- **`409` "Only pending bookings can be approved." / "…rejected." / "Only approved
  bookings can be marked as completed."** — the booking already moved to another status
  (for example another owner/admin acted on it, or the player cancelled). Refresh the
  page to see its current status.
- **`409` "Past bookings cannot be cancelled."** — cancellation is only allowed before
  the slot's calendar day (IST). Contact the turf owner for help; the slot has already
  passed.
- **No slots appear on a turf page** — that date has no `available` slots (or the turf's
  slots are booked/blocked). Run `npm run seed` in `server/` with MongoDB running to add
  demo slots for tomorrow and the day after (IST), or log in as the owner/admin and create
  slots under **Slots**. Slot dates and "past" checks use IST (`UTC+05:30`), so a date
  that is still "today" in your timezone may already be past or future in IST.
- **`400` "Slots must be within the turf's opening hours (…)."** — the slot's
  `startTime`/`endTime` must fit entirely inside the turf's `openTime`–`closeTime`. Edit
  the turf's hours or choose a time inside them. Past-date slot creation returns `400`
  with the field `date`.
- **`403` "Only player accounts can book slots."** — owners and admins cannot create
  bookings; log in with a player account (for example `player@turfbook.dev`). Owners and
  admins manage bookings through their booking-requests pages instead.
- **Owner/admin pages show a booking as 403/404** — owners can only open bookings for
  their own turfs; admins can open every booking. Use `/dashboard/owner/bookings` or
  `/dashboard/admin/bookings` rather than a player booking URL.
- **Google button is disabled or says "not configured"** — set the same client id in
  `server/.env` (`GOOGLE_CLIENT_ID`) and `client/.env.local`
  (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`), then restart the API and restart/rebuild the client
  (`NEXT_PUBLIC_*` is inlined at build time). Also make sure `http://localhost:3000` is
  listed under **Authorized JavaScript origins** for that OAuth client.
- **`503` from `POST /api/auth/google`** — the server was started without
  `GOOGLE_CLIENT_ID`. Add it and restart.
- **`503` "Online payments are not configured on the server."** — `STRIPE_SECRET_KEY`
  is empty in `server/.env`. Add a Stripe **test** key (`sk_test_…` / `rk_test_…`) and
  restart the API. Live keys are rejected on startup, and the key is never sent to the
  browser.
- **`503` "Stripe webhooks are not configured on the server."** — `STRIPE_WEBHOOK_SECRET`
  is empty. Start the Stripe CLI listener to get one:
  `stripe listen --forward-to localhost:5001/api/payments/webhook`, then copy the printed
  `whsec_…` into `server/.env` and restart.
- **Webhook returns `400` "Webhook signature verification failed"** — the signing secret
  does not match the sender. Use the `whsec_…` from the currently running
  `stripe listen` session (it changes each start) or from the endpoint configured in the
  Stripe dashboard, and restart the API after changing it.
- **No "Pay now" button on a booking** — payments are only offered for the player's own
  `pending`/`approved` bookings on an active turf that are not already paid (and only once
  Stripe is configured). Cancelled, rejected, completed and already-paid bookings never
  show it.
- **`403` "Invalid or missing CSRF token"** — non-GET requests need both the
  `turfbook_csrf` cookie and a matching `X-CSRF-Token` header. The bundled client handles
  this automatically; for curl, fetch `/api/auth/csrf` with a cookie jar and send the
  returned token in the header. If you logged in recently, use the **new** `csrfToken`
  from the login response (the token rotates).
- **`429` "Too many authentication attempts"** — you hit `AUTH_RATE_LIMIT_MAX` (default
  10 per 15 minutes per IP) across register/login/google. Wait for the window to reset or
  raise the limits in `server/.env` for local testing.
- **`401` after changing a role or blocking a user** — this is expected: role and status
  are read from the database on every request. Blocked accounts get `403`, deleted
  accounts get `401`.
- **Build error "URL data `usePathname()` / `useSearchParams()` in a Client Component
  outside of `<Suspense>`"** — with Next.js 16 `cacheComponents`, any client component
  reading those hooks must sit inside a `<Suspense>` boundary with a fallback. Keep the
  existing wrappers around `Navbar`, `TurfBrowse`, `TurfManager`, `TurfSlots`,
  `SlotManager`, `MyBookings`, `BookingManager`, `BookingConfirm`, `PaymentResult`,
  `UserManager` and every dashboard page.
- **Browser CORS error** — `CLIENT_URL` must exactly match the origin shown in the
  browser (scheme + host + port), e.g. `http://localhost:3000`; credentials are only
  allowed for that origin.
- **`npm test` fails downloading MongoDB** — `mongodb-memory-server` needs network access
  the first time to fetch its MongoDB binary. Re-run once the download completes, or
  pre-populate its cache.
- **`EADDRINUSE` on port 5001 or 3000** — another process is using it. Change `PORT` in
  `server/.env`, or start the client on another port with
  `npm run dev -- -p 3100` (and set `CLIENT_URL` accordingly; restart/rebuild the client
  if you rely on `NEXT_PUBLIC_API_URL`).
- **Accidentally committed a real `.env`?** — rotate the database credentials and
  `JWT_SECRET` immediately; `.env` files are gitignored in this repository.

---

## What's next

- **Stage 7 — Payouts & owner earnings** — Stripe Connect or manual payout records for
  owners, refund handling when a paid booking is cancelled, and richer admin payment
  oversight. Stage 6 delivered role dashboards with live statistics and admin user
  management; Stage 5 covers checkout, verification and payment history in test mode.
- **Later phases** — profile/account settings, password reset/email verification,
  recurring or bulk slot generation and image uploads.

Built for the Web Instructor Trainee assessment. Stages 1–6 complete; payments run
against Stripe in **test mode** only, so no real money moves.
