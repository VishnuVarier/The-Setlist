# TASKS.md

Work through the tasks in order. Do ONLY the first unchecked task, then tick its box, update "Current state / next steps" in CLAUDE.md in one line, and stop. Run the end-of-task checks from CLAUDE.md. Reply in max 8 lines and say whether the database needs a reset.

- [x] **1. Server: per-section endpoints, role checks, deletes** (server only; client only for type fixes)
  1. Under /api/songs/:id/views/:instrument add: POST sections (type, optional label, content; server generates id/order), PATCH sections/:sectionId (label, content), DELETE sections/:sectionId (renumber order), POST sections/reorder (ordered id list). Creating the first section creates the view (default type: guitar=chords, flute=notes, vocals=lyrics, other=notes).
  2. Role rules via can(): viewers 403 on all writes; members only for instruments they are assigned to in this song's lineup; admins any. Check every song/section/view write path.
  3. Add DELETE /api/setlists/:id (admin only) and DELETE /api/songs/:id (admin only). Deleting a song removes its entries from all setlists of the band and renumbers order. Emit the existing live-update event.
  4. Update docs/PERMISSIONS.md and the route list in docs/PROJECT_STRUCTURE.md in 2-3 lines.

- [x] **2. Song page read mode** (client/src/app/features/songs/song-view/* only)
  1. Render each instrument's sections as "Verse:" heading (label, or type capitalized, plus ":") then the content with line breaks kept, blank line between sections; monospace for chords views.
  2. Tabs: one per lineup instrument plus any instrument with a saved view; the user's own assigned instrument first. An assigned instrument with no sections shows "No sections yet".
  3. Chord transposition stays as is (guitar only).

- [x] **3. Song page Edit mode** (song-view files and song api calls)
  1. Read mode shows no edit controls. A page-level "Edit" button (admins and members; viewers never see it) switches to edit mode.
  2. Edit mode shows: transpose + "Save new key" (admin/member; only with ?setlist=<id>, otherwise the note "Open this song from a setlist to save a key."), lineup add/remove (ADMIN ONLY), duration m:ss input (ADMIN ONLY; shared parse/format helpers; "--:--" when unset), and per tab add/delete/reorder sections and edit content using the chunk 1 endpoints (members only in their own assigned instrument's tab, admins any).
  3. One Save and one Cancel at top and bottom. Save persists, shows a success message and returns to read mode. Cancel discards and returns to read mode. Remove the old per-view "Edit my view" button. Warn about unsaved changes when leaving.
  4. Send only changed fields; lineup userId must be a string id.

- [x] **4. Display fixes** (client display only)
  1. Date: no leading zero ("1 Nov 2026"); update the shared helper, its .d.ts and its test.
  2. Duration: if no song in a setlist has a duration show "Duration not set"; else total m:ss (h:mm:ss over an hour) + " + N without duration". A song without duration shows "--:--".
  3. Plurals everywhere ("1 song", "2 songs", "1 member") through one shared helper.
  4. Song cards: title, artist, key, duration and performers inside one card, " · " separators, same small muted font; fix text spilling outside the card in the CSS.

- [x] **5. Dialogs and delete actions**
  1. Shared confirm-dialog component (title, message, Cancel, red Confirm; closes on Cancel/Escape/backdrop; not window.confirm). Replace every window.confirm in the client with it.
  2. Delete band: dialog requires typing the band's name to enable Confirm.
  3. Delete setlist (admin only; songs stay) using the chunk 1 endpoint, then go back to the band's setlists page.
  4. Delete song from the band (admin only; button on the library card and in song edit mode); dialog says it is removed from every setlist.
  5. Edit setlist details form (admin/member): name, venue, date (YYYY-MM-DD input), Save/Cancel, success message; hidden for viewers.