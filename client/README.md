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
environment variables, demo seed accounts and Google sign-in setup.

## Environment variables

| Variable                       | Default                 | Purpose                                                                 |
| ------------------------------ | ----------------------- | ----------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`          | `http://localhost:5001` | Base URL of the TurfBook API                                            |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | empty                   | Google OAuth Web client id for the **Continue with Google** button      |

When `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is empty, the Google button renders in a disabled
fallback state and email/password auth still works. `NEXT_PUBLIC_*` values are inlined at
build time, so restart `npm run dev` or rebuild after changing them.

## Routes

| Route               | Access                        | Description                                         |
| ------------------- | ----------------------------- | --------------------------------------------------- |
| `/`                 | Public                        | Landing page with auth-aware navbar                 |
| `/login`            | Guests                        | Email/password + Google sign-in, honors `?next=`    |
| `/register`         | Guests                        | Player registration (name, email, password)         |
| `/dashboard`        | Signed-in users               | Redirects to the user's role dashboard              |
| `/dashboard/player` | `player` only                 | Player placeholder dashboard                        |
| `/dashboard/owner`  | `owner` only                  | Owner placeholder dashboard                         |
| `/dashboard/admin`  | `admin` only                  | Admin placeholder dashboard                         |

Guests visiting a protected route are redirected to `/login?next=<path>`. Signed-in
users visiting another role's dashboard are redirected to their own. Session state lives
in `src/components/auth/AuthProvider.tsx` and is bootstrapped from `GET /api/auth/me`.
API calls and CSRF handling live in `src/lib/api.ts`.

## Scripts

| Command             | Description                       |
| ------------------- | --------------------------------- |
| `npm run dev`       | Start the development server      |
| `npm run build`     | Build for production              |
| `npm run start`     | Serve the production build        |
| `npm run lint`      | Run ESLint                        |
| `npm run typecheck` | Type-check with `tsc --noEmit`    |
