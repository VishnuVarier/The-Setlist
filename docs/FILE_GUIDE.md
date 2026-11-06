# The-Setlist file guide

This is a practical map of the project. Use the “Change this when…” column when you want to customize behavior or appearance.

## Root files

| File                                        | Purpose                                                                | Change this when…                                |
| ------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------ |
| [`package.json`](../package.json)           | Defines the npm workspaces and root test/build commands.               | You need a new workspace command.                |
| [`package-lock.json`](../package-lock.json) | Locks installed dependency versions.                                   | Normally never edit manually; run `npm install`. |
| [`README.md`](../README.md)                 | Short project overview and setup notes.                                | You want to update the project introduction.     |
| [`devlog.md`](../devlog.md)                 | Development notes by date.                                             | You want to record a decision or lesson.         |
| [`.gitignore`](../.gitignore)               | Prevents dependencies, builds, logs, and secrets from being committed. | You add another generated or private file.       |
| [`.editorconfig`](../.editorconfig)         | Sets two-space indentation, LF endings, UTF-8, and final newlines.     | You want repository-wide editor rules.           |
| [`.prettierrc`](../.prettierrc)             | Sets JavaScript/TypeScript formatting preferences.                     | You want different formatting.                   |

## Documentation files

| File                                                | Purpose                                                      |
| --------------------------------------------------- | ------------------------------------------------------------ |
| [`docs/COMMANDS.md`](COMMANDS.md)                   | Command-line cheat sheet.                                    |
| [`docs/PROJECT_STRUCTURE.md`](PROJECT_STRUCTURE.md) | Directory tree and implementation status.                    |
| [`docs/SERVER_NOTES.md`](SERVER_NOTES.md)           | Explanation of the server request flow and NodeNext imports. |
| [`docs/ACCOUNT_CREATION.md`](ACCOUNT_CREATION.md)   | Registration, hashing, JWT, and MongoDB Atlas account flow.  |
| [`docs/FILE_GUIDE.md`](FILE_GUIDE.md)               | This file: what to change and where.                         |

## Shared music theory

| File                                                                                          | Purpose                                                                                     | Change this when…                                |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| [`shared/package.json`](../shared/package.json)                                               | Defines the `@setlist/shared` JavaScript package and test command.                          | You change its package entry point or tests.     |
| [`shared/text/index.js`](../shared/text/index.js)                                             | `pluralize(count, word)` for "1 song" / "2 songs" (types in `client/src/shared-text.d.ts`). | You change how counts are worded.                |
| [`shared/musicTheory/scales.js`](../shared/musicTheory/scales.js)                             | Chromatic notes, enharmonic aliases, note offsets, and major scales.                        | You add keys, scales, or note naming rules.      |
| [`shared/musicTheory/transpose.js`](../shared/musicTheory/transpose.js)                       | Transposes notes/chords and converts major-scale degrees.                                   | You add chord formats or transposition behavior. |
| [`shared/musicTheory/carnaticWestern.js`](../shared/musicTheory/carnaticWestern.js)           | Converts svaras and western notes for supported ragas.                                      | You add a raga, svara, or octave behavior.       |
| [`shared/musicTheory/index.js`](../shared/musicTheory/index.js)                               | Public exports for the shared package.                                                      | You add a new shared module.                     |
| [`shared/musicTheory/scales.test.js`](../shared/musicTheory/scales.test.js)                   | Tests western scale behavior.                                                               | You change scale behavior.                       |
| [`shared/musicTheory/transpose.test.js`](../shared/musicTheory/transpose.test.js)             | Tests note and chord transposition.                                                         | You change chord parsing or transposition.       |
| [`shared/musicTheory/carnaticWestern.test.js`](../shared/musicTheory/carnaticWestern.test.js) | Tests raga and svara conversion.                                                            | You change Carnatic conversion.                  |

## Server configuration and startup

| File                                                      | Purpose                                                               | Change this when…                                                            |
| --------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [`server/.env`](../server/.env)                           | Local private configuration, including Atlas credentials.             | You change Atlas, JWT secrets, ports, or client URL. Never commit this file. |
| [`server/.env.example`](../server/.env.example)           | Safe template showing required environment names.                     | You add a required environment variable.                                     |
| [`server/package.json`](../server/package.json)           | Server scripts and dependencies, including Socket.io.                 | You add a server package or command.                                         |
| [`server/tsconfig.json`](../server/tsconfig.json)         | Strict TypeScript and NodeNext compiler settings.                     | You change server compiler behavior.                                         |
| [`server/src/config/env.ts`](../server/src/config/env.ts) | Validates environment variables at startup.                           | You add or rename configuration values.                                      |
| [`server/src/config/db.ts`](../server/src/config/db.ts)   | Connects Mongoose to Atlas with explicit `MONGODB_DB_NAME`.           | You change database connection options.                                      |
| [`server/src/app.ts`](../server/src/app.ts)               | Creates Express, CORS, JSON, health, API, and error middleware.       | You add global middleware or a health route.                                 |
| [`server/src/server.ts`](../server/src/server.ts)         | Connects to MongoDB, creates the HTTP server, and attaches Socket.io. | You change startup or shutdown behavior.                                     |

