# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

The-Setlist is a MEAN-stack app for bands to create, share, view, and transpose setlists and songs (Western and Carnatic music theory). It is an npm workspaces monorepo with three packages: `client` (Angular 22, standalone components), `server` (`@setlist/server`, Express 5 + Mongoose + TypeScript), and `shared` (`@setlist/shared`, plain-JS ES modules). Run `npm install` once at the repo root.

## Commands

Run from the repo root:

```bash
npm test                                         # shared package tests (node --test)
node --test shared/musicTheory/transpose.test.js # a single shared test file
npm run build                                    # DON'T run (token heavy); use the checks in Working rules instead

npm run dev --workspace @setlist/server          # tsx watch src/server.ts (port 3000)
npm run build --workspace @setlist/server        # DON'T run (token heavy); use the checks in Working rules instead
npm start --workspace @setlist/server            # node dist/server.js

cd client && ng serve --proxy-config proxy.conf.json  # dev client on :4200, proxies /api and /socket.io to :3000
cd client && ng test                                  # Angular unit tests (Vitest via @angular/build:unit-test)
cd client && ng test --include src/app/app.spec.ts    # a single client spec
```

The server needs `server/.env` (template in `server/.env.example`); `server/src/config/env.ts` validates it with zod at startup and fails fast. Keep `MONGODB_DB_NAME=the-setlist` set explicitly so the app doesn't land in a default/test database on Atlas.

## Architecture

**Server request flow** (`server/src`): route → middleware (`requireAuth`, RBAC) → controller (zod-validates the request, calls a service) → service (business rules, Mongoose models) → controller responds. Errors are thrown as `AppError(status, message)` and formatted centrally by `middleware/errorHandler.ts` (also handles `ZodError`, Mongoose `ValidationError`, and multer errors). Express 5 forwards rejected async handlers/middleware to the error handler, so middleware throws rather than calling `next(err)`. Keep controllers thin; put rules in services.

**NodeNext imports:** the server is `"type": "module"` with `module: NodeNext`, so relative imports in `.ts` files must use the `.js` extension (`import { app } from './app.js'`).

**Permissions:** the role matrix (admin/member/viewer) lives in a single `can(role, action)` function in `server/src/permissions.ts`; `middleware/rbac.ts` resolves the user's band membership (directly via `:bandId`/`:id`, or through a setlist's `bandId`) and applies it. Socket handlers use the same membership checks. The client only hides/disables controls — the server is the security boundary. A band must always retain at least one admin (role changes and removals must reject losing the last admin). See `docs/PERMISSIONS.md` for the full matrix.

**Auth:** JWT access + refresh tokens with refresh rotation (`services/auth.service.ts`). The Angular client stores tokens in localStorage (`core/auth.ts`); the `authInterceptor` in `core/api.ts` attaches the bearer token and on 401 refreshes once and retries. Requests marked with the `SKIP_AUTH` HttpContext token bypass the interceptor.

**Live updates:** `server/src/sockets/index.ts` authenticates sockets with the access token, lets members join `band:<id>` / `setlist:<id>` rooms (`band:join`, `setlist:join`), and services call `emitSetlistChange()` after writes to broadcast `setlist:changed`. Client side is `client/src/app/core/live-updates.ts`.

**Shared package:** `shared/` exports music theory from `musicTheory/index.js` (default export path), plus `@setlist/shared/time` and `@setlist/shared/date` subpaths. It is plain JS, so the client declares its types by hand in `client/src/shared-*.d.ts` — when you add or change a shared export that the client uses, update the matching `.d.ts`. Tests are colocated as `*.test.js` using `node:test`.

**Client:** Angular standalone components under `client/src/app/features/*`, routes in `app.routes.ts` (all but `/auth` behind `authGuard`), API types and HTTP interceptor in `core/api.ts`.

## Conventions

