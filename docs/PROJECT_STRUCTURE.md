# The-Setlist project structure

The tree below excludes `node_modules/`, `dist/`, and `.angular/`.

```text
The-Setlist/
├── .editorconfig
├── .gitignore
├── .prettierrc
├── README.md
├── devlog.md
├── package.json
├── docs/
│   ├── COMMANDS.md
│   ├── ACCOUNT_CREATION.md
│   ├── FILE_GUIDE.md
│   ├── PERMISSIONS.md
│   ├── PROJECT_STRUCTURE.md
│   └── SERVER_NOTES.md
├── shared/
│   ├── package.json
│   └── musicTheory/
│       ├── carnaticWestern.js
│       ├── carnaticWestern.test.js
│       ├── index.js
│       ├── scales.js
│       ├── scales.test.js
│       ├── transpose.js        # chords + hyphen chord runs ("D-D#-F"); flats if the line uses flats
│       └── transpose.test.js   # node:test cases incl. chord runs, bar lines, x2, N.C.
├── server/
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── config/{db.ts,env.ts}
│       ├── models/{User.ts,Band.ts,Setlist.ts,Song.ts}
│       ├── controllers/{auth.controller.ts,band.controller.ts,setlist.controller.ts,song.controller.ts}
│       ├── routes/{index.ts,auth.routes.ts,band.routes.ts,setlist.routes.ts,song.routes.ts}
│       ├── middleware/{auth.ts,rbac.ts,errorHandler.ts}
│       ├── services/{auth.service.ts,band.service.ts,setlist.service.ts,song.service.ts}
│       └── sockets/index.ts
└── client/
    ├── proxy.conf.json
    ├── angular.json
    ├── package.json
    ├── tsconfig*.json
    └── src/
        ├── main.ts
        ├── index.html
        ├── styles.css
        └── app/
            ├── app.{ts,html,css,config.ts,routes.ts,spec.ts}
            ├── core/{auth.ts,api.ts}
            ├── shared/{shared.ts,shared.html,shared.css}
            └── features/{auth,bands,setlists,songs/song-editor,songs/song-list,songs/song-view,songs/transpose-widget}
```

Angular also creates client support files such as `client/.vscode/`, `client/public/favicon.ico`, `client/README.md`, `client/.editorconfig`, `client/.gitignore`, and `client/.prettierrc`. The client source also contains `client/src/shared-music-theory.d.ts`, which gives TypeScript the public type for the plain-JavaScript shared package. `package-lock.json` records the workspace dependency installation. Generated `node_modules/`, `dist/`, and `.angular/` contents are intentionally excluded.

## File and folder guide