## Server models

| File                                                              | Purpose                                                          | Change this when…                     |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------- |
| [`server/src/models/User.ts`](../server/src/models/User.ts)       | User name, email, password hash, instrument, and refresh tokens. | You change account fields or indexes. |
| [`server/src/models/Band.ts`](../server/src/models/Band.ts)       | Band name and member roles/instruments.                          | You change membership fields.         |
| [`server/src/models/Setlist.ts`](../server/src/models/Setlist.ts) | Setlist metadata, songs, sharing, and creator.                   | You change setlist storage.           |
| [`server/src/models/Song.ts`](../server/src/models/Song.ts)       | Song metadata and instrument-specific views.                     | You change song storage.              |

## Server API layers

| File                                                                                              | Purpose                                                | Change this when…                               |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------- |
| [`server/src/routes/index.ts`](../server/src/routes/index.ts)                                     | Mounts all route groups under `/api`.                  | You add a new route group.                      |
| [`server/src/routes/auth.routes.ts`](../server/src/routes/auth.routes.ts)                         | Register, login, and refresh endpoints.                | You change authentication URLs.                 |
| [`server/src/routes/band.routes.ts`](../server/src/routes/band.routes.ts)                         | Band list/create and member endpoints.                 | You change band URLs or protections.            |
| [`server/src/routes/setlist.routes.ts`](../server/src/routes/setlist.routes.ts)                   | Setlist list/create/update/share endpoints.            | You change setlist URLs or roles.               |
| [`server/src/routes/song.routes.ts`](../server/src/routes/song.routes.ts)                         | Song read/create/view/transpose endpoints.             | You change song URLs.                           |
| [`server/src/controllers/auth.controller.ts`](../server/src/controllers/auth.controller.ts)       | Validates auth bodies and calls auth services.         | You change auth request fields or responses.    |
| [`server/src/controllers/band.controller.ts`](../server/src/controllers/band.controller.ts)       | Handles band HTTP requests.                            | You change band request fields or responses.    |
| [`server/src/controllers/setlist.controller.ts`](../server/src/controllers/setlist.controller.ts) | Handles setlist HTTP requests.                         | You change setlist request fields or responses. |
| [`server/src/controllers/song.controller.ts`](../server/src/controllers/song.controller.ts)       | Handles song HTTP requests.                            | You change song request fields or responses.    |
| [`server/src/services/auth.service.ts`](../server/src/services/auth.service.ts)                   | Hashes passwords and creates/rotates JWTs.             | You change account security behavior.           |
| [`server/src/services/band.service.ts`](../server/src/services/band.service.ts)                   | Contains band business logic.                          | You change band rules.                          |
| [`server/src/services/setlist.service.ts`](../server/src/services/setlist.service.ts)             | Contains setlist business logic and emits live events. | You change setlist rules or live events.        |
| [`server/src/services/song.service.ts`](../server/src/services/song.service.ts)                   | Contains song/view/transpose business logic.           | You change song behavior.                       |
| [`server/src/middleware/auth.ts`](../server/src/middleware/auth.ts)                               | Verifies access JWTs and sets `request.user`.          | You change HTTP authentication.                 |
| [`server/src/middleware/rbac.ts`](../server/src/middleware/rbac.ts)                               | Checks band and setlist membership roles.              | You change authorization rules.                 |
| [`server/src/middleware/errorHandler.ts`](../server/src/middleware/errorHandler.ts)               | Converts validation and application errors to JSON.    | You change API error responses.                 |

## Socket.io live updates

| File                                                                            | Purpose                                                                          | Change this when…                             |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------- |
| [`server/src/sockets/index.ts`](../server/src/sockets/index.ts)                 | Authenticates sockets, joins band/setlist rooms, and broadcasts setlist changes. | You add live events or rooms.                 |
| [`client/src/app/core/live-updates.ts`](../client/src/app/core/live-updates.ts) | Connects Angular to Socket.io and exposes setlist changes.                       | You add client live-update behavior.          |
| [`client/proxy.conf.json`](../client/proxy.conf.json)                           | Proxies `/api` and `/socket.io` to the server during development.                | You change local server ports or proxy paths. |

