# The-Setlist permissions

The server uses the same role matrix for every protected write. A viewer is always read-only.

| Action                                          | Admin |      Member      | Viewer |
| ----------------------------------------------- | :---: | :--------------: | :----: |
| View bands, members, setlists, songs, and views |  Yes  |       Yes        |  Yes   |
| Invite members / change roles / remove members  |  Yes  |        No        |   No   |
| Accept/decline invites sent to your own email   |  Yes  |       Yes        |  Yes   |
| Delete your own account (not while sole admin)  |  Yes  |       Yes        |  Yes   |
| Edit band name, photo, instruments or defaults  |  Yes  |        No        |   No   |
| Delete band, songs, or setlists                 |  Yes  |        No        |   No   |
| Create songs                                    |  Yes  |       Yes        |   No   |
| Create/edit setlists and add/remove songs       |  Yes  |       Yes        |   No   |
| Save a setlist-specific key                     |  Yes  |       Yes        |   No   |
| Edit assigned instrument view                   |  Yes  | Yes, if assigned |   No   |
| Edit any instrument view                        |  Yes  |        No        |   No   |
| Set duration / lineup / original key            |  Yes  |        No        |   No   |

Section writes (`POST/PATCH/DELETE /api/songs/:id/views/:instrument/sections...`) and `PATCH /api/songs/:id/views/:instrument/guitar` (guitar views only: `capo` 0–11 and/or `tone` note, max 200 characters) follow the view rule above. `DELETE /api/songs/:id`, `DELETE /api/songs/:id/views/:instrument` (removes a whole notation) and `DELETE /api/setlists/:id` are admin-only (`deleteSong`, `deleteView`, `deleteSetlist`); deleting a song also removes it from the band's setlists. `PATCH /api/bands/:id/members/:userId/instrument` sets or clears (`null`) a member's default instrument and uses the `editBand` permission. `PATCH /api/songs/:id/structure` (`title`, `artist`, `tempo`, lineup, `originalKey` and/or `durationSeconds`; `null` clears tempo or duration) is admin-only.

Tabs per performer: every view route takes `?performer=<userId>`. Members edit only their own performer tab (`editView`); admins edit any tab, including "[Former performer]" and "[Unassigned]" legacy views (`editAnyView`), and only admins delete one (`deleteView`). A `performer` not in the lineup for that instrument is rejected (400) unless an admin edits an existing former-performer tab.
`PATCH /api/songs/:id/views/:instrument/assign` (`{ performerId }`) gives the unassigned legacy view to a performer of that instrument (admins: anyone; members: only themselves); 409 if that performer already has content (the client then offers "Copy to", which appends sections).
`PATCH /api/songs/:id/views/:instrument/guitar` also takes `chordMode` (`sounding`/`shapes`, chord tabs only) and `writtenCapo` (0–11, ignored in sounding mode); `capo` 12 is stored as 0. Song titles (`divider` sections) need a `customTitle` (400 "A song title needs a name"), note max 120.
`DELETE` / `POST /api/songs/:id/notations` (`{ instrument, performerId }`) delete (view + `removedNotations` entry) or add back a performer's notation tab; both are idempotent. Admins any performer, members only their own `performerId`, viewers 403. The pair must be in the lineup (delete also accepts a stranded view).
`POST /api/songs/:id/notations/move` (`{ instrument, performerId, toInstrument }`) moves a performer's view to another instrument they play; 409 if the target has content (the client then offers "Copy to"). Same permissions.
Lineup saves (`PATCH /api/songs/:id/structure`, admins) move a performer's notation along with a single instrument change and return `lineupChanges { moved, conflicts }`; duplicate performer/instrument entries are rejected (400).
`POST /api/songs/:id/capo-step` (`{ delta: -1 | 1 }`) moves every guitar tab's capo in one atomic update, wrapping 0–11, only while `capoLinked`; `PATCH /api/songs/:id/capo-link` (`{ capoLinked }`) turns the link on/off. Both: admins always, members only if they perform on the song, viewers 403. The shown capo follows the setlist transpose ((base + t) mod 12 when base > 0); stored chords and the saved capo never change.
The client copies song titles to other tabs and copies a tab's sections only into tabs the user may edit; the server still checks every write.

`POST /api/setlists/:id/songs` (`{ songIds }`, 1 to 100, no repeats) adds several songs at once using the `editSetlist` permission, so admins and members can use it and viewers get 403.
Every song must belong to the setlist's band (400 otherwise); songs already in the setlist are skipped and reported.

The server implementation is centralized in [`server/src/permissions.ts`](../server/src/permissions.ts), with resource membership checks in [`server/src/middleware/rbac.ts`](../server/src/middleware/rbac.ts). The client only hides or disables controls; it is not the security boundary.

People join a band only by accepting an invite (`/api/bands/:bandId/invites`, admin only, 20 per band per hour); there is no direct add-by-email. `DELETE /api/account` re-checks the typed email and the last-admin rule on the server (5 attempts per user per hour); a deleted user's tokens get 401.

A band must always retain at least one admin. Role changes and member removal reject an operation that would remove the last admin.

## Accounts (invite-only)

- There is no self-registration; an administrator creates accounts. Users have `disabled` and `mustChangePassword` flags.
- `requireAuth` and socket auth reload the user on every request: deleted or disabled users get 401 at once; a disabled user with the right password gets 403 at login and refresh tokens are revoked.
- While `mustChangePassword` is true, every authenticated endpoint except `POST /api/auth/change-password`, `GET /api/auth/me` and `POST /api/auth/logout` returns 403 `{ code: 'PASSWORD_CHANGE_REQUIRED' }`.
- Deleting your account needs the typed email and your current password (checked on the server).