| Path                                          | What it does                                                    | Status      |
| --------------------------------------------- | --------------------------------------------------------------- | ----------- |
| `.editorconfig`, `.prettierrc`                | Shared editor and formatting rules.                             | implemented |
| `.gitignore`                                  | Ignores dependencies, builds, secrets, coverage, and logs.      | implemented |
| `README.md`, `devlog.md`                      | Project introduction and learning log.                          | implemented |
| `package.json`                                | Defines the npm workspace packages and root commands.           | implemented |
| `docs/`                                       | Project commands, server notes, and this structure guide.       | implemented |
| `shared/package.json`                         | Defines the shared JavaScript package and test command.         | implemented |
| `shared/text/`                                | Shared `pluralize` helper plus test (`@setlist/shared/text`).   | implemented |
| `shared/songs/` | `@setlist/shared/songs`: section types (incl. `divider` = "Song title"), `groupSections` (flat list → title groups) and `songMatchesQuery` (also matches divider titles), with `index.test.js`. | implemented |
| `shared/sort/` | `@setlist/shared/sort`: the one display-ordering module (`Intl.Collator`, case-insensitive, "Guitar 2" before "Guitar 10", stable ties, always sorts a copy): `sortTexts`, `sortPerformers`, `sortTabs`, with `index.test.js`. | implemented |
| Display order | Notation tabs by instrument then performer ([Unassigned], [Former performer] last; the user's own tab is selected, not moved first); performers by name then instrument everywhere; instrument dropdowns A–Z (Band settings chips keep their order). | implemented |
| Notation add / delete | `Song.removedNotations` [{ instrument, performerId }]: a deleted tab stays hidden until "Add notation" (a saved view always wins). `buildNotationTabs` and `countDistinctPerformers` live in `shared/songs/`. | implemented |
| Lineup instrument changes | `applyLineupChange` (shared, run only in `updateSongStructure`, one write): one removed + one added entry for a performer moves their notation; a target with content is never overwritten (reported back as a conflict). | implemented |
| Stranded notations | A view whose performer/instrument is not in the lineup: "[Name · not in lineup]" or "[Former performer]", shown to admins and its performer, with "Move to…" and "Delete notation". | implemented |
| `client/src/app/shared/next-song-bar/`, `shared/setlist-order.ts` | Previous / Next bar under the song page when opened with `?setlist=` (three-part grid: Previous, "n of total", Next; setlist order; keeps the setlist context; the page reloads on route changes); helper test in `setlist-order.spec.ts`. | implemented |
| `admin-tool/lib/backup.js` (local only, git-ignored) | Standard / Full backups (`formatVersion: 2`, Full adds password hashes; never refresh tokens or photos), files `0600` in a `0700` folder; automatic backups are Full. | implemented |
| `admin-tool/lib/restore.js` (local only, git-ignored) | Restore data: check (read-only report) and apply (add missing or overwrite, through the models; full backup and undo file first; parents checked, broken references dropped). | implemented |
| `client/src/shared-songs.d.ts`, `server/src/shared.d.ts` | Hand-written types for the shared plain-JS helpers used by the client and server. | implemented |
| Song notation tabs | One tab per performer, never a shared tab: "<Instrument>" for a lone performer, "<Instrument> [<name>]" when several play it, plus "[Former performer]" and "[Unassigned]" (legacy views without `performerId`; a lone performer adopts theirs on the next save). | implemented |
| Capo linking | `Song.capoLinked` (default true): "-" / "+" step every guitar tab together, each wrapping 0–11 on its own; typing a number changes one tab. | implemented |
| Capo follows transpose | `chordTabDisplay` in `shared/musicTheory/transpose.js`: base capo > 0 → capo (base + t) mod 12, shape typed + W − base; base 0 → capo 0, shape typed + W + t. | implemented |
| `shared/musicTheory/`                         | Shared western, Carnatic, and transposition helpers plus tests. | implemented |
| `server/package.json`, `server/tsconfig.json` | Define server scripts and strict NodeNext TypeScript settings.  | implemented |
| `server/.env.example`, `server/.env`          | Document and locally hold development configuration.            | implemented |
| `server/src/server.ts`, `app.ts`              | Start and configure the Express server.                         | implemented |
| `server/src/config/`                          | Load environment values and connect to MongoDB.                 | implemented |
| `server/src/models/`                          | Describe users, bands, setlists, and songs.                     | implemented |
| `server/src/controllers/`                     | Translate HTTP requests into service calls.                     | implemented |
| `server/src/routes/`                          | Declare the public API endpoint groups.                         | implemented |

Song section routes: `POST /api/songs/:id/views/:instrument/sections`, `.../sections/reorder`, `PATCH`/`DELETE .../sections/:sectionId`.
Delete routes (admin only): `DELETE /api/songs/:id`, `DELETE /api/setlists/:id`.
Invite routes: `POST/GET /api/bands/:bandId/invites`, `DELETE /api/bands/:bandId/invites/:inviteId` (admin); `GET /api/invites`, `POST /api/invites/:id/accept|decline` (own email). `POST /api/bands/:id/members` was removed.
Account routes: `PATCH /api/account` (name), `GET /api/account/deletion-preview`, `DELETE /api/account` (body `{ email, currentPassword }`).
Auth routes (invite-only, no register): `POST /api/auth/login`, `/refresh`, `/logout`, `/change-password` (min 10 chars, returns fresh tokens, signs out other devices), `GET /api/auth/me`. Client page `/set-password` (`features/auth/set-password.*`) is forced while `mustChangePassword` is true. Client page `/settings` (account menu → Settings) with Appearance (text size, theme) and Account sections; `/account` redirects there. Visual design reference: `docs/DESIGN.md`.
New files: `server/src/models/Invite.ts`, `middleware/rateLimit.ts`, `{services,controllers}/{invite,account}.*`, `routes/{invite,account}.routes.ts`; client `core/invites.ts`.
Band instrument routes (admin): `POST /api/bands/:id/instruments` (`{ name }`), `DELETE /api/bands/:id/instruments/:name` (400 on the last one, 409 if songs or member defaults use it). `PATCH /api/bands/:id/instruments/:name` (`{ name }`) renames it in the band, member defaults and its songs (409 if the new name exists). A view's chart type follows its name: guitar/keyboard/piano/bass = chords, vocal = lyrics, else notes.
Band page: `features/band/` holds `BandLayoutComponent` (back link, band name, tabs, `<router-outlet>`) and `BandContext`, which loads the band once per band page and shares it with the tabs. Child routes: `/bands/:bandId/setlists` (SetlistsComponent), `/songs` (SongListComponent), `/members` (BandMembersComponent), `/settings` (BandSettingsComponent, admins). `/bands/:bandId` redirects to `/setlists`.
Client pages: `/bands/:bandId/songs` (+ `/new`), `/bands/:bandId/setlists` (+ `/new`), `/setlists/:id`, `/songs/:id`. Song sections have an optional `notes` field; `PATCH .../sections/:sectionId` also accepts `type` and `notes`.

| `server/src/middleware/` | Authenticate, authorize, and format errors. | implemented |
| `server/src/services/` | Hold application business logic. | implemented |
| `server/src/sockets/` | Reserve optional Socket.io live-update integration. | optional stub |
| `client/angular.json`, `client/package.json`, `client/tsconfig*.json` | Configure the Angular application and TypeScript compiler. | implemented |
| `client/src/main.ts`, `index.html`, `styles.css` | Bootstrap the client, provide its HTML shell, and hold global styles. | implemented |
| `client/src/app/` | Hold the root component and application routing/providers. | implemented |
| `client/src/app/core/` | Hold authentication and API infrastructure. | implemented |
| `client/src/app/shared/` | Hold reusable client UI and types. | implemented |
| `client/src/app/shared/confirm-dialog/` | Shared confirm dialog (service + component) used for every delete/leave confirmation. | implemented |
| `client/src/app/shared/date-input/` | Date box that always shows dd-mm-yyyy, with a calendar button (Add / Edit setlist). | implemented |
| `client/src/app/shared/song-search.ts` | The one song search rule, used by the song picker and the band Songs tab (test in `song-search.spec.ts`). | implemented |
| `client/src/app/features/setlists/song-picker.*` | "Add songs" dialog on the setlist page: multi-select, search, adds through `POST /api/setlists/:id/songs`. | implemented |
| `client/src/app/features/` | Hold the auth, band, setlist, song, and transpose screens. | implemented |
| `client/src/shared-music-theory.d.ts` | Describes the shared JavaScript transpose function to TypeScript. | implemented |
| `client/public/`, `client/.vscode/` | Hold the favicon and optional VS Code launch settings generated by Angular CLI. | implemented |
| `package-lock.json` | Locks the dependency versions for all npm workspaces. | implemented |