Socket events currently include:

```text
client -> server: band:join
client -> server: setlist:join
server -> clients: setlist:changed
server -> client: socket:error
```

## Angular client

| File                                                                                                                                              | Purpose                                                                                                                                                                                               | Change this when…                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [`client/src/main.ts`](../client/src/main.ts)                                                                                                     | Bootstraps Angular.                                                                                                                                                                                   | You change application startup.                                               |
| [`client/src/app/app.ts`](../client/src/app/app.ts)                                                                                               | Root component, navigation, and logout.                                                                                                                                                               | You change the application shell.                                             |
| [`client/src/app/app.html`](../client/src/app/app.html)                                                                                           | Header, navigation, and router outlet markup.                                                                                                                                                         | You change top navigation.                                                    |
| [`client/src/app/app.css`](../client/src/app/app.css)                                                                                             | Header and navigation styles.                                                                                                                                                                         | You change header alignment or colors.                                        |
| [`client/src/app/app.config.ts`](../client/src/app/app.config.ts)                                                                                 | Router and HTTP provider configuration.                                                                                                                                                               | You add Angular providers/interceptors.                                       |
| [`client/src/app/app.routes.ts`](../client/src/app/app.routes.ts)                                                                                 | Browser routes and auth guards.                                                                                                                                                                       | You add pages or protect routes.                                              |
| [`client/src/app/core/current-band.ts`](../client/src/app/core/current-band.ts)                                                                   | Remembers the open band so the header shows its name and Songs / Setlists links.                                                                                                                      | You change the header's band display.                                         |
| [`client/src/app/core/auth.ts`](../client/src/app/core/auth.ts)                                                                                   | Login, registration, token storage, refresh, logout, and route guard.                                                                                                                                 | You change account behavior or token handling.                                |
| [`client/src/app/core/api.ts`](../client/src/app/core/api.ts)                                                                                     | HTTP interceptor, API types, and API methods.                                                                                                                                                         | You add or change server calls.                                               |
| [`client/src/app/shared/confirm-dialog/confirm-dialog.ts`](../client/src/app/shared/confirm-dialog/confirm-dialog.ts)                             | Shared confirm dialog: `ConfirmDialogService.open({ title, message, confirmLabel?, requireText? })` returns a Promise<boolean>; the component sits in `app.html`. Use it instead of `window.confirm`. | You need an "Are you sure?" step.                                             |
| [`client/src/app/shared/date-input/date-input.ts`](../client/src/app/shared/date-input/date-input.ts)                                             | Date box that always shows dd-mm-yyyy and hands the page YYYY-MM-DD; helpers are in `shared/date/index.js`.                                                                                           | You change how dates are typed or picked.                                     |
| [`client/src/app/features/auth/auth.ts`](../client/src/app/features/auth/auth.ts)                                                                 | Auth page state and submit actions.                                                                                                                                                                   | You change login/register behavior.                                           |
| [`client/src/app/features/auth/auth.html`](../client/src/app/features/auth/auth.html)                                                             | Login and registration form fields.                                                                                                                                                                   | You add fields or change form labels.                                         |
| [`client/src/app/features/auth/auth.css`](../client/src/app/features/auth/auth.css)                                                               | Auth-page-specific styles.                                                                                                                                                                            | You change auth form layout.                                                  |
| [`client/src/app/features/bands/bands.ts`](../client/src/app/features/bands/bands.ts)                                                             | Loads and creates bands.                                                                                                                                                                              | You change band-page behavior.                                                |
| [`client/src/app/features/bands/bands.html`](../client/src/app/features/bands/bands.html)                                                         | Band form and list markup.                                                                                                                                                                            | You change band fields or buttons.                                            |
| [`client/src/app/features/bands/bands.css`](../client/src/app/features/bands/bands.css)                                                           | Band-page-specific styles.                                                                                                                                                                            | You change band-page layout.                                                  |
| [`client/src/app/features/setlists/setlists.ts`](../client/src/app/features/setlists/setlists.ts)                                                 | Lists a band's setlists (`/bands/:bandId/setlists`) and listens for live changes.                                                                                                                     | You change the setlist list page.                                             |
| [`client/src/app/features/setlists/setlist-create.ts`](../client/src/app/features/setlists/setlist-create.ts)                                     | "Add setlist" page (`/bands/:bandId/setlists/new`).                                                                                                                                                   | You change the new-setlist form.                                              |
| [`client/src/app/features/songs/song-list/song-list.ts`](../client/src/app/features/songs/song-list/song-list.ts)                                 | Lists a band's songs (`/bands/:bandId/songs`) with admin-only delete.                                                                                                                                 | You change the song list page.                                                |
| [`client/src/app/features/setlists/setlists.html`](../client/src/app/features/setlists/setlists.html)                                             | Setlist form, list, and add-song link.                                                                                                                                                                | You change setlist fields or buttons.                                         |
| [`client/src/app/features/setlists/setlists.css`](../client/src/app/features/setlists/setlists.css)                                               | Setlist-page-specific styles.                                                                                                                                                                         | You change setlist-page layout.                                               |
| [`client/src/app/features/songs/song-editor/song-editor.ts`](../client/src/app/features/songs/song-editor/song-editor.ts)                         | "Add song" page (`/bands/:bandId/songs/new`): song fields, lineup, admin-only duration.                                                                                                               | You change song fields or save behavior.                                      |
| [`client/src/app/features/songs/song-editor/song-editor.html`](../client/src/app/features/songs/song-editor/song-editor.html)                     | Song form markup.                                                                                                                                                                                     | You add metadata fields.                                                      |
| [`client/src/app/features/songs/song-editor/song-editor.css`](../client/src/app/features/songs/song-editor/song-editor.css)                       | Song-editor-specific styles.                                                                                                                                                                          | You change editor layout.                                                     |
| [`client/src/app/features/songs/song-view/song-view.ts`](../client/src/app/features/songs/song-view/song-view.ts)                                 | Loads and displays a song.                                                                                                                                                                            | You change song-view behavior.                                                |
| [`client/src/app/features/songs/song-view/song-view.html`](../client/src/app/features/songs/song-view/song-view.html)                             | Song performance markup.                                                                                                                                                                              | You change what performers see.                                               |
| [`client/src/app/features/songs/song-view/song-view.css`](../client/src/app/features/songs/song-view/song-view.css)                               | Song-view-specific styles.                                                                                                                                                                            | You change performance layout.                                                |
| [`client/src/app/features/songs/transpose-widget/transpose-widget.ts`](../client/src/app/features/songs/transpose-widget/transpose-widget.ts)     | Previews and saves key changes.                                                                                                                                                                       | You change transpose behavior.                                                |
| [`client/src/app/features/songs/transpose-widget/transpose-widget.html`](../client/src/app/features/songs/transpose-widget/transpose-widget.html) | Transpose controls.                                                                                                                                                                                   | You change transpose labels or buttons.                                       |
| [`client/src/app/features/songs/transpose-widget/transpose-widget.css`](../client/src/app/features/songs/transpose-widget/transpose-widget.css)   | Transpose-widget-specific styles.                                                                                                                                                                     | You change widget layout.                                                     |
| [`client/src/styles.css`](../client/src/styles.css)                                                                                               | Global buttons, inputs, labels, cards, and page background.                                                                                                                                           | You want to change button colors, shared alignment, fonts, or common spacing. |