- Prettier: single quotes, semicolons, print width 100; 2-space indent, LF (`.editorconfig`).
- Every function gets a one-line `//` comment above it describing what it does; config/docs files start with a `FILE:` / `PURPOSE:` header. Match this style.
- Write new and edited code multi-line, one statement per line, even where surrounding files use dense one-liners. Run Prettier on changed files.
- `docs/` (COMMANDS, FILE_GUIDE, PROJECT_STRUCTURE, PERMISSIONS, SERVER_NOTES, ACCOUNT_CREATION) and `devlog.md` are maintained by hand — update the relevant doc when adding files, routes, socket events, or permission changes.

## Working rules

- Token budget: read only files you need, edit in place with small diffs, no full-file rewrites, no long explanations. Replies max 8 lines.
- I start and stop the server and client myself; never start them. Never read or edit `server/.env`.
- Do NOT run `npm run build` or `ng build`. Verify once at the end of a task:
  ```bash
  npx prettier --write <changed files> --log-level warn
  npx tsc --noEmit -p server/tsconfig.json --pretty false | head -n 20
  npx tsc --noEmit -p client/tsconfig.app.json --pretty false | head -n 20
  ```
  Fix only reported errors; re-run only the failed check once. Template errors show in `ng serve`; I'll paste them.
- Keep templates multi-line (one tag or block per line).
- Signals for data set inside subscribe callbacks; show success/error messages on the page.
- At the end of every task, say whether the database needs a reset and which collections.
- I'm a beginner: simple code, plain-English comments.
- Two ways to view the app: development is client on http://localhost:4200 (live reload, proxies to the server on 3000); production-style is http://localhost:3000, where Express serves the BUILT copy in client/dist/client/browser, which does NOT update when code changes.
- After any task that changes client code, end the reply with one line: "Client changed: use :4200 to see it. For :3000 or before pushing, run `npm run build` first." After any task that changes server code, add: "Server changed: restart it (or let tsx watch reload)." Don't run the build or start servers yourself unless I ask.
- Before I push or deploy, remind me to do the production-style check: `npm run build`, `npm start --workspace @setlist/server`, open http://localhost:3000, refresh on a deep page, and confirm login works.
- Task list: when I say "next task", open TASKS.md, do only the first unchecked task, tick it, and stop. Don't start the following task.

## Data model decisions

- Band.members[{ userId, role: admin|member|viewer }]; multiple admins; never zero admins.
- Band.instruments: string[] (Title Case, at least one, default ["Vocals"]; filled from song data the first time an old band is read). Compare instrument names case-insensitively.
- Song: originalKey, durationSeconds (shown m:ss), lineup[{ userId (string id, never a populated object in requests), instrument }], views[{ instrument, type, sections[{ id, type, label, order, content, notes? }] }].
- Setlist.songs[{ songId, order, notes, transposeSemitones }]: the key lives on the setlist entry; the song keeps its original key. Setlist.members[userId]: band members playing it (set in Edit setlist).
- Guitar (chords) views are transposed; flute and vocals are not. Capo applies after transpose (guitar only).
- Never send populated objects back to the server; send ids and only the changed fields.
- Dates are stored as UTC midnight and shown with a UTC formatter.
- No git commands unless I ask. No migration code; I reset the database when the schema changes.

## Current state / next steps

## Current state / next steps

- Done: auth, bands with roles and photos, setlists, songs, lineup, per-setlist key, sections inside views (schema + per-section endpoints), admin-only song/setlist delete, date helper, guitar-only transpose, song page read mode (instrument tabs, section headings), song page edit mode (one Save/Cancel, admin-only lineup + duration), display fixes (date, setlist duration, shared pluralize, song cards), shared confirm dialog + delete band/setlist/song + edit setlist details, band page with tabs (Setlists / Songs / Members / Band settings) replacing the band-card edit panel, Express serves the built client for a single Render web service.
- Remaining work and its order are in TASKS.md (first unchecked box is next).
