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
environment variables, demo seed accounts/turfs and Google sign-in setup.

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
| `/turfs/[id]`                      | Public               | Details for an active turf: gallery, sports, amenities, hours, price and location               |
| `/login`                           | Guests               | Email/password + Google sign-in, honors `?next=`                                                |
| `/register`                        | Guests               | Player registration (name, email, password)                                                     |
| `/dashboard`                       | Signed-in users      | Redirects to the user's role dashboard                                                          |
| `/dashboard/player`                | `player` only        | Player overview with a Browse turfs CTA                                                         |
| `/dashboard/owner`                 | `owner` only         | Owner overview with a Manage your turfs CTA                                                     |
| `/dashboard/admin`                 | `admin` only         | Admin overview with a Manage all turfs CTA                                                      |
| `/dashboard/owner/turfs`           | `owner` only         | Owner turf management: filters, visibility, sorting, pagination, edit/view/delete               |
| `/dashboard/owner/turfs/new`       | `owner` only         | Create a turf                                                                                   |
| `/dashboard/owner/turfs/[id]/edit` | `owner` only         | Edit an own turf (403/404/error states handled)                                                 |
| `/dashboard/admin/turfs`           | `admin` only         | Admin turf management for every listing                                                         |
| `/dashboard/admin/turfs/new`       | `admin` only         | Create a turf as admin                                                                          |
| `/dashboard/admin/turfs/[id]/edit` | `admin` only         | Edit any turf                                                                                   |

Guests visiting a protected route are redirected to `/login?next=<path>`. Signed-in
users visiting another role's dashboard are redirected to their own. Session state lives
in `src/components/auth/AuthProvider.tsx` and is bootstrapped from `GET /api/auth/me`.
API calls and CSRF handling live in `src/lib/api.ts`.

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

## Next.js 16 notes

`cacheComponents` and `partialPrefetching` are enabled in `next.config.ts`. Any client
component that reads `usePathname()` or `useSearchParams()` must be rendered inside a
`<Suspense>` boundary:

- `Navbar` is wrapped in `<Suspense fallback={<NavbarFallback />}>` in the home page and
  the `(public)` layout; `DashboardShell` wraps its content in Suspense.
- `TurfBrowse` and `TurfManager` are wrapped in Suspense at the page level; every turf
  dashboard page wraps `RequireAuth` in a page-level Suspense with a skeleton fallback.
- Dynamic route pages (`/turfs/[id]` and the edit pages) keep the page component
  synchronous and resolve `params` in an async child inside Suspense.

Avoid synchronous `setState` inside `useEffect` bodies (`react-hooks/set-state-in-effect`
is enforced); the turf components use request-keyed state, remounting via `key`, or
set state inside async callbacks.

## Scripts

| Command             | Description                       |
| ------------------- | --------------------------------- |
| `npm run dev`       | Start the development server      |
| `npm run build`     | Build for production              |
| `npm run start`     | Serve the production build        |
| `npm run lint`      | Run ESLint                        |
| `npm run typecheck` | Type-check with `tsc --noEmit`    |
