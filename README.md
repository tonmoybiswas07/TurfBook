# TurfBook

**Find your turf. Book your game.**

TurfBook is a sports turf booking platform for **players**, **turf owners** and **admins**.
The repository currently contains **Stage 1 — Foundation**, **Stage 2 — Database Models &
Authentication** and **Stage 3 — Turf Management & Full CRUD**:

- a modular Express 5 + MongoDB API with health checks, five Mongoose models, full
  email/password + Google authentication, and complete turf CRUD with server-side search,
  filters, sorting and pagination;
- a responsive Next.js 16 landing page, login/registration, role-protected dashboards, a
  public turf directory with detailed venue pages, and owner/admin turf management with
  create, edit and delete flows.

> Slot availability, bookings and payments are intentionally **not** part of Stage 3.
> The models for them exist, but those features arrive in Stage 4. See [Scope](#scope).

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
| Planned (Stage 4)  | Stripe Sandbox, slot booking, payments & owner payouts                      |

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

### Not included (by design)

- No slot management UI, booking creation/cancellation or payment processing yet — those
  features arrive in Stage 4 using the existing `Slot`, `Booking` and `Payment` models.
- No Stripe or payment processing.
- No password reset, email verification, refresh tokens or account settings pages.
- No admin user-management screens yet; Stage 3 admins manage turfs only.
- No image upload/storage service; owners paste optional http(s) image URLs and broken
  or missing images fall back to a branded placeholder.
- No mock listings in the UI. Only `npm run seed` creates demo accounts and demo turfs.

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
│   │   │   │   └── turfs/
│   │   │   │       ├── page.tsx         # /turfs directory (Suspense boundary)
│   │   │   │       └── [id]/page.tsx    # /turfs/[id] details (params resolved in Suspense)
│   │   │   ├── dashboard/
│   │   │   │   ├── layout.tsx           # Session-protected shell (header + logout)
│   │   │   │   ├── page.tsx             # Redirects to the user's role dashboard
│   │   │   │   ├── player/page.tsx      # Player dashboard overview
│   │   │   │   ├── owner/
│   │   │   │   │   ├── page.tsx         # Owner dashboard overview
│   │   │   │   │   └── turfs/
│   │   │   │   │       ├── page.tsx     # Manage own turfs
│   │   │   │   │       ├── new/page.tsx # Create a turf
│   │   │   │   │       └── [id]/edit/page.tsx
│   │   │   │   └── admin/
│   │   │   │       ├── page.tsx         # Admin dashboard overview
│   │   │   │       └── turfs/
│   │   │   │           ├── page.tsx     # Manage every turf
│   │   │   │           ├── new/page.tsx
│   │   │   │           └── [id]/edit/page.tsx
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
│   │   │   │   ├── RequireAuth.tsx      # Client-side session/role guard
│   │   │   │   └── formErrors.ts        # Maps API errors to field/form messages
│   │   │   ├── dashboard/
│   │   │   │   ├── DashboardShell.tsx   # Protected header, section nav, user badge, logout
│   │   │   │   └── RoleDashboard.tsx    # API-hydrated role overview + stage CTAs
│   │   │   ├── landing/                 # Hero, how it works, features, roles, FAQ, roadmap
│   │   │   ├── layout/
│   │   │   │   ├── Footer.tsx
│   │   │   │   └── Navbar.tsx           # Auth-aware sticky navbar + mobile menu + fallback
│   │   │   ├── turfs/
│   │   │   │   ├── ManagedTurfCard.tsx  # Owner/admin listing row with actions
│   │   │   │   ├── Pagination.tsx       # Page links + result summary
│   │   │   │   ├── TurfBrowse.tsx       # Public directory (URL-driven state)
│   │   │   │   ├── TurfCard.tsx         # Public directory card
│   │   │   │   ├── TurfDetails.tsx      # Public details page (gallery, info, 404)
│   │   │   │   ├── TurfFilters.tsx      # Search / city / sport / price / sort / status
│   │   │   │   ├── TurfForm.tsx         # Five-section create/edit form
│   │   │   │   ├── TurfFormPage.tsx     # Create directly; edit loader with 403/404 states
│   │   │   │   ├── TurfImage.tsx        # Photo with branded fallback when missing/broken
│   │   │   │   ├── TurfManager.tsx      # Owner/admin management list + delete dialog
│   │   │   │   └── TurfStates.tsx       # Skeletons, empty states and error states
│   │   │   └── ui/
│   │   │       ├── ConfirmDialog.tsx    # Accessible confirm dialog for deletions
│   │   │       ├── Fields.tsx           # SelectField and TextareaField primitives
│   │   │       ├── Icons.tsx            # Inline SVG icon set
│   │   │       ├── Logo.tsx             # TurfBook brand mark
│   │   │       └── PageLoader.tsx       # Centered spinner / session-check state
│   │   ├── lib/
│   │   │   ├── api.ts                   # fetch wrapper, CSRF header, typed ApiError
│   │   │   ├── auth.ts                  # Role labels, safe redirect helpers
│   │   │   ├── turfForm.ts              # Form values, validation, payload, error mapping
│   │   │   ├── turfs.ts                 # Turf types, limits, formatters, URL + API helpers
│   │   │   └── ui.ts                    # Shared button class constants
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
│   │   │   ├── auth.test.ts             # CSRF, registration, login, me, logout, Google 503
│   │   │   ├── auth.google.test.ts      # Google flow with mocked token verification
│   │   │   ├── auth.guards.test.ts      # Role/status guards, blocked users, role changes
│   │   │   ├── auth.rateLimit.test.ts   # Shared 429 rate limit on credential endpoints
│   │   │   ├── models.test.ts           # Schema validation, defaults, indexes, secrets
│   │   │   ├── turfs.test.ts            # Turf CRUD, ownership, role/CSRF/id validation
│   │   │   └── turfs.query.test.ts      # Search, filters, sort, pagination, scope
│   │   ├── config/
│   │   │   ├── database.ts              # Mongoose connect/disconnect + status helper
│   │   │   ├── env.ts                   # dotenv + Zod validation of environment
│   │   │   └── google.ts                # Server-side Google ID token verification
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
│   │   │   │   ├── dashboard.controller.ts # Role overview payloads
│   │   │   │   └── dashboard.routes.ts     # GET /api/dashboard/{player|owner|admin}
│   │   │   ├── turfs/
│   │   │   │   ├── turf.controller.ts   # HTTP handlers for public + management routes
│   │   │   │   ├── turf.routes.ts       # Route order, auth chain, validation wiring
│   │   │   │   ├── turf.service.ts      # Ownership checks, filters, sort, pagination, CRUD
│   │   │   │   └── turf.validation.ts   # Zod body, params and query schemas + limits
│   │   │   └── health/
│   │   │       ├── health.controller.ts
│   │   │       ├── health.routes.ts
│   │   │       └── health.service.ts
│   │   ├── routes/
│   │   │   └── index.ts                 # Mounts health, auth, dashboard and turfs under /api
│   │   ├── scripts/
│   │   │   └── seed.ts                  # Demo users + four demo turfs (idempotent)
│   │   ├── types/
│   │   │   └── express.d.ts             # Adds `req.user` to Express Request
│   │   ├── utils/
│   │   │   ├── AppError.ts              # Error class with status code + field errors
│   │   │   ├── cookies.ts               # Auth/CSRF cookie options and helpers
│   │   │   ├── duration.ts              # "7d" / "12h" → milliseconds
│   │   │   ├── jwt.ts                   # Sign/verify auth tokens
│   │   │   ├── password.ts              # bcrypt hash/compare
│   │   │   ├── publicTurf.ts            # Safe turf + owner shape sent to clients
│   │   │   └── publicUser.ts            # Safe user shape sent to clients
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
npm run seed             # optional: creates demo users + demo turfs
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

The seed script is **idempotent**: re-running it updates the three demo users and four demo
turfs in place without creating duplicates. Set `SEED_DEMO_PASSWORD` to choose a different
password when running the seed. These credentials are for local development only — do not
use the default password in production.

### URLs

| Service                         | URL                                                         |
| ------------------------------- | ----------------------------------------------------------- |
| Landing page                    | http://localhost:3000                                       |
| Turf directory                  | http://localhost:3000/turfs                                 |
| Turf details                    | http://localhost:3000/turfs/&lt;turf id&gt;                 |
| Login / registration            | http://localhost:3000/login, `/register`                    |
| Role dashboards                 | http://localhost:3000/dashboard/player, `/owner`, `/admin`  |
| Owner turf management           | http://localhost:3000/dashboard/owner/turfs                 |
| Admin turf management           | http://localhost:3000/dashboard/admin/turfs                 |
| API health check                | http://localhost:5001/api/health                            |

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
| `npm run seed`      | Create/update the demo player, owner and admin accounts plus four demo turfs |
| `npm test`          | Build, then run all 82 backend tests against an in-memory MongoDB            |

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

**`200 OK`** (example for `/api/dashboard/owner`):

```json
{
  "success": true,
  "message": "Owner dashboard access granted",
  "data": {
    "role": "owner",
    "title": "Owner dashboard",
    "message": "Create and manage your venues from one place. Slot availability, bookings and payouts arrive in the next phase.",
    "upcoming": [
      "Add and publish your turfs",
      "Update pricing, hours and amenities",
      "Hide a listing from the public directory"
    ],
    "user": { "id": "…", "name": "Demo Owner", "email": "owner@turfbook.dev", "role": "owner", "status": "active", "avatarUrl": null, "createdAt": "…" }
  }
}
```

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

### Status codes at a glance

| Status | When                                                                                     |
| ------ | ---------------------------------------------------------------------------------------- |
| `200`  | Successful read, update, delete, login, logout, Google sign-in or dashboard              |
| `201`  | Registration created a user, or a turf was created                                       |
| `400`  | Zod validation failed (field `errors`), malformed JSON, invalid id or query parameter    |
| `401`  | Not logged in, invalid/tampered/expired token, wrong credentials, invalid Google token   |
| `403`  | Missing/invalid CSRF token, blocked account, role not allowed, turf not owned by caller   |
| `404`  | Unknown route, unknown turf, or a hidden turf requested through a public turf endpoint   |
| `409`  | Duplicate email (or other unique value)                                                   |
| `429`  | Too many authentication attempts (shared limit across `register`, `login`, `google`)     |
| `500`  | Unexpected error (generic message in production; details logged server-side)              |
| `503`  | Health check database disconnected, or Google sign-in not configured on the server        |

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
| `status`      | `"pending" \| "confirmed" \| "cancelled" \| "completed"`, default `"pending"`  |
| `totalAmount` | Number, required, minimum 0                                                    |
| `currency`    | 3-letter uppercase ISO code, default `"USD"` (lowercase input is uppercased)   |
| `cancelledAt` | Date, default `null`                                                           |

Indexes: `{ user: 1, createdAt: -1 }`, `{ turf: 1, createdAt: -1 }`, `{ slot: 1, status: 1 }`.

### `Payment`

| Field               | Type / rules                                                                 |
| ------------------- | ---------------------------------------------------------------------------- |
| `booking`           | ObjectId ref `Booking`, required                                             |
| `user`              | ObjectId ref `User`, required                                                |
| `amount`            | Number, required, minimum 0                                                  |
| `currency`          | 3-letter uppercase ISO code, default `"USD"`                                 |
| `provider`          | `"stripe"`, default `"stripe"`                                               |
| `providerPaymentId` | String, trimmed, optional; **unique + sparse index**                         |
| `status`            | `"pending" \| "paid" \| "failed" \| "refunded"`, default `"pending"`         |
| `paidAt`            | Date, default `null`                                                         |

Indexes: `{ providerPaymentId: 1 }` unique + sparse, `{ booking: 1 }`,
`{ user: 1, createdAt: -1 }`.

`User` and `Turf` are exposed through the API (auth/dashboard and turf endpoints).
`Slot`, `Booking` and `Payment` are defined and tested at the model layer but are not yet
exposed through routes; they are used in Stage 4.

---

## Roles & access control

| Role     | Dashboard URL / Stage 3 UI                                    | API access                                                              | How it is assigned                                          |
| -------- | ------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------- |
| `player` | `/dashboard/player`; browse `/turfs` and `/turfs/[id]`        | Public turf browsing; own role dashboard                                | Default for all public registrations and new Google users   |
| `owner`  | `/dashboard/owner`; `/dashboard/owner/turfs` (+ `/new`, `/[id]/edit`) | Public browsing + `/api/turfs/manage*` scoped to own turfs              | Demo seed or a direct DB update (admin user UI comes later) |
| `admin`  | `/dashboard/admin`; `/dashboard/admin/turfs` (+ `/new`, `/[id]/edit`) | Public browsing + `/api/turfs/manage*` for every turf                   | Demo seed or a direct DB update (admin user UI comes later) |

- Public registration and Google sign-up **never** assign `owner` or `admin`.
- `verifyToken` reads the user from MongoDB on every request, so role changes and
  account blocking take effect immediately — even for tokens issued earlier.
- Blocked users get `403` on every authenticated endpoint, including `/api/auth/me`.
- The browser enforces the same rules for UX (`RequireAuth` redirects guests to
  `/login?next=<path>`, sends wrong-role visitors to their own dashboard and guards every
  turf management page), but the API is the source of truth.
- Turf ownership is never taken from request bodies or query strings: owners are scoped
  by `req.user.id`, and management reads/updates/deletes verify the turf's owner.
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
  retries once if the server reports a stale token. Turf `POST`, `PATCH` and `DELETE`
  requests are CSRF-protected.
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
  `JWT_SECRET`. Token blacklisting/refresh tokens are out of scope for Stage 3.
- **Image URLs** — owners paste arbitrary `http(s)` image URLs; the client renders them
  with a plain `<img>` and falls back to a branded placeholder on error. There is no
  upload pipeline, moderation or image optimisation yet.
- **Demo seed** — `npm run seed` writes known credentials and demo turfs. Use it only for
  local development or demos; set `SEED_DEMO_PASSWORD` or skip seeding in production.
- **Secrets** — keep `JWT_SECRET`, database credentials and any future Stripe secrets in
  `.env` files only. `.env.example` files are templates and must not contain secrets.

---

## Frontend overview

### Routes

| Route                                    | Access             | Behavior                                                                                              |
| ---------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------- |
| `/`                                      | Public             | Landing page; navbar shows **Log in / Get started** for guests and **Dashboard** when signed in       |
| `/turfs`                                 | Public             | Live turf directory; search, city, sport, price, sort and pagination are stored in the URL            |
| `/turfs/[id]`                            | Public             | Details for one active turf (gallery, sports, amenities, hours, price, address); hidden/unknown shows a 404 state |
| `/login`                                 | Guests             | Email/password form, Google button, link to `/register`; honors safe `?next=`                         |
| `/register`                              | Guests             | Name/email/password form with validation, Google button, link to `/login`                             |
| `/dashboard`                             | Signed-in users    | Forwards to the user's role dashboard; guests are sent to `/login?next=/dashboard`                    |
| `/dashboard/player`                      | `player` only      | Player overview with a Browse turfs CTA                                                               |
| `/dashboard/owner`                       | `owner` only       | Owner overview with a Manage your turfs CTA                                                           |
| `/dashboard/admin`                       | `admin` only       | Admin overview with a Manage all turfs CTA                                                            |
| `/dashboard/owner/turfs`                 | `owner` only       | Manage own turfs: filters, visibility status, sorting, pagination, edit / view / delete               |
| `/dashboard/owner/turfs/new`             | `owner` only       | Create a turf (five-section form with inline validation)                                              |
| `/dashboard/owner/turfs/[id]/edit`       | `owner` only       | Edit an own turf; shows clear 403/404/error states instead of an empty form                           |
| `/dashboard/admin/turfs`                 | `admin` only       | Manage every turf on TurfBook (same tools, plus owner names)                                          |
| `/dashboard/admin/turfs/new`             | `admin` only       | Create a turf as an admin                                                                             |
| `/dashboard/admin/turfs/[id]/edit`       | `admin` only       | Edit any turf                                                                                         |

Next.js 16 `cacheComponents` is enabled: routes that read `usePathname()` or
`useSearchParams()` (`Navbar`, `TurfBrowse`, `TurfManager`, filter controls) are wrapped
in `<Suspense>` boundaries with static fallbacks, and dynamic route pages resolve the
`params` promise inside a `<Suspense>` child. The home page and public layout wrap the
path-aware `Navbar` with a static `NavbarFallback`; dashboard pages wrap `RequireAuth` in
a page-level `<Suspense>` with skeleton fallbacks.

### Auth state & redirects

- `AuthProvider` (wraps the whole app in `app/layout.tsx`) calls `GET /api/auth/me` on
  load with cookies included. Status is `loading`, `authenticated` or
  `unauthenticated`; it exposes `login`, `register`, `loginWithGoogle`, `logout` and
  `clearSession`.
- `RequireAuth` (used by the dashboard layout and each protected page) shows a loader
  while the session is checked. Guests are redirected to `/login?next=<pathname>`; a
  logged-in user visiting another role's dashboard is redirected to their own dashboard.
- After a successful login/registration, `getPostAuthPath()` sends the user to a safe
  relative `next` path. It rejects absolute URLs, protocol-relative URLs (`//evil.example`),
  backslashes, `/login` and `/register`, and ignores `next` targets that belong to a
  different role's dashboard.
- `DashboardShell` displays the signed-in user, role, avatar initial and a logout button,
  plus section links: Overview, **Manage turfs** (owners/admins), Browse directory
  (owners/admins), or Browse turfs (players). Logging out clears the session state and
  returns to `/login`; on narrow screens the logout control collapses to an icon.
- `RoleDashboard` calls `GET /api/dashboard/<role>` with the HttpOnly cookie to prove
  server-side access, then renders the account summary, a **What you can do now** list
  and role-specific actions. A `401` (or `403` from the blocked-account check) clears the
  local session so `RequireAuth` redirects to login; other errors show a retry button.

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

The Stage 1 landing page is preserved and updated for Stage 3:

1. **Sticky, auth-aware navbar** — logo, **Browse turfs** link (`/turfs`), section links,
   and **Log in** / **Get started** for guests or **Dashboard** when signed in (also in
   the mobile menu).
2. **Hero** — headline, Stage 3 directory copy, **Browse turfs** and **For owners** CTAs,
   and SVG pitch preview.
3. **Sports marquee** — scrolling green ticker (disabled for reduced motion).
4. **How it works**, **Features**, **Roles**, **For turf owners** — updated for the live
   directory and owner/admin management, with bookings/payments clearly marked as next.
5. **FAQ** — native `<details>` accordion with five Stage 3 answers.
6. **Get started** — build roadmap: Stage 1 Foundation **live**, Stage 2 Accounts &
   Access **live**, Stage 3 Turfs & Directory **live**, Stage 4 Bookings & Payments **up
   next**, plus CTAs to create an account and browse turfs.
7. **Footer** — brand, links to `/turfs`, `/dashboard/owner`, `/register`, owner links,
   and stage status "Stage 3 · Turf management live".

Design tokens and fonts are unchanged from Stage 1 (navy/pitch green palette defined in
`client/src/app/globals.css` under `@theme`; Barlow Condensed display, Geist body, Geist
Mono labels). `src/lib/ui.ts` centralizes the shared button class strings used across the
turf pages.

---

## How the server is organised

```text
Request
  → app.ts (CORS, JSON/cookie parsers, /api CSRF middleware)
  → routes/index.ts
      ├── /api/health    → health module
      ├── /api/auth      → auth module (rate limit → Zod validation → controller → service → MongoDB)
      ├── /api/dashboard → verifyToken → checkBlocked → authorizeRoles(...) → controller
      └── /api/turfs     → public GETs (active only)
                         → management routes: verifyToken → checkBlocked → authorizeRoles("owner", "admin")
                           → Zod validation (body / params / query) → controller → service → MongoDB
  → success: { success: true, message, data }
  → unknown route: notFoundHandler (404)
  → thrown error: errorHandler (AppError | Zod | Mongoose | duplicate key | 500)
```

- **`config/`** — environment validation (`env.ts`), database lifecycle (`database.ts`)
  and Google token verification (`google.ts`).
- **`constants/`** — shared enums (`USER_ROLES`, `USER_STATUSES`, `SPORTS`,
  `TURF_SORT_OPTIONS`, `TURF_STATUS_FILTERS`, `BOOKING_STATUSES`, …) used by models and
  validators.
- **`models/`** — Mongoose schemas. `User` hides secrets by default; `Turf` is exposed
  through the turf module; `Slot`, `Booking` and `Payment` are ready for Stage 4.
- **`middleware/`** — `csrfProtection` (global on `/api`), `authRateLimiter`,
  `verifyToken` (JWT → fresh DB user), `checkBlocked`, `authorizeRoles`,
  `validateRequest` (body, params and query; parsed query is stored on
  `res.locals.query` because Express 5 `req.query` is read-only) and the central
  `errorHandler`.
- **`modules/<feature>/`** — each feature owns its routes, controller, service and
  validation. Stage 3 has `auth`, `turfs` and `dashboard` modules alongside `health`.
  `turf.routes.ts` registers the static `/manage` routes before `/:id` so `manage` is
  never treated as a turf id.
- **`utils/`** — `AppError`, cookie helpers, JWT helpers, bcrypt helpers, duration
  parsing, `toPublicUser` and `toPublicTurf`.
- **`scripts/seed.ts`** — CLI seed script; run via `npm run seed`. It upserts the demo
  users and demo turfs with `findOne` + `save`/`create` so full document validation runs
  (the `closeTime > openTime` rule needs the document).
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
| `server`: `npm run lint`, `npm run typecheck`, `npm run build`    | Pass                                                          |
| `server`: `npm test`                                             | **82 / 82 tests pass** (in-memory MongoDB, sequential)        |
| `client`: `npm run lint`, `npm run typecheck`, `npm run build`    | Pass; build generates 18 pages (dynamic `/turfs/[id]` and owner/admin edit routes partially prerendered) |
| Seed script against the local development database               | First run created 3 users + 4 turfs; second run updated the same 4 turfs (no duplicates) |
| Public API after seeding (`GET /api/turfs`)                      | Returns 3 active turfs, excludes the hidden one, owner shape is `{ id, name }` |
| Page smoke checks against local dev servers                      | `/`, `/turfs`, `/turfs/<id>`, `/turfs/not-a-valid-id`, `/dashboard/owner/turfs`, `/dashboard/owner/turfs/new`, `/dashboard/admin/turfs` all returned `200` with expected titles and no error markup |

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
  slot uniqueness rule (same turf/date/start rejected, variants allowed), payment
  `providerPaymentId` sparse uniqueness, and that `User.passwordHash`/`googleId` are not
  selected or serialised by default.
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
suite and server-rendered page smoke checks listed above; a full Stage 3 browser
walkthrough was not automated in this environment.

Not covered by automation: a real Google account consent flow (needs live Google
credentials and a human). The server-side Google flow is covered by mocked
`verifyIdToken` tests, and the unconfigured fallback is covered in the browser.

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
  owns it (for the demo turfs, `owner@turfbook.dev`) or an admin account.
- **Google button is disabled or says "not configured"** — set the same client id in
  `server/.env` (`GOOGLE_CLIENT_ID`) and `client/.env.local`
  (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`), then restart the API and restart/rebuild the client
  (`NEXT_PUBLIC_*` is inlined at build time). Also make sure `http://localhost:3000` is
  listed under **Authorized JavaScript origins** for that OAuth client.
- **`503` from `POST /api/auth/google`** — the server was started without
  `GOOGLE_CLIENT_ID`. Add it and restart.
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
  existing wrappers around `Navbar`, `TurfBrowse`, `TurfManager` and the dashboard pages.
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

- **Stage 4 — Bookings & Payments** — slot generation/management, real-time slot booking,
  Stripe Sandbox checkout, booking history, owner earnings/payout views and admin
  moderation for bookings and payments using the `Slot`, `Booking` and `Payment` models
  already in place; later phases can add admin user management and profile settings.

Built for the Web Instructor Trainee assessment. Stages 1–3 complete; slot booking and
payment logic intentionally deferred to Stage 4.
