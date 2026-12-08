<!-- FILE: docs/PROJECT_OVERVIEW.md -->
<!-- PURPOSE: The single public overview of The-Setlist: what it does, how it is built and how it is kept secure. -->

# The-Setlist: project overview

## 1. Summary

The-Setlist is a web app for a five-member band to plan and play its music. Band members keep their songs in one place, with a separate view for each instrument and performer (chords, notes or lyrics), and build setlists for gigs and rehearsals. Each song in a setlist can be played in its own key without changing the song itself. Changes to a setlist show up on the other members' open devices straight away. The app is invite-only, so only people given an account can sign in.

## 2. Features

- **Invite-only accounts.**
  - There is no public sign-up page.
  - New accounts must set a new password on first sign-in (the `/set-password` page) before they can use anything else.
  - People join a band only by accepting an invitation from one of its admins. They can accept or decline it from the Bands page.
  - Users can change their name and password, or delete their own account. Deleting needs the typed email and the current password, and isn't allowed while they are a band's only admin.
- **Roles (admin, member, viewer).** Every band member has one role in each band:

  | Action                                          | Admin |            Member            | Viewer |
  | ----------------------------------------------- | :---: | :--------------------------: | :----: |
  | View bands, members, setlists, songs and views  |  Yes  |             Yes              |  Yes   |
  | Invite members, change roles, remove members    |  Yes  |              No              |   No   |
  | Edit band name, photo, instruments and defaults |  Yes  |              No              |   No   |
  | Delete the band, songs or setlists              |  Yes  |              No              |   No   |
  | Create songs                                    |  Yes  |             Yes              |   No   |
  | Create and edit setlists, add and remove songs  |  Yes  |             Yes              |   No   |
  | Save a setlist-specific key                     |  Yes  |             Yes              |   No   |
  | Edit an instrument view                         |  Any  | Only their own performer tab |   No   |
  | Set a song's duration, lineup or original key   |  Yes  |              No              |   No   |

  A band must always keep at least one admin, so role changes and removals that would leave none are refused.

- **Per-instrument views.**
  - Each song has a lineup of performers and instruments, and a notation tab for each performer on each instrument.
  - Guitar, keyboard, piano and bass default to chords, vocals to lyrics, and other instruments to notes.
  - A view is split into sections (verse, chorus and so on) that can be added, edited and reordered.
  - Guitar views also store a capo (0–11, 0 means no capo) and a short tone note.
- **Transpose and capo linking.**
  - The key is stored on the setlist entry, not on the song, so the same song can be in different keys in different setlists.
  - Only chord views (guitar and keyboard) are transposed; flute and vocal views are not.
  - On a guitar tab with a capo, the shown capo follows the transpose, so the chord shapes stay the same. On a tab with no capo, the chords themselves move.
  - With "Link capo changes across tabs" on, stepping the capo moves every guitar tab of that song together, in one server update.
  - Stored chords are never rewritten; transposing only changes what is shown.
  - The shared music theory code also converts between Western and Carnatic note names.
- **Setlists.**
  - Create, rename, date, reorder and delete setlists.
  - Add several songs at once, with notes per song.
  - Choose which band members are playing.
  - See the total duration, and step through the songs with Previous/Next.
- **Bands.** A band has a photo, a list of instruments and a default instrument for each member. The band page has Setlists, Songs, Members and Band settings tabs.
- **Dark mode.** Settings offers a System, Light or Dark theme and a text size, both remembered in the browser.
- **Multi-device sync.** Signed-in members join live-update rooms over Socket.IO. When a setlist changes, the server sends a `setlist:changed` event, and other open devices refresh it.

## 3. Tech stack

- **Client:** Angular (standalone components, signals), TypeScript, self-hosted fonts.
- **Server:** Node.js 24, Express 5, TypeScript (NodeNext modules), Mongoose, zod, Socket.IO, jsonwebtoken, bcryptjs, helmet.
- **Database:** MongoDB Atlas. The database name is always set explicitly with `MONGODB_DB_NAME`, so the app never falls back to a default database.
- **Shared code:** a plain JavaScript package (music theory, time, date, sorting and text helpers), tested with the built-in `node --test`.
- **Repo:** an npm workspaces monorepo with three workspaces: `client`, `server` and `shared`.
- **Hosting:** deployed on Render as a single web service.

## 4. Architecture

