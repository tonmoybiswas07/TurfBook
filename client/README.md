# TurfBook — Client

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 frontend for TurfBook.

For full setup instructions, environment variables, API reference, models and security
notes, see the [root README](../README.md).

## Run locally

```bash
cp .env.example .env.local     # or reuse an existing .env
npm install
npm run dev
```

Open http://localhost:3000. The API server should be running at
`http://localhost:5001` (`cd ../server && npm run dev`), see the root README for
environment variables, demo seed accounts/turfs/slots and Google sign-in setup. Run
`npm run seed` in `server/` at least once so the demo turfs have upcoming slots to book.

The client currently implements Stage 1–4: landing page, authentication, the public turf
directory with details, turf management for owners/admins, and slot management plus the
player/owner/admin booking flows. Online payments are intentionally not part of this
stage.

## Environment variables

| Variable                       | Default                 | Purpose                                                                 |
| ------------------------------ | ----------------------- | ----------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`          | `http://localhost:5001` | Base URL of the TurfBook API                                            |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | empty                   | Google OAuth Web client id for the **Continue with Google** button      |

When `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is empty, the Google button renders in a disabled
fallback state and email/password auth still works. `NEXT_PUBLIC_*` values are inlined at
build time, so restart `npm run dev` or rebuild after changing them.

## Routes

| Route                              | Access               | Description                                                                                     |
| ---------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| `/`                                | Public               | Landing page with auth-aware navbar                                                             |
| `/turfs`                           | Public               | Turf directory with search, city, sport, price, sort and pagination (state in the URL)         |
| `/turfs/[id]`                      | Public               | Details for an active turf (gallery, sports, amenities, hours, price, location) plus the date picker and available slot list (`?date=`) |
| `/turfs/[id]/book`                 | `player` only        | Booking confirmation for `?slotId=`: server-loaded slot summary and Confirm booking action     |
| `/login`                           | Guests               | Email/password + Google sign-in, honors `?next=` (including its query string)                  |
| `/register`                        | Guests               | Player registration (name, email, password)                                                     |
| `/dashboard`                       | Signed-in users      | Redirects to the user's role dashboard                                                          |
| `/dashboard/player`                | `player` only        | Player overview with My bookings / Browse turfs CTAs                                            |
| `/dashboard/player/bookings`       | `player` only        | My bookings: status filter, summary cards, pagination, cancel dialog, details links             |
| `/dashboard/player/bookings/[id]`  | `player` only        | Booking details, status timeline and Cancel booking action when eligible                        |
| `/dashboard/owner`                 | `owner` only         | Owner overview with Manage slots / Booking requests CTAs                                        |
| `/dashboard/owner/turfs`           | `owner` only         | Owner turf management: filters, visibility, sorting, pagination, edit/view/delete               |
| `/dashboard/owner/turfs/new`       | `owner` only         | Create a turf                                                                                   |
| `/dashboard/owner/turfs/[id]/edit` | `owner` only         | Edit an own turf (403/404/error states handled)                                                 |
| `/dashboard/owner/slots`           | `owner` only         | Manage slots for own turfs: filters, create, inline edit, block/unblock, delete                 |
| `/dashboard/owner/bookings`        | `owner` only         | Booking requests for own turfs: summary, status filter, pagination, approve/reject/cancel/complete |
| `/dashboard/owner/bookings/[id]`   | `owner` only         | Booking request details and owner actions                                                       |
| `/dashboard/admin`                 | `admin` only         | Admin overview with All bookings / Manage slots CTAs                                            |
| `/dashboard/admin/turfs`           | `admin` only         | Admin turf management for every listing                                                         |
| `/dashboard/admin/turfs/new`       | `admin` only         | Create a turf as admin                                                                          |
| `/dashboard/admin/turfs/[id]/edit` | `admin` only         | Edit any turf                                                                                   |
| `/dashboard/admin/slots`           | `admin` only         | Manage slots across every venue                                                                 |
| `/dashboard/admin/bookings`        | `admin` only         | All bookings overview with summary, status/turf filters, pagination and lifecycle actions       |
| `/dashboard/admin/bookings/[id]`   | `admin` only         | Any booking's details with admin actions (approve, reject, complete, cancel)                    |

Guests visiting a protected route are redirected to `/login?next=<path>` where `<path>`
preserves the current query string (so booking confirmation links survive login). A
signed-in user visiting another role's dashboard is redirected to their own dashboard.
Session state lives in `src/components/auth/AuthProvider.tsx` and is bootstrapped from
`GET /api/auth/me`. API calls and CSRF handling live in `src/lib/api.ts`.

## Turf directory & management

- **Domain helpers** — `src/lib/turfs.ts` contains turf types, filter/sort/status
  options, display formatters (INR pricing, 12-hour opening hours, addresses, dates),
  client validation limits that mirror the server, URL query helpers, API calls and
  `isSessionEndingError()`. `src/lib/turfForm.ts` maps between turf records and form
  fields, validates the form, builds payloads and maps server field errors.
- **Public directory** — `TurfBrowse` is URL-driven: search/city/sport/price filters are
  applied via the filter form, sort changes apply immediately, and pagination links keep
  the current filters. Requests are abortable and retryable. Loading, empty (no turfs
  yet vs no matches) and error states use the shared components in
  `src/components/turfs/TurfStates.tsx`. `TurfFilters` is keyed by the applied query
  string so its draft state resets on navigation/back/reset.
- **Details** — `TurfDetails` validates the id, loads only active turfs, supports a photo
  gallery and shows dedicated not-found and retryable error states.
- **Management** — `TurfManager` (shared by owner and admin dashboards) adds a
  visibility filter (`all` / `active` / `inactive`), role-aware copy, a success banner
  after create/update, and a confirmation dialog (`ConfirmDialog`) before deletion.
  Deleting the last item on a page steps back one page.
- **Forms** — `TurfForm` is a controlled five-section form with local validation, inline
  field errors, a focusable error summary, sport checkboxes, and newline-separated
  amenities/photo URLs. `TurfFormPage` renders create directly and loads the edit record
  via `GET /api/turfs/manage/:id`, showing clear forbidden/not-found/error states. The
  payload never sends an owner field — the API takes ownership from the session.
- **Images** — `TurfImage` shows owner-supplied URLs and falls back to a branded
  placeholder when an image is missing or fails to load.
- **Session expiry** — a `401` or a blocked-account `403` from a turf API clears the
  local session so `RequireAuth` redirects to login.

## Slots & bookings

- **Domain helpers** — `src/lib/bookings.ts` contains slot/booking types, status and
  filter constants, status metadata, IST date-key helpers (`todayDateKey`,
  `dateKeyOffset`, `upcomingDateKeys`, `isPastDateKey`), 12-hour time, duration and INR
  formatters, URL ↔ filter helpers (`parseSlotFilters`/`slotFiltersToHref`,
  `parseBookingFilters`/`bookingFiltersToHref`), `canCancelBooking()`,
  `isSlotBookable()`, `validateSlotTimes()` and all slot/booking API calls. Slot and
  booking prices use `formatPrice` from `src/lib/turfs.ts` (INR). Client limits mirror
  the server (`MAX_SLOT_PRICE = 1_000_000`, slot page size 50, booking page size 10).
- **Public slot picker (`components/bookings/TurfSlots.tsx`)** — shown on `/turfs/[id]`.
  A date input plus quick choices for the next five days (today in IST onwards); loads
  only `available` slots via `GET /api/turfs/:id/slots?date=…`, shows time window,
  duration and price, and links each slot to `/turfs/[id]/book?slotId=…`. Loading,
  empty, past-date and error states are separate; the selected date is kept in `?date=`.
  `TurfDetails` hosts the picker and the details page reads `searchParams.date` inside
  Suspense.
- **Booking confirmation (`components/bookings/BookingConfirm.tsx`)** — reads `turfId`
  and `slotId` (via Suspense child), validates both ids, loads the slot from
  `GET /api/slots/:id` and the turf from `GET /api/turfs/:id`, and displays the
  server-priced summary. `createBooking(slotId)` sends only the slot id. On success it
  redirects to `/dashboard/player/bookings/<id>?notice=created`; `409` conflicts (slot
  taken) and non-available/past slots show clear messages with a path back to the slots.
- **My bookings (`MyBookings.tsx`)** — URL-driven status filter, summary cards from
  `data.summary`, pagination, and booking cards with status badge and totals. Eligible
  `pending`/`approved` future bookings can be cancelled through `ConfirmDialog`; the list
  refreshes and steps back a page if the current page empties. Includes loading, empty and
  error states plus session-expiry handling.
- **Booking details (`BookingDetailsPage.tsx`)** — shared by player, owner and admin
  detail routes. Displays status badge, booking reference, player/turf/slot/price/total
  facts, status timeline and role-appropriate actions behind `ConfirmDialog`
  (player: cancel when allowed; owner/admin: approve, reject, complete; admin can also
  cancel). Displays the `?notice=created` banner after confirmation and handles
  forbidden/not-found/error states.
- **Booking manager (`BookingManager.tsx`)** — owner "Booking requests" and admin "All
  bookings". Summary cards (`total`, `pending`, `approved`, `rejected`, `cancelled`,
  `completed`), status filter, turf filter (`turfId` query parameter from slot cards),
  pagination, card-level quick actions with confirmation and error feedback, and links to
  booking details.
- **Slot management (`components/slots/SlotManager.tsx`, `SlotForm.tsx`)** — owner/admin
  slot dashboard with turf/date/status filters, pagination, a collapsible create-slot
  panel (turf select from manageable turfs, date, start/end times defaulting from the
  turf's hours, optional price, available/blocked), inline editing (`SlotEditForm`),
  block/unblock, and delete confirmation. Booked or actively-booked slots are visibly
  locked and link to the filtered bookings list; slots with booking history show the
  server's `409` message on delete.
- **Shared UI** — `BookingStatusBadge.tsx` (status pills with literal Tailwind classes),
  `BookingStates.tsx` (booking/slot skeletons, empty and error blocks), and
  `ui/ConfirmDialog.tsx` (configurable labels, busy state and inline errors).

## Next.js 16 notes

`cacheComponents` and `partialPrefetching` are enabled in `next.config.ts`. Any client
component that reads `usePathname()` or `useSearchParams()` must be rendered inside a
`<Suspense>` boundary:

- `Navbar` is wrapped in `<Suspense fallback={<NavbarFallback />}>` in the home page and
  the `(public)` layout; `DashboardShell` wraps its content in Suspense.
- `TurfBrowse`, `TurfManager`, `SlotManager`, `BookingManager`, `MyBookings`,
  `BookingConfirm` and `TurfSlots` are wrapped in Suspense at the page level; every
  dashboard page and `/turfs/[id]/book` wrap `RequireAuth` in a page-level Suspense with
  a skeleton fallback.
- Dynamic route pages (`/turfs/[id]`, `/turfs/[id]/book`, the turf edit pages and the
  booking detail pages) keep the page component synchronous and resolve `params` (and
  `searchParams` for `/turfs/[id]`) in an async child inside Suspense.

Avoid synchronous `setState` inside `useEffect` bodies (`react-hooks/set-state-in-effect`
is enforced); the turf, slot and booking components use request-keyed state, remounting
via `key`, or set state inside async callbacks. Status pill classes are written as
literal Tailwind strings (not interpolated) so the compiler generates them.

## Scripts

| Command             | Description                       |
| ------------------- | --------------------------------- |
| `npm run dev`       | Start the development server      |
| `npm run build`     | Build for production              |
| `npm run start`     | Serve the production build        |
| `npm run lint`      | Run ESLint                        |
| `npm run typecheck` | Type-check with `tsc --noEmit`    |