## Common customization examples

### Change instrument options

There is intentionally no default instrument. Users must choose one when creating a band or adding a member. Change the dropdown options in [`client/src/app/features/bands/bands.ts`](../client/src/app/features/bands/bands.ts):

```ts
instruments = ['Flute', 'Guitar', 'Cajon', 'Vocals'];
```

The database field is optional in [`server/src/models/User.ts`](../server/src/models/User.ts), so an account can exist without a default instrument.

### Change all button colors

Edit the `button` rule in [`client/src/styles.css`](../client/src/styles.css):

```css
button {
  background: #2563eb;
  color: white;
}
```

### Change only the sign-out button

Edit the `nav button` rule in [`client/src/app/app.css`](../client/src/app/app.css).

### Change one page's alignment

Edit that page's CSS file, for example [`client/src/app/features/setlists/setlists.css`](../client/src/app/features/setlists/setlists.css). Use `display: flex`, `gap`, `justify-content`, and `align-items` for layout changes.

### Change the database name

Edit only this value in [`server/.env`](../server/.env):

```env
MONGODB_DB_NAME=the-setlist
```

The server passes this value explicitly to Mongoose in [`server/src/config/db.ts`](../server/src/config/db.ts). Do not remove it or MongoDB may use an unintended default database.

### Add a new API endpoint

Add the endpoint in the relevant file under [`server/src/routes/`](../server/src/routes/), validate input in a controller under [`server/src/controllers/`](../server/src/controllers/), put database/business logic in [`server/src/services/`](../server/src/services/), then add the matching HTTP method in [`client/src/app/core/api.ts`](../client/src/app/core/api.ts).

### Add a new live update

Emit the event from a server service, define the room and listener in [`server/src/sockets/index.ts`](../server/src/sockets/index.ts), then consume it through [`client/src/app/core/live-updates.ts`](../client/src/app/core/live-updates.ts).