- **One Express service.** In production one Node process runs the API, the live-update sockets and the website.
  - `npm run build` compiles the server and builds the Angular client.
  - `npm start` starts the server, and Express serves the built client from `client/dist/client/browser`.
- **API:** every API route is under `/api`, and an unknown `/api` route returns a JSON 404 rather than the web page. API responses are never cached.
- **SPA fallback:** any other `GET` request (for example a refresh on a deep link to a song) receives `index.html`, so Angular's router shows the right page.
- **Caching:** `index.html` is never cached. Built assets have hashed file names, so they are cached for a year.
- **Health check:** `GET /health` returns `{ "ok": true }`, and Render uses it as the health check path.
- **Request flow:**
  1. A route matches the request.
  2. Middleware checks sign-in and band role.
  3. A controller validates the input with zod and calls a service.
  4. The service applies the business rules and reads or writes MongoDB through Mongoose.
  5. Errors are thrown as `AppError` and formatted by one central error handler.
- **Configuration:** the server checks its environment variables with zod at startup and stops if any are missing or invalid. `server/.env.example` lists them with placeholder values:
  - `PORT`
  - `MONGODB_URI` and `MONGODB_DB_NAME`
  - `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`
  - `JWT_ACCESS_EXPIRES_IN` and `JWT_REFRESH_EXPIRES_IN`
  - `CLIENT_ORIGIN`
- **Render settings:**
  - Build command: `npm ci --include=dev && npm run build`
  - Start command: `npm start`
  - Health check path: `/health`
  - Set `NODE_ENV=production`; Render sets `PORT` itself.
- **Development:** the Angular dev server on port 4200 proxies `/api` and `/socket.io` to the Express server on port 3000.

## 5. Repo structure

| Workspace | What it contains                                                                                                                                                                                                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `client/` | The Angular app. `src/app/features/` holds the pages (sign-in, bands, band page, setlists, songs, settings, account). `src/app/core/` holds the API client and HTTP interceptor, sign-in state, appearance settings and live updates. `src/app/shared/` holds small reusable components (confirm dialog, date and duration inputs, Previous/Next bar). |
| `server/` | The Express API. `src/routes/`, `src/controllers/` and `src/services/` follow the request flow above. `src/models/` holds the Mongoose models (User, Band, Invite, Song, Setlist). `src/middleware/` holds sign-in, role checks, rate limits and errors. `src/sockets/` holds live updates, and `src/permissions.ts` holds the role matrix.            |
| `shared/` | Plain JavaScript used by both sides. `musicTheory/` covers transpose, scales, capo and Western/Carnatic conversion; `time/`, `date/`, `songs/`, `sort/` and `text/` hold smaller helpers. Each folder has its own `*.test.js` tests.                                                                                                                   |

## 6. Security design choices

- **Invite-only registration.**
  - The API has no register route; accounts are created outside the app.
  - New accounts must change their password before any other endpoint works (they get a 403 `PASSWORD_CHANGE_REQUIRED`).
  - Every request and every socket connection reloads the user, so a deleted or disabled account loses access at once, and a disabled account's refresh tokens are revoked.
- **Server-side role checks.**
  - One `can(role, action)` function holds the whole permission matrix.
  - The HTTP middleware (which resolves the user's band from the band, setlist or song) and the socket handlers both use it.
  - The client only hides or disables buttons; the server checks every write.
- **JWT access tokens with rotating refresh tokens.**
  - Access tokens last 15 minutes by default, and refresh tokens 7 days. They are signed with HS256 using separate secrets, which must be at least 32 characters.
  - The client sends the access token as a bearer token. When it gets a 401, it refreshes once and retries.
  - Each refresh replaces the used refresh token with a new one, so a refresh token works only once.
  - Signing out forgets that device's refresh token, and changing the password signs out every other device.
- **Other protections:**
  - Passwords are hashed with bcrypt.
  - Rate limits cover sign-in (10 per IP and email per 15 minutes), token refresh, password changes, account deletion and band invitations (20 per band per hour).
  - Helmet sets safe HTTP headers.
  - JSON bodies are limited to 100 kB.
  - Band photos must be JPEG, PNG or WebP, checked by the file's first bytes rather than its name.

## 7. Admin tool

Accounts are invite-only. Creating accounts, resetting passwords and taking backups are done with a separate, local-only admin tool used by the project maintainer. It is intentionally not included in this repository.
