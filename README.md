# stern-archive

Safari on iOS 12 can use the main app and its native video player. Older
browsers that cannot run the main app are sent to `legacy.html`, which
provides a simplified archive catalog and basic MP3 playback. Legacy mode does
not include podcasts, video, history sync, or editor features. Legacy playback
depends on Internet Archive being reachable and on the device supporting MP3.

Listening history saves each archive episode, podcast episode, and audiobook chapter
in the browser's local storage. Open History to resume an item or play a finished
item again. Audio players include seeking, 30-second skips, playback speed, and
volume controls. History is local to the browser and device; clearing site data
removes it unless you sign in to sync it. On the History page, create an account
or sign in on each device to sync archive, podcast, and audiobook positions.
Existing local history is merged into the account on sign-in. Playback stays
available offline; pending changes sync when connectivity returns. The most
recently updated position wins, including rewinds, so device clocks should be
correct. Use **Clear history** to clear your account history across devices;
this requires a successful sync first. Signing out leaves account history in a
separate local cache and switches the browser back to local-only history.
Previously saved archive and audiobook positions are used when those items are
opened. Playback requires access to the original archive or podcast feed.

To enable history sync, a Supabase administrator must apply
`database/listening-history.sql` in the SQL editor and enable email/password
authentication. Configure email confirmation and the Supabase site/redirect URL
for the deployed site. Sync stores item titles, source URLs, playback positions,
and completion status in the account. Row-level security restricts history to
its owner. Editor access remains separately controlled by the editor allowlist.

## Video

The Video page lists archives and reads each item's MP4 files directly from
Internet Archive. Choose an archive, then select and play a video; use the search
box to filter its file list. The page moves to the player when you open an
archive or select a video. Its embedded Archive.org player and original page
are also available. Availability and playback depend on Internet Archive; video
playback is not included in the site's listening history.

To enable shared video archives, a Supabase administrator must first apply
`database/library-editors.sql` (if not already applied), then apply
`database/video-archives.sql` and `database/video-archive-management.sql` in
the SQL editor, followed by `database/video-archive-categories.sql`. The
management migration moves the built-in 1998 archive into the
shared list once, preserving existing shared entries. Sign in on the Video page with
an authorized editor account, choose **Add video archive**, and provide an item
URL (details or download) or ID, a display name, and optionally a category.
Type a new category name or choose an existing one; archives without a category
appear under Uncategorized. Categories are shared and disappear when no archives
use them. All visitors can browse added archives. Authorized editors can edit or remove any listed archive,
including the original 1998 entry, without changing or deleting the Internet
Archive item. If the shared database is unavailable, the page reports the error.

## Shared archive library

Archives are grouped by category and sorted by year, oldest first; entries without
a year appear last. Entering a new category when adding an archive creates it.
Shared changes require an authorized Supabase email/password account. Editors can
edit or remove any listed archive; defaults are hidden when removed, and editing
a default replaces its library entry without changing the original audio.
Existing browser-only custom archives remain on that browser and can be removed
there by an authorized editor. Deleting a default archive hides it from the shared library, and deleting
any entry does not delete the original audio.

Before enabling shared editing, a Supabase project administrator must:

1. Apply `database/library-editors.sql` in the Supabase SQL editor. It replaces
   the existing `custom_library` row-level security policies, so review any
   existing integrations before applying it.
2. Create the editor's account in Supabase Auth, then authorize its user ID in
   the SQL editor with `insert into public.library_editors (user_id) values
   ('USER_UUID');`.    Repeat for each authorized editor. Only a database admin can
   change this allowlist; signing up alone does not grant editing access.
3. Sign in on the archive library page using that account.

Until the migration is applied, the old database policies remain in force and
shared editing is not enabled by this interface. The migration is required to
enforce editor authorization at the database, not just in the browser. Reapply
`database/library-editors.sql` after pulling updates that add shared podcasts;
it creates the shared podcast table and editor-only write policies. On an existing
installation, use `database/shared-podcast-management.sql` to restore podcast
update and delete permissions without rerunning the broader migration.

## Shared podcasts

Podcast feeds added from the Podcasts page are shared with everyone. Sign in
there with an authorized editor account, choose **Add podcast**, and enter the
podcast name and its HTTP(S) RSS feed URL. The built-in feeds remain in
`podcasts.json`; feeds added through the page are stored in Supabase. Editors can edit or delete
those shared feeds; built-in feeds in `podcasts.json` are not editable on the page.
Audiobooks remain live Archive.org search results and are not managed by this app.

Browsers can only read remote feeds whose hosts allow cross-origin access. The
Corbett Report feed has an optional, feed-specific Supabase Edge Function fallback
for when direct browser access fails. To enable it, deploy
`supabase/functions/corbett-feed/index.ts` as an Edge Function named
`Corbett-feed` (case-sensitive) in the same Supabase project. For a dashboard deployment, create
the function via the editor, paste in that file's contents, and disable JWT
verification for the function so visitors can read the public feed. The CLI
configuration in `supabase/config.toml` also disables JWT verification for this
function. This public function can fetch only that hard-coded feed; it is not a
general-purpose proxy. Supabase usage limits and costs apply. Other feeds still
need to allow browser access.