<!-- Moved out of CLAUDE.md on 2026-11-02. Read on demand. A dated work log, oldest first:
     later sections supersede earlier ones, and SUPERSEDED notes mark what changed.
     Check the code before trusting a detail. -->

# Ad sets, review links, sharing, Drive, sign-in and roles

# CAS HAS AN AD SETS WINDOW — MAIN FOLDER › AUDIENCE › VARIANT › PLATFORM › TYPE

By request (2026-10-08), reshaped three times the same day; this is what ships. **Ad sets** in the
HOME PAGE sidebar (Library, under Recent) opens `.as-ov` (z 200, over the splash's z 60). All
SHELL code — `Component.asOpen / asScan / asVals`, instance fields `_as` / `_asBig` / `_asUrls`,
one state flag `adSetsOpen` — so nothing touches project state, undo or the engine.

- **A project is a folder holding a `.adstudio.json`**, the source folder or up to three levels
  under it (`AS_SKIP` folders, `Variant X` and `YT Demand Gen` are not searched). It reads FILES,
  never re-renders.
- **The grouping is the user's stated order of importance:** Main folder = the first folder under
  the source folder (Local / International / International EUR — the meta-ad-design-copy Drive
  layout; `rank()` puts those three first in that order), Audience = the folder(s) under it
  (Family / Investor), or the campaign name when the project sits at depth 0 or 1. **Projects
  that land on the same Main/Audience MERGE**, so a Meta export and a YouTube export of the same
  audience share one Variant A card, each under its platform pill.
- **Only `_Variant X_feed|story|square_1x1|vertical_9x16|landscape_1.91x1|portrait_4x5`**, letter
  matching the folder, from `Variant X/` and `YT Demand Gen/Variant X/` (`CampaignStudio.YT_DIR`).
  Newest file per kind wins. **A size not exported is not shown** — no dashed placeholders — and
  an empty row, platform, variant, audience or main folder is dropped. If export names change,
  the regex and `KIND` table in `asScan` are the second place they live.
- Type sizes step down with importance: main 24/600, audience 17/600, variant 14.5/600, platform
  a 12/600 pill, type 12.5/500 in ink-2, then dimension · size at 10.5 in dim.
- **Horizontal, by request:** a main folder is one strip — audiences side by side (`.as-auds`,
  a rule between them), variant cards side by side, Meta and YouTube side by side inside a card
  (`.as-plats`); the strip scrolls sideways. `--as-h` clamp(180px, 30vh, 340px) on `.as-stage`;
  Square|Vertical at `--as-h`, Landscape|Portrait at `.5766 × --as-h` so both rows are one width.
  Below 760px everything stacks.
- Opening is a click, so it calls `folder.ensure()` first. Object URLs are revoked on rescan,
  close and unmount. Esc closes the enlarged image, then the window.
- **Never put an apostrophe in a single-quoted note string** — `YouTube's` in one killed the whole
  logic class at boot.
- **Testing trap:** the pane cannot open `showDirectoryPicker`; set `providentFolder.handle` to the
  origin-private file system (`navigator.storage.getDirectory()`). Its `name` is `''`, which is
  why `_as.has` — not the name — says a folder is set.

**Refined 2026-10-12:** section 30's CSS is ONE block now (three passes of overrides had left
rules for retired markup — `.as-proj`, `.as-more`, `.as-miss`, `.as-t-x` — all gone). The main
folder's heading is sticky; the strip snaps to an audience; a tile lifts a 2px `--ps-link` ring on
hover; each variant card states its image count; the platform pill carries a dot. The lightbox is a
pinned dark viewer with a breadcrumb (`t.ctx`), an `n of N` counter, Close, and Previous / Next
buttons plus ←/→ (`_asList` is every tile in scan order). Contrast over the overlay: 0 failures in
both themes; no overflow at 390.

**SEE DETAILS (2026-10-12):** under each platform's images, `Component.asCard` adds a **See
details** button carrying `mtCheck` / `ytCheck`'s badge; it opens `.as-det` (z 2, under the
lightbox; Esc closes it first) with the image, format buttons and the Publish tab's own check list
(`.yt-checks`), read from the saved `.adstudio.json`. An Ad-Library-style mock-up with Meta
analytics was built first and REJECTED the same day ("not to that extent") — the images are plain
exports with no link to a live ad, so neither the mock-up nor `meta-insights.py` exists.

**THE GOOGLE DRIVE LINK WAS REMOVED (2026-10-14), by request** — `driveDir`, `driveId`, `asDriveGo`, the API-key field and its CSS are gone; the panel is the drop zone alone. What follows about Drive is history.

**VIEW ANY FOLDER (2026-10-13):** the home page (under "View ad sets") and the Ad sets window
(bar button "Drop or link a folder") carry one `.as-src` panel. You can drop a folder anywhere on
`.p-br` or `.as-ov`, or paste a Google Drive folder link. `this._asSrc = {kind, handle, name}`
overrides the source folder for `asScan` only; `asUseSource` goes back, and the source folder is
never changed. Both sources are stand-ins for a directory handle: `entries()`,
`getDirectoryHandle()`, and a file's `getFile()` plus `modified`. `Component.entryDir`
(webkitGetAsEntry fallback) and `Component.driveDir` (Drive API v3, `?alt=media`). The scan now
picks the newest json by date before downloading and downloads only the tiles it shows. **The
Drive API key is per computer** (`localStorage['provident-drive-key']`, never in the repo), and
the folder must be shared as "Anyone with the link". `asDrop` reads `getAsFileSystemHandle()`
synchronously inside the event. `asDragOver` reacts only to `types` containing `Files`. Verified:
an OPFS tree dropped through `asDrop`, Drive with a mocked fetch (7 list calls, 2 downloads, key
saved, bad-key error shown), 0 contrast failures in both themes, and it fits at 390.
**Not exercised against the real Drive API or a real OS drag** (the pane cannot start either). Fix pass the same day: the drop zone is a
button (`asBrowse`: `showDirectoryPicker({mode:'read'})`, else a `webkitdirectory` input rebuilt by
`Component.filesDir`; the input is hidden by CSS because DC drops the boolean `hidden`); with
nothing to show, the panel IS the screen — no bar toggle (`asPanelBtnOn`) and no duplicate note
when no folder is set; the note and panel share the 880 column.

**SPEED (2026-10-14), after "it takes longer to load than usual":** the scan was one file at a
time, decoded every full-size export with `createImageBitmap` just to print its size, parsed each
whole `.adstudio.json` (photos included) for its state, and showed the full-size PNGs as tiles —
60 tiles was ~2 GB of decoded pixels. Now: the walk and each project's Variant folders run in
parallel (`found` sorted by path afterwards so a shared slot is still decided in path order);
`Component.asDims` reads PNG / JPEG / WebP size from the header; `Component.asState` parses only
the prefix up to `,"images":` (the file is written `{app, v, state, images}`, falls back to a
full parse); Files are read six at a time (`asPool`); tiles show `t.thumb`, a 640px-tall WebP
made in the background four at a time (`asThumbs`), while `t.url` (the full file) stays for the
enlarged view and See details. Measured on 60 exports (2160² and 2160×3840 PNGs) in headless
Chrome: **1,160 ms -> 50 ms to a laid-out window**, thumbnails done ~1.2 s later. Splash and editor
load were measured too and had not regressed (~0.35 s to the template cards in a fresh profile).

Verified on a stand-in tree: Local › Family (Meta A + B, YouTube A with Square and Landscape only),
Local › Investor (Meta A), International › Family (YouTube Landscape only) — Local first, the two
platforms merged under Variant A, missing YouTube sizes absent, no placeholders.

# AD SETS IS ONE AUDIENCE AT A TIME, WITH AN EDIT TEXT LAYER THAT WRITES BACK (2026-10-15)

By request ("the layout looks confusing … integrate the copy section … any text I change
auto-saves to the .json connected to those jpgs and auto-exports the new images … a top
level layer to focus on text change"). CAS only, section 36 of the sheet; chrome plus the
shell — no `ops.push` / renderer line moved.

- **Layout:** the nested sideways strips are gone. `.as-body` is a list of audiences on the
  left (`asNav`, grouped by main folder; `_asSel` is the selected `main\u0001aud` key, kept
  across rescans) and ONE audience on the right (`asSel`), its variants as rows (`.as-vrow`),
  Meta and YouTube side by side in a row. "See details" became an **Ad text** button beside the
  platform label. The nav's red dot (`au.bad`) is `card.need` — Meta text only counts once
  `mtUsed`, since it is optional.
- **`Images | Edit text`** (`.as-mode`, `_asMode`, remembered in `adstudio-as-mode`) is the
  top-level switch. Edit text (`aeVals` / `_ae`) shows the selected project's copy fields (the
  Copy view's `.cw-f` markup, text only — no add/remove/move of components) beside fresh renders
  of every image it exported.
- **Write-back:** `asScan` keeps each project's json handle (`jsonH`, `fname`) and `p.outs` — the
  newest file per variant and job, banners included (`reOut`). An edit goes through
  `C.writeMod(ae.st, …)`; 1.5s later `aeSave` writes `{...doc, state}` into the json (its
  `images` untouched) and re-renders each out with `buildOps` + `rasterFile` at
  `exportScale(sk, st)`, writing over the SAME handle in its own format. `Component.aeSize` maps
  a job back to a size (`landscape_1.91x1` is `yl` on a YouTube project, `ls` on Meta).
- **`loadAssets(state, own)`** takes an optional photo map — the json's `images` — so a project
  that is not open renders with its own photos, never the store's. `buildOps` reads only the
  state it is handed (checked); `applyFont` is restored to the open project after every render.
- **Guards:** a json with no `adstudio-bg-*` photo saves words only (re-exporting would drop the
  photos); a stand-in folder (Safari/Firefox entries, folder upload) is read-only (`aeCan` 'no');
  a dropped or picked real handle asks once (`aeAllow` → `requestPermission` readwrite); every
  exit (switch audience, back to Images, Refresh, Close) flushes a pending save first; after a
  save `_asStale` makes Images rescan. If the edited project is the one open in the studio
  (same `pid`), a note says the open copy will not see it.
- Verified on an OPFS stand-in folder with a two-variant project: typed into Heading with the
  keyboard → json updated with photos kept, 4 JPEGs re-written showing the new headline, Images
  refreshed; no console errors; no overflow at 390; 0 contrast failures in both themes.
- **Not done:** the Publish text (Meta / YouTube) is not editable here; `_Meta upload.json`'s byte
  sizes are not refreshed; recents keep their own older copy.

# AD SETS › DETAILS IS AN AD ANALYSIS, NOT THE META TEXT CHECK (2026-10-15)

By request ("forget about the meta ads repo … Marketing angle, Audience, USP, Copy ratio to
image"). The per-platform button is **Details** (no badge); the panel's right column is four
sections (section 37 of CAS's sheet, `.as-an*`). Chrome and shell only — no artwork line moved.

- **`Component.adRead(st, vi, ctx)`** reads the saved state's own words (no service, no model):
  the visible modules of that variant in reading order. `AN_ANGLES` is seven keyword families;
  **each component scores an angle ONCE** (hero 3, hook 2, eyebrow/cta/price/tags 1.5, spec/list
  1.2, else 1) — scoring per match let four distance facts outvote an office headline. The
  quote shows the matched words. Audience = market and segment from the folder path (`ctx`),
  currency from the copy, "copy speaks to" from the angles (+ investors when the folder says
  so). USP = tags, key facts ("20 mins · Downtown"), bullets, hook lines, the price line and
  the eyebrow as Location, de-duplicated.
- **Copy ratio** = `copyRatio(st, vi, sk)`: the export's own `buildOps`, every op except image /
  grad / blur and full-canvas rects, boxed through `CampaignStudio.opBox` and unioned on an 8px
  grid, per format (Feed / Story…). Measured against `COVER_MAX` (40), a marker on the bar.
  It is AREA, not the editor chip's band height, so the two numbers differ.
- The card carries its project (`card.proj`); the state is normalised once per card and the
  ratio is cached per shape (`card.an`). `applyFont` is restored after measuring.
- Verified on an OPFS stand-in of the reported ad: angle Workspace and business (also location,
  payment plan, Golden Visa, launch), USD investor audience, 8 USPs, Feed 31% / Story 24%; no
  console errors. `card.checks` / `mtCheck` are still computed and now unread here.

**Edit text previews are larger (2026-10-15, by request):** `.ae-shot` is `clamp(260px,46vh,520px)`
tall (landscape and banners `clamp(180px,28vh,320px)`), the form column 460, the preview column no
longer sticky (a tall preview pinned under the bar hid its own bottom), and `aePreview` renders at
`min(1, 1100 / long side)` so the larger shots stay sharp on a retina screen.

# AD SETS OPENS A GOOGLE DRIVE FOLDER LINK, READ AND WRITE (2026-10-15)

By request ("build option 2 and write the admin setup"). The Drive box sits under the drop zone
in both `.as-src` panels (section 38). Admin steps: **`docs/google-drive-setup.md`**.

- **Sign-in is Google Identity Services, token model** (`accounts.google.com/gsi/client`, loaded
  only when the box renders, so the click's popup is not blocked). No secret, no server. Scope is
  full `drive` — a folder opened by LINK has to be listed and its files overwritten, which
  `drive.file` cannot do — on an **Internal** app, so only providentestate.com accounts sign in
  and no Google review applies.
- **The client ID**: `Component.DRIVE_CLIENT_ID` (empty until the admin sends one — it is a
  public value, safe to commit) or `localStorage['provident-drive-client']` pasted per computer.
  The token lives in memory only (`Component._gdTok`, 1h); it is never stored.
- **`Component.gdDir(id, name)` is a directory stand-in**, the shape `asScan` already reads, plus
  a file `createWritable()` that PATCHes a new revision of THAT file (`upload/drive/v3/files/<id>
  ?uploadType=media`) — same id, same share link. Listings are cached 3s so Refresh sees new
  modified times; shortcuts to folders are followed; shared drives supported.
- **Edit text needed no new path**: `aeCan` reads the root's `queryPermission` (token valid →
  granted) and `aeAllow` calls `requestPermission` (→ sign-in popup, from the click). A 401 or an
  expired token throws `gdAuth`, which sets `ae.can = 'ask'` and shows *Sign in with Google*.
- Verified with Drive's REST API stood in by a fetch mock: the link opened, the tree listed (all
  calls carried the bearer token), the json and the feed JPEG downloaded, an Edit text change
  PATCHed the json (photos kept) and the JPEG; an expired token showed the sign-in panel; no
  client ID showed the paste field; the real GIS library loaded. **The real Google sign-in and
  the real Drive API were not exercised** — no client ID exists yet.

# SHARED EDIT LINKS — CAS AND OPS, ON A VERCEL FUNCTION (2026-10-23)

By request: a link others open to view AND edit a project, a right-side panel of who changed
what, and a name asked of everyone who opens it. **Share › Share an edit link** in both studios.
Admin setup (connect Upstash Redis to the Vercel project once): `docs/share-links-setup.md`.

- **`api/share.py`** is a stdlib Python Vercel function on Upstash Redis REST, reading
  `KV_REST_API_URL`/`TOKEN` (or `UPSTASH_REDIS_REST_*`) from the environment — never the repo.
  Keys `sh:<id>:meta|state|rev|imgs|log` plus `img:<hash>:<i>` photo parts (~0.9 MB each, because a
  Vercel request is capped near 4.5 MB). A save is ONE Lua `EVAL`: compare `base` with `rev`, write,
  bump, apply the photo map, and append the log entry or, in the same burst, REPLACE the last one.
  A stale base answers 409. 180-day TTL refreshed by every save and open. `tools/share-dev/serve.py`
  serves the repo with an in-memory store (`SHARE_DEV=1`) for testing.
- **`share-link.js`** (after studio-base.js in both `<head>`s) patches `StudioBase.prototype`: the
  shells call `eng.shareInit()` in `componentDidMount` and merge `eng.shareVals()` into renderVals.
  The panel, the pill and the name dialog are plain DOM it builds itself (styled with `--ps-*`
  tokens), outside React — no markup per document beyond the Share panel's one button.
- **A tab's link is in sessionStorage** (`provident-share:<app>`, plus `-base` and `-log`) with the
  project's **pid**; a tab that opens another project has another pid, so the link stops there and a
  new project can never be saved over a shared one. Opening a link goes through
  `loadSessionFile({clean:true})`, so a link for the other studio hands over like a session file.
- **Sync:** a 1s tick compares `canon(shPub(state))` with the last synced state (CANONICAL — the
  studios' load rebuilds objects in another key order, which first read as a change on every
  open); 2.5s after the last edit it uploads changed photos (followed through a new
  `image-slots-change` event and `ImageSlot.getRec/putRec/slotIds` in image-slot.js) and saves. A
  409 pulls, `StudioBase.merge3(base, mine, theirs)` (field by field, id-keyed lists by id; same
  field = mine), and retries. A 12s poll (visible tabs only) pulls the same way, writes remote
  photos with `putRec` under an `applying` flag so they are not sent back, and clears undo.
  `LOCAL` keys (screen, selection, active slide, export pick, story view, guided step, hubPost) are
  never sent or overwritten.
- **The log** reads like the copy changelog: CAS words through `copyFlat(copySnap())`, OPS words
  from `FIELDS` per slide id, plus "Changed the design / layout / a setting" per page and photo
  lines named from the slot id. Edits within 90s are one entry (`shBurst`).
- **An open panel takes 340px from the workspace** (`html.shl-open .p-body{margin-right}`, plus the
  guided screen, the Copy view, the panel bar and the sheets); it hides on the splash and picker.
- **Limits, stated to the user:** no sign-in (the link is the key); the same field edited by two
  people at once goes to whoever saved last; undo is local.
- **CAS shares the Ad sets VIEW** (2026-10-23, by request; OPS keeps the project link). **Share
  these ad sets** in the Ad sets bar (`asShareOn`) calls `window.providentAdSetsShare.create(shell)`
  (share-link.js): app `provident-ad-sets`, state `{kind:'adsets', root, projs:[{id:'p<n>', path,
  fname, app, v, st, photos:[slot], files:[{id:'f<n>', path}]}]}`, store pictures `p<n>-<slot>`
  (the photo record) and `f<n>` (a 1600px JPEG preview `{u}`). The opener's view is a STAND-IN
  FOLDER (`AsShare.build`, the gdDir shape) handed to `shell.asView({kind:'share', share})`, so
  asScan, Edit text and Download all run unchanged. Its json `getFile` is the state only;
  **`getFull`** fetches the photos (aeSync prefers it). A json write diffs `copyFlat` words per
  project into the log ("Family · Ad copy · Heading"); an image write is shrunk and uploaded; one
  save 1.5s after the last write, merge3 on a 409. A pull rescans unless someone is mid-edit.
  `#share=` of that app in OPS hands over to CAS (`goCas`). Panel over `.as-ov` via `html.shl-as`.
  Verified on the dev server: share, join as a second name, an Edit text change logged, the
  preview re-rendered and the other tab's tile updated.
  **Upload speed (2026-10-23):** nearly all of a link is the projects' photos at export grade
  (up to 3840px, 3-5 MB each; the first real link was ~170 parts for 46 photos). `slim()` sends a
  raster photo at `PHOTO` 2000px as WebP .82 (alpha kept), and uploads are keyed by content hash
  with a shared promise, so a photo several projects share goes up once even at 6 in parallel.
  Measured on a 2-project fixture with 8.4 MB photos: 35.3 MB / 46 requests -> 5.1 MB / 12.
- Vercel's Python runtime treats a module-level `app` as WSGI: the dispatcher is `route()`. The
  store's variables are found by suffix too (`STORAGE_KV_REST_API_URL`), and a not-connected
  answer names the store variables the deployment sees.
- Verified on the dev server with two tabs in both studios: create, open with a name, real typing
  syncing, a concurrent edit on a stale base merged (both kept, rev 4 to 6), a replaced photo
  arriving byte-correct and not re-uploaded, a CAS link opened from an OPS tab handing over, and
  the panel at 0 contrast failures in both themes. **Not exercised against real Upstash or Vercel.**

# THE AD SETS BAR HAS ONE PRIMARY AND ONE FOLDER GROUP (2026-10-23)

By request ("fix these buttons, add some hierarchy, use icons"). The labels used to wrap to two
lines. Now **Share / Copy link** is the one `.p-btn`. The folder controls form one `.p-tgrp.as-srcgrp`:
**Drop folder** (toggles the drop area), **Choose folder / Open folder**, and an icon-only
**Refresh**. A hairline (`.as-bar-sep`) sets off a round icon-only **×** Close. Every button has a
Material Rounded icon and `white-space:nowrap`. The title truncates instead of the buttons.

The "Viewing the shared…" chip is gone, because the subtitle names the source now: `asSub` starts
"Shared / Google Drive / Folder <name>". `asViewingOn` and `asViewing` are computed and unread.
Below 760px the bar stacks: title plus × on the first row, then Images | Edit text at full width,
then the group, then Share.

Verified at 1440, 1024 and 390 with no overflow and no wrapped label. Bar text contrast is 6.47 to
18.28 in dark. Chrome only.

# AD SETS SAVES SHOW UP IN IMAGES; OFF-SCREEN VIEWS COST NOTHING (2026-10-26)

Reported as "if you save a change it doesn't reflect on the files". Reproduced on an OPFS
fixture, three causes, all fixed:

- **Images was never rescanned after an Edit text save that was still exporting.** `aeFlush`
  resolved at once when the save was mid-export (`dirty` is cleared when a save STARTS), so
  `asSetMode('images')` saw `_asStale` false, and nothing rescanned when the save later set it.
  The tiles kept the old `File`s, which a rewrite makes unreadable, so **Download** failed with
  "Could not zip" too. Now `aeSave` returns one promise per run (`ae.run`, through `aeSaveRun`)
  and `aeFlush` returns it even when nothing is dirty; `asFresh()` (flush, then rescan if stale)
  is called by the Images switch, audience picks, All audiences and every Download; a finished
  save rescans by itself while Images is on screen; `asScan` waits for a save still writing.
- **Shared ad sets kept an edit off the link's data until it uploaded** (`pend`), so a rescan in
  that window (Images, another audience, someone else's change) read the old words back into
  Edit text and the next keystroke saved over the edit. `AP.onJson` writes `p.st` at once;
  `pend` is a flag cleared only once the store confirms (a failed save used to drop it), and the
  stand-in's image `getFile` reads an unsent preview (`pimg`) first.
- **A save in a shared view said "Saved to X.adstudio.json · N images re-exported"** — but a link
  is a copy and never touches the folder it was made from. It says *Saved to the shared link ·
  the original folder is not changed*, and Edit text carries a note saying so.

**Off-screen views:** `libVals` / `hubVals` built every card on every shell render whether their
view was open or not — 1 ms → 10 ms per render (each keystroke) once a 400-project folder had
been listed. Off screen they return the sidebar count only. `usageVals` memoised on
`savedRecents()`, a new array per call, so it never hit; it keys on `readRecents()` now, and the
style previews render when Component usage is first OPENED, not on the first editor render.

The studio switcher's Campaign row said "Meta and YouTube ads"; it reads "Meta ads, feed to banner".

# CAS REVIEWS: THREE ROLE LINKS AND A PROCESS (2026-10-26)

> **SUPERSEDED THE SAME DAY: a review is an AD SET now, not one project** — see *A REVIEW IS AN
> AD SET* at the end of this file. `sh:<id>:rv`, `rvmake/rvstep/rvset/rvinfo`, `liveDir`,
> `rvGuard`, `rvApply` and the single-project stepper are gone; an old review migrates to an ad
> set of one. The shNorm fix below and the "no re-export onto a live project" rule still hold.

By request: a campaign goes **INITIAL DESIGN > COPY CHECK > DEPLOY CAMPAIGN** with three
audiences — the **designer (DD)** with the full studio, the **content team (CT)** with the Copy
view only, **performance marketing (PM)** with the Ad sets overview only. Decided with the
user: **both DD and CT must sign off** (in either order), **PM always sees the latest** (renders
from the live project, not a published snapshot), **ready is the end** (no "campaign live"
button), and notifications are in-link only (a Roam bot was discussed and parked — built 2026-11-09 for Send to copy check, see the end of this file). Built on the
shared-edit-link infrastructure; everything is in `api/share.py` and `share-link.js`, and CAS
carries only a Share button, the Review links home view, and two Ad sets guards.

- **A review is a shared project plus `sh:<id>:rv`.** `rvmake` (only the project's own 12-char
  id, never a token) adds the record and two 16-char tokens, `rvt:<tok> -> {sid, role}`. Every
  op resolves a token wherever it takes an id (`resolve()`); the response carries `role` and
  `rv` (tokens only to `dd`), and the project's id never reaches a token's holder. `rv`, `sum`,
  `thumb`, `meta` and (for a review) the log have **no expiry** — the archive's record — while
  state/imgs keep the 180-day TTL. The save Lua takes a 5th key so a review's log is not
  re-expired.
- **Server-enforced:** a `pm` token's save/part is 403; `step` acts are checked by role
  (`STEP`: design-done/open dd only, copy-done ct only, copy-open ct or dd). **Client-enforced
  only:** CT's lock to the Copy view (`html[data-rv-role="ct"]` CSS plus `rvGuard` resetting
  `screen`). There is no sign-in; the link is the key.
- **Ready** = `design && copy`; any reopen clears it. Each step appends a `kind:'step'` log
  entry and a `hist` item; clients learn of steps through the polled `rev` (which now returns
  `rv`) and the log count.
- **PM's view is the Ad sets window on a stand-in folder** (`liveDir`): root named after the
  campaign, one `Meta ads.adstudio.json`, `Variant A…` folders with `<name>_Variant X_<job>.jpg`
  for sq/pt/st/ls, each file rendered on `getFile` through `buildOps` + `rasterFile` at
  `exportScale` and cached per project-state key. `rvGuard` rescans when the key moves, keeps
  the window open (`kind:'review'`; CAS's Escape returns early for it), and `html.rv-pm` hides
  close/pick/share/Edit text and pushes `.as-ov` under the `.rvh` header (`--rvh`, set by a
  ResizeObserver). Carousels show pages as Variant letters (named so the scan finds them).
- **The process replaces the Copy view's Draft › With design › Final under review** —
  `html[data-rv-role] .cw-steps/.cw-note/.cw-acts` hand-off buttons and `.p-cvcopy` are hidden.
- **The panel is the Changes panel renamed Review**: a `.rv` section (stepper, role, buttons,
  DD's links + Drive location). The stepper is `stepperHtml(rv, compact)`: dates/labels in a
  3-column grid under a dot-segment-dot line, mirroring the supplied delivery-tracker image.
- **The archive** (`Review links`, `splashView: 'rev'`) is plain DOM (`ArchView`) mounted into
  an empty `[data-rv-arch]` host by `Arch.mount`, scheduled from `shareVals` — React never
  reconciles it. Its index is `localStorage['provident-reviews']` (ids only); records come from
  `rvinfo` (≤60 ids; `full=1` adds the log). The DD's Drive location is `rv.drive` (`rvset`).
  The summary (`sum`) rides on every review save; the thumbnail is re-rendered at rvmake and at
  each sign-off.

## A PRE-EXISTING SHARE BUG THIS FIXED: OPENING A LINK READ AS AN EDIT

`load()` runs `normState` and `Object.assign(defaults(), p)`, so the state a tab holds after
opening a link differs from what it downloaded (`hidden: {}`, `bgO: 100`, `banOv: null`, top-level
defaults) — and the first tick saved that as "Sara changed the design" before she typed
anything. `SP.shNorm(st)` puts a downloaded state through the same normaliser; it is the base on
open AND what `shPull` merges as "theirs", so normalisation is never a change and the merge
never drops a default key. Verified: CT and PM opening a fresh review leave the log at rev 1.
**A tab bound before the fix still carries a raw base and saves once on its next reload.**

## Verification (local share server, `tools/share-dev/serve.py`)

- Server ops exercised directly: role resolution, rvmake refused from a token, pm save 403,
  steps by role, ready on both, rvinfo refusing tokens.
- In the browser, three workspaces: DD made the review with real clicks; CT opened, typed into
  the Copy view (synced and logged as "Ad copy · Heading"), pressed Copy approved; PM saw four
  renders at 2160²/2160×2880/2160×3840/1200×628, picked up Package ready on its own, flagged
  "1 change since ready" and re-rendered when CT edited after ready, returned to In progress
  when DD pressed Back to in process; Download package zipped the four files under export names.
  CT snapped back to Copy when pushed to the editor; PM ignored Escape.
- The archive listed, opened and saved a Drive location. Contrast: 0 failures over the PM
  header, the panel (26 runs) and the archive (18 + 66 runs), light and dark. No overflow at 390.
- **Not exercised against the real Vercel/Upstash.** The Lua change (5 keys, conditional log
  expire) and PERSIST/LTRIM only ran on the in-memory store.

**The Review links detail page was redesigned (2026-10-26, by request).** `AV.detHtml` in
share-link.js: a header (thumbnail, title, pill, "Created … · changed …", **Drive folder** and
**Open in Campaign Studio** with icons), then two columns capped at 1240 — main: a **Progress**
card (the stepper plus `rvNext(rv)`, the plain next step, and the changes-since-ready count),
**Review links** (one row per role: icon, description, the link in mono, a Copy link button that
keeps its icon), **Activity**; aside 320: **Details** (Format, Components, Sizes as chips,
Project live/expired — Design/Copy/Created left the list, the stepper and header say them),
**Google Drive** (saving redraws so the header gains its Drive button), and Remove from this
list. One column under 1100, stacked buttons under 760. Icons are Material Rounded wght300
(`ICO`). Contrast 0 failures both themes, no overflow at 390. `linkRows` still serves the panel.

## THE CONTENT TEAM WORKS IN EDIT TEXT, NOT THE COPY VIEW (2026-10-26, same day)

By request, with Ad sets › Edit text screenshotted as the window: the CT link now opens the Ad
sets window in **Edit text** on the same live stand-in folder PM gets (`liveDir(eng, write)`),
with the Review panel docked right. **The designer keeps the original Copy window**, hand-off
and all — the rule hiding `.cw-steps` / `.cw-acts` / `.p-cvcopy` under review is deleted.

- **The project file is writable for CT.** Edit text reads it with `getFull` (photos from
  `StudioBase.sidecar()`, so its previews show them) and writes it back on save; the write is
  `merge3(base = what it last read or wrote, mine = shNorm(doc.state), theirs = shPub())` onto
  the engine through `upd`, so a design change the designer made meanwhile survives — verified:
  DD centred the layout while CT was focused in a field; CT's next save kept `center` and both
  heading edits. The share sync then saves it as CT's edit ("Sara · Heading").
- **No re-export onto a live project**: `aeSaveRun` skips the image writes when the source's
  kind is `review` (the images are rendered from state anyway) and says the edit reaches the
  designer and PM; the image handles' `createWritable` is a no-op in case. The "no photos" and
  "also open in the studio" notes are off for that kind (`aeNoteOn`).
- **Own edits don't trigger a rescan** (`scanned` is re-marked 60 ms after the write, once React
  has the state); someone else's change rescans only when CT is not mid-edit (ae dirty/saving
  or focus in a field inside `.as-ov`), with `h._ae = null` so Edit text reopens the project.
- `html.rv-as` (pm and ct): the audience list is hidden and `.as-body` is one column, so the
  words and images get its width; the panel stays over `.as-ov` (z 211) and `.as-ov` gives it
  340px. `shTick` no longer hides the panel on the splash for pm/ct — their window covers it.
- The CT top-bar hiding rules remain but only matter for a frame before the window opens.

# A REVIEW IS AN AD SET: EVERY AUDIENCE AND LANGUAGE UNDER ONE SET OF LINKS (2026-10-26)

By request: "the generated link should be for the ad set (family + investor + international +
ENG + ARB…) — all under one link… designer does all audiences first, then translation… appended
on the same link". Decided with the user: **sign-off is per audience**; each audience runs
**DESIGN › ENG COPY CHECK › TRANSLATION › DONE**; the **designer adds the ARB project, the
content team approves it**; **PM downloads per audience**; markets are **Local / International /
International EUR**; audiences are **Family / Investor** for Residential and **Investor / Hybrid**
for Commercial (Hybrid = an end user who rents but may convert to buying).

## The server (`api/share.py`)

- **`rs:<rid>`** (no expiry): `{rid, name, product, created, by, tok:{dd,ct,pm}, drive,
  eng_only:{"<market>|<aud>":true}, items:[{sid, market, aud, lang, added, by, design, copy}],
  hist}`, plus `rs:<rid>:log` and `rs:<rid>:thumb`. `rvt:<tok> -> {rid, role}`; each member
  project has `sh:<sid>:rid` and keeps `sum` / `thumb`. ITEMS_MAX 40; one item per
  market+aud+lang; a project is in at most one ad set; Campaign projects only.
- **`resolve(id, p)`**: a 16-char token is an ad set link and acts on the project named by `p=`
  (which must be a member); a project's own 12-char id gets role `dd` when it is in an ad set.
  So every project op (`get/sync/rev/save/part/chunk`) works through a token with `p`, and PM's
  `save`/`part` is 403. Responses carry `role` and `rs` (tokens only for `dd`).
- Ops: `rsmake` (from a project's own id: name, product, market, aud, lang), `rsadd` (dd token,
  `sid` + labels), `rsstep` (`p` + act; design-done/open dd only, copy-done ct only, copy-open ct
  or dd — per PROJECT), `rsset` (dd: drive, name, eng_only, remove), `rsget` (one request for
  every member's rev and log count; `full=1` adds the log, sums, thumbs), `rsinfo` (archive by dd
  token or member sid; returns `dd` so an old entry re-keys; `full=1` adds every project's log).
- **`migrate_old(sid)`**: a pre-ad-set `sh:<sid>:rv` becomes an ad set of one (Local, first
  audience, ENG) the first time anything touches it; its old ct/pm tokens keep working.

## The client (`share-link.js`)

- **`rsAuds(rs)` is the one derivation** read by the panel, PM's bar and the archive: items
  grouped by market|aud, the ENG and ARB item, and four steps — Design (`eng.design`), ENG copy
  check (`eng.copy`), Translation (`eng_only`, or `arb.design && arb.copy`), Done. `rsOverall`
  counts audiences per step; Package ready = every audience done.
- **In a member project** (designer, own edit link) the Changes panel is **Ad set review**: this
  project's audience stepper, its buttons (`itemActs`), "n of N audiences done", **Open the ad
  set**, and the links + Drive under a fold. `S.rs`/`S.role` come back on every `rev`/`sync`
  (`rsSet`, which also notifies steps others took).
- **Share › Ad set review** (`reviewCreate` + `rsDialog`): start a new ad set (name, product) or
  add this project to one this computer knows (`Arch`, by dd token), then market / audience /
  language; shares the project first if needed.
- **An ad set link (`#share=<16 chars>`) is `RsView`**, not the studio's own binding: it loads
  every member's state (`get` with `p`), builds a stand-in folder (`root / Market / Audience[ ·
  Arabic] / {<label>.adstudio.json, Variant X/<name>_Variant X_<job>.jpg}` — English sorts
  first) and opens the Ad sets window on it (`asView({kind:'review', share: this})`). Images
  render on `getFile` from that project's state with its own photos (`fetchRec(tok, e, sid)`).
  Edit text writes go to `onJson` -> `merge3` onto the project, saved per project (`save` with
  `p`), retried on 409. A 1s tick keeps the window and its mode (CT Edit text, PM Images),
  rescans when a pull or a new project bumps `ver` and nobody is mid-edit; a 12s `rsget` poll
  pulls changed projects. Resumed from `sessionStorage['provident-share:rs']`. OPS hands a token
  to CAS (`goCas`).
- **The panel** (over the window, z 211) shows the ad set stepper, the project on screen with
  CT's buttons, every audience with its mini progress and per-language buttons; the designer
  also gets each project's **Open** link, **No Arabic for this audience**, and the links. The log
  merges the ad set's own log (steps, labelled by project) with every project's word changes.
- **PM's bar** (`.rvh`): the stepper, one chip per audience with **Download** once done, and
  **Download package / Download finished audiences** — flat zips of the scanned tiles, both
  languages; CAS's own Download buttons are hidden for PM.
- **Archive**: cards per ad set (`rsinfo`), detail page with Progress, **Audiences** (each
  audience's stepper and its project buttons, which open the project's own link), Ad set links,
  Activity, Details, Drive.

## Verification (local share server)

Three projects in three workspaces (Local Family ENG, Local Family ARB, Local Investor ENG) put
in one ad set with real clicks; the CT link listed all three, a real typed heading change saved
into the right project (logged "Local · Family · ENG · Ad copy · Heading"); Approve English
copy, then the designer's link marked the Arabic laid out, the Investor design done and Investor
"No Arabic"; CT approved the translation and Investor's copy and the set went Package ready;
PM's bar showed both audiences done and **Download** for Local · Family zipped all eight
ENG+ARB images under export names; the archive showed both audiences' steppers. Contrast 0
failures over PM's bar and the panel (light). No console errors. **Not exercised against real
Upstash/Vercel**, and the migration of an old review only ran in the Python harness.

**The performance-marketing header is one row (2026-10-26, by request: "so many text").**
`RV.barRender`: the ad set's name, the four steps as dots and labels only (`.rvh-st`, stretched
across the bar), **See details** and **Download** (`Download 1 of 2` while partial). Created,
Ready, each step's count and every audience with its own stepper and Download moved into a
`<dialog class="rvh-dlg">` (`RV.barMake` makes it; the backdrop and × close it). Under 1000px only
the current step keeps its label. Contrast 0 failures over bar and window, dark; no overflow at 390.

# AD SETS LIVE IN THE DESIGNER'S PROJECT; THE COPY VIEW FOLLOWS THE REVIEW (2026-10-26)

By request: the Ad sets viewer was built for the designer to see an ad set's overview, so it is
opened from inside a project now, and it knows the other projects of the ad set.

- **The home page has no Ad sets panel, no Ad sets sidebar row and no folder drop** (`.as-home`
  markup and the `.p-br` drag handlers are gone; the `.as-home*` CSS is left matching nothing).
- **`SP.rsOverview()` (share-link.js)** opens the Ad sets window over every project of this
  project's ad set: an `Object.create(RV)` with `embed: true` — RV's `load` / `photos` / `render`
  / `build` through the dd token, but no panel, timers or html classes, and no writable json
  (`!this.embed`). THIS project is taken from the editor (`shPub()` + the local photo store via
  `loadAssets(me)`), the rest from the share store. `_asSrc = {kind:'review', embed:true, share}`;
  the shell treats embed as an ordinary closable window (Escape closes, `!embed` on the Escape
  guard), Images only (`asModeBarOn`), no Drop/Open folder/Share/drop panel, Refresh re-runs
  `rsOverview`. `RV.projOf(key)` maps an audience folder to its item: the nav marks *This project*
  and the pane header carries **Open in the studio** (`asProjHref` = the project's own designer
  link, new tab) or *Open here*. The current audience is pre-selected.
- **The canvas bar's copy chip is the ad set chip** (`cvAdLabel/State/Tip/Go`): "Family · Design"
  opens the overview; out of an ad set it reads **Ad sets** and opens the empty folder viewer
  (`asOpen`). `cwBarLabel` / `cwOpen` are computed and unread.
- **The Copy view's Draft › With design › Final and Download .docx are retired.** `SP.rsCopyVals()`
  (merged into `shareVals`, CAS only, so the SHELL supplies the keys over the engine's) gives the
  head its audience line (`rsCwWhere`), the audience's four steps (`rsCwSteps`) and a note; the bar
  its state (`rsCwStatus`), **Ad set overview**, and the designer's forward / back button
  (`rsFwd*` / `rsBack*` → `rvStep`, which now also `forceUpdate`s). Out of an ad set: **Start an ad
  set review** (`rvGo`). The brief card shows until the design is marked done (`rsBriefOn`).
  History shows only for a project that has old snapshots, with no `.docx` buttons;
  `copyStatus`/`copyLog`/`cwDownload` stay in the code, unread by the markup.
- Verified on the dev share server (`tools/share-dev/serve.py`, port 8790) with a two-audience ad
  set: the chip and the Copy bar opened the overview, both audiences rendered, Open in the studio
  pointed at the other project's link, Escape closed it; a real click on Mark design done moved
  the stepper to ENG copy check and swapped the button to Back to design; a project outside an ad
  set showed Start an ad set review, which opened its dialog. `sc-if` +1/+1 on the baseline.
  **Defining `RV.*` above `const RV` throws at load (TDZ) and takes the whole script down** —
  `Arch`, `cssDone` then fail too. Add RV methods after its declaration.

# SHARED LINKS EXPIRE AFTER 60 DAYS, AND share-admin.html CLEARS THE STORE (2026-10-27)

Upstash warned the free plan's 256 MB was 70% full — nearly all of it shared links' photo parts.
`api/share.py`'s `TTL` is **60 days** (was 180) and, since the pass below, applies to full-size
photo parts ONLY. **Opening a link now also refreshes its photo parts** (`parts_of`): they
were only given a TTL at upload, so a link used daily still lost photos nobody had replaced.
**`share-admin.html`** (repo root, noindex) lists every `sh:<id>` with its size, largest first,
and deletes one (`op=adminlist` / `op=admindel`, POST with `key`); deleting an ad set member also
drops it from `rs:<rid>.items`. The key is **`SHARE_ADMIN_KEY` in Vercel's environment** — never
the repo; without it both answer 503. The in-memory dev store gained `SCAN` / `STRLEN` / `TTL`.
**The free alternative, not built:** keep photos in Vercel Blob or Cloudflare R2 as binary files
instead of base64 text parts in Redis — about a third smaller and a far larger free allowance.

# A LINK NEVER EXPIRES; ONLY ITS FULL-SIZE PHOTOS DO, AND THEY COME BACK (2026-10-27)

By request: the link, project and changelog are kept for good; full photos expire at 60 days and
the link shows a preview until someone restores them.
- **Server** (`api/share.py`): meta / state / rev / imgs / log are written with no expiry (the
  save Lua `SET`s without EX and `PERSIST`s; `get` PERSISTs too, which converts an older link).
  Every `img:` part keeps `TTL` and `get` renews it. **`sh:<id>:pv:<hash>`** is a photo's preview,
  no expiry (`op=pvput` POST ≤ 400 KB, refused for pm; `op=pv` GET). `get` / `sync` mark each
  `imgs` entry **`gone`** (its parts are missing) and **`nopv`** (no preview yet) through
  `flagged()`. `op=devexpire` exists on the in-memory dev store only, to simulate 60 days.
- **Client** (`share-link.js`): `putRec` also uploads a preview (`pvText`: the record itself under
  250 KB, else the picture at 640px WebP with the same crop fields). `fetchRec` falls back to the
  preview and adds it to the `PV_RECS` WeakSet. **`S.pv[slot]` = the preview's hash**, persisted in
  the binding; `shSave` skips a slot whose record is still that preview, so a preview is never sent
  up as the photo. `shareOpenLink` prefers an exact full copy in this computer's store or the
  project's Recent card. **`shHeal(extra)`** (1.5s after start, then every 60s while a preview is
  showing): re-uploads any `gone` photo whose EXACT record (hash match) is here, adds missing
  previews, swaps a preview for the full photo someone else restored, and infers `S.pv` from the
  `gone` flags if the binding lost it. **Restore from a saved file…** in the Changes panel reads a
  session `.json`'s `images`: exact matches restore in place, other photos for a still-preview
  slot are put in the project and save as a replacement. **`shGuard`** wraps the instance's
  `doExport` and `saveSessionFile` with a confirm while any photo is a preview.
- Verified on the dev store: preview 61 KB for a 669 KB photo; open after expiry shows the
  preview, flags it, never re-uploads it, export asks; opening on the original workspace restored
  it (same hash, no log entry); restore from a record on another workspace swapped the canvas to
  full. **Not exercised on real Upstash.** Ad set views (CT, PM) fall back to previews silently and
  do not heal; PM's Download would ship previews.

**Review surfaces carry a type hierarchy, and nothing in them is bold (2026-10-27, by request).**
One block at the end of share-link.js's sheet (`TYPE HIERARCHY`) overrides every 600 in the
activity log, the Changes panel, the ad set archive page, the details window and the PM bar:
Medium 500 only for page titles, people's and audiences' names and buttons; everything else 400,
ranked by colour — ink for what you read, ink-2 for headings and explanations, dim for dates,
counts, kickers and pending steps. A step line in the log reads "<dim where> <ink action>".
Contrast 0 failures, dark. Note: 1981bdf (another session) committed the first half of this block.

**The activity log is designed, and footnotes are italic (2026-10-27, by request).**
`logEntryHtml(e, opt)` in share-link.js is the ONE renderer for an entry, read by the Changes
panel and the ad set page (it replaced two hand-built copies). Changes group under the place
they happened, named once as a small dim kicker (a label that repeats its page is de-duplicated);
a field edit is the field in ink with an italic verb, then the old words italic, dim and struck
over the new words on a 2px hairline rule; a step is a dot (green forward, hollow for "back");
design and photo notes are italic dim footnotes ("Variant 2 · design changed"). The same person
again within six hours (`logCont`) keeps one name for the run. **Google Sans Flex has no italic
or slant axis** (its fvar is opsz + wght only, read off the woff2), so the italic is the
browser's synthetic oblique. The panel's footnotes (`.rv-lead`, `.rv-ntf`, `.shl-me`,
`.shl-state`) are italic too; their links stay upright. Rules are prefixed `.shl-list` to beat
`.shl-list ul li`. Contrast 0 failures, dark.

# AD SETS: REMOVE, RELABEL, DELETE AND ADD — AND WHY A REMOVED PROJECT CAME BACK (2026-10-27)

Reported with a screenshot: an ad set holding a mistaken second project labelled "Project",
"I tried deleting it but it keeps coming back", adding projects felt broken, and performance
marketing's side panel was redundant beside its bar's See details.
- **The "keeps coming back" bug was server-side.** A review made before ad sets lived on its
  project as `sh:<sid>:rv`; `migrate_old` converted it into an ad set of one with NO market or
  audience (hence "Project") and left `sh:<sid>:rv` in place. Removing the project, or deleting
  the ad set, lasted until that project was next resolved, which converted it again into a fresh
  ad set. `migrate_old` now DELs `sh:<sid>:rv` once converted, and remove / delete DEL it too.
- **Server:** `rsset` takes `relabel: {sid, market, aud, lang}` (409 on a clash) and logs
  "Changed X to Y"; `remove` now logs "Removed X". **`op=rsdel`** (designer only) deletes
  `rs:<rid>`, its log and thumb, the three `rvt:` tokens and every member's `sh:<sid>:rid` / `:rv`;
  the projects stay as plain edit links.
- **The ad set page (Review links › an ad set):** under each project **Change audience** (or
  **Set its audience** when unlabelled) as an inline market/audience/language row, and
  **Remove**; an **Add a project** card listing this computer's `savedRecents()` not already in the
  ad set (matched by `sum.pid`); **Delete this ad set for everyone** under Remove from this list.
- **Add a project** writes `localStorage['provident-rsjoin'] = {dd, pid, at}` and opens the
  studio in a new tab (a new workspace). `SP.rsJoinCheck` (end of `shareInit`, CAS only, 3-minute
  window) opens that project from Recent (`openRecent` reloads; the key survives) and then
  `reviewCreate({dd})`, whose dialog opens on "Add to an ad set" with that ad set chosen
  (`rsDialog` `preset`). A project already in an ad set says so instead.
- **Remove from this list sticks**: `Arch.drop` adds the id to `provident-reviews-hidden` and
  `Arch.add` skips hidden ids unless `force` — only pasting the designer link (the archive's Add
  box, or a preset join) brings it back. Opening a member project used to re-add it silently.
- **Performance marketing has no side panel**: `RV.shPanel` returns for `pm`, `RS.start` never
  opens it, and `html.rv-pm .shl-pill,.shl-panel{display:none}`. The bar and See details carry it.
- Verified on the dev store: migrate → relabel → add → clash refused → remove (no reappearance)
  → designer-only delete; in the browser, relabel, Add a project end to end (new workspace,
  reload into the project, preset dialog, added as Local · Family), PM with no panel and the
  window at full width, Remove from this list surviving an automatic re-add, paste to restore,
  Delete. Not exercised against real Upstash.

# REVIEW LINKS REFRESH ITSELF AND SHOW THE SHARE STORE'S HEALTH (2026-10-27)

By request ("I feel it's not updating" plus a health widget). `ArchView` loaded once per mount,
so a step taken in another tab or on another computer showed only after leaving the view. Now
`AV.refresh()` runs every 60s while the page is visible and when the window regains focus or
visibility (no more than once per 15s). The list reloads quietly with no "Reading…" flash. The
detail page re-opens quietly, unless a field in it has focus, a relabel is open, or the Drive
field holds an unsaved value. The timer stops once the host leaves the page.

**`GET /api/share?op=health`** is public and costs three commands: PING, DBSIZE and INFO. It
returns `{ok, ms, keys, bytes (INFO used_memory), limit (SHARE_STORE_MB, default 256), dev}`.
A strip above the list (`.rva-hl`, `AV.health` / `drawHealth`) shows one of these states:
- Healthy
- Filling up (70%) / Nearly full (90%), linking to share-admin.html
- Slow to answer (over 2s)
- Not answering, with the reason

The strip also carries "Updated hh:mm · Refresh".

**Upstash's own error now reaches the user.** `Upstash._post` read nothing from an HTTPError
body, so every refusal showed only as "refused the request (HTTP 400)". It now passes Upstash's
message through, and words the two plan limits (monthly requests, data size) in plain terms.
The live "HTTP 400" reported on 2026-10-27 was not identified: reads on production worked and
the ad set's data was correct (Design simply not marked done). The real reason will show the
next time it happens.

# A FULL SHARE STORE FREES ITSELF (2026-10-27)

The live store hit Upstash's 250,000,000-byte threshold and every save was refused ("ERR DB
capacity quota exceeded"), so edits stopped reaching review links. Upstash returns that in a 200
body, which bypassed the HTTPError mapping; `up_fail(why)` now maps it in `_post`, `cmd`, `pipe`
and `set_raw` (507). **`route` wraps `_route`: a POST answered 507 runs `reclaim(1)` and retries,
then `reclaim(2)` and retries.** Level 1 deletes `img:` parts whose hash is not in the link's
`imgs` map (replaced photos) unless written in the last ten minutes (an upload whose save has not
landed), and every `img:`/`pv:` key of a link with no `state`. Level 2 also deletes full parts of
a used photo whose TTL says nobody opened the link for `RECLAIM_DAYS` (14) — only when a preview
exists, so nothing is lost. `op=adminreclaim` (`old` for level 2) is share-admin.html's Free space
/ Free more. **Health's size was wrong**: INFO `used_memory` read 1.8 MB on a full store; it now
adds up STRLEN of the stored values, cached in `sys:size` for 20 minutes. Limit default 250 MB
(decimal, Upstash's own). The dev store takes `SHARE_DEV_QUOTA` (bytes) to act full.
**Not exercised on real Upstash**; links are under 14 days old, so level 2 frees nothing yet.
Biggest remaining lever if it fills again: an edit link stores each photo per link at export
grade, so the same photo in an ENG and an ARB project is stored twice.

## ONE PHOTO, STORED ONCE, AT 2560px (2026-10-27)

By request, right after the store filled. **`putRec` uploads `slimFull(rec)`** — 2560px long
side, WebP .86, alpha kept; an SVG or a photo already under 2560px and 1.2 MB goes as it is —
and keys its parts by **`c` = fnv of the stored text**, under the shared `img:<c>:<i>`; it asks
`op=have` first and skips the upload when any link already stored it (that also restarts its 60
days). A link's entry is `{h, n, c}`: **`h` is still the hash of the photo as the uploader holds
it** (what tells an edit from a pull, and what the designer's computer matches to put a photo
back), `c` is where its bytes live. Previews are shared too, `pv:<h>`. Entries without `c` are
from before; their parts stay at `sh:<id>:img:<h>:<i>`, and every read (chunk, pv, flagged,
refresh) falls back to them. **`shHeal` moves them**: an entry without `c` whose photo this
computer holds is uploaded the new way and saved (no log entry), and **a save deletes the link's
own old-style parts it no longer references** (replaced, removed or moved). `reclaim` drops a
shared `img:<c>` no live link references and a `pv:<h>` none uses; `admin_del` runs `reclaim(1)`.
admin list counts shared photos in every link that holds them, so rows can add up to more than
the total. A receiver's 2560px copy is not treated as a preview (`PV_MAX` length test).
Measured on the dev store: a 2.84 MB export-grade photo became 1.46 MB with its preview, a second
link of the same project added ~1 KB, and the receiver loaded the 1.45 MB copy with nothing
re-uploaded and nothing logged. **Trade-off:** someone who only has the link (PM's renders, CT)
draws from the 2560px copy, a slight upscale on a 2x Story export; the designer exports from
their own originals. Not exercised on real Upstash.

# AD SET REVIEWS LIVE IN THE AD SET'S GOOGLE DRIVE FOLDER (2026-10-27)

By request: the review links' backend moved from Upstash to Google Drive; every screen is
unchanged. **`dsApi` (share-link.js, "REVIEW LINKS ON GOOGLE DRIVE") answers the share store's
own requests in the same shapes** — get, sync, rev, save, rsget, rsstep, rsset, rsdel, rsinfo —
so `api()` just routes a Drive id to it, and photos go through `dsPutRec` / `dsFetchRec` from
`putRec` / `fetchRec`. Layout of the Main folder the designer names in the setup dialog:

```
<Main>/<ad set name>_Adset.json    ad set record + its log + tok + thumb (one file; renamed with the
                                   ad set; ones made before 28 Oct sit in Ad set review/Ad set.json)
<Main>/<Market>/<Audience>/<English|Arabic>/<name>.adstudio.json   session file; `review` holds
       meta, rev, imgs {slot: {h, n:1, f: Drive file id, m: crop fields}}, log, sum, thumb, rid
       .../Assets/background-variant-a.webp …   one file per picture (slimFull, 2560px)
```
- **Ids**: a project is `'D' + .adstudio.json file id`; an ad set link is `'R' + 10 random chars +
  '.' + Ad set.json file id`, role looked up in `rs.tok`. `isDs`, `isRsId` and `SHARE_ID` replaced
  every `length === 16` / `{8,16}` test. Old Upstash ad sets (16-char tokens) keep working.
- **Reads are cached by Drive `version`** (`dsRead`): a poll is one metadata request. Saves are
  read-check-write against `review.rev`; Drive has no atomic compare-and-set, so two saves in the
  same second can race (the loser's next save merges via the usual 409 path only if it reads the
  new rev first). Acceptable for this team; note it.
- **Sign-in**: `providentDrive` now keeps its token per tab in sessionStorage
  (`provident-drive-tok`) and fires `provident-drive-signed`. A Drive link opens through `dsGate`
  (a click to sign in); an expired token shows `dsSignBar`. Drive's sharing is the access
  control; the role in a link is workflow only (a pm save is refused by dsApi, client side).
- **Relabel moves the language folder** (`dsMove`); delete marks Ad set.json `deleted` and
  clears each project's `rid` (files stay). Nothing on Drive expires, so `shHeal` skips Drive.
- **Exports are flat** now (`exportPath`: `<name>_Variant A_feed.jpg`, no Variant folders); Ad
  sets reads flat files and old Variant folders both.
- **Testing**: `tools/share-dev/drive_mock.py` is a Drive v3 stand-in served by serve.py at the
  same origin. Set `localStorage['provident-drive-base'] = location.origin` and
  `sessionStorage['provident-drive-tok'] = {at:'dev', exp}`; `/drive-mock` prints the tree
  (`?reset` clears). Verified there: setup dialog → folder tree, designer edit saved and logged,
  content team's Edit text edit saved and pulled by the designer, design done → copy approved,
  Arabic added to its own folder, PM view rendering both audiences from Drive photos, archive
  list + detail, relabel moving the folder. **Not exercised against the real Google Drive**:
  sign-in needs a person at the keyboard. The real test folder (Review link Test,
  11Rk2HnQXzIXpphUvdTFw_UkRFCRKof87) was confirmed reachable and writable via the Drive connector.

**The ad set page was reordered (2026-10-27, by request).** `AV.detHtml`, top to bottom: the
header (Drive folder, Open the ad set); a controls row under it (`.rva-tools`: **Add a project**,
now a pop-up `.rva-mod` from `AV.addHtml` — `this.addOpen`, Escape or the backdrop close it — and
quiet **Remove from this list** / **Delete for everyone** at the right); **Progress** across the
full width (`.rva-prog`, its next-step line beside the title); **Ad set links** as three cards side
by side; **Audiences** as cards (market kicker over audience name, the steps, then an English and an
Arabic tile with thumbnail, campaign and item state; an empty tile says what is missing) beside
**Details** and **Google Drive**; **Activity** under Audiences at its width (grid areas in `.rva-cols`; one column under 1100px puts Details between them). CSS is one block at the end of the
sheet (`.rva-det` scopes it). The Done pill on an audience card inks in `--ps-ink` (green ink on
the card's fill measured 3.94).

# CAS'S HOME PAGE SETS UP THE AD SET; THE PRELOADED TEMPLATES ARE GONE (2026-10-27)

By request: the templates "do not serve a purpose any more"; a campaign starts by defining its
ad set. The splash's All view opens on **Set up the ad set** (`PlanView`, share-link.js, plain
DOM mounted into `[data-rs-plan]` by `Plan.mount` from `shareVals`, like the archive). The
Templates sidebar row, the template cards and `_tplTick`'s render are gone; `splashView: 'tpl'`
lands on All. `tplCards` / `tplCount` / `tplRenderAll` are still computed and unread. The
header's **New campaign** is `shNewGo` (scroll to and focus the widget).

- **Quick**: campaign name, Residential | Commercial, Main folder (Drive link, only when Drive is
  configured — `dsOn()`). A summary row of chips and a project count. **More settings**:
  Markets (toggle chips, at least one), Audiences (`AUDS[product]`), an **Arabic matrix** (one
  switch per market × audience, plus Every audience), Your name. Defaults: Local, both
  audiences, English only. The draft is per computer in `localStorage['provident-rsplan']`.
- **A plan** is `{name, product, folder, by, markets, auds, arb}`; `planCells(plan)` gives the
  ordered `{market, aud, arb}` cells (an array passes through).
- **Start the campaign** writes `provident-rsplan-go` and calls the engine's `newProject`
  (after `confirmDiscard` + `markSaved`, so it asks once). After the reload `rsPlanCheck`
  (from `shareInit`, only once the screen is `editor`, 3-minute window) names the campaign
  and opens `reviewCreate({plan})`: `rsDialog` prefilled with the first cell in English, mode
  tabs hidden. One click is still needed — Google's sign-in popup needs it.
- **On Drive**, `dsReview` writes `rs.plan = planCells(...)` and sets `eng_only` for every cell
  without Arabic; `dsPub` returns `plan`. On the old share store (no Drive) the plan is kept in
  `localStorage[PLAN_LOCAL + dd token]` and `eng_only` is set with `rsset`. `planOf(rs)` reads
  either.
- **The panel lists what is still to make** (`planTodoHtml`: every planned English version,
  then the Arabic ones). **Make from this design** = `SP.rsNext(key)`: flush the link's save,
  `recordSaved`, `shareStop`, a new pid (and `font: 'arabic'` for ARB), then `dsReview` mode
  `add` (or `rsadd`), `shareStart`. The project left behind keeps its file and link.
- Verified on the Drive stand-in: the widget's chips, matrix and count by real clicks; Start
  opened a new project and the prefilled dialog; the ad set saved `plan` and three `eng_only`
  cells; the panel listed 4 to make; Make from this design wrote `Local/Investor/English` and
  the tab became that project with Translation "Not needed". 0 contrast failures over the widget
  in both themes; fits at 375. **Not exercised on real Google Drive.**
- **Known gap:** "N of M audiences done" counts audiences that have a project, not the plan's.

**The widget was redesigned the same day (by request: too text heavy, no hierarchy).** Three
tiers: a header band (`--ps-card-h`) with Hairline's **Riffle** figure (`data-hl="riffle"`,
mounted by the shell's `hlBind`, which also destroys it) beside "Set up the ad set" at 26/500
and one line; three fields labelled Name / Product / Drive folder with no helper text; the plan
as **tiles**, one per market × audience (market dim over audience 16/500) with an EN chip and an
**AR toggle on the tile itself** (`.rsp-ar`, on = `--ps-link` fill with `--ps-app` ink, a mark).
The Arabic matrix, summary chips and Your name field are gone (the name comes from
`shareName()`; the review dialog still asks). **Markets & audiences** folds the market and
audience toggles; their explanations are tooltips. Footer: **Blank project** as a quiet text
link, **Start campaign →** as the primary. 0 contrast failures in both themes; fits at 375.

# GOOGLE SIGN-IN IS ONCE PER COMPUTER, AND IT NAMES THE PERSON (2026-10-27)

By request ("every time it asks for my Google email"). `providentDrive` (studio-base.js):
- **The token is in localStorage** (`provident-drive-tok`, shared by every tab, workspace and
  both studios — `provident-*` keys are not workspace-prefixed) until Google expires it (~1h).
  `valid()` re-reads it when its cached copy is stale, so a tab picks up another tab's sign-in;
  an old per-tab sessionStorage token is adopted once. `drop()` clears both.
- **The account is remembered for good** (`provident-drive-who` = `{email, name}`), learned from
  `GET /drive/v3/about?fields=user(...)` (`whoFetch`, no extra scope) after a sign-in. The next
  sign-in passes `login_hint` with `prompt: ''`, so Google's popup closes by itself — no chooser,
  no consent. **A token can only be renewed from a click** (the token model has no refresh token
  in the browser), so an expired session still costs one click: `dsGate` / `dsSignBar` say
  "Continue as <email>", with **Use another account** (`signOut()` forgets the account too).
  A session that NEVER asks would need the authorisation-code flow and a refresh token held by a
  server (a Vercel function with the client secret) — not built.
- **`StudioBase.shareName()`** falls back to `providentDrive.alias()` — the account's first name,
  else the email's alias capitalised — so every name dialog prefills from the sign-in. A name
  typed once (`provident-share-name`) still wins.
- The Drive stand-in answers `/drive/v3/about` with a fixed test account; set the test token in
  **localStorage** now, not sessionStorage. **The real Google popup with login_hint was not
  exercised** — only the stand-in.

## SILENT RENEWAL IS BUILT — `api/gauth.py` (2026-10-27)

The "would need a server" note above is done. **Off until `GOOGLE_CLIENT_SECRET` is set in
Vercel** (docs/google-drive-setup.md, Step 7); until then `/api/gauth?op=status` answers
`on:false` and every path falls back to the token model, unchanged.

- **Server** (stdlib, no store): `status` (GET), `exchange` {code} / `refresh` / `signout`
  (POST, must carry `X-Provident: 1`; no CORS headers, so only the site reads answers). The
  refresh token lives in cookie `pgr` — HttpOnly, Secure, SameSite=Strict, Path=/api/gauth,
  180 days sliding — SEALED (SHA-256 counter-mode keystream + HMAC-SHA256, keys derived from the
  client secret), so rotating the secret invalidates every cookie. `invalid_grant` clears it.
- **Client** (`providentDrive`): `srvOn()` (cached status), `kept()` = `provident-drive-srv`
  (JS cannot see an HttpOnly cookie), `renew()` (POST refresh; shared ONLY while in flight —
  the promise clears itself in a `.then` registered before any caller's, a `setTimeout` clear
  let a second renewal reuse a finished one), `ensure()` = valid or renewed. `signIn()` tries
  `renew()` first, then on a server-enabled site the CODE flow (`initCodeClient`, popup,
  `redirect_uri: 'postmessage'`, `prompt: 'consent'` the first time so Google returns a refresh
  token, `login_hint` after). `fetch()` renews before throwing expired and retries once on a 401.
  `watch()` (started at load) renews in the background when under 5 minutes remain, visible
  tabs only. `signOut()` revokes server-side too. `dsGate` / `dsFetch` / `libLoad` call
  `ensure()`, so an expired session opens a link with no prompt at all.
- **Dev:** `tools/share-dev/serve.py` routes `/api/gauth` and stands in for Google's token and
  revoke endpoints (`dev-code` signs in, `rt-dev` renews; `/gauth-mock` counts refreshes and
  revokes); `GAUTH_REAL=1` leaves the environment alone. Verified there: exchange sets the
  sealed cookie, refresh works, missing header 403, tampered cookie 401, a concurrent pair makes
  one request, an expired session opens a Drive link with no dialog, sign-out revokes and the
  next refresh is 401. **Google's real code popup and token endpoint were not exercised.**

# iPHONE HOME-SCREEN SIGN-IN: THE REDIRECT FLOW (2026-12-07)

Reported: PDS saved to the iPhone home screen (manifest `display: standalone`) showed Google's
"400. That's an error … malformed" in an in-app sheet on sign-in; desktop was fine. Standalone,
GIS's popup (`ux_mode: 'popup'`, code or token client) opens in a detached sheet with no way to
report back to the page. Not reproduced on a device: the Simulator had no device and its panel
access went unanswered, so the fix rests on that diagnosis.
- **Replaces the 27 Nov flow** (by decision, 2026-12-08): `redirIn` / `appMode` and `gback.html`
  are gone and `op=exchange` takes the popup's code only (`redirect_uri` 'postmessage'). The OAuth
  client's redirect URI must be `…/api/gauth`, not `…/gback.html`. Landed as architecture Revision 1.103.
- **Client** (`providentDrive`): `standalone()` = `navigator.standalone === true` (iOS only), or
  `localStorage['provident-drive-redirect'] = '1'` for a desktop test. There `signIn()` skips GIS:
  on a site with the secret, `codeRedirect()` POSTs `op=begin` {origin, back, hint} and
  `location.assign`s Google's URL; without the secret it throws "Sign-in does not work in the
  home-screen app on this site. Open PDS in Safari to sign in." `back()` (runs at load, before
  `watch()` and before access.js boots) reads `?gauth=ok|cancel|fail&why=`, strips it with
  `replaceState`, and on ok sets KEPT and `renew()`s — access.js's `ensure()` shares that renewal,
  so the gate opens with no click. A failure is kept for `takeErr()`.
- **Server** (`api/gauth.py`): `begin` checks origin (https, or http localhost) and back (a path
  on this site: `/`, not `//`, no backslash or control characters), picks a state, and seals
  {state, redirect_uri = origin + '/api/gauth', back, time} into cookie `pgs` (ten minutes,
  **SameSite=Lax** — Google's redirect back is a cross-site top-level GET, which a Strict cookie
  would miss; `pgr` stays Strict and is still stored, as a top-level navigation may set it).
  Google's URL asks `access_type=offline`, `prompt=consent` (+ `select_account` with no hint),
  so a refresh token always comes back. The callback is a GET on `/api/gauth` with no `op` and a
  `state` (no new path, so neither the office server's router nor Vercel changed): state compared
  in constant time, `pgs` cleared, the code exchanged with the stored redirect_uri, `pgr` set,
  302 to `back?gauth=ok`. No refresh token, a bad state, a replay or Google's error all come back
  as `fail` / `cancel`; no tokens are ever put in a URL.
- **Shown to the user**: access.js `check(true)` and home-mode `boot()` put `takeErr()` into
  `A.err`; `providentAccess.err()` exposes it and the home's own gate (`viewGate`, `.gt-err`,
  `--ps-bad`) shows it — before this the home's gate showed no sign-in error at all.
- **Google Cloud (admin step)**: `https://design-studio.ngrok-free.dev/api/gauth` under
  Authorized redirect URIs (docs/google-drive-setup.md, step 5), or Google answers
  redirect_uri_mismatch.
- **Dev**: tools/share-dev sets `GAUTH_AUTH_URL=/gauth-mock/auth`, which 302s straight back with
  `dev-code` (`&deny=1` in the URL: access_denied) and records what it was asked in `/gauth-mock`.
  Verified there: begin refuses `//evil.com` and a non-http origin; tampered state, replay and a
  missing cookie → `fail&why=state`; deny → `cancel`; the full page loop on Home, CAS (`?ws=`
  kept) and OPS; the cancel and no-secret messages on the home's gate; desktop still calls
  `initCodeClient({ux_mode:'popup'})`. **Not verified: a real iPhone / Simulator, Google's real
  page, ngrok's door on the callback.**

# A PHONE SIGNS IN WITH A CODE (2026-12-23) — the redirect flow did not fix the iPhone either

Reported again, with a screenshot from an iPhone on iOS 27: Google's "400 … malformed" after signing in.
- **The page is Google's consent step without its session.** `accounts.google.com/signin/oauth/v3/consent`
  opened bare returns that exact text. Our request is fine: in Chrome it reaches the consent page.
- **Another app was on screen.** The status bar read "◀ PDS", and the sheet had ✓ and a dead back
  arrow. PDS's own sheet has ✕ and a live one, and iOS shows that breadcrumb only when a different
  app opens over the web app (both seen in the Simulator). **Inferred, not proved:** which app. The
  only claim found in Apple's link records is YouTube's, on `accounts.google.com/devicephoneverification/begin`.
- **The redirect flow is sound and had never finished on the live site**: the server log has four
  `begin`s and no return. In the Simulator (iOS 27.0) a home-screen app keeps its cookies through
  the redirect and lands back in the app. PDS cannot stop iOS or Google handing over half way.
- **So the phone does not visit Google.** `op=pair` (needs `pgr`) makes a code, `op=claim` spends it
  and sets the same sealed `pgr` on the phone. Client: `phoneIn()` (from `signIn()` when
  `standalone()`), `pairCode()` (Home's account menu and the phone's More sheet, shown by
  `canPair()`: signed in, `kept()`, not the home-screen app). Google's redirect stays behind **Use
  Google instead**.
- **Limits:** codes are in memory (one process; a restart forgets them). Both devices hold one
  refresh token, so signing out on either ends both.
- **Tested:** 15 server checks (single use, replaced, expired, tampered, revoked, rate limit), and a
  real home-screen app in the Simulator with a wrong then a right code, against share-dev. Cookies
  there had `Secure` stripped (Safari drops those on http). **Not tested: the reporter's iPhone.**

**Scanned, not typed (2026-12-23, by request).** `pairCode()` draws the code as a QR, `phoneIn()` has
**Scan the code**. The scanner is inside the app because the iPhone's Camera app opens Safari, whose
cookies are not the home-screen app's; so the QR is `PDS-XXXXXXXX`, never an address. Safari on iPhone
has no `BarcodeDetector`, hence `vendor/qr/jsQR.js`. The QR stays black on white in the dark theme.
Tested with a fake camera in Chrome (tilted, skewed, blurred, small, upside down; another QR, a wrong
code, camera refused, none, closed while asking). In the Simulator the home-screen
app asks for the camera and shows its test pattern live, but cannot see a QR: **scanning with a real
iPhone is not tested yet.**

# REVIEW LINKS' LIST WAS REDESIGNED (2026-10-27)

Same brief as the setup widget: less text, a clear hierarchy (share-link.js, `ArchView`).
- **Bar**: the explanatory paragraph is gone; adding a link is a small input with a link icon
  ("Add a designer link") at the right, its explanation a tooltip.
- **Overview** (`drawHealth`): ONE figure leads (audiences done, 48px, "of N"), three small
  counts beside it (ad sets, projects, ready), Updated + an icon-only refresh. Below a hairline,
  the four steps as columns (`.rvo-steps`): name with its colour dot, how many audiences sit
  there (26px), and a bar for its share. The "Waiting on" list is gone from here — it moved
  into each card. With nothing listed (all on Drive, signed out) the overview is hidden and
  the sign-in card says it all.
- **Cards**: name 16/500 on up to two lines; a "now" line — the least advanced audience's step
  (coloured dot, step in ink) and the audience, `+N` for more, the full list in its tooltip;
  four short progress segments (`.rva-segs`: done filled, current ringed — no gradient fills);
  a dim one-line meta (product · audiences · short date); a chevron. 76x95 thumbnail.
- Grid columns are `minmax(0,1fr)` on a phone — plain `1fr` let a card's min-content widen
  the track past the screen. 0 contrast failures in both themes; fits at 375. Checked with
  injected sample ad sets (the real ones are on Drive).

**Then (same day): Hairline's Stack figure and newest-change order.** The overview opens on the
**Stack** figure (`.rvo-fig`, `data-hl="stack"`), kept OUTSIDE the part `drawHealth` redraws
(`.rvo-in`), so a refresh does not recreate it; the shell's `hlBind` mounts and destroys it.
Beside the overview on a wide page, above it under 900px of container width (`.rva` is a size
container). **Cards sort by last change, newest first** — `modOf(it)`: the newest of the ad
set's `created`, its `hist` steps, each item's `added` / `design` / `copy`, and on Drive
`it.mod` (set in `dsInfo` from each project's `review.sum.updated` and last log entry). The
card's meta reads "Residential · Changed 3:45 PM" (today) or "Changed Oct 22".

# THE BRIEF CARD FILLS A CAROUSEL, AND FOLLOWS THE AD SET (2026-10-27)

Reviewed against the ad set setup, by request, with a five-project Stage 1 reply as the test.
- **Format: Single ad | Carousel** (`b.fmt`, '' = the project's own; `brFmt()`). Carousel asks
  for `BRIEF_SAMPLE_CAR` — `audiences[].pages[]` in swipe order, one per project when the brief
  covers several. **Fill** (`brFill`) then runs the rail's carousel switch if needed, adds pages
  as copies of page 1's layout (`forkPage`, keepOld false) up to the count (10 max), and fills
  page k with stack k through `brPlan`. Pages already past the count are left. One Undo.
- **The parse is `{src, flags, auds: [{name, pages: [stack]}]}`** (`brGroup`). A single ad picks
  a page with the **Project** tabs (`b.page`). `brStacks` reads plain replies per project:
  audience from the text since the previous block, project from the nearest `##` heading (the
  caps lines inside the heading are the project, the ones before it the tag), a headline set
  over two lines kept with its break, "from AED…" after a headline line kept in the headline,
  a price-only headline used as the heading, `Alts:` under a block as alternates, unit lines as
  proof. `brPair` labels "10% down payment", "40/60 plan", "Handover Q4 2029".
- **In an ad set** (`brCtx()`: the project's rs item) the audience chips are replaced by **For**
  market · audience · language, the prompt names that audience, market and language only, and
  the reply's matching audience is picked (`brAudIdx`, unless the user picked one).
- **Where it saves (Source folder + Drive link) left the card and the prompt**: Stage 1 writes
  copy only, the top bar owns the folder and the ad set owns the Drive folder. The fold is
  **Pictures for the ad**. `brDrive` / `brFolder*` are still computed, unread.
Verified on the sample: 5 projects × Families/Investors parsed right; a real click on Carousel
then Fill made 5 pages (26 unique ids, one Undo); single ad with Investors · Verdes picked;
the ad-set prompt and labels with a stand-in rs.

# A REVIEW LINK KNOWS WHO OPENED IT FROM THEIR GOOGLE SIGN-IN (2026-10-27)

By request: no name prompt. `StudioBase.shareWho()` (share-link.js) is the Google account this
computer signed in with (`providentDrive.who()`, `{name: full display name, email}`), and
`shareName()` returns its name first, a typed name only when no account is known. Every log
entry and step is stamped with it. `nameDialog` hides the name field when an account is known
("Signed in as … · email · Not you?" — signs out and runs Google sign-in from the click); with no
account but Drive sign-in configured (`dsOn()`) it offers **Sign in with Google instead**. The
three OPENING dialogs pass `auto: true`, so `dlg.name()` resolves at once and the link opens with
no dialog to press. Drive-stored ad sets always pass `dsGate` first, so they never ask; old
share-store links ask once only on a computer that never signed in. A typed name is stored only
when there is no account. The Changes panel shows the email with **Not you?**. Verified on the
dev share server: create, open in a fresh workspace with no dialog and the panel naming the
account; with the account removed the field and the Google button come back.

**And then the overview took the setup widget's own shape** (by request: "I like that it had a
header area"). `.rva-hl` is a card with no padding: a header band (`.rvo-h`, `--ps-card-h`) with
the persistent Stack figure and `.rvo-ht` — an "Overview" label, the one number as a 26/500
title ("1 of 4 audiences done"), one line of counts ("3 ad sets · 5 projects · 0 ready to run")
and Updated + refresh at the right; then the body (`.rvo-in`, hairline above) with the four step
columns. Under 700px of container width the header stacks (figure, then text). The separate
stat tiles (`.rvo-hero`, `.rvo-stats`) are no longer drawn; their CSS is unread.

**Fix (same day, "sign in with Google is not working"):** a computer holding a valid token from
an earlier Drive sign-in but no remembered account (WHO was only added on 27 Oct) made
`signIn()` return at once without learning the account, so the dialog never changed. `signIn()`
now runs `whoFetch()` when the token is valid but WHO is empty; `watch()` does the same at page
load; and `nameDialog` loads Google's script before the click (a script fetched after the click
can outlast the click's popup permission) and asks Drive whose a valid token is without waiting
for a click. If Google still names no account, the dialog says so instead of doing nothing.

# A PROJECT KNOWS ITS REVIEW LINK, NOT ONLY THE TAB (2026-10-27)

Reported as "very disruptive": after the ad set setup, the same project opened in another window
read as a NEW file; Share › Ad set review then said the folder already held an ad set, and Add to
it refused the duplicate audience. Cause: the share binding lives in sessionStorage, per tab.
- **`provident-share-pid:<pid>`** (localStorage, every tab and workspace; index
  `provident-share-pids`, last 12) holds the link id, rev, the last synced state and photo map.
  Written by `shareStart` and every `shPersist`.
- **`shareInit` reconnects**: no binding in this tab but a pid entry for this app → `shRejoin(id)`
  0.9s after load. It reads the link (`get`), checks the pid matches, three-way merges
  (`merge3(stored base || theirs, mine, theirs)` — with no base, this computer's edits win), takes
  down photos changed only there, marks photos changed only here dirty, binds and flashes
  "Reconnected to the ad set …". A Drive link needs a token: `ensure()`, else `dsGate`.
- **Stop following this link** now forgets the pid entry (`_shLeave`), so it does not reconnect.
- **Duplicates reconnect**: `reviewCreate` checks an Add's cell first (`rsget`, then the taken
  project's state via `get` with `p`); `dsReview` does the same on Drive. Same pid → `shRejoin`
  and the links ("already … — it is reconnected"); another pid → a clear message. A Drive folder
  that already holds an ad set takes the project as an ADD instead of refusing.
Verified on the Drive stand-in: bound, binding cleared, an edit made apart, reload → reconnected
by itself, the edit saved and logged "Heading"; with no local memory, both Make the ad set (same
folder) and Add (same cell) reconnected with no new files; another project into the same folder
was added as Investor; a third project on a taken cell got the message.

# REVIEW LINKS HAS A GOOGLE DRIVE STRIP, AND ITS PREVIEWS FOLLOW THE WORK (2026-10-27)

By request ("refresh or reconnect the google drives… not refreshing", then "preview is not
refreshing as well").
- **`.rva-gd`** above the list and the detail page (`AV.drawGd`, only when `dsOn()`): connected as
  name · email (green), session ended (amber), or not signed in. **Refresh** = `dsFlush()` (clears
  `DSC`/`DSP`) then re-reads (`AV.gdRefresh`); **Reconnect** = `D.drop()` + `D.signIn()` (the
  remembered account, no chooser) then refresh; **Use another account** = `signOut()` + sign-in.
  The overview's small refresh icon also flushes. `providentDrive.fetch` now sends
  `cache: 'no-store'`, so no Drive read can come from the browser's HTTP cache.
- **Previews were drawn once** (when the project joined the ad set, and at design done) and never
  again. `SP.shThumb` now redraws after edits settle (4s with nothing pending, at most every 15s)
  and sends it on its own — op **`thumb`** in both stores (`api/share.py` sets `sh:<sid>:thumb`
  and `rs:<rid>:thumb`; `dsApi` writes `review.thumb` + `thumbAt`) — so it is no new revision and
  nobody pulls for it. On Drive the ad set's card shows its most recently re-drawn project
  (`dsInfo`, by `thumbAt`). A reconnect sends one at once.
Verified on the Drive stand-in: an edited heading's preview landed ~5s after its save with rev
unchanged, the card showed it, a real click on Refresh re-read from Drive, an expired token showed
the amber state. The real Reconnect popup was not clicked (it opens Google's real sign-in).

# THE DESIGNER'S HAND-OFF IS "SEND TO COPY CHECK", IN THE CANVAS BAR, AND IT CHECKS FIRST (2026-10-28)

By request, after a review of the flow. `design-done` is labelled **Send to copy check**
(**Send for translation check** on an ARB project) everywhere — the canvas bar, the Ad set
review panel (`itemActs`) and the Copy view's bar. The canvas bar carries it beside the ad set
chip (`.p-cvsend`, section 58 of CAS's sheet, reading the shell keys `rsFwdOn` / `rsFwd` /
`rsFwdLabel`) while this project's design is still with the designer. **`SP.rsPrecheck()`**
(share-link.js, CAS only) lists what the content team would send back: empty words on any
page (hidden components skipped), a page or variant with no `adstudio-bg-<vi>` photo, the QR
switched on with no `adstudio-qr`, and any 1:1 / 3:4 / 9:16 canvas over `COVER_MAX`
(`coverPct` from `renderVals().variantViews`). `rvStep` runs it for this project's
`design-done` and asks `confirm()`; Cancel sends nothing, OK sends. It never blocks.
**Below 1200px the dock rose to `bottom:115px`**: the bar carries 58px of room for the panel
bar, and the dock row at 74px sat on the bar's content (name, chip, button) — found because a
real click on the new button hit `.p-dock-r`. Verified on the Drive stand-in with real clicks:
the check listed an empty heading, no photo and a missing QR; Cancel kept Design; OK moved the
audience to ENG copy check and the button left the bar.

# STEP NOTIFICATIONS ACTUALLY FIRE NOW, AND PREVIEWS FOLLOW EVERY SAVE (2026-10-28)

By request. **The notification code was there and could never run**: `notifySteps` only
notified while `document.hidden`, and both polls (`SP.shPoll`, `RV.shPoll`) skipped a hidden
tab. Now `sysNotify` shows a Chrome notification whenever permission is granted, front or back,
and focuses the tab on click; a hidden tab polls every 45s (`hidPoll`) — the designer's only
while in an ad set, the ad set view `rsget` only (no project pulls; `rsBg` stops the same step
notifying twice when the tab comes back). `askNotify()` (also `window.providentNotifyAsk`) asks
from a click: the designer's `rvStep` after the pre-check, the ad set view's `rvStep`, the panel's
Notify button, and a new **Notify me** in PM's bar while permission is `default`. Your own steps
never notify you — matched by NAME, so two tabs signed in as one Google account notify neither.
No push server: a browser with no tab open gets nothing.
**Previews**: `shThumb` runs 1.5s after each save, at most every 5s (was 4s / 15s); the Review
links page re-reads every 20s (was 60s, min gap 10s). Verified on the Drive stand-in with a
stubbed `Notification`: the designer's tab got "approved the English copy" and "reopened the
copy check" from the content team's tab; the content team's tab got the designer's reopen;
previews redrawn ~2s after each save. The real Chrome permission prompt and a truly hidden tab
were not exercised (the pane reports every tab visible).

# THE AD SET REVIEW PANEL AND PM'S DETAILS WINDOW, REFINED (2026-10-28)

By request ("too much text, show hierarchy, explain in tooltips"). share-link.js, one CSS block at
the end of its sheet ("REVIEW PANEL AND DETAILS WINDOW, REFINED").
- **The panel's title is the ad set's name**; its sub-line is role · product · project count
  (`RV.panelRender`), or "This project · Local · Family · ENG" in the designer's own project
  (`SP.rvRender`). The duplicate kicker + name + pill block is gone.
- **Where it stands is ONE block, `nowHtml(steps, done, info)`**: "Step 2 of 4", the step at
  20/500, an `i` (`infoHtml`) carrying the old explanation paragraph, and four segments
  (`segHtml`) whose tooltips name each step and its detail. No vertical stepper with sub-lines.
- **Audiences**: a dim "Audiences n" heading, each row name + current step + segments, the
  detail ("With the content team") as the row's tooltip. Hidden for a content-team link whose one
  audience has one project — the On screen card already says it.
- **The foot**: one full-width **Copy link** (the URL is its tooltip; the input is hidden, still
  what Copy reads), then initials + name with the email as a tooltip and a quiet "Not you?", and
  a one-word state (Saved / Saving… / View only).
- **PM's See details window**: name as the title, "Residential · Created … by Kelvin" under it,
  the pill by the close button. The overall step block only with 2+ audiences. Each audience
  card: name, its current detail in one line, Download when done, and a BARE stepper
  (`stepperHtml(steps, false, true)`: labels only, each step's detail in its tooltip).
- Verified on the local share server with three projects (Local Family ENG + ARB, Local
  Investor): contrast 0 failures over the panel (dark) and the window and PM bar (light).
  Testing note: the Browser pane rewrites a 16-char token in a URL it navigates to, so open a
  review link by calling `eng.shareOpenLink(tok)`, and set `localStorage['provident-share-base']`
  to the local origin first or the studio talks to the public site.

# A CAMPAIGN STARTS AS A TICKET; THE COPY TAB IS THE AD SET TAB (2026-10-28)

By request: performance marketing files the campaign first, the designer picks it up, and the
designer's flow is three moves — **initial setup · Design done · Create next audience**. CAS
only; everything is in `share-link.js` plus markup and one CSS block (section 59) in CAS.

- **Every CAS project is in a campaign.** Blank project, Share › Copy edit link and Share › Ad
  set review are gone. A project outside one (old, opened with Open session) shows **Set up** in
  the Ad set tab, which is `reviewCreate()` as before.
- **A ticket is an ad set with no project yet** (`isOpen(rs)`: `rs.ticket && !items.length`).
  `dsMakeSet(plan, by, ticket, files, busy)` writes `<name>_Adset.json` into the folder the
  person names — **one folder per campaign** (it refuses a folder that already holds one) —
  with `ticket: {brief, deadline, by, at, files:[{id,name,type,size}]}`, the plan cells and
  `eng_only`, the three tokens; the files go to `<folder>/Brief/`. Drive only.
- **The home page form (PlanView) is "Set up the campaign"**: name, product, deadline, Drive
  folder (NOT remembered — a folder is a campaign), brief, files, audience tiles. **File as
  ticket** shows the designer link; **Start designing** files it and picks it up at once.
- **Status** is the old Review links page (`ArchView`, `splashView: 'rev'`): **New ticket**,
  then Open tickets · In design · Package ready · Missing. An open ticket's page shows the brief
  (`briefHtml`), files (Drive links), audiences and **Pick up**. The list is still this
  computer's `provident-reviews`; a ticket from another computer appears once its designer link
  is pasted.
- **Pick up** = `pickUp(eng, dd)`: `provident-rspick` in localStorage, then `newProject()`.
  After the reload `rsPickCheck()` (from `shareInit`, replacing `rsPlanCheck`) adds the project
  as the first planned ENG audience through `dsReview` mode `add`, names it after the campaign,
  binds the link and lands on the Ad set tab. The first project of a ticket sets `rs.picked`.
- **The Ad set tab** (`screen: 'copy'`, top-bar label **Ad set | Design**) replaced the Copy
  window: two plain-DOM hosts `.adt-host[data-adt="top|bot"]` filled by `SP.adtRender` (mounted
  from `shareVals` with Arch and Plan), around CAS markup for **Copy from Claude** (the old
  brief card's reply step only — brief, audiences, format, notes, pictures and Open in Claude are
  gone from the markup; their render keys are still computed). Top: campaign · product, audience
  and language, its now-line, **Overview**, the stage action (`adtNext`), the steps. Bottom:
  Audiences (tiles; AR and Markets & audiences write `rsset {plan}`), Brief, Activity (ad set
  log via `rsget full` + this project's log), Links for the teams. The words list and History
  are gone; `copyVals` still computes them.
- **`adtNext()` is the one answer to "what next"**, read by the tab and by the canvas bar's
  button (`rsFlow*` keys; `rsFwd*` are unread now): Design done → Make the Arabic (this
  audience's ARB, once its English copy is approved) → Create next audience → none.
- **Create next audience is BLANK**: `rsNext` for an ENG cell clears the project's photo slots
  and resets the state to `defaults()` (campaign name kept, screen 'copy') before `dsReview`;
  an ARB cell still copies the design. The brief store's `audSet/filled/page/head` reset, so
  the reply picks the new audience.
- **Claude's reply is stored on the ad set** (`rs.reply`, `rsset {reply}`, debounced by
  `rsReplySave` from `onBrReply`); the tab copies it into an empty local brief store.
  `dsApi rsset` also takes `plan` and `product`; `dsPub` carries `ticket`, `picked`, `reply`.
- **The Changes pill and panel step aside for a campaign project** (`.shl[data-camp]`,
  `adtPill`), and `shPanel(true)` sends it to the Ad set tab instead. **Never flag the panel
  root with `data-adt`** — `adtRender` writes into `[data-adt]` hosts, and the first cut of this
  overwrote the panel itself, which hung Design done (rvRender threw on the missing h2).

Verified on the Drive stand-in, real clicks where it mattered: file a ticket with two files
(Brief/ written), Status lists it as Open, the ticket page, Pick up as another account (lands on
the Ad set tab as Local · Family), paste a reply → Families picked → Fill, Design done from the
canvas bar (pre-check, step saved, button turns to Create next audience), Create next audience
(blank, Local · Investor, Investors picked from the stored reply), Share menu export-only, a
project outside a campaign shows Set up. Contrast 0 failures over the tab, Status, the ticket
page and the form in both themes; no overflow at 375. **Not exercised on real Google Drive.**

**The CAS home header is the title and the theme toggle only (2026-10-28, same day).** New
campaign (it only scrolled to the form below it; Status has New ticket) and Open session are gone
from it. Opening a file is **Open a project file…** in the sidebar's Session group (it calls the
same `openSession`, and stays visible as a chip on a phone). **All is Home**, without the stale
count (`allCount` counted the deleted templates), and its subtitle counts campaigns from
`providentReviews.summary()` — `provident-status-sum`, written by Status's own load
(`statusSave`) and refreshed in the background by `Arch.refreshSum` when Home mounts, at most
every 2 minutes and only with a valid Google token (never a prompt). OPS's header is unchanged.

# AD SET SETTINGS, AND THE DESIGNER'S "ALREADY APPROVED" (2026-10-29)

By request: a way back into an ad set's setup after it is made, and a bypass of the content team
for ads already signed off elsewhere (so they still show on Status). share-link.js + api/share.py.

- **`rsSettings(rs, save, {ticket})`** is the setup form again as a `.shl-dlg` (`.rss`, section at
  the end of share-link.js's sheet): name, product, deadline, brief, markets × audiences tiles with
  AR. Opened by **Ad set settings** on the Status ad set page, **Ticket settings** on an open
  ticket, and **Ad set settings** in the Ad set tab's Audiences card (it replaced the
  Markets & audiences fold). It never orphans work: a cell with a project cannot be dropped (also
  through a product switch), and AR stays on while an ARB project exists. Resolves to the saved
  `rs` or null. **`rsSettingsSave`**: Drive → `rsset {name, product, plan, ticket}`; old share
  store → name, product, eng_only on the server and the plan in `PLAN_LOCAL`.
- **dsApi `rsset` logs what moved** (`chg`: renamed, product, added/dropped cells, Arabic on/off,
  deadline, brief) and takes `ticket {brief, deadline}`. The Ad set tab's AR tiles now log too.
  `api/share.py rs_set` accepts `product`.
- **`approved`** is a designer-only step (`DS_STEP`, `STEP` in share.py): sets `copy` and, if
  missing, `design`; log "Marked it approved — signed off before the review". Offered as
  **Already approved** wherever the designer sees a project without copy approval (`itemActs`,
  the Ad set tab header, Status's project rows), after `APPROVE_Q` confirm.
- Verified on the Drive stand-in: ticket settings saved and logged, the Adset.json renamed, the
  locks refused a busy cell / product switch, Already approved moved the audience on to the Arabic,
  0 contrast failures in dark. Not exercised on real Google Drive.

# A PROJECT FINDS ITS AD SET; THE HAND-OFF LIVES IN THE TOP BAR (2026-10-29)

Reported with a screenshot: a project in a fully set-up ad set showed "Not in a campaign" with
the old Changes panel, its Copy link handed out the project's own edit link, and the Design done
button was missed in the canvas bar. CAS + share-link.js.

- **Cause:** the window followed the project's OLDER edit link (from before the ad set). The
  pid record (`provident-share-pid:`) pointed at it, so every window reconnected there.
- **`SP.rsFind(force)`** (from `shareInit`, 1.5s in; and **Look again** in the Ad set tab):
  waits for any reconnect and the link's first poll, then looks the pid up — the
  `provident-rs-pid:<pid>` record (written by `rsSet`/`shPersist` whenever a tab follows the
  project in an ad set), else every Drive ad set in `Arch.list()` through `rsinfo`, whose
  `dsInfo` now returns `pids {sid: pid}` and `pmod {sid: last change}`. Found: save to the old
  link, `shareStop(false)`, then `shRejoin(sid, true, theirsWin)` — `theirsWin` merges over
  `mine` as the base, so the ad set's copy wins wherever the two differ (and no local-only
  photos go up). With no link followed, this computer's copy wins only when it was saved more
  than a minute after the ad set's copy changed.
- **`shPersist` never lets a link that is not in an ad set replace one that is** (`inRs` on the
  pid record).
- **`_rsFinding`** ('soon' until the first look, true while looking) makes the top bar say
  *Finding its ad set…* and the Ad set tab *Looking for this project's ad set…*; not found, the
  tab reads "This project is not in an ad set" with **Look again** and **Add to an ad set**.
- **The Changes panel's Copy link is the ad set's designer link** in an ad set (`linkKind`
  'dd', labelled "Copy designer link"), else "Copy edit link".
- **`.p-flow`** (CAS section 61), right after Ad set | Design: four segments (`rsBarSegs`,
  states `cur`/`done`/`pend`→todo; the current one amber while the content team has it), the
  step (`rsBarStep`: Design / Copy check / Arabic layout / Translation check / Done), the place
  (`rsBarWhere`, hidden ≤1360px) and `rsFlow` as a solid button. `adtNext` labels the hand-off
  **Send to copy check** / **Send for translation check**. The canvas bar's `.p-cvsend` and the
  Ad set tab header's action button are gone (one action, one place). Below 1600px a bar with a
  flow drops the studio switcher. Measured: fits at 1440 and 1280; 18–20:1 / 14.6:1 contrast in
  both themes.
- Verified on the Drive stand-in: a window following an old edit link reloaded into
  *Finding…* then the ad set's project, panel gone, toast naming the audience; Send to copy
  check from the top bar ran the pre-check and moved it to Copy check. Not on real Drive.

# STATUS › AN AD SET'S PAGE WAS REDESIGNED (2026-10-29)

By request. `AV.detHtml` (share-link.js) draws `.rvd` (CSS block "THE AD SET PAGE" at the end of
the sheet, a size container): ONE header card — thumbnail, product + brand, the name at 30px, a
plain pill and "Created … · changed …", then Open the ad set / Drive folder / a settings icon —
whose lower half is the four steps as counts with bars (`.rvd-steps`, the board's step colours,
the current step in ink) and a "Waiting on" row of chips, one per unfinished audience with its
step dot and what it waits for. The separate Progress card and the tools row are gone. Main
column: **Audiences** (Add a project in its heading) as one row each — name, the step and its
sub-line, four segments coloured by step, then the English / Arabic tiles (old `.rva-lt` markup
and actions) — then Activity. Side (340px): **Team links** (icon, role, one short line, Copy;
the URL is the button's tooltip), Details (empty rows omitted), Brief, Drive location, and
Remove / Delete at the foot. One column under 1000px of container width. Every `data-a` action
is unchanged. Verified with injected sample ad sets: 0 contrast failures in both themes, no
overflow at 375.

**Planned audiences with no project yet show placeholders (2026-10-29, by request).** On an ad
set's page every cell of the plan (Ad set settings: market × audience, Arabic or not) that has no
project gets a dashed **Start the English / Start the Arabic** tile (`.rvd-ph`, `data-a=
"startcell"`) — in an audience's row where one language is missing, and as a "Not started" row at
the foot for an audience with none. A click calls `startCell(dd, cell)`, which opens the studio
in a NEW window on a fresh workspace with `#pick=<base64 {dd, cell}>`; `SP.rsPickHash` (first in
CAS's `shareInit`) drops the hash, writes `provident-rspick` with the cell and runs
`newProject`; after the reload `rsPickCheck` adds that exact cell (Arabic sets `font: arabic`,
blank design) and lands on the Ad set tab, where Claude's reply is pasted. A cell taken
meanwhile says so instead of making a second project. Verified on the Drive stand-in end to end.

# STATUS READS THE CAMPAIGNS FOLDER, SO EVERY BROWSER SEES EVERY CAMPAIGN (2026-10-29)

Reported: performance marketing's browser showed no campaigns. Status listed only this
computer's `provident-reviews` (ad sets this computer made, added to or opened), so a browser
that never touched one saw nothing. **`DS_HOME` is the campaigns folder** — Drive "Offplan 2026",
`1Xj6QMTlEAuOkcafWWFW4rECpe8Ja6s69` (per computer: `localStorage['provident-status-root']`,
a link or id). `dsDiscover()` (share-link.js) reads it with batched Drive queries — the folder,
then every campaign folder in it, then any `Ad set review` folder (`dsFindSets`, depth 3, never
into Local/Brief/Assets) — and puts every live `*_Adset.json` on the list by its designer token
(`Arch.add`, so one removed from the list stays removed). It runs before Status loads (forced on
open, Refresh and Google Drive › Refresh; otherwise at most once a minute), before the Home
subtitle's counts, and in `rsFind`. Never prompts: no Google session, no scan. **A campaign set
up with the folder left empty goes in a new folder named after it inside the campaigns folder**
(`dsCampaignFolder`, " (2)" on a clash); a pasted folder link still wins. The Status subtitle no
longer says "on this computer". The Drive stand-in now answers OR'ed `in parents`, `name contains`
and `mimeType` queries. Verified on the stand-in: a campaign filed with no folder landed in its
own folder; a browser with an empty list found it on opening Status. The real folder was read
through the Drive connector: 5 ad sets, each directly in its campaign folder.

# A SAVE SESSION INTO THE AD SET'S DRIVE FOLDER CUT A PROJECT OFF FROM ITS AD SET (2026-10-29)

Reported: opening an audience from Status opened the project as "Not in an ad set". Read off the
real Drive (Palm Springs by Dubai Holding): both projects' files had their `review` block but no
`rid`, and both were in Drive's trash. The file's revisions showed why: at 08:36 on 28 Oct a
**Save session** wrote a plain `{app, v, state, images}` over it. The Source folder was the ad
set's own `Local/Family/English` folder, synced to the Mac by Google Drive, and the session file
has the same name as the project file (`<campaign>.adstudio.json`), so it landed on the same Drive
file. The next share save rebuilt `review` with no `rid`, and `dsResolve` could never find the ad
set again. A later 14 MB session save replaced the file (new id, old one trashed), and the studio
kept saving to the trashed file.
- **Prevention** (`writeProject`, studio-base.js, both studios): a `.adstudio.json` /
  `.smpstudio.json` that already exists AND carries `review` is never overwritten; the session is
  written beside it as `<name> (session).adstudio.json`.
- **Self-heal** (share-link.js): `dsRead` keeps the review block it held when a project file comes
  back without one; `save` / `thumb` go through `dsKeepReview` (restore the cached review, else
  the `rid` the client sends — the main save now sends `rid`).
- **Repair** of a project already cut off: `rsFind` finds it in an ad set by pid (rsinfo `pids`),
  and when the tab already follows that very link it calls the new Drive op **`relink`** (designer
  token + `p`): sets the `rid` (and `meta`), takes the file out of the trash, and the bar shows the
  ad set. Opening the project once repairs it. The repaired folder may then hold the session copy
  too; Open Session on that folder can pick either.
Verified on the Drive stand-in (which now returns `trashed` in metadata): a file wiped and trashed
like the real one reconnected on opening its link from a fresh workspace; a wipe under an open tab
kept rid, rev and log; a session write beside a review file went to `(session)`.

# AN UNBRANDED PROJECT RENDERED OUTSIDE THE EDITOR WAITS FOR ITS OWN FONTS (2026-10-29)

Reported: performance marketing's ad set window drew an unbranded project's headline in Google Sans
Flex while the designer saw its Google Font, and within one variant some sizes had the face and
some did not. A canvas never pulls a webfont, and the look's Google Fonts are fetched on demand
(`CampaignStudio.fontLoad`); `RV.render` (the content team's and PM's windows, and the designer's
ad set overview) and `rvThumb` (Status previews) drew as soon as the photos arrived, so every
render that beat the font download was drawn in the fallback. Both now await `projFonts(st)`
(share-link.js): `applyFont(st)` then `StudioBase.ensureFont`, which CAS wraps to include
`lookReady()` (capped at 6s). Ad sets' Edit text already did this (`aeFonts`). Measured on the
Drive stand-in from a clean origin: the headline face not loaded before opening the link, loaded
at all four draws. **`document.fonts.check` answers true for a face that is not there** — count
`[...document.fonts]` with `status === 'loaded'` instead.

# PERFORMANCE MARKETING'S WINDOW WAS REDESIGNED (2026-10-29)

By request, from a screenshot of the PM link's Ad sets window. share-link.js + three CAS hooks.
- **The window's title is the ad set's name** (`RV.pmHead(a)` → CAS `asTitle` / `asSub`: product
  · audiences · variants · images · ready date); the "Performance marketing" chip is hidden.
- **The package controls moved into the window's top bar**: an empty `[data-rvh-bar]` host
  (CAS markup, before the close separator) receives `.rvh` — status pill ("Package ready" /
  "1 of 2 ready"), Notify me, See details, and **Download package** as the one solid button.
- **The pane's big widget became a strip** (`.rvp`, still moved into `[data-rvh-host]`): for the
  audience on screen (`RV.audOf(key)` maps a folder — English or Arabic — to its ad set audience)
  it reads Ready to run + who signed off + date + Download, or the current step and what it waits
  on with Download disabled; under All audiences it is one row per audience (click opens it via
  `asPickAud`, `data-go`).
- **The nav says which audiences are ready**: `RV.audState(key)` → `au.st` → `data-st` on the
  nav button, a green or amber dot (`html.rv-as`, so the content team gets it too).
- **The tiles grow to fill the row** for PM: `.as-pane` is a size container and each `.as-vrow`
  sets `--as-h` to (width − 100px) / 3.414 (the four Meta sizes side by side), capped at
  min(58vh, 440px).
- Verified on the dev share server with a two-audience ad set (Family done, Investor at copy
  check): both views, the row click, 0 contrast failures over bar, strip and nav in dark, no
  overflow at 390. The details dialog is unchanged.

# THE DESIGNER'S LINK OPENS STATUS, NOT THE OLD OVERVIEW (2026-10-29)

Reported as the old Ad set overview flashing when loading another screen. Cause: opening an ad
set's DESIGNER link (`#share=<dd token>`, e.g. Status's "Open the ad set") started the old
"Designer overview" window (`RsView`, role `dd`) and saved the tab's binding
(`sessionStorage['provident-share:rs']`) with the tab's pid — `''` on any new or picked-up
campaign — so every later reload in that tab whose project had no pid yet reopened it. Not the
browser cache. Now `shareOpenLink` sends a `dd` link to `rsShowStatus` (Status, that ad set's
page, via `Arch.want`, read by `ArchView` and `Arch.mount`); `RS.resume` drops a `dd` binding;
Status's ad set page lost its "Open the ad set" button; the Team links' designer row says it
opens this page. Content-team and PM links are unchanged. The in-project Ad set tab's Overview
(`rsOverview`, embedded) is kept. Verified on the dev share store: a stale binding no longer
reopens the window, the designer link lands on the ad set page, the ct link still opens its window.

# THE CONTENT TEAM'S WINDOW TAKES PM'S SHAPE (2026-10-29)

By request, after PM's redesign. share-link.js + three CAS hooks; chrome only.
- **Their unit is a PROJECT, not an audience.** `ctState(it)` (share-link.js) is the one answer:
  **To check** (designer sent it, copy not approved), **Approved**, or **With the designer** (they
  may edit, nothing to approve). `ctLabel(it)` names it "Local · Family · English";
  `RV.ctQueue()` lists the To-check projects in nav order; `RV.itemOf(key)` maps a folder to it.
- **Title** = the ad set's name; sub "Copy check · Residential · 3 projects · 1 to check · 1
  approved" (`pmHead` is role-aware; CAS reads it for `ct` too). The role chip is hidden.
- **Top bar** (`[data-rvh-bar]`): a pill ("N to check" / "All copy approved" / "Nothing to check
  yet"), Notify me, and **Activity** (`data-pnl`, unread count) — the side panel is closed by
  default now and remembered per computer (`provident-share-open-ct`); the floating Changes pill
  is hidden for ct. The panel is the log alone, titled Activity (`.rv` section hidden).
- **The strip** (`ctRender`, in `[data-rvh-host]`): the project on screen — state, who sent or
  approved it and when, the audience's four segments, **Approve English copy / Approve
  translation** (or Reopen), and **Next: <project>** to the next one waiting. Under All
  audiences it is the queue: To-check first, one row per project, each with its button.
- **Nav**: each folder's line is the project's state, with an amber (to check), green
  (approved) or hollow (with the designer) dot (`audState` per item for ct; CAS `ASW`).
- **`barRender` force-updates the shell when any project's design/copy flags change**, so the
  title line and the nav follow a step at once (they lagged until the next render, PM's too).
- CAS: a review's pane line drops the `.adstudio.json` name; Edit text reads "Up to date" and
  "Saved for everyone · 3:00 PM"; ct has no Download buttons.
- Verified on the dev share server: a typed heading saved, Approve by real click, Next opened the
  second project, the queue and Activity, 0 contrast failures in both themes, fits at 390.
  **Probe trap:** `getComputedStyle` returns a `color-mix()` background as `color(srgb 0-1 …)`;
  an rgb parser reads that as black and reports false failures.

# A STALE DRIVE READ PUT OLD PHOTOS BACK (2026-10-29)

Reported: in an ad set, a photo uploaded to a new design disappeared after it saved, or another
picture came back in its place. Cause: every write to a project file on Drive is read the whole
file, change it, write it back, with no compare-and-set. The preview writer (`op: 'thumb'`, 1.5s
after each save, and the Status page's `AV.heal`) could read the file as it was BEFORE a save. Drive
can serve an older copy for a moment after an upload, and a thumb could also overlap a save. It
then wrote that copy back, rev and photo map included. The tab's next poll saw a different rev,
pulled it, and `shPull` deleted every slot missing from the old map (or fetched an old entry's
file, which `dsUpsert` overwrites in place, so pictures appeared to swap). The local stand-in
answers instantly, so it never showed there.
- **`_w` on every file this page writes** (`dsWrite`), with `DSW[id]` (never flushed) as the
  newest this page has seen. `dsRead` never believes a read with a smaller `_w`: the cached newer
  copy answers, or it retries 4 times and then fails as "still catching up".
- **This page's Drive writes run one at a time** (`dsApi` queues `DS_WRITES` ops; `dsApi1` is the body).
- **A tab never pulls an older revision**: `shPoll` pulls only on `r.rev > S.rev`; `shPull` returns on a
  smaller one.
- **`AV.heal` writes a preview only to a project unchanged for `HEAL_QUIET` (3 min)**, and `thumb`
  takes `rev` and skips the write if the file has moved on.
- The cross-COMPUTER case (two people saving within the same second) is still a lost update.
  Drive has no atomic write, and that was already the case.
Test: serve stale content for 5s after each project PATCH by wrapping `window.fetch` (alt=media
returns the pre-write text, metadata a moved version). The old code lost the photo about 20s
after the save; the new code kept two variants' photos and a replacement through 7 stale reads.

# AN AD SET'S NEXT PROJECT: ITS OWN FOLDER, GOOGLE TRANSLATE, NO DUPLICATE .JSON (2026-10-29)

Three reports on **Make the Arabic version** / **Create next audience** (`rsNext`, share-link.js).

- **The new project took the old one's Source folder.** `rsNext` changed the pid with the
  English folder still in the tab, and `bind(newPid)` remembered that folder as the Arabic
  project's own. Both export under the campaign's name, so the Arabic files overwrote the English
  ones. `rsNext` now runs `providentFolder.forget()` before `bindFolder()`; the old project keeps
  `dir:<old pid>`. **`rsNextDlg`** then finds the new folder. A browser can only go DOWN from a
  folder handle, so `rsFolderFind` works out which level of the ad set's tree the old folder is:
  Main (it holds the market folder), the market, or the audience. It then looks for
  Market/Audience/Language under it, every 2s for up to 2 minutes, while Drive for desktop syncs
  it down, and adopts it. When the old folder is the English project's own folder, it can't go
  up, so the dialog shows **Choose the Arabic folder…**, which opens the picker at the old folder
  (`startIn`). Picking the old folder again is refused.
- **Translation is Chrome's built-in Google Translate** (Translator API, Chrome 138+ on a
  computer; on-device, no key). After Make the Arabic version, the dialog's **Translate with
  Google Translate** button calls `arTranslator` → `arTranslateState`. That translates every
  component's `text` line by line (so breaks hold), `sub`, `chips[]` and `cols[].l/.v` — the
  single ad's `modules`, or each carousel page's `v.mods`. It runs from its own click, because
  the first use downloads the model and needs user activation. `availability()` gets 10s and
  `create()` 20s with no download progress, then a plain message: in the Claude Browser pane both
  hang. To stub it in a test, use `Object.defineProperty(window, 'Translator', …)`, since plain
  assignment does not replace the native one. **The real model was not exercised here.**
- **Duplicate `<name> (1).adstudio.json`.** Save, and every export, wrote a session `.json` and
  `Assets/` into the Source folder. That is usually the ad set's Drive folder, synced to the Mac.
  The guard that renames to "(session)" reads the local copy, and in a folder Drive for desktop
  had not synced yet there was nothing to read. So a second same-named file went up, and Finder
  showed "(1)". `writeProject` now drops session .json files and Assets/ while
  `shInDrive()` (a project in a Drive ad set). CAS's Save there only flushes the share save and
  records Recent, and it says the project is kept on Drive. Exports write the renders only.

# STATUS LOADS FAST: A CACHED LIST, PARALLEL DRIVE READS (2026-10-29)

Status drew nothing until it had scanned the campaigns folder and then read every ad set and
every project file ONE AFTER ANOTHER, two Drive requests per file. share-link.js now:
- **paints the last list at once** (`provident-status-list`, written by `listKeep` after each
  read; log/proj stripped, previews dropped if the JSON passes 1.5 MB), then refreshes quietly;
- **reads the ad sets it knows while the folder scan runs** (`AV.load`), and only then any the
  scan added;
- **`dsDiscover` skips ad sets already on the list or removed from it** (the link carries the
  file id) and reads new ones six at a time;
- **`dsInfo` reads six ad sets at a time** (`dsInfo1` is one), each ad set's projects at once;
- **`dsRead(id, fresh, fast)`**: a listing asks for metadata and content together when the file
  is not cached. Such an entry is marked `fast` and NEVER trusted by a non-fast read (save, step,
  preview writer), which reads it again the careful way.
Measured on the Drive stand-in with 200 ms added per request, 8 ad sets x 3 projects: first
open 6.7 s -> 1.1-1.6 s; every later open 10.2 s -> cards in ~0.1 s, fresh from Drive ~1.1 s;
an ad set's page 0.46 s. Not measured on real Google Drive.

## THE MAP WAS REVISED AFTER ITS CRITIQUE (same day, 24/40)

The critique (`.impeccable/critique/2026-10-29T13-04-32Z__…`) found the first map's bands were a
destructive click under the sketches, its flat scrim hid the photo, and its targets were
invisible. All five issues fixed, plus dragging, by the user's choice:

- **The map is MEASURED off the canvas it draws.** `lmMeasure()` (from the tick, every 200ms,
  `this._lmKey` = activeVi:focused size) reads each `.modwrap[data-mid]` box, the photo's drawn
  `img` box and opacity, and the ground, as fractions of the canvas carrying `data-lmk` (new on
  all six canvas divs; `lmKey` in mkCanvas). The scrim is the canvas's own `scrimStyle`, the
  coverage the canvas bar's `coverPct`.
- **A sketch is the component**: click selects (`lmSelect`), a pointer drag moves it
  (`lmDragStart` → `lmDropAt` → `canvasMove`, the canvas drag's own writer), Alt+arrows step it
  (`lmKey`). Mouse and pen only.
- **Whole-layout moves are a labelled row** (All copy: Top / Split / Bottom), scoped to a detached
  size when one is focused, with an Undo message (`lmNote`, 9s). The old `layoutTop/Split/Bottom`
  keys and `preset` still exist, unread by the map.
- Logo spots always drawn; a spot the copy covers (`busy`) shows only while pointing at the map
  and sits under the sketches. `aria-pressed` on every map and row button; reading-order DOM;
  a white-in-black focus ring that reads on any photo; caption `aria-live`.
- Verified with real pointer drags and clicks: CTA dragged to the top (ord and cluster written,
  selected), All copy → Bottom with Undo, Alt+Up stepping with focus kept, a detached 9:16 moving
  alone; a real photo (3:2, reframed to 160% and moved) drawn by the map at the canvas's box and
  the export op's box exactly (-0.88, -0.18, 2.4 × 1.6 of the canvas) and at its opacity (.5);
  contrast 0 failures over both rails in both themes; every map/row button has
  aria-pressed.

## THE MAP IS GONE: THE LAYOUT RAIL IS WORDS, PREVIEWED ON THE CANVAS (same day)

The user did not like the map either. Three new directions were drawn as mockups
(`.impeccable/mocks/layout-rail-options.html`: A words + live preview, B layout on the canvas,
C one keyboard field) and A was chosen. The map's markup, CSS, `lmMeasure`, its drag/keys and the
`data-lmk` geometry reads are deleted; `data-lmk` on the six canvas divs stays (the preview finds
the canvas by it).

- **Copy** (At the top / Split / At the bottom) and **Logo** (four corners) are lists of `.lw-o`
  rows with a glyph; Align and Background are `.lm-seg` rows. Each option is `lmOpt(key, label,
  tip, apply, note)` in renderVals: `apply(x)` mutates a draft, the click runs it through `upd`
  (and `lmNote` with Undo for Copy), on a detached focused size it writes only that size.
- **The preview never writes.** `lmPreview(apply, label)` sets `this._lmPrev`; the top of
  renderVals draws from `JSON.parse(JSON.stringify(state))` with it applied (`let s`). So nothing
  is persisted, undone or picked up by the share-link sync (which reads `this.state`). The focused
  canvas gets `data-preview` (outline via `::after`, `--z` set for the transform scale) and its
  plate head a Preview tag. Pointer enter/leave and focus/blur drive it. On-flags read the REAL
  state (`lmRead(this.state)`), never the clone.
- Verified with a real hover (preview drawn, state and undo untouched), leave (cleared), clicks
  (one undo entry, Undo message; clicking the current choice records nothing), keyboard focus
  (via focusin — `el.focus()` fires no focus event while the pane has no window focus), and
  contrast 0 failures over the rail in both themes.

**PM's and the content team's windows say which view they are (2026-10-29, by request).** A line
above the ad set's title — **Performance marketing view** (navy dot) or **Content team view** (green
dot), its tooltip saying what that view is for — from `asKickOn` / `asKick` / `asKickTip` in CAS's
Ad sets keys, `.as-kick` (section 57b). Shown only when `pmHead` titles the window (pm, ct). The
old role chip (`.as-role`) stays hidden for them.

# CAS HAS A SIGN-IN AND ROLES (2026-10-30, /impeccable)

By request: a login for CAS, a different view per role, and an admin panel that grants and
reviews who tries to get in. Setup: `docs/studio-access-setup.md`. User decisions: unknown
accounts **request access**; **one admin** (other designers get no admin panel); roles are
**Designer** and **Performance marketing**; "simulate a sign-in view for PM" is **Preview as**
in the admin panel.

- **Server = the `acc*` ops in `api/share.py`** (it already has the store and the dev server).
  `accstatus` (GET, public: on iff `ACCESS_ADMIN` is set), `accme`, `accreq`, `acclist`,
  `accset` (POST, body carries `tok`). **Identity is the Google access token, checked by the
  server against `{ACCESS_GOOGLE_BASE}/drive/v3/about`** (cached 5 min per token hash), never the
  page's word. `ACCESS_ADMIN` lives in the deployment, never the repo. Keys `acc:users` (one JSON
  map) and `acc:log` (list, 400). `accme` only writes when the record changes or ten minutes passed.
- **Client = `access.js`** (CAS `<head>`, after hairline.js; plain DOM outside React). It hides
  the shell (`html.acx-hold`) until the server answers; draws the gate `#acx` (sign in / checking /
  waiting for access with a note and a wanted role / declined / outside the domain / can't reach);
  sets `html[data-acc-role]` and `html[data-acc-isadmin]`; adds the account chip `.acx-me` to the
  Home sidebar; fills `div[data-acc-admin]` with the Access view (Requests · People · Activity,
  Preview as). **Never name the root flag `data-acc-admin`** — `querySelector('[data-acc-admin]')`
  then returns `<html>` and the panel draws nowhere; that cost a round.
- **Performance marketing**: CSS hides the studio switcher, Recent, Component usage, Continue /
  Open a file, the recents column, **Start designing** (File as ticket becomes the primary), and
  Status's designer actions (`PM_BLOCK`: pick, proj, startcell, add*, approve, relab*, rmproj,
  delset, overview). A capture-phase click guard refuses the same actions, the shell's `view`
  falls back to Home for anything but `all` / `rev`, and a tick sends `screen` back to `splash`.
- **Shell hooks** (CAS): `providentAccess.now()` read at the top of the splash keys
  (`shViewAcc`, `shShowAcc`, `shAccOn` / `shAccLabel`, the Access title and sub), and
  `providentAccess.attach(this)` in the shell's `componentDidMount`.
- **Bypasses, deliberately**: a `#share=` review link (and the tab it opened, `provident-acc-link`
  in sessionStorage) skips the gate — the link is the key. Off the website with no answer the
  studio opens; ON the website no answer fails closed. OPS and `index.html` are not gated.
- **It is a UI gate.** Campaign data is protected by Drive sharing; the HTML can be opened off the
  disk. Say so if asked whether this is "secure".
- Dev: `tools/share-dev/serve.py` sets `ACCESS_ADMIN` to the Drive stand-in's account; the stand-in's
  `about` answers `Bearer dev:<email>:<name>` as that person, so any role can be tested.

Verified on the dev server: sign-in, a request with note and wanted role, an outside-domain refusal,
Let in (real clicks), the waiting page letting itself in ~20s after approval, Preview as
performance marketing (Home with File as ticket only, Status without designer actions, the editor
and a `data-a="pick"` click refused), sign-out; 0 contrast failures over the gate and all three
Access tabs in both themes; no sideways scroll at 375. **Not exercised against real Google or
Vercel.**

# VIEWS BY ROLE, AND HAND-OFFS THAT NAME A PERSON (2026-10-30)

By request: **SMM** is OPS only (guided and All controls, Status, hand-offs to the designer and the
copy team); **CT** gets the copy requests from both studios; **DD** everything but Access. Each team
has two people, and every hand-off asks which one.

- **The team is seeded** (`ACC_SEED`, api/share.py): exec10.media smm, exec1.content cten,
  exec2.content ctar, exec4/exec5.graphics designer, digitalmarketing.lead1 pm. Applied once per
  store (`acc:seed1`), so the admin's later changes stick. `acc_users` reads both keys in one pipe.
  The admin's `accme` now also writes an `acc:users` record (role `ACCESS_ADMIN_ROLE`, default
  designer) so hand-offs can name them; `acc_list` leaves it out. **`op=accteam`** (POST, any
  active person) lists active people `{email, name, role, last}`.
- **access.js**: `blocked()` = CAS and role smm → the gate shows "Your work is in the Organic Post
  Studio" with a link (and **End the preview** for the admin); `only()` = CAS ct → `'rev'` (the CAS
  shell reads `acc.only`), OPS pm → `'rev'`. `data-acc-only` hides CAS's Home row and New ticket for
  ct; `[data-a=settings]` joined the limited roles' blocked actions. OPS hides the studio switch for
  smm (`.p-ws:not([data-on])`, `.p-top > .p-seg:not(.p-seg-mode)`) and a click guard refuses it.
  `now()` gains `only`, `blocked`, `email`.
- **The picker**: `providentAccess.handOff(rs, it, act)` → `{em, to}` or null on Cancel. Team by step
  (`teamFor`): ticket / draft-done → designers; design-done → copy (posts: both languages; an ad
  set's ENG item cten+ct, ARB item ctar+ct). Self is listed last; the last choice per team is
  remembered (`provident-handto:<team>`). Access off → no dialog, just `{em}`. It is `.acx-pk`, plain
  DOM over everything (z 4100).
- **Recorded on the item** (`it.to = {email, name, by, at}`) by both stores' rsstep: set on a forward
  step from `body.to`, and on a BACK step from the reopened step's `em` (every step record now keeps
  the sender's email). The log line gets " → Name". A ticket keeps `ticket.to` (PlanView asks on File
  as ticket; Start designing is yourself).
- **Callers**: `SP.rvStep`, `RV.rvStep`, post-flow's Home and Status step buttons (`stepBody`), all
  through `window.providentHandOff` (share-link). The Home row only shows Sending… after a choice.
- **Who sees it as theirs**: post-flow `waitingOnMe` and share-link `rsMine` / `toMine` — assigned
  work is that person's alone, **the admin included** (the admin is on a team); unassigned falls back
  to the role. The CT queue (`RV.ctQueue`) filters to `toMine`. Texts read "With Sara" (`withWho`,
  `waitOf`). CAS Status cards carry `data-me` + **Your turn**; ct's ad set page gets **Check the
  copy** (the ct link), pm's **Open the package**; non-designers no longer see the designer link in
  Team links.
- **SMM's second way on**: `acts(rs).alt` = design-done at Draft or Design, "Send to copy check",
  skipping the designer; shown in the panel and on the post's Status page.
- Verified on the dev server (port 8794; an older one held 8790) with the six accounts: SMM blocked
  from CAS and OPS's switch gone; SMM → Kelvin; the other designer saw it under With others; Kelvin
  → Sara (both CT offered for a post); Sara saw it as hers; PM's ticket → Rizi (For you · Your turn);
  Rizi's design-done offered only Sara (English); Sara's CAS = Status with Your turn and Check the
  copy; the admin's preview as smm and End the preview. **Not exercised on the real deployment.**

# AD SETS RUN IN PHASES, AND ARE BRANDED OR UNBRANDED (2026-10-30)

By request. Both are on Drive ad sets only (share-link.js); the old share store has neither.

- **Phases**: `PHASES` = teaser · launch · fat1 (Ad Fatigue 01) · fat2 (Ad Fatigue 02) · sold.
  `rs.phases` (enabled), `rs.phase0` (the first, default `launch`), `it.phase` on each item.
  **`phOf(rs, it)` is the one answer** — an item with no phase is the first phase's, so every ad
  set made before reads as one Launch package. `phList`, `phMulti`, `phPre` (a "Launch · " prefix
  only when there is more than one phase), `dsItemLabel` / `itemLabel` / `ctLabel` take `rs` for it.
- **`rsAuds` keys an audience by phase|market|aud** and returns `a.phase`; `rsOverall` over a
  filtered list is one phase. Uniqueness (dsReview's taken check, relabel) includes the phase.
  `planTodo(rs, ph)` is per phase; `rsNext` keys are `market|aud|lang|phase`; `startCell` /
  `rsPickCheck` carry `cell.phase`. The plan (markets × audiences × Arabic) is shared by every phase.
- **Drive layout**: the first phase stays at Main/Market/Audience/Language; an added phase lives
  under Main/<Phase name>/ (`dsPhRoot`, read by `dsPath` and `dsMove`), so nothing already on Drive
  moves. `rsFolderFind` looks for the phase folder too. The PM/CT stand-in folder names the market
  folder "Launch · Local" when there is more than one phase (`RV.pathOf`).
- **Adding a phase**: Status › an ad set's page has a tab per phase (`AV.phTabsHtml`, `.rvd-phs`,
  instance `phTabs` per ad set, opening on the latest phase with projects) and **Add phase**
  (designer, Drive only) → `rsset {phases}`. Ad set settings has a Phases row. `rsset` stamps every
  item without a phase with the first phase before changing the list, refuses to drop a phase
  with projects, and moves `phase0` only while it holds nothing. Logged.
- **Brand**: `rs.brand` = `provident` | `unbranded`, set on Home's setup (Branded | Unbranded) and
  in Ad set settings (`rsset {brand}`, logged). **It only decides how NEW projects open**:
  `SP.rsBrandApply(rs)` turns CAS's unbranded look on (strip closed) in `rsPickCheck` and in
  `rsNext`'s blank path; the Arabic copy keeps the English project's look. Existing projects are
  never switched. Status's Provident/Unbranded/Mixed chip still reads each project's own state.
- Verified on the Drive stand-in: a Teaser ad set picked up, Launch added by real clicks (tab,
  log, placeholders carrying the phase), a Launch project started into `Launch/Local/Investor/
  English` while Teaser's stayed at Main, Create next audience staying in Launch; an unbranded ad
  set's first project opened (and saved to Drive) with `look.on`. **Not on real Google Drive.**

**A new phase showed nothing to start (2026-11-04, fixed).** Reported on Palm Springs by Dubai
Holding: Ad set settings › tick Ad Fatigue 01 › Save changes, and the new phase had no Start
placeholders. Two causes. (1) The placeholders, the tab's done/planned count and `planTodo` read
only `rs.plan`; an ad set made before plans (or from a project) keeps none, so every added phase
read "0/0 · No projects yet". **`rsCells(rs)`** is now the one list of an ad set's audiences: the
plan's cells plus any market × audience a project holds in any phase (Arabic from `eng_only` or an
ARB project — the same merge Ad set settings always did, which now calls it too), sorted MARKETS ×
AUDS. `planTodo` (so `rsPickCheck`'s "Already made" check and the Ad set tab's "Still to make"),
`AV.phTabsHtml`, `AV.detHtml` and the Ad set tab's audience card read it. (2) Saving Ad set
settings stayed on the latest phase with projects, so the new, empty phase was a tab nobody
opened; the settings handler now sets `phTabs[id]` to a phase the save added, as **Add phase**
did. An empty phase's header says "Nothing started in <Phase> yet — start each audience below"
and its rows "No <Phase> project yet". Verified on the Drive stand-in: Ellington with `plan`
deleted from its Ad set.json → Add phase › Ad Fatigue 01 reproduced "0/0" on the old code, then
read 0/2 with a Start placeholder per audience; one opened CAS on the Ad set tab as Ad Fatigue 01
· International · Investor · English and landed in that phase; Damac's settings save of Ad Fatigue
02 opened on the fat2 tab with its three placeholders. **Not on real Google Drive.**

# PREVIEW AS ONE PERSON (2026-11-04)

By request ("give me access on what CT see and other users as well"). Access › **Preview the home
as** has two groups: **A role** (as before) and **A person** (every active user but the admin).
`provident-acc-viewas` (sessionStorage) holds the role, or `role|email|name`. `viewAs()` still
returns the role; `viewWho()` the person; `now().email` is the person's email while previewing, so
post-flow's `myEm`, share-link's `myEmail` and index.html's `build()` (which now reads
`acc.now().email` before `provident-acc-me`) judge "mine" for them. `me()` is untouched: hand-offs
and step bodies still carry the admin's own email. `now().previewKey` (the raw value) is what the
home compares to re-read on a switch between two people of one role.
- **The preview reaches a post-link tab** (no sign-in gate there): `viewRaw` honours `A.quiet.admin`,
  and `copyLang()` reads `viewAs()`, so previewing a content-team person opens OPS's copy check.
- **Fixed in passing:** `preview()` tested `window.StudioBase`, which is never set (a top-level class
  is a global binding, not a window property), so Back to Access in a studio ended the preview but
  stayed put. Now `typeof StudioBase`. `base()` at access.js:68 has the same test and falls back to a
  relative `/api/share` — harmless on the site, left alone.
- Verified on the stand-in as the admin: previewing Priya listed her four hand-offs with her email;
  her copy-check post opened on the words-only view with "Previewing as Priya Nair · Content team ·
  English"; Back to Access went to the home's Access.

# AD SET LINKS NO LONGER GLITCH (2026-11-04)

Reported as "the generated links are glitching" (the ad set page's Designer / Content team /
Performance marketing links). Two faults, one cause — the links open through CAS's start screen:
- **The content team's and PM's link left for the home's Projects ~15 s after opening.** Their
  window (`RV`, `html.rs-on`) lies over the start screen, so `state.screen` stays 'splash', and
  CAS's "nothing open → the home's Projects" check (`busy()` in the shell's renderVals) gives a
  link only 15 s. `busy()` now counts `html.rs-on` as an open project.
- **Every link flashed the start screen** (sidebar, "Projects · Opening them on the home page")
  behind "Open the ad set". `studio-base.js`, at load, puts `html.lnk-wait` on a `#share=R…` link,
  which hides `.p-shell` (the dialog sits outside it); `RV.start` removes it, a failed open removes
  it, and it lifts on its own after 20 s. The designer's link still goes on to the home's ad set page.
- Verified on the stand-in: Content team (Priya) and Performance marketing stayed on their windows
  for 25 s with no start screen behind the dialog; Designer went straight to #/item/cas/<id>.

# ARABIC PER PHASE (2026-11-04)

By request ("there are instances it doesn't require one on separate phases"). Reported as Ad set
settings refusing "Local · Family has an Arabic project. Remove it first to make this audience
English only." when only a later phase needed no Arabic: the plan was markets × audiences × Arabic,
shared by every phase. share-link.js only.
- **A plan cell may carry `arbOff: [phase keys]`**: the phases that skip its Arabic (only with
  `arb: true`; absent = Arabic in every phase, so every older plan reads as before). `arbOffOf(c)`
  cleans it, **`arbIn(c, ph)` is the one answer**. `rsCells` copies it and takes a phase off the
  list when that phase holds an ARB project. `planTodo` (so Make the Arabic, Still to make,
  rsPickCheck) and Status's placeholders (`AV.detHtml`) read `arbIn`; `rsAuds` sets `a.engOnly`
  for a phase that skips it (Translation "Not needed") and `a.phOff` for the "Not needed in
  <Phase>" wording. `eng_only` stays per market|aud and still means no Arabic anywhere.
- **dsApi `rsset {plan}`** keeps `arbOff` and logs "<cell>: no Arabic in …" / "Arabic again in …".
- **Ad set settings**: with more than one phase, an Arabic tile gets an **Arabic in** row (`.rss-arp`,
  `data-arbph="market|aud|phase"`, `.rsp-t` chips). A phase with that cell's ARB project is locked;
  unticking every phase turns AR off; AR on resets `arbOff`; save drops entries for phases no
  longer ticked. The whole-AR lock message now points at the chips.
- **CAS's Ad set tab**: on a multi-phase ad set the audience card's AR is the current phase's
  (`data-ph`), and it refuses to turn off where an ARB project exists (it did not check before).
- Verified on the Drive stand-in (Damac Lagoons, Launch + Ad Fatigue 01 + 02): real clicks unticked
  Ad Fatigue 01/02 for Local · Family (count 9 → 7), Launch refused with the new message, saved,
  logged; the Ad Fatigue 01 tab showed Start the English with "Arabic · Not needed in Ad Fatigue 01";
  reload read it back; re-ticking logged "Arabic again" and restored the seed. **Not exercised:**
  the Ad set tab's per-phase AR in CAS, and real Google Drive.

# PERFORMANCE MARKETING: CAMPAIGNS ONLY, LAUNCH, A SHORTER DETAILS PAGE (2026-11-04)

By request, from annotated screenshots of the live site previewed as Dennis (PM). **Supersedes
"ready is the end (no 'campaign live' button)"** from the review-process section above.
- **CAS only.** index.html `studiosFor('pm')` is `['cas']`, so posts leave PM's queue, With
  others, Where everything is and Status (no filter chips; lede "Every campaign in one place…";
  Ready's subtitle is `whoOf(s)`: "To run" for one studio's CAS, "To publish" for OPS).
- **Launch.** A PM sees **Launch** on the home's Next up card when the row carries `launch`. It
  confirms, then `providentDsKit.api('rslaunch', {id: row.launch})` — Drive ad sets only; the id is
  `tok.pm` (role pm) else the row id. dsApi `rslaunch` (pm or dd) stamps `rs.live[phase] = {by, at,
  em}` for every phase whose audiences are all done, logs "Launched the campaign" (with the phases
  when there are several), and is in `DS_WRITES`. `dsPub` passes `live`. **`rsLive(rs)` is the one
  answer**: every phase with projects is live → the latest launch, else null. A phase added later
  makes it null again, so the ad set comes back. `inboxCas` writes `live` (and `ready: false`,
  step "Launched") and `launch`; the home drops `live` rows from everything, for every role.
  The ad set page shows a **Launched** pill and "Launched <day> by <name>."
- **Details for PM**: `AV.detHtml` leaves out the Audiences section and Team links when
  `accRole() === 'pm'`; Open the package stays in the header. The designer-only buttons were
  already hidden by access.js's `data-acc-lim` CSS.
- **Open the package** already opened PM's ad set link (`#share=<tok.pm>`); unchanged.
- Verified on the share dev server (8791, seeded) as Dennis: Home/Status campaigns only; Launch on
  Ellington → off the queue, board 7 → 6, `rs.live.launch` by Dennis, logged; the designer saw it
  gone from Status, its page "Launched" with Audiences and Team links intact; PM's Damac page had
  neither. **Not exercised on real Drive: whether a PM's Google account can write Ad set.json** —
  if their account has only view access to the folder, Launch shows Drive's refusal.
- **The content team too (same day, by request):** `pmV` in `AV.detHtml` is `pm` or `ct`, so CT's
  campaign page has no Audiences or Team links either; its header keeps **Check the copy**
  (new tab). On the home, `tgt(x)` adds `target="_blank"` to a CT's campaign link (Next up and rows).

# MIXED BRAND, PER AUDIENCE (2026-11-05)

By request ("mix branded and non branded" in one ad set); asked and chosen: per audience (not per
phase, not both versions side by side). share-link.js only, Drive ad sets only (as Brand is).
- **`rs.brand` may be `mixed`**; then a plan cell's `brand: 'unbranded'` makes that market ×
  audience open unbranded (absent = branded). **`brandOf(rs, cell)` is the one answer**; it reads
  the plan, not `rsCells`. `SP.rsBrandApply(rs, cell)` takes the cell: `rsPickCheck` passes
  `next`, `rsNext`'s blank path `{market, aud}`. The Arabic copy still keeps the English look.
- **dsApi `rsset`** accepts `brand: 'mixed'` (logged "Mixed the ad set's brand…"), keeps a cell's
  `brand`, and logs "<cell> opens unbranded / branded" while mixed.
- **Ad set settings**: Brand is Branded | Unbranded | **Mixed**; going into Mixed seeds every cell
  with the brand the ad set had; each tile gets a `.rss-br` Branded | Unbranded `p-tabs` row
  (`data-cbr="market|aud|brand"`); save writes `brand` on unbranded cells only while mixed. The
  settings tiles now top-align (`align-content:flex-start`) — they stretch to the tallest in a row.
- **Status**: in a mixed ad set an English Start placeholder's line begins "Branded · " /
  "Unbranded · ". The Provident / Unbranded / Mixed chip still reads each project's own look.
- **Not done**: Home's New › A campaign setup still offers Branded | Unbranded only (its tiles are
  per audience across markets, not per cell) — set Mixed in Ad set settings after filing.
- Verified on the Drive stand-in (Damac Lagoons): real clicks set Mixed and Local · Investor
  Unbranded, saved and logged; Ad Fatigue 01's placeholders read Branded / Unbranded; its Start the
  English for Local · Investor opened CAS with the unbranded look on (`[data-look-host]` on). The
  test project was removed and Brand reset to Branded through `rsset`. **Not on real Google
  Drive**; a branded cell in a mixed set opening branded was not opened separately.

# MIXED, SECOND VERSION: EVERY AUDIENCE CAN ALSO RUN UNBRANDED (2026-11-05)

By request, replacing the per-audience Branded | Unbranded switch from earlier the same day.
Spec agreed: the unbranded version has its own steps (copy check, Arabic, translation, folder),
and in a Mixed ad set every audience offers it.
- **It is an audience of its own, `<aud> · Unbranded`** (`UB`, `isUb`, `ubBase` at the top of
  share-link.js). So rsAuds, planTodo, the folders (`Market/Family · Unbranded/English`), the
  copy view, the package and the logs needed no new key. `audOrd` sorts it straight after its
  branded audience (rsCells, Ad set settings); a twin cell derived from its items inherits the
  branded cell's Arabic and phases; rsAuds marks it English-only when the branded cell has no
  Arabic.
- **`brandOf`**: a `· Unbranded` audience is unbranded, anything else follows `rs.brand`
  (mixed = branded). Plan cells no longer carry `brand`; Ad set settings has no `.rss-br` rows,
  no seeding into Mixed, twin names are kept out of the audience chips, and setProd checks the
  base name. `rsset` no longer logs "opens branded/unbranded".
- **Status (`detHtml`)**: in a Mixed ad set each branded card (and each planned row) ends with
  `ubTile` — **Start the unbranded** (`.rvd-ph.rvd-ub`, spans the row) once the English exists,
  else a quiet "Start the English first". The twin's card header reads "Local · Unbranded /
  Investor" (`data-ub`).
- **The copy**: `ubStart(sid, key)` writes `provident-rsub` and opens the branded English
  project's own link. `rsSet` (every refresh while the key exists) calls `rsUbCheck`, which runs
  `rsNext(key, {auto: true})` once that project's ad set is loaded. `rsNext`'s new `ubCopy` path:
  no confirm, the design kept with a new pid, the Copy card's audience choice reset, screen
  'copy', `rsBrandApply` (look on); rsNextDlg says so. An existing twin in that phase stops it.
  CAS's home redirect waits while `provident-rsub` is fresh. `brAudIdx` (CAS) prefers a reply
  block whose name says unbranded for a `· Unbranded` project.
- **Found while testing:** a `#share=` link does not pass through the init line that runs
  rsPickCheck, which is why the check sits in rsSet. The Browser pane blocks `window.open`, so
  the new window was stood in for by writing the key and opening the link in the same tab.
Verified on the Drive stand-in (Damac Lagoons, Ad Fatigue 01 · Local · Investor made fresh from a
`#pick`): the placeholder on both branded cards; the copy saved as `Investor · Unbranded · ENG`
with the look on (unbranded preview, no wordmark or QR); its Status card after the branded one
with Arabic "Not needed"; Ad set settings with no brand switches and the twin's own tile. Test
projects, their stand-in files and the brand were put back. **Not exercised:** a real new window
from Status, real Drive, a twin with Arabic, the Copy card picking an unbranded block.

# CT AND PM LINKS OPEN FAST: TILES LAID OUT AT ONCE, THUMBNAILS DRAWN SMALL (2026-11-05)

By request ("optimize the speed of when PM and CT are viewing their generated link"). Measured on
the Drive stand-in with `DRIVE_DELAY_MS=200` (serve.py now takes it: that much latency on every
Drive request) and a real four-project ad set (Wadeem session files, 8 images each, ~2–4 MB
photos). The window opened at 1.0 s but **`asScan` rendered every image of every audience at full
export size (32 JPEGs, a Story is 2160 x 3840) before laying out one tile**, then shrank each to a
640px thumbnail; the content team's words waited for that too.
- **RV.build's image files say `lazy`, their size (`dim`) and `thumb`** (`RV.render(…, small)`:
  the same ops drawn 640px tall). `asScan` lays a lazy tile out from that with no render; the
  tile's `load()` renders the full file on the first ask (opened full size, Details, a format
  pick, Preview, a download) and `got` fills `url`/`file`/`meta`.
- **`asThumbs` takes the audience on screen first**, re-picked per tile so choosing another
  audience jumps the queue; then renders the full files two at a time in the background. While
  the window shows the words (CT) lazy tiles wait, so nothing competes with the live preview.
- `asCard`'s `img`/`meta` are getters on the current tile (it renders after the card is made);
  Preview and its arrows wait for the shots. `asDownload` and `RV.download` wait for any tile
  still rendering, all at once (one after another took ~10 s).
- **`RV.load`'s first read trusts what `rsget` fetched under 15 s ago** (`warm`, `dsRead(id,
  'warm')`): every project's metadata was being asked for a second time.
- Folder sources (real files) are unchanged: their tiles are not lazy.

| PM link, 200 ms per Drive request | before | after |
|---|---|---|
| tiles laid out | 7.6 s | 1.1 s |
| first image | 8.1 s | 2.3 s |
| the audience on screen complete | 8.3 s | 3.2 s |
| open and press Download at once → zip | not before 8.4 s | 6.2 s |
| CT: words and preview | after the scan (≥ 7.6 s) | 2.7 s |

Verified: PM Download zipped 16 images (14.9 MB) pressed at 2.2 s; a second Download 84 ms; a tile
opened full size before its render showed the 2160 x 2160 export; CT fetched only the open
project's photos. No console errors. **Not measured on real Google Drive or the live site** (the
live link asked to renew a Google session). Left: the page itself (~1 s to the window), and the
same photo is a separate Drive file per slot, so a project downloads it more than once.

# AN AD SET'S STATUS PAGE OPENS AT ONCE (2026-11-05)

Reported as "status detail screen is loading slow". On the Drive stand-in (200 ms per request,
the seeded campaigns plus a four-project one), a cold open of `#/item/cas/<id>` took 2.0 s to
draw anything past "Reading the ad set…":
- **the whole Status list read first.** index.html's `openItem` mounted the view and only then set
  `want`, so `ArchView` started on `load()` (discovery plus every ad set and every project file),
  and `startWork` also mounted OPS's post list (which `dsFlush`es the cache) and ran `refreshAll`.
  Now `want` is set before the view is made; the constructor opens that ad set and reads the
  list after it (`load(true)`); on an item page `startWork` mounts that page's studio only and the
  other studio plus `refreshAll` 4 s later.
- **the same files were downloaded twice**, by the list and the page at once. `dsRead` now shares
  a read already on its way (`DSI`, by id; a fast read may share a careful one, not the reverse;
  `fresh === true` — the writes — never shares).
- **the page waited for the slowest read.** `AV.open` draws at once from the ad set's card on
  the list (this page's, or `provident-status-list`) as `part`: name, steps, audiences; the
  activity says "Reading…" and the project lines leave out "Untitled" until the full read lands.

Cold open: drawn 0.05 s, complete 0.77 s (2.0 s), 10 Drive requests instead of ~50 before it.
From the board: drawn at once, complete 0.6 s (blank until 0.5 s before). Back, the board, an
OPS post's page opened cold — all checked; no console errors. Not measured on real Google Drive;
over HTTP/2 the remaining wait is about two Drive round trips.

# STATUS: START THE ARABIC COPIES THE ENGLISH; ONE CARD PER AUDIENCE; TEAM LINKS (2026-11-05)

All by request, on the ad set's Status page (`detHtml`).
- **Start the Arabic, once the English exists,** is `data-a="startub"` with the cell
  `market|aud|ARB|phase` and the English sid — the Start the unbranded hand-off. In the English
  project's tab `rsUbCheck` runs `rsNext(key, {auto: true})`: the `arbCopy` path (no confirm,
  `font: 'arabic'`, so the Arabic mirror), and `rsNextDlg` starts the translation at once. An auto
  ARB run only proceeds from that audience's own English, and stops if the Arabic exists. Before
  the English exists the placeholder is the old blank `startcell`.
- **Translation fallback** (`arTranslator`): Chrome's Translator API first (`arChrome`); on any
  failure (none, unavailable, no answer in 10/20s) `arWeb` — Google Translate's web endpoint
  (`translate.googleapis.com/translate_a/single?client=gtx`, CORS-open), one line at a time.
  That one sends the words to Google. Found because the Browser pane's Translator never answers.
- **One card per audience**: `part(a)` draws a head and tiles; an unbranded twin is drawn inside
  its branded audience's `li` (`.rvd-tw`, hairline above) and not on its own. In a mixed ad set
  each head ends with `.rvd-brc` — Branded (navy tint) / Unbranded (outline); `data-mx` widens
  the head grid to three columns (one column under the breakpoint).
- **Team links**: Copy puts `Content Review: <link>` / `AdSet Overview: <link>` (`LSAY`) on the
  clipboard for ct / pm (the designer's stays the bare link), and an icon link (`.rvd-op`) opens
  that view in a new tab.
- **Change audience** (`relabHtml`) lists each audience's `· Unbranded` version in a mixed ad set
  or for an unbranded project, so moving one no longer makes it branded.
Verified on the stand-in: Start the Arabic from a fresh Ad Fatigue 01 English made the Arabic
copy (Arabic typeface, mirrored), Chrome's translator failed in the pane and the web fallback
translated the layout ("Translated 2 lines"); the merged Family card with both chips; the copied
team-link text and open links. Demo data put back. **Not exercised:** real Chrome's Translator,
real Drive, a phone-width merged card.

## Performance marketing edits the words too (2026-11-06, by request)
The PM ad set link gets **Images | Edit text** like the content team's Edit text. The PM link
no longer opens in a forced mode: `RV.onTick` forces only CT to text, and `html.rv-as:not(.rv-pm)
.as-mode` shows the switch for PM. `RV.build` gives PM the writable project json, so `onJson`
merges and saves. `thumbFor` redraws the Review links preview for PM too, and the status shows
saving and saved instead of `view`. On the server side both share stores allow `save` / `thumb`
for pm: dsApi stopped throwing, and api/share.py now refuses only `part` / `pvput` (photos) for
pm. The PM bar, See details and Download are unchanged, and there's still no Changes panel on that
link.
Verified on the stand-in: a PM `save` went through (before this it was a 403). On the PM link,
Edit text showed the project's fields, and changing the Button to "Book a viewing" re-rendered
the preview, read "Saved for everyone", and was logged under the signed-in name. Demo state put
back (`{pid}`). **Not exercised:** api/share.py (the Upstash path) and real Drive.

## A phase of the designer's own name (2026-11-06, by request)
Ad set settings › Phases gets a field (`.rss-phx`, **Add phase** or Enter, `phAdd`) beside the five
standard chips. A typed phase's key is `'x:' + name` (`phKey`; `phClean` drops `| / \ :` and caps
it at 40). A name that matches a standard phase uses that phase's key. The name travels in the key,
so there is no table. Every `PH_NAME[k]` lookup is now `phN(k)` (standard name, or the name after
`x:`), and the fixed-order filters are `phSort` (the standard five in order, then typed ones in
the order they were added): `phList`, the rsset `phases` whitelist, the settings chips and
"Arabic in", and `rsAuds`'s sort. The folder for a later phase is `Main/<name>/…` as before.
**Status's + Add phase menu takes a name too** (same day): `.rvd-pmx` at the menu's foot,
`data-a="phtype"`, which shares `phnew`'s rsset call. The menu always shows for the designer
now, even with all five standard phases added. A name already added switches to that tab. The
typed text (`phTyped`) and the caret survive `AV.draw`'s redraws. Verified: "Price Drop" by Enter
became the selected tab; "sold out" typed added the standard `sold`. Demo phases put back.
Verified on the stand-in: "Price Drop" typed in settings and saved became its own Status tab
(`x:Price Drop`, 0/2, "No Price Drop project yet"), and a second typed phase dropped by clicking
it. Demo phases put back. **Not exercised:** making a project in a typed phase (the new window).

## Every phase is typed, and can be renamed (2026-11-06, by request)
"I completely want user text input, and I need to rename it if phase already existing." The five
standard chips are gone from Ad set settings, Status's Add phase menu (the field alone now,
`data-only`; `phnew` removed) and the new-campaign setup (its Phase `<select>` is a text input,
`d.phase` holds the name, `plan.phase = phKey(d.phase) || 'launch'`; an old draft holding a key
shows its name). `PHASES` stays only as the keys older ad sets carry, so a typed "Launch" or
"sold out" still lands on `launch` / `sold`.
- **Order is the ad set's own**: `phSort` only dedupes and validates now; `phList` reads
  `rs.phases` in its order (the first phase first when missing). A rename keeps its place.
- **`phFind(keys, name)`** matches a name case-insensitively. Settings' add and its save
  ("Two phases are called …"), Status's typed add (switches to the tab), rsset's `phases`
  (drops a case-twin) and the rename collision check all use it.
- **Settings**: each phase is `.rss-pc` holding an input `.rss-pn[data-phn=key]` and an × drop
  button (`data-ph`, `data-lock` when it has projects or is the last one). Typing goes into
  `d.phn` (no redraw); `phL(k)` is the shown name, used by "Arabic in" too; `sig` includes it.
  Save sends `rename: [[key, name]…]` for every phase whose `phKey(name)` differs from its key.
- **rsset `rename`** runs after `phases`: for each, the new key is `phKey(name)`; it refuses
  (409) a name the ad set already has. A phase after the first renames its Drive folder
  (`dsList(rs.folder, old name)` then PATCH name). Then it rekeys `it.phase` (via `phOf`, so
  unstamped items of a renamed first phase move too), `rs.phases`, `phase0`, every plan cell's
  `arbOff` and `rs.live`. Logged "Renamed the X phase to Y".
- Verified on the stand-in: Status added "Price Drop" by Enter; settings renamed Launch to
  "Go live" (2/2 kept, phase0 followed) and Ad Fatigue 01 to "Refresh 01"; "PRICE drop" refused
  as a duplicate, and so was a field renamed to "price drop" on save. A "Price Drop" folder under
  Main became "Price Cut" with the rename. Renaming back to "Launch" / "ad fatigue 01" landed on
  `launch` / `fat1`; demo phases put back, test folder deleted. **Not exercised:** the
  new-campaign Phase field (CAS's home now redirects to the landing page), real Drive.

## Use an existing design, on an open ticket (2026-11-06, by request)
"Have option to add existing design right away, so user only opens the existing project seen on
PDS or completely open the local folder." `AV.ticketHtml` gets **Use an existing design** (ghost,
before Pick up, `data-a="addopen"`) and draws `addHtml({}, true)` — the Add a project modal in its
ticket form: its own title and lead, an **Open a project folder…** button (`data-a="addfile"`,
`.rva-addf`) above the saved-projects list.
- **A saved project** is the existing Add a project path: `JOIN_KEY {dd, pid}` → CAS (default
  workspace) `rsJoinCheck` opens it from Recent → `reviewCreate({dd})` → rsDialog preset to the
  ticket → `dsReview` add, which stamps `picked`. On the home page `CAS_ENG.savedRecents` was a
  stub returning `[]` (so Add a project there always said "No other saved projects"); it now
  returns the desk's Campaign recents (`deskRows`, `pid` lifted from `state.pid`), and mounting a
  CAS item page calls `loadDesk`.
- **A project folder** is `joinFile(dd)`: CAS in a new workspace with `#joinfile=<dd>`.
  `rsJoinFileHash` (beside `rsPickHash` in the mount hook) shows one dialog, because the folder
  picker needs a click; **Choose the folder** writes `JOIN_KEY {dd, pid:'*file', was: state.pid}`
  and calls `openSessionFolder` (newest .adstudio.json, reload). After the reload `rsJoinCheck`
  sees `'*file'` with a different pid and runs `reviewCreate({dd})`; same pid (picker dismissed)
  does nothing, and the key expires in 3 minutes.
- Verified on the stand-in (Rockefeller Tower ticket): the modal lists 6 saved projects and the
  folder button; Add writes `JOIN_KEY` with the ticket and pid; the folder button opens
  `?ws=…#joinfile=<dd>`. In that tab, with `showDirectoryPicker` stubbed to a folder holding a test
  .adstudio.json, Choose the folder loaded it, reloaded, and the Ad set review dialog opened on
  **Add to an ad set** › Rockefeller Tower; cancelled, nothing written. **Not exercised:** the real
  OS folder picker, finishing the join (dsReview add is the Pick up path), Safari (no directory
  picker: `openSessionFolder` falls back to choosing the file, which works the same way).

## Performance marketing's downloads go in the Activity (2026-11-09, by request)
"Add in the activity log if PM downloads the images on an adset." dsApi op **`rsdl`** (in
`DS_WRITES`; pm only, 403 otherwise) logs a step "Downloaded <what>" (`what` capped at 160) with
`dsLog`. `RV.logDl(what)` calls it on a Drive ad set when the role is pm, then `shPoll`. Two call
sites, both after a save that was not cancelled: `RV.download` (the PM bar: "the images of
<audience>" or "every finished audience (n)") and CAS's `asDownload` in the Ad sets window, through
`this._asSrc.share.logDl` ("the images of <main> · <audience>" or "every image in the ad set").
The old share store (api/share.py) has no such op; non-Drive ad sets log nothing.
Verified on the stand-in (the server had stopped, so its in-memory Drive was empty and the demo
ad sets are gone): an ad set written by hand with dd and pm tokens; `rsdl` with the pm token
logged "Downloaded the images of Local · Family" by "Sam (PM)", the dd token was refused, and the
line showed in the Status page's Activity. Test ad set deleted. **Not exercised:** pressing a real
Download (no finished audience on the empty stand-in), real Drive.

## The Digital Marketing Team role (2026-11-09, by request)
"On CAS access add a new team category named Digital Marketing Team" — asked what it does: "more
like Email, SMS, WhatsApp, but they run the same campaign as the meta ads". So **`dmt`** is a role
of its own that behaves as performance marketing, the way cten / ctar behave as ct:
- **access.js**: `ROLE` / `SEGL` ("Digital") / `ROLE_SUB` / `WANT` / `ROLES` / `PERM_ROLES` /
  `withCap` and the Preview list carry it; **`fam('dmt') = 'pm'`**, so `role()` (and `now().role`,
  `accRole()`, index.html's `roleOf`) reads pm everywhere — home, Status (campaigns only),
  queue, New ticket, the PM link, downloads, Launch. `now().raw` stays `dmt`, and `can()` reads
  the raw role, so Roles gives it its own column. Default: File campaign tickets.
- **index.html**: `ROLE.dmt` for labels; its cached-me fallback maps dmt to pm.
- **api/share.py**: `ACC_ROLES` and `ACC_PERM_ROLES` carry it, `ACC_PERMS.tickets` defaults to it.
  **A saved Roles map now records `_roles`** (the roles it was saved with); `acc_perms` gives a role
  the map did not know its defaults, so a store saved before dmt still lets it file tickets.
  Older maps (no `_roles`) are read as knowing the first five roles.
- `tools/share-dev/serve.py`'s test sign-in names it.
Verified: Python against the in-memory store — fresh store tickets `designer, pm, dmt`; an old
saved map without dmt still gave dmt tickets; a save writes `_roles`. In the browser (admin, test
sign-in): the role is in Let in as, People and Preview the home as, Roles has a Digital column;
Preview as Digital Marketing Team gives `role 'pm'`, `raw 'dmt'`, and the same Status as Preview as
Performance marketing. The running test server was someone else's and predated the change, so
its Roles showed Digital's ticket box unticked. **Not exercised:** letting a real person in as it on
the live site, the Upstash store.



# SEND TO COPY CHECK POSTS TO ROAM (2026-11-09)

By request: a CAS ad set project sent to the copy check (`design-done`, either language) posts to
Roam's **Design Task Hub** as the **Content Engine** bot. Tagged: the person picked in the hand-off,
that language's copywriter (ENG Sana exec1.content, ARB Fatema exec2.content) and Dennis
(digitalmarketing.lead1), deduplicated; plus **Open the package** (`rsLink(tok.pm)`).

- **Server, not the page**: `api/share.py` op `roamnote` (in `ACC_OPS`). The sender must be signed in
  and active (`acc_who` + `acc_users`, like `accteam`). Page text has `<` `>` stripped
  (`roam_plain`) so it cannot add a mention or `<!channel>`; the link must be plain http(s).
  Roam ids come from `user.list?q=<email>` (key needs `user:read.email`), cached per instance.
- **Env**: `ROAM_API_KEY` (Vercel + local `.env`), optional `ROAM_GROUP_ID`, `ROAM_TAG_ENG/ARB/ALL`,
  `ROAM_DRY=1` (returns the text, posts nothing). Defaults in `ROAM_GROUP` / `ROAM_TAGS`.
- **Why a separate op, not inside `rs_step`**: Drive ad sets step in the browser (`dsApi`), never
  reaching `rs_step`. `share-link.js` `roamNote()` is called after a successful `rsstep` from both
  `SP.rvStep` and `RV.rvStep`; fire-and-forget, a failure flashes "Sent — but Roam was not told".
  OPS posts (`isPost`) are skipped.
- **Verified** 2026-11-09: dry run against real Roam lookups (ids correct, dedupe, injection
  stripped); on the dev server (8797, `ROAM_DRY=1`) the signed-in page's call passed the access
  check and an unsigned call got 401; one real post to "test group" (tagging only exec4.graphics)
  returned ok. **Not yet pressed through a real hand-off on the live site.**
- **The Browser pane's launcher cannot read ~/Documents** (macOS): start serve.py from the shell
  and open the pane by URL.

**Changed 2026-11-10, by request:** the channel is now **Paid Ads Hub** (`ac8c5b51…`), and the
message is the user's own format, one item per line: ad set name · market · audience; Dennis
tagged; `AdSet Overview: <PM link>`; the language's copywriter tagged; `Content Review: <CT link>`
(`ctlink`, `rsLink(tok.ct)`, sent by `roamNote`). The person picked in the hand-off is no longer
tagged and "Sent by" is gone (the user chose "just your format"). Dry run checked for ENG and ARB.

**Changed again 2026-11-10 (the plain-text version read as one run-on line in Roam):** Roam's
`text` is GitHub markdown, so a lone `\n` is a space; lines are joined with `"  \n"` (hard break).
Layout: `**name · market · audience**`, then `<@Dennis> - [Ad Set Overview](pm)`, then
`<@copywriter> - [Content Review](ct)`. The master design goes with it: `SP.roamPic` renders the
`sq` master at .5 scale (540 px JPEG) — the review page (`RV.rvStep`) through `this.eng.roamPic`
— and the server uploads it with `item.upload` (raw bytes; the key has `item:write`) and attaches
it as `items`. A picture that fails never holds the message back (`{pic:false, why}` → a flash).
**Trap:** "test group" in Roam is Lloyd, Antony and Rehan's channel, not the user's — the two
earlier tests landed there. Test as a DM instead: `chat.post` with `userIds` (Anandu
`59e8c1fc…`); the DM test was approved by the user.

**Changed 2026-11-23 (an Arabic translation check posted nothing, with no message):** the picture
was drawn AFTER the step saved, so "Sent to the content team" showed while the page still loaded
the Arabic font and rendered; a designer who left the page then lost the note silently (every
other failure flashes). `SP.rvStep` / `RV.rvStep` now await the picture before `rsstep`, then call
`roamNote` the moment the step returns. Send to… on the home's ad set page already posts at once
with no picture. Checked on 2026-11-23: the tag rule, Fatema's Roam id (`e2ce88e8…`) and her
membership of Paid Ads Hub were all fine; the bot cannot read the channel's history
(`chat.history` → `not_in_chat`), so a missing note cannot be confirmed from here. Not clicked
through: the seeded demo projects do not open in CAS on share-dev.

**A reopened check goes to the checker and to Roam (2026-11-23, by request):** Send to… ›
Translation check on an approved Arabic project ("Reopens it") went back to whoever approved it —
the designer, after **Already approved** — so it read "Translation check · with you" and Roam was
never told. Now, for a CAS ad set and anyone but the content team (`role() !== 'ct'`),
`teamFor('copy-open')` returns `copy-ar` / `copy-en`, so the picker asks who checks it (Send to…'s
own "What should they check again?" row keeps the note; the picker shows no second note box). The
Drive `rsstep` and server `rs_step` keep a picked `to` on a step sent back (unpicked still goes to
the approver). `roamWorthy(act, ho)` — design-done, or copy-open with a person picked — gates the
note in SP.rvStep, RV.rvStep and the ad set page's Send to…; `roamnote` takes `kind: 'reopen'` and
`note`, and the message reads "ARABIC copy check — reopened" plus "Check again: <note>". The
content team reopening their own check is unchanged (no picker, no note). Not clicked through
(share-dev's seeded projects do not open in CAS); syntax checked only.

**The ad set page's note carries a picture (2026-11-23, by request):** Send to… on the home's ad
set page (Tracker › Open the ad set) posted with no picture, because the home has no renderer. It
now sends the tile's thumbnail, `d.proj[sid].thumb` (the review thumb saved at the project's last
send), when it matches `roam_pic_bytes`' data-URL pattern; otherwise the note goes without one.
The studio and the review link still render the master at 540 px.

**The hand-off picker fits (2026-11-23, /impeccable, by request):** `.acx-pk-f` was a non-wrapping
flex row pushed right, so "Send to Fatemaelzahraa" pushed **Back** past the dialog's left edge
(clipped by `.acx-pk-in`'s overflow). Now: the row wraps; `.acx-pk-in` is 480px; Back is a quiet
text button (`.acx-pk-f .acx-pk-bk` — `.acx-ghost` comes later in the sheet, so the rule needs the
extra class); the go label sits in `.acx-pk-gt` and ellipsizes; `.acx-pk-t b` stops at two lines.
Rendered headless at 1280, 600 and 375 (in frames: headless Chrome will not go under ~500 px).

## More than one design per audience (2026-11-10, by request)
"On CAS adset, allow user to add more designs inside an audience" (Investor already had one). A
further design is **an audience of its own named "<aud> · Design N"**, exactly as the unbranded
version is "<aud> · Unbranded": items, `rsAuds`, steps, folders (`Local/Investor · Design 2/English`),
labels, the PM bar, downloads and the CT list all work unchanged. No server change (nothing
validates audience names). Helpers beside `UB`: `DSG`, `dsgOf(aud)` (1 when none), `audRoot(aud)`
(strips Unbranded, then Design N). "Investor · Design 2 · Unbranded" is that design's unbranded.
- `rsCells`: a design not in the plan takes its audience's Arabic (as an unbranded one does);
  `rsAuds.engOnly` likewise (an English-only audience's Design 2 says "Not needed").
- `audOrd`: root order, then +.02 per design, +.01 unbranded. Settings' Audiences chips and
  `setProd` read `audRoot` (a design is never a chip).
- **Status card** (`AV.detHtml`): audiences grouped by market|`audRoot`; each design a part (its
  unbranded twin under it), tagged **Design n** (`.rvd-chs` wraps that chip and Branded/Unbranded;
  `data-mx` gives the header its third column), done when every part is. The card ends on **Add a
  design** (`.rvd-dz`, Drive ad sets) → `startcell` with `market|<root> · Design <max+1>|ENG|tab`.
- `rsPickCheck`: a design cell nothing holds yet is `fresh`, so it is not refused as "Already made"
  for not being in the plan.
- `relabHtml`: Change audience lists the ad set's designs and the next one of the project's root.
- CAS `brAudIdx`: "Investor · Design 2" takes a reply block whose name says `design 2`; the first
  design, a block naming no design.
Verified on the stand-in (demo data, Sobha Hartland II): Add a design on International · Investor
opened a new project "International · Investor · Design 2 / English", saved under
`International/Investor · Design 2/English`, logged "Added International · Investor · Design 2 ·
ENG"; the card showed Design 1 and Design 2 parts and Add a design now naming Design 3; the
English-only audience's Design 2 read "Not needed for this audience" (after a fix). **Not
exercised:** Start the Arabic of a design (same path as any audience), a pasted reply with a
`design 2` block, Change audience into a design.

## A review link folds its finished groups (2026-11-10, by request)
"In the CT view, if the project is done from their side and a new phase is added, by default hide
the finished phase, then put up the projects/phases they need to review; same for PM's view." In
CAS `asVals` (Ad sets window, review link, not embedded, role ct or pm): a main group (phase ·
market) whose every audience's `audState().st` is `done` (ct: approved; pm: ready to run) is
finished. When some but not all are, `navMains` puts the open groups first and the finished ones
after only while `_asShowFin`; a selection inside a hidden group moves to the first open audience.
The nav ends on `.as-nav-fin` (**Show finished · n** / **Hide finished**, aria-pressed). All
audiences and downloads still cover everything.
Verified on the stand-in (Sobha Hartland II with its approved Investor moved to Local): the CT link
listed International (Family approved, Family · Arabic to check, Investor · Design 2 with the
designer) and Show finished · 1; pressing it added Local, Hide finished. The PM link (after
setting `eng_only` for Local|Investor, which **Change audience lost** — relabel does not carry
`eng_only` to the new market; pre-existing) listed International first, Local hidden, and opened
on International · Family instead of the hidden Local · Investor.


**2026-11-10, by request:** a second line under the title says `ENG copy check` or `ARABIC copy check` (from the item's `lang`).

## Performance marketing downloads the English before the Arabic (2026-11-10, by request)
"Allow PM to download the English version if it's done." `engOk(a)` (beside `RV.barRender`): not
done, and `a.eng` has design and copy. The PM bar's per-audience button (`dlA`, strip and All
audiences) and the details window's card enable for it, read **Download English**, and
`RV.download(key)` zips only that audience's non-ARB items with copy approved, named
"<ad set> - <audience> - English.zip", logged "Downloaded the English images of …". Download
package / Download n of N (`*`) still takes finished audiences only.
Verified on the stand-in PM link (Sobha Hartland II): Local · Investor (done) Download;
International · Family (English approved, Arabic with Omar) Download English → 4 files, the
English feed / portrait / story / landscape; Investor · Design 2 (in design) disabled.

## Performance marketing downloads whatever the designer sent for review (2026-11-13, by request)
"Anything that is done by DD and was opened for review, in PM's view have the download button for PM
regardless the status of the project." Replaces `engOk` (2026-11-10). Beside `RV.barRender`:
`dlIts(a)` = all items of a done audience, else the items with `design`; `canDl(a)` = any;
`dlEn(a)` (not done, not engOnly, no ARB among them) labels the button **Download English**;
`dlTip(a)` says it is not approved yet. The strip, All audiences rows, the details card and the
package button (`Download n of N`, n = audiences with `canDl`, `Download package` when ready) all
read them; `RV.download` zips `dlIts` and logs "(not yet approved)" when so. Back to in process
clears `design`, so the button goes off again.
Verified on the stand-in PM link (Beyond · Beachfront Living): Family (ENG, copy check) Download
English → "… - Local · Family - English.zip", logged; Investor (in design) disabled with the
tip; top bar Download 1 of 2. Damac Lagoons (all done): Download package / Download unchanged.

## Moving a design to another ad set; a second design recognised (2026-11-11, by request)
"Give users the ability to change an existing design's ad set, so they can move designs to other ad
sets; detach it from its existing ad set and make sure on Drive it follows." `rsset` body
`move: { sid, dd, market, aud, lang, phase }` (dd = the OTHER ad set's designer token; the caller
holds both): resolves the target (`dsResolve`, role dd, not a post, has a folder), phase = the
picked one or the target's last, `dsMove(T.rs, …)` moves the language folder into the target's
tree (Main/[Phase]/Market/Audience/Lang), the project file's `review.rid` becomes the target's,
the item leaves `rs.items` and joins `T.rs.items` with its design/copy steps (`to` cleared), the
target's ticket is picked if it was open, both logs get a line. An English cell already held in
the target becomes the next free `· Design n` (keeping `· Unbranded`). The old empty
Market/Audience folders are left in place (nothing is trashed).
UI: `relabHtml` adds an Ad set select (`data-f="dd"`, this computer's other Drive ad sets from
`AV.items`, each option carrying its phases as JSON) and a phase select shown when the target has
more than one; the ArchView `change` listener fills it and turns Save into Move.
CAS recognising a second design: `reviewCreate`'s add check, when the picked English cell is held
by another project, sets `ans.aud` to the root's next free `· Design n` instead of failing (an
Arabic one still fails).
Verified on the stand-in: Sobha Hartland II's International · Investor · Design 2 moved to
Ellington Belgrove Residences picked as "Investor" (held there) → became International · Investor ·
Design 2; its file's path is Ellington/International/Investor · Design 2/English, review.rid is
Ellington's, it left Sobha's items, both logs say so. The reviewCreate path was not clicked through.

## Existing designs land in the right phase (2026-11-11, from a live case)
Live case: Palm Springs by Nakheel (phases teaser · Ad Set 01 · launch). A Raw District design was
added to Launch as Local · Investor · Design 2, removed, then re-added through the add dialog,
which had no phase field: dsReview filed it in `phBase` (Teaser). Its Drive folder was right for
Teaser (Main/Local/Investor · Design 2/English) and the item approved, but Status's Launch tab
showed the planned Design 2 cell as Not started.
Fix: `rsDialog` has a Phase field (`.rsd-ph`, add mode; read with rsget on the picked ad set,
hidden for one phase), preset to `o.phase` (the Status tab: `AV.curTab` → JOIN_KEY `ph` for
Add, `#joinfile=<dd>|<ph>` for a project folder), else the newest phase. `reviewCreate`'s taken
check and its next-design count are per phase; `dsReview` accepts only a phase of the ad set.
Change audience has a Phase select (shown for more than one phase; the "This ad set" option
carries its phases, the row's `data-ph` the current one) and relabel sends `phase`, so a project
in the wrong phase moves (dsMove takes the folder to that phase's root).
Verified on the stand-in: Sobha Hartland II with Launch + Ad Fatigue 01 — Change audience moved
Local · Investor · ENG to Ad Fatigue 01 (folder under Ad Fatigue 01/Local/Investor/English, log
"Changed Launch · … to Ad Fatigue 01 · …"); CAS reviewCreate({dd, phase: Ad Fatigue 01}) showed
Phase Launch | Ad Fatigue 01*, and Local · Investor ENG joined as Ad Fatigue 01 · Local · Investor
· Design 2 · ENG.



## A video on the ad set (CASV), 2026-11-13

Agreed with the user: **the editor stays local, Drive is the meeting point.** CASV (branch
`video-studio`, `http://localhost:8794`) has no Google sign-in and never talks to Drive. The site
does: the designer's **Add video** in Status fetches the two recorded sizes from CASV's local server
and uploads them. The CASV side (the editor, its local server and outbox) came from the `video-studio` branch, merged into main on 2026-12-08, and is written up in `docs/notes/video-studio.md`.

**Model.** NOT items. `rs.video = { on, list: [{ id, title, aud, dur, by, at, n (version),
f: { '9x16', '1x1' } (Drive file ids in `<Main>/Video/<title>_9x16.mp4`), bytes, thumb (data URL),
casv (the outbox id on the designer's computer), notes: [{ id, t, text, by, em, at, done, doneBy }] }] }`.
Nothing in `rsAuds`, the steps, `dsInfo1`, the image scan or the package zip knows a video; that is
on purpose (every one of those assumes a `.adstudio.json`). `'video'` joined the `dsPub` whitelist.
dsApi op **`rsvideo`** (a queued write): acts `on`, `add` (same id = replace, comments kept, `n`+1),
`rm`, `note`, `notedone`, `noterm`, `dl`. Each logs to `rs.log`. The op does not check the link's
role: every Status row opens with the dd link, so who may add / replace / remove is the SIGNED-IN
role, in the page (`vidCan`: designer, admin, or no gate).

**Surfaces** (all in share-link.js, between the op and `AV.detHtml`): `vidSecHtml(rs)` (tiles + the
Add video placeholder; shown when `rs.video.on` or a video exists), `vidAdd` (dialog), `vidOpen`
(player, size tabs, pin bar, comments, the two downloads, Replace / Remove), `vidThumb`, `vidBlob`.
Mounted in: Status's ad set page for every role (`AV.detHtml`, actions `vid` / `vidadd`), the
designer's Ad set tab (`adtRender` / `adtClick`), the PM window's bar (`RV.barRender`, `[data-vid]`).
Ad set settings has **Video: No video | Includes a video** (`d.video`, saved by `rsSettingsSave`
through `rsvideo` after `rsset`). Home: a **Video Studio** row in Your studios for whoever designs
CAS (`casvAt()`, `provident-casv-local` overrides `http://localhost:8794`).

**Traps.**
- The download buttons are `data-vdl`, never `data-dl`: the home page's document click handler takes
  every `[data-dl]` for an OPS post's files and answers with a blocking `alert`, which froze the tab.
- Uploads are `dsUpsert` (one multipart request, about 50 MB each). There is no resumable upload in
  the repo and the Drive stand-in has none; it worked against the stand-in. NOT proven on real Drive.
- The player gets the file as a blob (`alt=media`, re-wrapped as `video/mp4`: the stand-in answers
  octet-stream), so a video is downloaded whole before it plays.
- The site reads `http://localhost:8794/api/outbox/*` from an https page. Chrome allows localhost
  from a secure page and the local server answers the private-network preflight; NOT tried from the
  deployed site.

**Verified** on the stand-in (`tools/share-dev/serve.py 8796`, seeded, real clicks): designer turns
Video on in settings → placeholder and Activity line → Add video finds the parked video → both 53 MB
files upload → tile → window plays → comment at 0:02 → the comment reaches CASV's local server. As
PM: sees the tile, no Add video, comments at 0:11, both downloads (`Test reel_9x16.mp4`,
`Test reel_1x1.mp4`), the download is logged. Home shows Video Studio for the designer, not for PM.
From the branch that went to main (main's newer PM download code, same day): the PM window's
**Video** button opens the player, a comment saves, Square downloads. That window knows no account
role, so `vidOpen` takes the LINK's role there: PM is not offered Replace / Remove and PM's comments
are not posted to a local CASV.
**Not exercised:** the Ad set tab's section inside CAS, Or choose the
two files, Replace, Remove, Mark done, real Google Drive, the deployed site.

### Proven on the live site with real Drive (2026-11-13, by request)
On https://provident-design-studio.vercel.app, signed in as the admin, on **Palm Springs by Nakheel**
(the user's choice), with real clicks: Ad set settings › Includes a video saved; the Add video
placeholder appeared; the dialog listed the video the user had just parked with CASV's Send to CAS —
so **an https page reading `http://localhost:8794` works in Chrome**; both files (47.7 MB and 47.5 MB)
uploaded to the ad set's Drive folder through the single multipart request in about ten seconds
each; the player played the Reel (1080x1920) and the Square (1080x1080) from Drive; both downloads
came back byte for byte (47,683,046 and 47,456,885); a comment saved, reached CASV's local server
(an https page POSTing to localhost), and was deleted again. The Activity keeps "Commented on the
video … at 0:00" from that test. Still NOT exercised anywhere: Or choose the two files, Replace,
Remove, Mark done, the Ad set tab's Video section inside CAS, a non-admin account on the live site,
Safari.

### PM view on the live site, and comments reach CASV without the player (2026-11-16, by request)
**PM view, live, real Drive** (admin's Preview as › Performance marketing, Palm Springs by Nakheel,
real clicks): Status ad set page shows the Video section with no Add video; Open the package has
the Video button; the player has no Replace / Remove; Reel 1080x1920 and Square 1080x1080 play;
both downloads byte for byte and logged to Activity; a comment at 0:12 saved, pinned, Mark done,
deleted. A REAL PM Google account (its own Drive access to the folder) is still not exercised.

**The gap that test found:** only `vidOpen`'s `push()` told CASV about comments, and only when a
designer opened that video's player — a PM's comment sat on Drive. **`vidTell(rs)`** now posts the
comments of every video that has a `casv` id to the local server on every read of an ad set by a
designer's or admin's page: `dsInfo1` (the home page's and Status's list) and `vidSecHtml` (the ad
set page, the Ad set tab). Guards, each for a reason:
- only if this browser has talked to CASV before (`provident-casv-seen`, set by a successful post)
  or the signed-in name is the video's `by` — nobody else's browser is asked for local network;
- one post per change (`VID_TOLD` by notes signature); a failed fetch backs off five minutes;
- CASV's server answers 400 "bad id" to an id with an underscore — test ids must be alphanumeric.
It is still the designer's PAGE that carries them (CASV never signs in): a page left open sees new
comments on its next read (reload, Refresh, opening an ad set). Verified on the stand-in (8791) with
CASV's server on 8794: designer added a video, PM (Dennis) commented through `rsvideo`, the PM's page
posted nothing, the designer's home page load alone delivered the comment to
`/api/outbox/notes` (200), no player opened. Not verified on the live site until pushed.

### The Video Studio project is saved in the ad set's folder (2026-11-16, by request)
"It needs to be on the ad set folders in Google Drive": CASV's project lived only in one browser
(localStorage + IndexedDB). The user chose **through CAS** over a Drive-for-desktop folder: CASV
still never signs in. `rs.video.list[]` gains `proj` (Drive file id of `<name>.casv` in `Video/`),
`projBytes`, `projAt`; `rsvideo` add keeps the old ones when a replacement brings none.
- **Add / Replace video** from CASV: when the outbox row has `project`, the page fetches
  `part=project` and `dsUpsert`s `<name>.casv` beside the two mp4s. A failure there does not stop
  the video being added. Choosing the two files by hand saves no project.
- **Open in Video Studio** (player, designer/admin, only when `v.proj`): Drive -> this page ->
  `PUT <CASV>/api/outbox/back?id=&title=`. The path is under `/api/outbox/` on purpose: the local
  server's CORS answers only that prefix.
Verified on the stand-in (8791) with a separate CASV server (8796, its own origin, so the user's
project was never at risk): Send to CAS parked a 21,274,585-byte project; Add video saved it
(`proj` set, same byte count); storage wiped; Open in Video Studio -> Open it restored the same
clips and the 21,270,767-byte media file. NOT exercised: real Drive, a project of hundreds of MB
(the upload is one request, as the videos are), Replace, two computers.

### The project file proven on the live site with real Drive (2026-11-16, by request)
Palm Springs by Nakheel, admin, real clicks. CASV in the user's Chrome (the project lives in THAT
browser's storage, not the Browser pane's — check `VideoStudio.project.cas` before sending): Send
to CAS parked the Reel, the Square and a 56,644,763-byte `.casv` (the project's ~120 MB media
library packs to 54 MB: only what the timeline uses). Replace video uploaded all three (the project
in ~10 s, one request); `proj` and `projBytes` set, version 3, the comment kept. Open in Video
Studio brought the file back to `_inbox/`: **`cmp` identical** to the one sent (sha256 0a2444a0…).
The inbox copy was then removed instead of pressing Open it, so the user's open project was not
replaced; the open-and-replace step is proven on the stand-in only.
- **A page loaded before a push runs the old share-link.js.** The first Replace here ran on such a
  page (a hash-only navigation does not reload): the video was replaced (version 2) and NO project
  was saved, silently. Reload the site before testing a site-side change; users get it on their
  next full load.
# STATUS › AN AD SET'S PAGE SHOWS ITS STRUCTURE (2026-11-16, /impeccable)

By request ("the goal is to show the structure properly"). The hierarchy is campaign › phase ›
audience › design › look › language, and `AV.detHtml` now nests the page the same way. Every
`data-a` action and its dataset is unchanged; nothing in the data model moved.

- **Header card = the campaign only** (`.rvd-h`): thumbnail, product + brand, name, pill, dates,
  and one facts line (`.rvd-fx`: markets · projects across audiences · sizes). The **Details card
  is gone** from the side — it restated the header and the tabs; its facts are that line.
- **Phase card** (`.rvd-phc`) heads the MAIN column, over what it governs: the tabs
  (`phTabsHtml`), the four steps (numerals 22px) and the now-line. The old `.rvd-hs` half of the
  header is gone. The side column (Team links, Brief, Drive location, Remove/Delete) is
  campaign-level and starts level with it.
- **Waiting on** chips drop the phase name (`audName`: market · audience); for the designer they
  are buttons (`data-a="jump"`, `data-k` = the audience key) that scroll to that row and flash it
  (`.rvd-lk[data-hit]`). Spans for ct / pm, who have no audience list.
- **Audiences**: `groups` are built from `rsCells` FIRST (plan order), then `rsAuds` — so a card
  per market|`audRoot` whether started or not; the separate "Not started" rows at the foot
  (`planRows`) and the per-design/per-look cards are gone. A group holds `ds[]` (one per
  `dsgOf`), each with `b` / `u` (branded / unbranded) = `{ aud, a?, c? }`.
  - card head `.rvd-auh`: market over the name (h4), and at the right "2 designs · 1 of 3 done".
  - a design is `.rvd-dzb` with an h5 **Design n** (always shown for a planned audience).
  - a look is one `.rvd-lk` row (`lookRow`): `.rvd-lkh` at the left (Branded / Unbranded when the
    design has both, then `.rvd-aus` — step, sub-line, segments), `.rvd-lkc` a two-column grid of
    language cells. Unbranded with no project: **Start the unbranded** (`ubTile`, spans both
    columns) once the branded English exists; else the planned cell's blank Start the English /
    Arabic when it is in the plan; else the quiet "Start the English first". The blank unbranded
    start is no longer offered once the branded English exists (the copy is the flow).
  - a project tile is one ringed `.rva-lt` (ring on the wrapper inside `.rvd-lkc`); its three
    actions sit in `details.rvd-mn` (the **⋯** summary, `MORE` icon) — same buttons, same
    `data-a` (relab / approve / rmproj). `AV.click` closes menus on a click elsewhere, Escape
    closes and refocuses, and `AV.draw` reopens the open one after a timed redraw. While Change
    audience is open the tile carries `data-ed` and spans the row.
  - an empty slot keeps `.rvd-ph` (access.js hides it for limited accounts): dashed, a 32px ring
    plus, min-height 71 = a tile. "Not needed" is words with no box.
  - **Add a design** is a quiet row at the card's foot; the next number counts planned designs too.
- `.rvd-aut` stays for the Video section (`vidSecHtml`), which sits under the audiences.
- Removed CSS: `.rvd-hs`, `.rvd-tw`, `.rvd-chs`, `.rvd-brc`, `.rvd-dzc`, `[data-mx]`.
- Under 760px of container: look rows and language cells stack, the ⋯ target is 40px.
- `tools/share-dev/seed.js` gained **Palm Springs by Nakheel**: three phases, Mixed, a Design 2,
  an unbranded twin, a planned-only audience. A seed audience may end with its phase.
- Verified on the share-dev server (8791) as admin and as pm: 0 text-contrast failures and no
  horizontal overflow in dark and light at 1440, 1280 and 375; menu hit-tested with
  elementFromPoint; Already approved run through the menu end to end; Change audience form,
  the jump chip, a single-phase non-mixed ad set. Not run: Start slots opening CAS, Remove, Move
  to another ad set, the content-team role, Status inside CAS itself, real Drive, Safari.

# STATUS › AD SET PAGE: LOOK HEADS, ACTIVITY, VIDEO (2026-11-16, second pass, by request)

From the user's marked-up screenshots: "why did you cramp all the text here", "find a way to
compress or collapse this activity section, maybe categorize them by type of activity", "also fix
the video section".
- **Look head** (`.rvd-lkh`, `data-i` = the step): two lines instead of five. Line one
  `.rvd-lkl`: the look's name (`.rvd-lkn`, 14/500) with the four segments at its right (68px);
  without a look name (a single-look design) the step's dot and name take that place. Line two
  `.rvd-lkm`: "● Step · who / when", clamped to two lines, full text in its title. Column 208px,
  24px gap, rows centred on their tiles, 20px between looks. `stage`/`stage0` now return
  `{ i, step, sub, seg }`. Trap: `.rvd-lkt` is the Team links' text class (flex column) — the
  look label is `.rvd-lkl`; and the dot rules are `:is(.rvd-lkn,.rvd-lkm)>i`, because `.rv-seg`'s
  bars are `<i>` too.
- **Activity** (`.rvd-act`): a row per entry (`.act-r`: 24px avatar, "**Name** what", where under
  it, time at the right) under day headings (`.act-day`: Today / Yesterday / Sat, Oct 31). `actOf`
  sorts entries into prog / proj / edit / file (step text prefixes; any non-step change is an
  edit); `.act-f` filter buttons (`data-a="actcat"`, aria-pressed, the resting tint when on) show
  only kinds with entries. The latest 6, then `.act-m` Show all N / Show the latest 6
  (`data-a="actmore"`); `this.actCat` / `this.actAll` survive the timed redraw. An edit entry is
  one line ("Changed headline" or "N changes") with `details.act-d` Show the changes holding the
  old `logEntryHtml` (its header hidden). The Changes panel in the studios still uses
  `logEntryHtml` unchanged.
- **Video**: `vidSecHtml`'s grid is wrapped on this page only into `.rvd-au.vdo-card > .rvd-lkc`,
  so the video tiles and Add video take the audience tiles' ring and dashed slot. CAS's Ad set
  tab (`.adt-vid`) still gets the plain markup.
- seed.js: Palm Springs carries a video (`rs.video`, no files: the card, not the player).
- Verified on share-dev 8791: 0 contrast failures and no overflow, dark and light, 1440 / 1280 /
  375; filter and Show all keep focus. Not run: an Edits entry (the seed has no project-level edits,
  so Show the changes is unexercised), the video player, CAS's Ad set tab video card.

# BROAD REACH PER PHASE, SEND TO… ANY TASK, AND THE DELIVERABLES CHECKLIST (2026-11-16)

By request: a new campaign's minimum is Static + Animated (1:1, 9:16, the static design over a
video) + the CASV MVP video; phases 1 and 2 run broad (ENG + ARB, no audiences), audiences start
at phase 3; and the designer picks which task a project goes to instead of Design › Copy › Arabic
› Done. All in share-link.js (Drive ad sets; the old share store has none of it) + one line in
access.js. No canvas code was touched.

- **Reach.** `rs.broad` = the phase keys that run broad. `BROAD = 'Broad'` is an ordinary audience
  (plan cell, folder, steps, Design 2, unbranded twin); `isBroad(aud)`, `broadIn(rs, ph)`.
  **`rsCellsIn(rs, ph)` is the one list of a PHASE's audiences**: a broad phase keeps the Broad
  cells, any other the rest; a cell holding a project in that phase always stays; a broad phase with
  no Broad cell planned gets one per planned market (Arabic on). `planTodo`, `adtRender`'s audience
  card, `AV.phTabsHtml`'s count and `AV.detHtml`'s cells read it. `rsCells(rs)` is still every
  phase's cells (settings, `rsAuds`). `rsset {broad: [keys]}` logs each change; a phase added after
  a broad one inherits it (server, and the settings dialog); a rename rekeys `rs.broad` and `rs.dl`.
  Settings: a **Broad** toggle on each phase chip (`[data-reach]`, `d.broad`), Broad first among the
  Audiences toggles; pressing it adds Broad × the plan's markets if none is planned. Home's setup
  (`PlanView`): **Reach: Broad reach | Audience-based** (`d.reach`, default broad; `PV.auds()` is
  the card list), `plan.reach` → `rs.broad = [phase0]` in both makers. `'broad'` and `'dl'` joined
  the `dsPub` whitelist.
- **Tasks.** `TASK_L` design · copy · arabic · animated · video · done. Design and Copy stay the
  review's own steps (`design-open`, `design-done` / `copy-open`), so the pre-check, the Roam note
  and the content team's queue are untouched. The other four are `rsstep {act: 'task', k}` (dd
  only): `it.task = {k, by, at}`, `it.to` from the picker, hist act `task-<k>`, logged. **Any other
  step deletes `it.task`.** Read it only through `taskOf(it)`. `rsAuds`: an audience is done when
  its sign-offs are and no project carries an open task, OR every project was sent to Done;
  `a.now` becomes `{label, sub, task}` for the latest open task (it is NOT one of `a.steps`, so
  `a.steps.indexOf(a.now)` is -1 there). `rsMine` counts an open task assigned to a designer.
  `SP.sendTo(sid)` is the list (`.sto`), called by `adtNext()`'s new `{send}` shape (top bar and Ad
  set tab) and the tab header's quiet **Send to…**; `SP.rvStep('task-<k>:<sid>')`.
  `teamFor` (access.js): `task-arabic|animated|video` → designers; `task-done` asks nobody.
- **Deliverables.** `dlRows(rs, a)` / `dlCount` / `dlCardHtml`: Static is derived (the project was
  sent on: `it.design` or task done); `anim-*` and `video-*` are ticks in `rs.dl[a.key][id]`
  (`rsset {dl: {key, id, on}}`, logged). Arabic cells read Not needed for an English-only audience.
  Shown in the Ad set tab only. It blocks nothing.
- Verified on share-dev 8793 (Drive stand-in, admin): Sobha's Launch set broad in settings, a typed
  phase inherited broad and showed only International · Broad; Start the English opened a real
  Broad project in CAS; Send to… › Animated asked for a designer and showed "Animated · With …";
  the Animated tick saved and logged; › Copy check ran the pre-check and the English copy picker
  and cleared the task; › Done read "Done — ready to run". Light theme contrast 6.2–19.7:1.
- **Not done / not run:** the animated export itself (video background + MP4) is not built; the
  Status ad set page shows no deliverables count (another session was rewriting its look row);
  `RV`'s link windows still offer the old step buttons only; Copy from Claude has no Broad
  section to fill from; dark theme, phones, real Drive and the content team's and PM's views of a
  Broad audience were not exercised; `v.aud` of an ad set video does not tick MVP video by itself.


## DRIVE FOLLOWS STATUS; THE VIDEO TILE'S ⋯; ADD VIDEO ASKS FIRST (2026-11-16)

By request (annotated screenshots of a Status ad set page): Remove on the video card, Add video
asks "existing from CASV or new in CASV", Delete for everyone clears Drive, and anything removed
from the audiences block is removed on Drive too. The user also settled the split: **the MVP video
is CASV's alone** (the ad set's Video section); **Animated is CAS** — the same design with an
uploaded video background (the `cas-animated` branch). `TASK_L.video` now reads "MVP video".

- **What already followed Drive** (unchanged): Change audience / Move to (`dsMove`), renaming a
  phase (renames its folder), a new project (`dsProject`), Start the Arabic.
- **New, all in `dsApi`, all to Drive's TRASH (never a hard delete; 30 days to restore):**
  `dsTrash(id)`, `dsPrune(folder, stop)` (trashes folders left empty, upward, never past the ad
  set's folder or the campaigns home), `dsTrashProject(rs, sid)` (the project's language folder,
  or the file alone when it sits flat in the campaign folder as the seeded ones do).
  - `rsset remove` trashes the project's folder after clearing its `rid`. This REVERSES the old
    rule "the project is not deleted, its edit link keeps working" — the user asked for it.
  - `rsvideo rm` trashes the Reel, the Square and the `.casv` (any file still used by another
    video on the list is kept), then the Video folder if empty.
  - `rsdel` writes `deleted` first (a computer holding the link still reads "deleted", Drive
    can read a trashed file by id), trashes the record, every project, the Video folder, the
    empty phase / market folders, then the campaign folder if empty. OPS posts go through the same
    `rsdel`, so a post's Delete for everyone now trashes its folder too (post-flow.js wording).
- **Video tile ⋯** (`vidSecHtml(rs, menu)`; Status passes `true`, CAS's Ad set tab does not, its
  stylesheet has no `.rvd-mn`): Replace video (`vidAdd` with `rep`) and Remove (`VID_RM_Q`).
- **Add video asks first**: `vidAdd` without `rep` is now a chooser; the old dialog is
  `vidAddFrom(id, rs, by, after, rep, want)`. "Make a new one in CASV" checks CASV's server
  (`/api/outbox/list`) answers, opens `CASV_PAGE()` in a new tab, then polls the outbox every 3 s;
  the first new `id:at` closes the chooser and opens `vidAddFrom` with it picked (`want`). CASV
  itself has no "new project" action — it opens on whatever project is open there.
- **Verified** on share-dev :8793 (stand-in Drive), a nested project made by hand
  (Local/Family/English/Assets) and a hand-made video record: ⋯ on the tile shows Replace video /
  Remove; Remove trashed the two MP4s, the .casv and Video/; the chooser's two options; "Make a new
  one" opened `http://localhost:8794/Provident%20Video%20Studio.html` (window.open stubbed) and a
  stubbed new outbox entry came back picked and named; project Remove trashed English/, Family/,
  Local/; Delete for everyone on Damac Lagoons removed its folder and nothing else; an OPS post's
  Delete for everyone left no file of it. No console errors.
- **Not run:** real Google Drive (the stand-in does not cascade a folder's trash to its children;
  Drive does), a real Send to CAS round trip, dark theme, phones, the PM / content team views.


## EACH AD SET LINK IS FOR ITS OWN TEAM; REQUEST ACCESS PER AD SET (2026-11-16)

By request: "verify the role assigned to the viewer … I don't want CT to view PM's link … a 404
page saying it's not your view … they can request access, but the link varies only per project."

- `access.js` gains `providentAccess.who()` (accstatus, then `accme` with the Drive token; the
  admin previewing a role is judged as that role) and `roleName(r)`.
- `share-link.js` `linkGate(id, d)` runs in `shareOpenLink` right after `rsget` for an ad set
  link. `LINK_FOR`: dd ← designer; ct ← designer, ct, cten, ctar; pm ← designer, pm, dmt. The
  admin opens everything. DESIGNERS OPEN ALL THREE on purpose: Status's Team links open each view
  "as that team sees it". Open as before when the access check is off or unreachable, for OPS posts,
  or for a role the link has no rule for. `rs.grant[role]` (emails) also opens it.
- `notYourView`: a full-page `.nyv` ("404 · Not your view", This isn't your view) with Request
  access (Drive ad sets only, an active signed-in account) and Go to Status.
- Ops `rsreq` (any link's holder: `rs.areq` entry {em, name, have, role, at}, logged) and
  `rsgrant` (dd only: act allow | decline | revoke). `dsPub` passes `grant`, `areq`.
- Status: an **Access** card under Team links (designer/admin side only) with Allow / Decline per
  request and Remove per person let in.
- It is a door sign, not a lock: the page has already read the ad set (rsget) before it decides,
  and Drive's own sharing is what really guards the files.
- **Verified** on share-dev :8793 with the dev sign-in accounts on Palm Springs by Nakheel:
  content team (English) on PM's link → the page; Request access → saved, button "Access
  requested"; CT's own link opens its view; designer on Status sees "Access · 1 waiting", Allow →
  logged "Let … open the performance marketing view", the card shows Remove; CT then opens PM's
  link; PM on CT's link → the page. Not run: the live site, real Google accounts, a pending
  account, an admin preview, dark theme, phones.

- (2026-11-16, later) "Make a new one in CASV" now opens `CASV_PAGE() + '#new=' + ad set name`:
  CASV starts a new video (asking first, keeping the open one as "the last video"), instead of
  reopening whatever was open. The CASV half is on the local `video-studio` branch
  (docs/notes/video-studio.md there); without it, the hash is ignored and CASV opens as before.

# AI ENGINEERS, AND ROLES THE ADMIN NAMES (2026-11-18)

By request. **ai** (AI Engineers) joins ACC_ROLES / PERM_ROLES with the new capability **arch**
("See the engine", default ['ai']); marketing.ads@ and ai.engineer1@ are seeded once (`acc:seed-ai`,
also lifting a pending request). **Named roles**: Let in as › **New role…** (and Roles › **Name a
role**) → op `accrole` {add | rename | remove} → `acc:roles` {'x-<slug>': {name, by, at}}; a name
can't repeat a standard role's or another named one's; remove is refused while anyone active or
pending has it. `acc_perms()` adds the named roles to every capability's role list and sends their
names as `perms._names`, so every page that holds the role map labels them (access.js `names()`
merges them into ROLE / SEGL / ROLES / PERM_ROLES; Home's `roleLabel`). access.js `lim()`: a role
outside designer / pm / smm / ct is limited like performance marketing unless Roles lets it design;
`withCap` includes ai and named roles in the hand-off pickers. Verified on share-dev: seed, New role…
on a request (field in place, Add role, picked, Let in), the Roles column and chip, duplicate and
standard names refused, removal refused while held, non-admin refused. **Note for the
remove-upstash branch**: `acc:roles` and `acc:seed-ai` must move into the Drive access file there.

# VIEW AD SETS: A READ-ONLY WAY IN FOR ROLES OUTSIDE THE PROCESS (2026-11-18)

By request (the admin, on Access › Roles with the named roles Video Creatives and CMO): "allow
certain roles that doesnt require to much input in the process, they just need to view adsets, so
also give them the adset window, no editing and downloading functions, they still need to see the
status of the adset and maybe add the activity window".

- **Capability `view-adsets`** ("View ad sets"), in access.js `PERMS0` / `CAPS` and api/share.py
  `ACC_PERMS`, default `['ai']`. Before this nothing gated Status for a role outside the workflow:
  `studiosFor` gave AI Engineers and every named role both studios, with a half-hidden ad set page
  (`lim` hid some buttons; Drive location Save, Remove from this list, the Access card, the team
  links and the video's comments and downloads were all live). AI Engineers keep campaigns by the
  default; a named role with nothing ticked now has none.
- **access.js** answers two questions, both exported on `providentAccess`:
  - `sees('cas' | 'ops')`: does the role have campaigns / posts on Home and Status at all.
    `OWN_VIEW = designer, admin, pm, ct` see what they always did. Anyone else (named roles, ai,
    smm) has campaigns with `view-adsets`, `tickets` or `design-cas`, and posts with `design-ops`,
    `posts` or a copy capability (smm always has posts; pm never).
  - `viewOnly()`: outside `OWN_VIEW` and without `design-cas`. It says HOW an ad set page is drawn
    for the role, whichever capability let it reach one (so a CMO who only files tickets is
    view-only too). `now().view`, `html[data-acc-view]`. `viewOnly` ⊂ `lim`.
  - Roles grid: the `view-adsets` row shows **Own view** (`.ac-own`) in the `OWN_VIEW` columns
    instead of a dead tick box. The row sits after File campaign tickets.
- **index.html**: `studiosFor` asks `acc.sees` when signed in (the old rule stays for a page with
  no access answer); a role with neither studio gets a quiet "Your role doesn't follow campaigns or
  posts" on Home and Status, and `#/item/<kind>/<id>` for a kind it does not see falls to Status.
  For a view-only role "With others" reads **In progress** and "You're clear" says it follows them
  on Status. New, Projects, Your studios and Launch were already capability- or role-bound.
- **share-link.js**, the ad set page (`AV.detHtml`, `ro = viewOnly()`): the header ends on a
  **View only** mark (`.rvd-ro`, the `EYE` icon) in place of Drive folder and settings; phase tabs,
  steps and the Waiting-on jump chips stay; audiences are drawn in full, a project tile as a plain
  `span.rva-pj.rva-pj-ro` (no `data-a="proj"`, no ⋯ menu), every Start / Start the Arabic / Start
  the unbranded slot as a "Not made yet" tile (`roSlot`), no Add a design / Add a project / Add
  phase; the video tile opens `vidOpen(…, 'ro')` (plays, comments listed; no Download, no comment
  form, no Mark done / Delete, `controlslist="nodownload"`); Activity whole, with its filters and
  Show all; the side column is the brief only, its files named but not linked (`briefHtml(tk,
  open, ro)`). No team links, Access card, Drive location or Remove / Delete. A ticket's page
  (`AV.ticketHtml`) loses Pick up, Use an existing design, Ticket settings, Drive folder, Remove
  and Delete. `inboxCas`'s verb is "View the ad set".
- **A hidden button is not a guard.** Three layers: access.js's capture-phase click guard (inside
  `[data-rv-arch]`, any `data-a` not in `VIEW_OK` = back, refresh, actcat, actmore, jump, phtab,
  vid and the Google sign-in controls); `AV.click` drops the same (and `data-copy`); and
  **`dsApi1` refuses every write** (`DS_WRITES` except `rsreq`) to a record that is a campaign ad
  set (`R.rs && !isPost(R.rs)`) with a 403 `RO_ERR`. The first cut put that refusal before the
  resolve and would have blocked social media's own post writes (posts go through the same
  `dsApi`): it must stay after `dsResolve`, on `!isPost`. The old share store's `rs*` writes are
  refused in `api()` the same way.
- **The server cannot refuse these writes.** A Drive ad set is written by the browser straight to
  Google Drive with the person's own token; api/share.py is not on that path, and its old
  share-store `rs*` ops judge the link's token, not the account. So api/share.py only stores the
  capability. The real lock is Drive sharing: give a view-only account Viewer on the campaigns
  folder. A team link opened by such a role already ends on "This isn't your view" (`linkGate`).
- The preview heal's `thumb` write is refused quietly for a view-only role (its try/catch); the
  preview still draws on their page.
- **Verified** on share-dev (new code on :8797, the pre-change commit on :8798, both seeded): the
  designer's, performance marketing's, the content team's (English) and social media's Status and
  Palm Springs ad set page are the same text hash and the same set of `data-a` controls before and
  after. A named role "Video Creatives", ticked in the grid and saved, as an admin preview and as a
  real account: Home, Status (campaigns only), the ad set page and a ticket page; 0 links, 0
  inputs, only view controls; `AV.click` called directly with 22 forbidden actions did nothing;
  nine write ops answered 403 and the record was unchanged; social media's post write still went
  through and its campaign write was refused; unticked, the role has no campaigns and
  `#/item/cas/<id>` falls to Status. 0 contrast failures and no sideways scroll, light and dark
  (reloaded into each, animations finished), 1440 / 1280 / 375.
- **Not run:** the live site, real Google Drive and real accounts; Safari; a real phone; a video
  that actually plays (the seed's video has no files); CAS's own Status for such a role (CAS sends
  a limited role with no campaign capability to the home); an old share-store ad set.
- **Seen, not changed:** the admin's "Viewing as" bar overflows a 375px page by 20px with a long
  role name; the Access tab's pending count measured 3.41:1 in the light theme.

## ONE QR CODE PER AD SET (2026-11-20, by request)

"On an ad set setting level, the option to upload a single QR code, then it auto loads on all the
QR codes it needs to appear, so design and video."

- **Ad set settings › QR code** (Drive ad sets only, like Brand and Video): Upload a QR code /
  Replace / Remove. `qrPng` makes a PNG of at most 600 px on white (CASV's own rule); `d.qrv`
  counts changes so `sig()` sees them; Save sends `p.qr` (`null` clears).
- **Stored on the ad set**: `rs.qr = { u, name, id, by, at }` through the edit op (PNG or JPEG data
  URL under 400,000 chars, else a 400). `id` (dsRand) is the version. `dsPub` publishes `qr`. The
  Activity says Added / Replaced / Removed the ad set's QR code.
- **Every design takes it when opened** (`SP.rsQrApply`, called at the end of each `shPoll`, so
  after `rsSet` and the design's own picture pull): CAS only, not a post, role `dd` or `edit`, the
  image-slot store hydrated, not busy/applying. It `putUrl`s `adstudio-qr` (so the share layer
  saves it to the design's Drive file like any upload) and writes `qr.rsq = id` into the design's
  state; `S.qrDone` stops a second run in the same tab. A design already on that `id` with a QR is
  left alone, so a QR replaced by hand stays until the ad set's QR changes. Removing the ad set's
  QR clears nothing. `qr.show` and the QR | ADM & CN mode are not touched.
- **Status before the design is opened**: `RV.photos` adds the ad set's QR as `adstudio-qr` for a
  design whose `qr.rsq` is not the current `id`, so tiles, the big view and downloads show it.
  `p.photos` is cached until the design's pictures change — a QR replaced on the ad set shows on
  Status after a reload.
- **Video**: Make a new one in CASV POSTs the QR as a JPEG (`qrJpeg`) to CASV's existing
  `/api/inbox/photo` with a random `[a-z0-9]{10}` id and opens `#new=<name>&qr=<id>`. CASV (branch
  `video-studio`) accepts `&qr=` between `&photo=` and `&back=1`, reads the JPEG and sets
  `P.brand.qr = { name: '<ad set> QR code', u }`. An existing CASV video reopened from CAS is not
  changed. An older CASV without the change ignores the whole hash (its regex fails), so the new
  video then opens without the ad set's name.
- **Verified** (dev server, patched copy of share-link.js exposing the dialog): upload of a 900 px
  PNG → 600 px thumbnail and name; Save sends a PNG data URL; reopened with a QR, unchanged Save
  sends nothing, Remove sends `qr: null`. `rsQrApply` on the CAS page filled `adstudio-qr`, wrote
  `qr.rsq`, flashed once, and did nothing on two more calls. CASV on :8794 opened with
  `#new=Test set&qr=<id>` (after its Start new question) holding `P.brand.qr` as a JPEG.
  **Not run**: the edit op against the Drive stand-in or real Drive, Status rendering with the
  fallback, a real designer reopening an existing design.

# AD SET DISCOVERY LOOKS ONE FOLDER DEEPER (2026-11-21)

Reported: "where did the VAULT go on tracker". The Vault by Imtiaz's record
(`The Vault by Imtiaz_Adset.json`, not deleted, not launched) had been moved into its campaign's
`Broad 1` folder, though its `folder` field still named the campaign folder. `dsFindSets` opened
only `Ad set review` below a campaign folder, so a browser building its `provident-reviews` list
fresh never found it (a browser that already had it kept showing it). Fixed both ways: the file
was moved back to `The Vault by Imtiaz/` on Drive, and `dsFindSets` now reads every folder
directly inside a campaign folder (still three levels; the last level asks only for records, not
folders). Measured against the live Offplan 2026 folder: 21 records before, 24 after; the three
extra are VAULT drafts deleted on 16 Nov (`deleted` set, no `tok.dd`), which `dsDiscover` skips.
The scan takes ~11 s instead of ~5 s; it runs in the background at most once a minute.

## The hand-off flow after the /impeccable critique (2026-11-21, Revision 1.35)

The critique of Home › Tracker › ad set › Send to… › Ad set settings scored 25/40; the weakest
point was the hand-off. The user asked for all five fixes ("run all of them").

- **`sendToDlg(rs, it, miss)`** (module level, exported as `window.providentSendTo`) is the one
  Send to… dialog. Tasks are grouped Next (copy / arabic / animated / video) · Back (design) ·
  Finish (done). Done asks inline ("Mark it done?"). `miss` (from `rsPrecheck`, editor only) makes
  Copy check ask inline with the missing list — the browser `confirm` stays only on the legacy
  direct `design-done` buttons. Picking a task hides the dialog (`.sto-away`) and calls
  `handOffFor(rs, it, act, { back: true, lead })`; access.js `handOff` returns `'back'` when the
  picker's Back is pressed, and the task list comes back. Resolves `{ act, ho, k }`.
- **`SP.sendTo`** now awaits the dialog and calls `rvStep(act, ho)`; `rvStep`'s second argument
  skips both the pre-check confirm and the picker. `stepFlash` names the person.
- **Ad set page** (`AV`): the project `⋯` menu has **Send to…** when `rs.tok.dd` (the server still
  requires the dd role for `act: 'task'`). It posts `rsstep` with `{ id: this.sel }`, runs
  `roamNote` for a copy check, and shows `.rvd-sent` (role=status) for 9 s. No pre-check there:
  what a design lacks is only known inside its editor.
- **Receipts**: `lastSend(rs, it)` reads `rs.hist` for the last `design-done` / `design-open` /
  `task-*` on the project (a task only while it is still `it.task`). Drawn as `.adt-rc` under the
  Ad set tab's step line. Tiles on the ad set page (`itState`) now say the task and "with …".
- **Picker keyboard** (access.js `pickDlg`): arrows move the choice (roving tabindex), Tab is
  trapped, Escape goes Back when there is a Back, focus returns to the trigger.
- **One name for the step back**: "Back to design" / "Arabic back to design"; logs "Sent it back
  to design" (share-link.js Drive store and api/share.py).
- **Ad set settings**: Campaign | Plan tabs (`pane()`; arrows switch), `.rss-foot` sticky footer,
  `leave()` asks "Discard your changes?" when `sig() !== was`, brand meaning in `[data-brhelp]`,
  Broad explained under Phases, controls 30–32 px, "Arabic in" no longer uppercase. Validation
  jumps to the tab that holds the bad field.
- **Remove / Delete for everyone** fold into `details.rvd-out` ("Remove or delete this ad set").

Not reached locally: the CAS editor (the studio redirects to `#/projects` on the dev server), so
the editor path was checked by reading only; the ad set page path was clicked through end to end.
No Undo after a send: sending again with Send to… is the way back.

Polish pass the same day (Revision 1.36): in Ad set settings a later `.rss-q` two-column rule had
beaten the 640px one-column rule, so a phone clipped Product and Brand — a second media rule now
sits after it. `.rss` is a scrolling flex column, so its children need `flex-shrink:0` or the tab
switch squashes. The brand note lives inside the Brand field. The discard footer makes **Keep
editing** the filled button and **Discard** a quiet ghost in `--ps-bad`. `p.rvd-fx` capped at 62ch.

Second critique (Revision 1.37, 25/40, new issues): Send to… moved out of the tile's ⋯ menu onto
the tile as `.rvd-snd` (fill pill, full width under the thumbnail; designer links only, not on an
expired project or while Change audience is open). The ⋯ menu keeps Change audience / Already
approved, then `.rvd-mnd` and Remove. The send handler disables the button ("Sending…"), keeps
`sentNote` with no timer (cleared on Back), shows failures as `.rvd-sent[data-bad]` role=alert
(no `window.alert`, Roam's failure too), awaits `again()` and focuses the tile's button. In the
dialog the current step is `background: --ps-fill` with ink-2 text and the expanded row `--ps-fill-h`
— rings are focus only. Still not built: Undo (the store has no "previous task") and a note to
the person picked (`rsstep` has no field for it). SUPERSEDED: both built in Revision 1.38, below.

## 2026-11-21 (evening) — Undo after a send, and a note with the hand-off (Revision 1.38)

By request ("Yes, add both"), closing the two items the second critique left. **Drive store only**
(`dsApi1` `rsstep` in share-link.js); the legacy KV `rs_step` in api/share.py ignores `note` and
has no `undo`, and the UI only offers Undo when the returned item carries `it.undo`.

- **Undo.** Every non-post step snapshots the fields it can change into `it.undo`
  (`{act, by, em, at, role, text, was:{design, copy, task, to, note}}`, `undoWas`). `act:'undo'`
  restores them when the same role and name (and address, when both sides send one) asks within
  `UNDO_MS` (30 min) and, if the client sends `at`, it matches. Any later step overwrites
  `it.undo`, so "moved on since" falls out of that. It splices the send out of `hist` (so
  `lastSend`, counts and alerts read as if it never happened) and logs `Undid “…”`; the log
  keeps both lines. The client's `canUndo` hides the button a minute early. It cannot recall a
  Chrome alert or the Roam (Paid Ads Hub) post from `design-done`; the flash says the latter stays.
- **Note.** `body.note` (whitespace-collapsed, `NOTE_MAX` 300) becomes `it.note = {t, by, at}`
  until the next step clears it (Done never keeps one), and rides on the `hist` entry so
  `notifySteps` quotes it in the flash and Chrome alert. It is typed in access.js `pickDlg`
  (`opt.note`, value kept in `o.noteV` across the picker's redraws) or, for Back to design and
  Reopen copy check, where `teamFor` names no team and the picker never opens, in Send to…'s
  own ask row (`noteRow`). Shown: `.rvd-nt` on the tile (two-line clamp), `.adt-nt` under the
  Ad set tab receipt, and `note` on the CAS inbox row → Home's `.nx-nt` / `.row-nt`, only for the
  person it was sent to.
- In passing: a tile whose design was reopened says **In design** instead of Copy approved, and
  the picker's three footer buttons wrap at ≤480px (Back was clipped off-screen at 375).
- Tested on the dev server's seed: note through the picker and through Back to design, Undo
  restoring a signed-off project exactly, the note on Home's Next up. The CAS editor's Ad set
  tab path (`rvUndo`, `.adt-nt`) could not be opened locally (the studio redirects to Projects).



## A NEW MARKET STARTS FROM THE DESIGNS ALREADY MADE (2026-11-23)

By request (annotated screenshots of Ad set settings and an ad set page): "when these are activated
[International, International EUR] … this should duplicate the designs from here, as well as
animated". share-link.js + the Drive stand-in only; no canvas code touched.

- **`dsApi` op `rsdup`** (dd only, queued as a write): `{by, phase, from, to: [markets], root?, onProg}`.
  For each project of `from` in `phase` (only audience `root` when given) whose audience the target
  market plans in that phase (`rsCellsIn`; a "· Design N" or unbranded aud matches its `audRoot`
  cell): ARB only when `arbIn(cell, phase)`; skipped when the target already holds that
  market|aud|lang|phase, or the folder already has the file name. The copy: `dsPath` folders, a new
  Assets folder, every `review.imgs[sl].f` and every `state.variants[].bgClip.f` copied with Drive
  `files/{id}/copy` (same name) into it, state with `StudioBase.newPid()`, `review.sum` / `thumb`
  carried (so the Animated badge shows at once), log "Copied from <label>". The item is
  `{design: null, copy: null, from: <source sid>}` — the copies start in design (words, prices and
  currency are the new market's). One ad set log line "Copied N designs from Local to …".
- **Why copy the files, not share the ids**: `dsTrashProject` trashes a project's language folder
  with its Assets, so a copy pointing at Local's files would lose them when Local is removed.
- **Triggers**: `rsSettingsSave` (Drive), per phase, a market newly in `rsCellsIn` with no project
  there → `dupMarket` from `dupFrom` (first of MARKETS, not a target, holding a project in the
  phase). A phase added in the same save is not copied into (its old cells read as all markets).
  The ad set page: an empty card (no parts) whose `audRoot` another market has designed shows
  **Copy from <market>** (`.rvd-dup`, `data-a="dupmkt"`, in `.rvd-aur` beside the summary).
- **Drive stand-in**: `drive_mock.py` answers `POST /drive/v3/files/{id}/copy`.
- **Verified** on share-dev :8791 (stand-in, admin) with a hand-made broad ad set (Local Broad and
  Broad · Design 2, ENG + ARB, Design 1 with a clip): settings › International (AR off) › Save →
  "Copied 2 designs into International", both English, own Assets (picture + mp4 with new ids), new
  pids, Animated badge on Design 1, cards "In design"; International EUR planned by rsset directly
  showed **Copy from Local**, which copied 2 more. **Not run**: opening a copy in CAS (the clip
  comes back through `anLoad` → `clipGet(bgClip.f)`), real Google Drive, CAS's Ad set tab settings
  path, phones, dark theme.

**Copy or start from scratch (same day, by request).** Ad set settings › Plan: under Markets a
`.rss-dup` segmented control "New market: Copy the <src> designs | Start from scratch" (`d.dup`,
default true, `[data-dup]`), shown only when a market switched on in this dialog (`mWas` = the
markets it opened with) has a source (`dupFrom`, any phase) on a Drive ad set. Start from scratch
sends `p.dup = false`; `rsSettingsSave` strips it and skips the copy. `sig()` ignores `d.dup` (only
a market change makes it matter). Verified on :8791: International with Start from scratch → planned,
no copies, its card keeps Copy from Local; International EUR with the default → "Copied 4 designs"
(EUR's Arabic is on by default, so ENG + ARB).

**Animated previews went black (same day, by request: "why these thumbnail previews are
disappearing").** Both black tiles on the live ad set were the Animated designs. `rvThumb` renders
`buildOps(st, 0, 'sq', loadAssets)` — the 1:1 with its PHOTO slot; a design playing a video often has
no photo there, so the preview was the words on the dark ground. CAS's `anRecord` already composes a
clip frame into `assets['bg' + vi]` (`{img: canvas, u: 'clip'}`, own framing `bgVidV[psz]`); `SP.thumbVid`
does the same with one frame (0.5 s in) for `rvThumb` and `roamPic`. Clip source: this tab's `_clips[0]`
when `st.pid` is this project's, else `dsClipGet(bgClip.f)`. The home page cannot draw a design
(`CAS_ENG` is a stub with no `rvThumb`, so `AV.heal` does nothing there): existing black previews are
redrawn by CAS — `shareStart` calls `shThumb(true)` 6 s after a designer (role dd) opens an animated
design. The `thumb` op saves `rv.thumbV` (`THUMB_V` = 2); `dsInfo1` counts an animated project with an
older one as stale (healed where a studio hosts Status). Verified on :8791: the International EUR
Broad English copy (real MP4) opened in CAS → its Drive preview went from a 1 KB flat fill to a 16 KB
picture with the clip's frame, `thumbV` 2; the Arabic copy (placeholder clip bytes) fell back to the
photo slot and still saved `thumbV` 2. **Not run:** the live ad set (its designer must open each
animated design once), dark theme.

## ONE ROAM THREAD PER AD SET (2026-11-23, by request)

The user's spec: a new ad set (ticket filed, or Start designing) posts **[Ad set name]** to Paid
Ads Hub; every later note replies in that message's thread — **Translation Check** (link inside,
the Arabic checker tagged), **Done - The Package is ready for download** (link inside, performance
marketing tagged), **Ad is back to design phase**.

- **Mechanism:** Roam `chat.post`'s `threadKey` (≤64 chars): the first message with a key starts a
  thread, later ones with the same key reply in it. Key = `pds-` + the ad set's Drive id (`rs.rid`;
  `tok.pm` as a fallback). Nothing is stored on the ad set. The server keeps one flag per key in the
  share store (`roamthr:<key>`, 400 days) saying the name was posted; a note for an ad set without
  it (filed before this) posts the bare name first, then replies. A store that cannot answer counts
  as "posted", so it never doubles the name or holds a note back.
- **Kinds** (`roam_note`'s `kind`): `start` (PV.go after `dsMakeSet`, `how` ticket|start) ·
  `send` (`design-done`) · `reopen` (`copy-open` with a person picked) · `done` (`copy-done`,
  `approved`, `task-done`) · `back` (`design-open`). Client: `roamKind` / `roamWorthy` /
  `roamPicWorthy` in share-link.js; only send and reopen carry the picture. The old one-message
  format (bold name · market · audience, ENG/ARABIC copy check, the Overview and Content Review
  lines) is gone; replies carry market · audience (· Arabic) in italics.
- **The content team has no tokens** (`dsPub` gives `tok` to `dd` only), but their approval is the
  note that names the package link. So dsApi `rsstep` answers `links: {pm, ct, key}` (`dsLinks`)
  and `roamNote` takes it as a 7th argument. The share-store `rs_step` (api/share.py) does not; a
  legacy share-store ad set's Done note goes without the link.
- The Tracker's **Already approved** button (direct `rsstep`, not `rvStep`) posts the Done note too.
- **Not tested live:** no message was posted to Roam. The text was checked on a copy of the new
  `roam_note` logic (all five kinds); the privacy hook blocks running anything that loads
  api/share.py, and the running :8790 dev server holds the old module.

**A copy cut short, and the wrong Arabic (same day, live case on Damac Island 2).** Log: 11:56 Added
International EUR (Broad with Arabic, Design 2–4 without), dropped again the same minute; 12:09 added
again; 12:10 "Copied 3 designs". EUR then held only Design 2 ARB, Design 3 ARB, Design 4 ENG. Causes:
(1) the 11:56 run made the files for Design 1 ENG + ARB and Design 2–3 ENG and was cut short before its
single `dsWrite` at the end, so the ad set never recorded them; the 12:10 run found each file by name
and `continue`d. (2) The cell lookup tried `audRoot` first, so every design read EUR · Broad's Arabic
(on), though Design 2–4's own cells had it off. Fix: `dupJobs(rs, ph, from, to, root)` is the one job
list — the design's own cell first, then the audience's; `rsdup` writes `rs` after EVERY copy, and a
file already in the target folder whose `review.rid` is this ad set and that no item names is ADOPTED
(it is complete: the file is written after its pictures and clips). The card button shows whenever
`dupJobs` is not empty: **Copy the rest from <market>** on a card with parts. Verified on :8791: Intl
(Broad Arabic on, Design 2 off) copied Broad ENG + ARB and Design 2 ENG only; with Broad ENG's item
removed from the record by hand, the card offered "Copy the rest from Local" (1 project) and the run
adopted the same sid, no second file. **The live ad set**: once deployed, International EUR's card
offers Copy the rest from Local — it adopts the four left files (Design 1 ENG + ARB, Design 2–3 ENG).
Its Design 2 and 3 ARB copies stay (made before the fix, against the plan's Arabic) — remove them
from the card's ⋯ if not wanted.

**Recheck (same day, by request: "it copies but not entirely everything").** Live Damac Island 2 at
12:15: International switched on, "Copied 1 design" (Design 4 ENG) — the run before `e87a391` was
deployed, skipping the files an earlier cut-short run left. At 12:16 the user removed the copies, so
Drive holds International/ and International EUR/ in the trash (explicitlyTrashed) and the ad set only
Local. A third cause found on a replica (:8791, "Damac Replica": Local Broad + Design 2–3 ENG/ARB,
Design 4 ENG only, Design 1 and 4 with a real clip): the settings' `toggle('m', …)` gave a new
market's cells `arb: a === BROAD`, so Design 2–4 had no Arabic and their ARB copies were not jobs.
Now a market switched on takes each audience's `arb` / `arbOff` from a cell of the same aud in another
market. Re-run: Settings › International + International EUR › Copy → "Copied 14 designs" (7 each,
same as Local; Design 4 shows Start the Arabic as Local does), the four animated copies with their own
clip files; International's 7 removed (rsset remove), the card offered Copy from Local → 7 again.

**The Tracker draws stale previews itself (same day, by request: "why are they still missing").**
Live after the deploy: Design 1 and 4 ENG still had their 11:08 / 11:51 previews (no `thumbV`), no
`adstudio-bg-0` (the 1:1 plays the clip), because the redraw only happened when their designer opened
them in CAS. The home cannot draw: `CAS_ENG` (index.html) is a stub, so `AV.heal` returned at once.
Now `healEng(own)` (share-link.js) loads CAS in a hidden same-origin iframe
(`<casFile>?ws=heal…&headless=1`, off screen, aria-hidden) the first time a page's Tracker has a stale
job, and waits up to 40 s for `window.pdsStudioLast` — set by the `StudioBase` constructor, since a
top-level `class` is no `window` property (`W.StudioBase` is undefined). `StudioBase.goHome` returns
on `headless=1`, so the studio's "nothing open → go home" never moves the frame. `AV.heal` then draws
with that engine (`eng.shNorm`, `eng.rvThumb` → `thumbVid` fetches the clip from Drive) and writes
the preview after HEAL_QUIET as before. No frame-blocking headers on Vercel. Engine map: wire
home → cas, check `self`. Verified on :8791 (Damac Replica): opening the ad set page alone saved
Local Broad and Design 4 ENG at `thumbV` 2 (16 KB, the clip's frame), the five plain designs untouched;
cache busted first (`fetch(…, {cache: 'reload'})`), as a stale studio-base.js has no `pdsStudioLast`.

**An emptied design leaves no placeholders (same day, by request).** Damac Island 2: Local · Broad ·
Design 4 ENG was removed, but Design 4 kept Start the English / Start the Arabic in all three markets.
Cause: the settings save `rsCells(rs)` as the plan, and rsCells adds every item's aud, so a further
design reaches `rs.plan` the first time the settings are saved while it has a project — and nothing
took it out again. Now `rsCells` keeps a plan cell with `dsgOf(aud) >= 2` only while some item (any
market, any phase) has that aud — covering plans already written — and `rsset remove` drops the aud
from `rs.plan` when the removed item was its last. Design 1 (the audience itself) keeps its
placeholders as before. A design still held in one market keeps its placeholders in the others (the
copy needs those cells). Add a design's next number is the highest shown + 1, so it offers the removed
number again. Verified on :8791 (Damac Replica): removing Local's Design 4 kept it (International and
EUR held one); removing those two took Design 4 out of the plan and off all three cards ("3 designs",
Add a design → Design 4); with three Design 4 cells written back into the plan by hand, the page still
showed Design 1–3 only.

**Animated previews kept going black (same day, by request: "keeps on disappearing").** Live data
showed every saved preview good at the time of checking — the black ones come and go. Two writers
could produce them: `rvThumb` in the designer's CAS tab (`shThumb`, after every save) and the Tracker's
hidden studio (`AV.heal`, which also PAINTS its redraw on the page at once). When `thumbVid` could not
get the frame (clip still downloading, `loadeddata` slower than 10 s, a background tab) it returned
the assets unchanged and the design was drawn on black — saved with `thumbV` 2, so nothing healed it.
Now `thumbVid` returns null for an animated design without a frame; `rvThumb` returns undefined (no
write, no paint; `roamPic` falls back to the plain assets). `vidFrame` waits 20 s, and `VFRAME` (by
Drive file id) / `VFRAME_B` (by blob) keep one frame per clip, so a save every few seconds decodes the
clip once. A tab opened before 1.47 still writes the old way until it is reloaded. Also found: the
hidden studio wrote `provident-ws` (its `heal…` id) into the TAB's sessionStorage — same origin, same
tab — so the next CAS opened in that tab used the hidden workspace (seen live). runtime.js skips the
write on `headless=1`. Verified on :8791: an animated design with an unreadable clip and a version-0
preview kept its preview (stored and painted 1347 bytes, `thumbV` 0); a black version-0 preview with a
real clip became the clip's frame (16 KB, `thumbV` 2); the tab's `provident-ws` stayed `mytab123`.

**The Ad sets list marks language and Static/Animated (same day, by request).** CAS `asScan` gives
each audience `navTitle` (the folder name without " · Arabic"), `lang` ('EN' | 'AR') and `anim` (any
tile with `t.anim`); the nav row shows `.as-nav-k` with `.as-nav-l` (EN/AR) and `.as-nav-t` (Static, or
Animated with a play icon, `data-anim`); the pane's headings keep the full name; All audiences' sub
adds "· N animated". CAS only (OPS has no Ad sets window). Contrast measured on :8791, light and dark,
unselected and selected rows: lowest 6.21:1 (Static, light), all others 9.9:1 and up.

**First names on every hand-off; previews version 3 (same day).** By request ("just mention their
first names, goes the same site wide", on "Translation check · with Fatemaelzahraa Abdullah Noureldien
Mohamed"): `firstName(name, email)` (first word of the name, else the email's local part) behind
`toName` — so `withWho`, `itState`, the stepper subs, `rsBarWhere`, the Send receipt — plus the ticket's
"For …" / "Waiting for …" (share-link.js), `toWho` (post-flow.js) and the home's hub rows (index.html).
Activity log lines keep full names (the record of who did what). Verified on :8791 with a four-word
name: Tracker "Arabic with Fatemaelzahraa", "Translation check · with Fatemaelzahraa", PM view "Arabic
with Fatemaelzahraa", the full name nowhere on either page.
Checking the live site after b56b747: Palm Central by Nakheel's Teaser · Local · Broad · Design 3 ENG
(animated) had a black preview saved at 12:41 — before the fix — with `thumbV` 2, so nothing redrew it.
`THUMB_V` is now 3: every animated preview from before is redrawn once more, safely, since a frameless
one can no longer be drawn. The hidden studio's leftover `provident-ws` (heal…) was cleared from the
user's live tab by hand.
Audit of every animated preview on the live site (all ad sets on this computer's list): 19 animated
designs; two black — Palm Central Teaser · Local · Broad · Design 3 ENG (7% lit) and DAMAC Hills Lilac
Local · Broad ENG (14% lit), both `thumbV` 2 written ~12:41 by the Tracker's redraw under the old
10-second frame grab (a dozen designs redrawn at once). Their clips are fine: 10–20 MB MP4s decoding in
2–4 s. `THUMB_V` 3 redraws them. The audit also found Palm Central Design 2 ENG with Video chosen
(`bgVid`) and NO clip on Drive (`bgClip` missing — upload never finished), which the first version of
the rule would have frozen: `thumbVid` now returns the plain assets (the photo) when there is no clip
anywhere, or when the frame failed but the design has a photo (`a.bg0.img`); null only for a clip whose
frame failed on a design with no photo. Verified on :8791: bad clip + photo → drawn on the photo (v3);
Video with no clip + photo → drawn on the photo (v3); bad clip, no photo → kept its preview (v0).

## Performance marketing's list: language and type only, a kind filter, the MVP video (2026-11-23, by request)
From four annotated screenshots of the PM view. **CAS `asVals`:** a nav row's `<s>` line (variants ·
images) is gone; it shows only when it says something (`subOn`: the content team's word, or "This
project" in the designer's overview). **All | Static | Animated** (`.p-seg.as-nav-kf`, `_asKind`,
`asKf`) sits under All audiences when the folder holds both kinds; it filters the nav (`navShow`,
groups with nothing left drop out, their line becomes "n audiences · animated") and All audiences,
never the downloads. **MVP video:** `RV.vidRows()` (share-link.js, role pm only) lists `rs.video`;
CAS draws them as a last nav group (`.as-nav-vg`, `asVids`), a row opens `vidOpen`. The player has
**Download both** (`data-vdl="both"`: one zip, `StudioBase.prototype.zip`; logged "Reel 9:16 and
Square 1:1"). `RV.download('*')` puts every video's two sizes in the package zip
("<title>_9x16.mp4"), logs "… and the MVP video", and says so in the button's tip. **Tracker:** a
pm/ct page (`pmV`) shows `.rvd-gal` where the audiences would be: the phase's projects as 1:1
previews with name (market · audience), EN/AR and Static or the Animated chip, nothing pressable.
Verified on :8791 (Damac Replica, PM link, a test video uploaded to the stand-in): rows read
"Broad / EN / Animated"; Animated left 4 audiences, Static 14 (All audiences 14 variants); the
video row opened the player (reachable by `elementFromPoint`), Download both gave one 14.6 MB zip;
Download 3 of 9's zip held both MP4s beside the images (animated recording stubbed). Tracker PM
preview: 18 designs · 4 animated. Contrast light and dark ≥ 6.2:1.

## Tracker previews draw at once (2026-11-24, by request: "make the Tracker previews load faster")

An ad set's page on the home's Tracker drew from the list card (no previews) and waited for its own
`rsinfo full=1` — every project file read again — before the gallery showed thumbnails or Animated.
Now `dsInfo1` keeps `e.proj` (sum + thumb) on every read (the list already read each file; in
memory only, `listKeep` still drops it), `AV.open`'s first draw uses it, and the gallery's Animated
mark falls back to `d.anim`. A cold open (link, reload) reads `localStorage`
`provident-tracker-previews` (`prevAll` / `prevKeep`: per ad set, newest first, capped ~1.5 MB),
written after the list read and each full read. Measured locally with every Drive request delayed
3 s: previews 0.1 s, full read 6.2 s.

## The PM download carries everything, or names what it could not (2026-11-24, by request)
"On PM link, the download package downloads everything in an adset, including animated and mvp
videos." It already did (images, `anRecord` MP4s since 11-17, `rs.video` since 11-23), but
`RV.download` had no per-file protection: a tile whose `load()` rejected, or an animated tile whose
`t.anim()` rejected (clip gone from Drive: `dsClipGet` HTTP 404) or whose `anRecord` threw, fell to
the outer catch, "Could not zip", nothing saved. Now each is caught alone and pushed to `missing`
(also projects that failed to load, `proj.gone`, and video sizes with no file id); the zip saves
what it has and `ui.flash(t, 12000)` names up to six missing files. `ui.flash` takes an optional
duration. A per-audience Download carries `vidFor(rs, a)`: videos whose `aud` matches the
audience by `vidRoot` (drops " · Unbranded" / " · Design n", the Status MVP-cell rule) or have no
audience; `'*'` carries every video. Tips on the package and audience buttons name the animated MP4s
and the MVP video. CAS's own `.as-dl` buttons stay hidden on the PM link (`html.rv-pm`), so
`RV.download` is the only download there. Verified on :8791 (Damac Lagoons, as PM, real clicks):
Family Download = 8 images + both `_animated.mp4` recorded + Family and All-audiences videos, not
the Investor one; Download package = 14 images + 2 animated + 5 videos, note named the Investor
1:1 (bad id); clip deleted from the stand-in → 17 files, note named both animated ads.

---
# LIKENESS: A VARIETY ROW ON STATUS AND A LINE AT SEND TO COPY CHECK (2026-11-25, branch cas-similarity)

By request, after performance marketing forwarded Meta's Creative Insights report (Nov 2026): 12
identical pairs on our account, flagged pairs at 79–84% similar, 45.8% of spend in medium or high
fatigue; above 65% Meta shows both ads to the same people. Spec: `docs/cas-similarity-check-spec.md`.
All of it is in share-link.js (section "LIKENESS") plus one static block in CAS's `Component`.

- **What is compared** (`simPairs(rs, proj)`): English items grouped by phase | market | `audRoot`
  (Design 1, Design 2…, Unbranded run in ONE Meta ad set), every pair inside a group, plus every item
  of a phase against the previous phase's same group (`cross`). Never sizes of one design, never
  ARB, never Family vs Investor.
- **The score** (`simScore`, 0–100) blends four parts, each 0–1, renormalised over the parts known
  (below 0.35 of weight known: no score):
  picture .10 — the preview Status already has (`rv.thumb`, the 1:1 at .2), 32 px: strong-edge cells
  by gradient SIZE (a navy and a white version of one layout keep their edges), 3x3 tolerant overlap,
  .75 edges + .25 a 4x4x4 colour histogram (`simPic`, cached per preview);
  photo .30 — `fnv(rec.u)` of `adstudio-bg-0`, exact bytes, so a recrop is the same photo;
  layout .35 — multiset Jaccard of `type:cluster` over variant 0's visible modules;
  message .25 — half same angle (`adRead`), half Jaccard of the hero's words.
  `SIM_LINE` 65 = Meta's line.
- **Calibrated on the report's eight pairs** (slides 27–30, phone screens cropped from the PDF; the
  crops are NOT in the repo — the report is Meta's to us). The picture part could not separate them
  (79–84% pairs .46–.61, 47–48% pairs .49–.61), hence its small weight. With states rebuilt by hand:
  Open House light/dark 66 (flagged), the recropped beach ~90, Investor Day vs a bare house photo 6.
  **Not caught:** the Rockefeller pairs (Meta 79%), two different photos of one tower under
  different headlines (29) — that needs to see what a photo shows.
- **Where the parts come from:** `SP.simSum(st)` rides `rvSum` as `sum.sim` = {v, ly, an, hw, ph}
  on every save and preview. `ph` is known only in the designer's own tab (`IS().getRec`), so the
  Drive store keeps the stored one when a summary arrives without it (`simKeepPh` in dsApi save and
  thumb; also in `simCheck`). A design saved before this has its layout and headline worked out from
  its state in `dsInfo1` (`simLite`, memory only, no write). The Upstash store's `clean_sum` drops
  `sim` (as it drops `brand` and `anim`): Drive ad sets only.
- **`adRead` is not reachable from share-link.js** — `Component` is not a global (a page's
  `typeof Component` is "undefined"). A `static {}` block right above `Component.adRead` hands it over
  as `StudioBase.adRead`. On the home page (no CAS) the angle is `undefined` = not known, and the
  message part falls back to the headline's words.
- **Status:** `AV.simOf(d)` works the pairs out once per change of the page's read (key: each
  project's sim, preview tail and the items' labels), then redraws; `AV.simRow` puts a **Variety**
  row under each market · audience card's header once there is a pair: "N distinct of M designs"
  (`simDistinct`: designs joined by an in-phase pair over the line count once), pairs over the line,
  matches with the previous phase. A flagged pair is a `<details>`: both previews, the reasons, what
  to change. CSS `.rvd-vr`/`.rvd-vp*` in the Status sheet; amber = `--ps-warn-q` ground,
  `--ps-warn` dot. Contrast measured: light 8.45+ text, 4.66 dot; dark 7.02+ text, 6.15 dot.
- **Send to copy check:** `SP.simCheck()` reads the ad set (`rsinfo` by the designer link, 8 s cap),
  puts THIS design as it is now in place of its saved summary and preview, and returns a line per
  pair over the line that includes it, then Meta's reason once. Concatenated onto `rsPrecheck()` in
  `rvStep` and `sendTo`; the Send to dialog's heading drops "this is missing" when only likeness
  lines are listed. Never blocks.
- **Not built (spec items):** the Variety row in CAS's own Ad set tab; designer tags for subject
  (people / property) and finish (polished / raw).
- **Verified** on the Drive stand-in (port 8796, the worktree's own server): Palm Springs › Launch ›
  Local · Family given a branded design, its Unbranded copy on the same photo and a different
  Design 2 (Payment plan template, another photo); Showcase's Family a copy of Launch's. Status:
  Launch "2 distinct of 3 designs · 1 pair over 65% alike" (Design 1 and Design 1 · Unbranded, 100%,
  same layout/photo/headline/angle), Showcase "1 design · 2 matches with Launch". In the Showcase
  design's own tab, Send to › Copy check listed both matches with Fix it first / Send anyway; Fix it
  first sent nothing. Seeded designs with empty states show no row (too little known). **Not on real
  Google Drive.**

## Third flow critique: what is ready, one status, links that name the project (2026-11-25, Revision 1.68)

/impeccable critique of Home › Tracker › ad set page › Roam › Ad set settings: 25/40 again; the
hand-off had improved, the drag was status and Roam semantics. By request ("run all three") the P0
and both P1s. **The user's rule** (answering the critique): performance marketing downloads an
audience's English as soon as it is approved and sets it up on Meta while the rest is made; nothing
waits on the whole package. So the fix was the wording and scope of the note, not a later trigger.

- **Roam `done`** (share-link.js `roamNote`, api/share.py `roam_note`): the client sends `ready`
  (English | Arabic | English and Arabic), `left` (what is still to come in that audience,
  `readyWords`) and `tally` ("k of n audiences complete", or "The whole package is ready"); the
  label is the audience's (`rsAuds`), not the project's. Server text, one item per line: the head
  (bold name · italic market · audience), then "[English ready to download](pm link with p) for"
  the performance marketing tag, then "Still to come: Arabic in translation check · 1 of 4
  audiences complete". Every reply kind now leads with that head (a mention preview shows only the
  reply). Send / reopen read "[Translation check](ct link with p) for" the checker (sentence case);
  back reads "Back to design for" the designer picked, plus "What needs changing:" and the note
  (sent before, but dropped). An old client (no `ready`) still gets "Ready to download".
- **Links name the project**: `#share=<token>&p=<sid>`. `SP.shareInit` keeps `m[2]` as `_shP`
  (goCas passes it on), `RS.start` hands it to `RsView.want`, and `RV.view` sets `sh._asSel` once
  (`this.picked`). With no `p` the content team opens on `ctQueue()[0]` (before: the nav's first
  row, the English an Arabic checker has nothing to do with). Home's content-team and PM rows carry it.
- **PM's Home**: `rsMine` for the pm role = not open, not launched, `pmReady(rsAuds(rs))` not
  empty (`lgDone`: copy approved, or task Done). `inboxCas` sub "English ready · n of N
  audiences", verb **Download what is ready**. index.html's pm override was `!!x.ready` only; now
  `x.ready || x.mine`.
- **One status** (index.html): `signedOff(x)` (a campaign, ready or at stage ready) is the test
  `isLate` and `dueEl` read; `dueEl` says "Deadline <tkDay>" with no colour for a signed-off ad set
  (Kanban card, Kanban list, Home rows). The Kanban card adds `.cd-ms` "n deliverables missing"
  (`shortOf` over `tkCount`), like Progress's `.tk-short`. A post ready past its date stays late
  (the seed's Overdue lane of 2 is the two ready posts).
- `.rv-pill[data-s="ready"]` text is ink: green on its own wash was 4.39 light / 4.04 dark; now
  15.9 / 11.0.
- **Verified** on :8790 (seeded stand-in): Kanban Ready cards read "Ready to run · 2 deliverables
  missing · Deadline Thu, Nov 19", no red; PM Home "4 things are waiting" including Sobha "English
  ready · 2 of 2 audiences" and Palm Springs "3 of 7", links with `&p=`; the Arabic checker's
  Check the translation opened on "Family · AR · To check"; approving it (Roam call stubbed in the
  page) sent `ready` English and Arabic, `tally` 2 of 2 audiences complete, both links with `&p=`.
  The server text was checked on a copy of the new branch (the privacy hook blocks loading
  api/share.py). **Not done:** a real Roam post; the CAS editor's Ad set tab path (`SP.rvStep`)
  calls the same `roamNote` but was not clicked. P2s left: guard copy on Done / Already approved,
  the phase ×, "No video" vs MVP video Missing, MVP video offered on Arabic projects.

## CASV on demand: the site offers to install it (2026-11-26, by request, Revision 1.78)

"By default it doesn't load it, but if a user wants to add an MVP video … it will prompt if they want to install CASV, then a progress bar."

- `share-link.js` › `CasvGet.ensure({why})` (also `CasvGet.up()`, `CasvGet.at()`). CASV answering on its address (a `no-cors` fetch of the page: any answer means it is there) → true at once. Otherwise the dialog **Install CASV on this Mac?** (not a Mac → **CASV needs a Mac**, Close only). A custom non-localhost `provident-casv-local` skips it.
- **Install CASV** copies the one line (`curl -fsSL …/main/tools/video-dev/casv-local.sh | bash`; the `video-studio` branch until 2026-12-24) — a web page cannot start an installer, so pasting it in Terminal is the one manual step — and shows the two Terminal steps, the line with **Copy**, and a bar (`stBar`) that runs until the installer's feed answers on `127.0.0.1:8793`, then follows its `pct`/`text`. `state:error` → red text and **Try again**. Done (or CASV answering anyway) → **CASV is installed** with **Open CASV**, which resolves true on that click so the caller's new tab is not a blocked pop-up.
- Callers: Add video › **Make a new one in CASV** (before reading CASV's outbox), CAS's **Edit in CASV** (`anToCasv`, before its blank window), the home's **Video Studio** row (`a[data-casv]`, index.html).
- The installer itself (Apple's tools, `~/Provident Video Studio`, login item `ae.provident.casv`, Higgsfield CLI, the app) is on the `video-studio` branch: docs/notes/video-studio.md. CASV's code is not on main.
- Tested: the dialog on a local copy of the home page with a test install feeding the bar (steps, 46 %, error + Try again, installed + Open CASV → true); CASV answering → true in 8 ms with no dialog. Not tested: CAS's Edit in CASV and Add video clicks end to end, and Chrome's local-network permission prompt on the live site (the save window already reads localhost from the site).

---
# THE PM DOWNLOAD: NOTHING HIDDEN, TWO FOLDERS, HALF THE WAIT (2026-11-26, by request, Revision 1.80)

"Anything hidden on the design is not part of the export; there were hidden design that was
included in the package download. Also create subfolders in the zip: Static, Animated; MVP stays
in the root. Any way of speeding up the time to save the MVP and animated?"

- **The leak was `storyOn`.** It sat in share-link.js's `LOCAL` (per-tab keys, never sent). In
  OPS that is a view switch; in CAS it is the carousel's **Story 9:16** eye and `sizesFor` leaves
  a hidden Story out of the export. Dropped by `shPub`, it never reached a link, `normState`
  filled it back in as `true`, and `RV.build` listed every page's 9:16 — up to ten hidden designs
  per carousel in PM's window and zip. `localKeys(eng)` now keeps `storyOn` out of the local list
  for an engine with `storyShown` (CAS), in both `shPub` and `shLocal` (both, or a co-editor's
  tab would overlay its own value and push it back). OPS is unchanged.
  **An ad set saved before this still shows the hidden Story until its designer opens the project
  and saves** (their tab holds the value; the next sync sends it).
- Checked and already right, on the stand-in: a hidden Portrait 3:4 / Horizontal (`ptOn`, `wide`)
  leaves the tiles and the zip; a hidden component (`v.hidden`) is in no size's ops, linked or
  detached.
- **Folders.** `RV.download`'s `put(dir, name, pre, data)`: `Static/` for the images,
  `Animated/` for the `_animated.mp4`s, the MVP videos at the root. The duplicate-name prefix
  (market + audience) is per folder. CAS's own `asDownload` (the designer's Ad sets window) stays flat.
- **Speed.** (1) `CampaignStudio.anRecordSet(state, vi, sizeKeys, …)`: one play of the clip, each
  tick paints every size into its own canvas + `MediaRecorder` (the first is the dialog's canvas);
  `anRecord` is a wrapper. `anExport` and `RV.download` record a design's 1:1 and 9:16 together
  (the download groups tiles by `info.st` + `vi`; an engine without `anRecordSet` falls back).
  (2) The MVP videos (`vidGet`) and the clips (`t.anim()`) are asked of Drive when the download
  starts, in parallel, instead of one by one at the end. The zip was already store-only.
- Measured on :8791 (Damac Lagoons, PM link, a 6 s clip): both MP4s in 5.2 s (153 frames, 0 lost;
  1080×1080 and 1080×1920, 5.1 s each) against about 10.5 s before; second download 0.13 s.
- `window.__rv` is the open review on localhost only (a test handle, as `__casAn`).
- Not done: faster-than-real-time encoding (WebCodecs + an MP4 muxer) — the recording is still
  as long as the clip.

## The send button names the usual step and opens one sheet (2026-11-27, branch home/streamline, NOT on main)

By request, after the sandbox review ("Hand-off strip first"). The complaint: Send to… made the
designer pick from six tasks, then a person, then a note, for what is nearly always a copy check.

- **`usualTask(it)`** (share-link.js): `copy` while the design has not been sent (and the copy is
  not approved), `done` when a designer task sits on an approved project, else `''`.
  **`usualLabel`**: Send to copy check / Send for translation check / Mark done / Send to….
- **`adtNext`** names the strip and Ad set tab button with it; the ad set page tile (`.rvd-snd`) too.
- **`sendToDlg(rs, it, miss, { pre })`**: with a usual step and a picker available
  (`providentAccess.willAsk`), it goes straight to access.js's picker as the one sheet: title is
  the step, `warn` is the pre-check list (`.acx-pk-w`, the button reads Send anyway), the note box,
  and Back is labelled **Something else** and shows the old task list. With no picker (not signed
  in) or for Done / a reopen, the list opens with that step's own question already open, so nothing
  sends on one press without a confirmation.
- Verified on :8797 (seeded stand-in, ad set page): tile reads Send to copy check; one sheet; a
  send with a note landed "Copy check · with Priya"; Something else shows the list with focus on
  Copy check; the warn variant through `providentSendTo`. **Not verified:** the CAS editor's strip
  (the editor does not open on the dev server's seed), real Drive, Roam. OPS is unchanged: its
  button already names the step; its picker still has no note.

**Next design (same day).** `adtNext` gains `{ open: sid, label: 'Next: <audience> · EN|AR' }`: once
this project is sent, another project of the same phase that is unsent (`!design`, `!copy`, not
Done) and the viewer's (`toMine`) is offered before Create next audience; an approved English still
offers Make the Arabic first. It opens `rsLink(sid)` in a new tab (the strip's `rsFlow`, the Ad set
tab's `data-opn`). **Not run in a browser**: the editor does not open on the dev seed.

## The ad set page, quieter (2026-11-27, branch home/streamline, NOT on main)

(The page was rebuilt on 2026-12-23 with `adp-*` classes: see THE AD SET PAGE, REBUILT in
`chrome-and-design-system.md`. The `rvd-*` classes named in this file are gone from Home.)

By request, after My work and All work. `AV` detail page only; the structure of 2026-11-16
(audience > design > look > language) is kept, and less of it is drawn at once.

- **The brief leads** the main column (`briefHtml(rs.ticket, true)`, class `rvd-bf`), open, for
  designers and the admin. Performance marketing and the content team keep it in the side column.
- **The four counters are gone** from the phase card (`steps` is still computed, not drawn): the
  phase tabs and the Waiting on chips say the same.
- **What is not started steps back.** In an audience that has work in it, a design nobody has
  started and an unbranded look nobody has started are collected (`later`) under one
  `details.rvd-ns` "n not started yet" at the audience's foot, above Add a design. Its open state
  is kept per audience across redraws (`this.nsOpen`, a capturing `toggle` listener on the view's
  element). An audience with nothing started keeps its Start tiles in view; its unbranded row
  that could only say "Start the English first" is left out (`!(u && u.c)`).
- **Activity shows the latest three** (was six); Show all as before.
- **Drive location** moved into the fold with Remove and Delete (`details.rvd-out`, now "Drive
  location, remove or delete"). Team links and Access stay in the side column.
- Verified on :8797 (seed): Palm Springs, Showcase: main column brief > phase > audiences > video >
  activity; Family shows its one started row and "2 not started yet", which opens, holds its Start
  tiles, and stays open or closed across a redraw; the two unstarted audiences show one Branded
  row each; Save is still in the fold; page height 2504 > 2322 px at 1440. Samana (no fold) and
  Preview as pm draw. **Not exercised:** a mixed ad set with a planned unbranded cell, the content
  team's and view-only pages, a phone, real Drive.

## No team links: one address, the app (2026-11-27, branch home/streamline, NOT on main)

By request: "team links is what made them confused, I want them to go to my app and see everything
there, no more needing to send them multiple links."

- **`appLink()`** = `StudioBase.linkBase() + '/index.html'`. **`linkRows()`** no longer lists the
  designer / content team / performance marketing links: it draws one row, "Everyone opens it in
  the app", with that address to copy. Every panel that called it follows (the review panel's
  `.rv-dd`, now "The app's address and Drive location"; the Ad set tab's fold, now "Where the teams
  open it"; the share dialog's `.shl-lks-h`; the review-created dialog).
- **The ad set page's Team links card is not drawn** (`links` is still built, unused). Access stays.
- **A filed ticket** (`PV.done`) no longer shows the designer link or Copy designer link: "it is on
  their My work"; the button reads See all work.
- **Roam** (`roamNote`, `roamStart`): `link` and `ctlink` are both `appLink()`, so every note
  links the app and not a team's tokened view. The server's note text was not read or changed; it
  formats whatever link it is given.
- The tokens are unchanged and still do the work inside the app: My work's Check the copy / Open
  the package (`href(x)`), the ad set page's header button for ct and pm, `&p=` deep links.
- **Left as it was:** the editor's Share panel (Copy designer link / Copy edit link), OPS's Copy
  link on a post page, old links already sent (they still open).
- **Verified on :8797** (seeded stand-in), after the popup was closed: the ad set page has no Team
  links and no copy buttons; a send from a tile called `roamnote` with `link` and `ctlink` both the
  app's index.html (kind send), and a filed ticket's start note the same; the filed-ticket panel
  says "it is on their My work" with no link, foot File another / See all work; signed in as the
  English checker, My work showed 5 cards, the just-sent design among them, each with Check the
  copy; Preview as pm: Open the package / Download what is ready.
- **The CAS editor, at last** (New campaign > Start designing opens it on the dev server): the
  strip read **Send to copy check**; pressing it opened the one sheet with the editor's own
  pre-check ("no background photo", "the QR code is switched on but none has been added"), Priya
  preselected, the note, Something else, **Send anyway to Priya**; sending left the Ad set tab's
  receipt "Sent to Copy check ... with Priya" and Undo. **Next: was not exercised**: that ad set
  had no second unsent design, so the strip had nothing to offer.

## The ad set page is built around what must be delivered (2026-11-27, branch home/streamline)

By request: "go to the adset details page, go through the flow and simplify it, you know all the
deliverables designers are required to produce." The minimum per design is the Static in English
(and Arabic where the audience has it), the Animated version and the MVP video (`dlRows`). The page
showed the two static tiles and step segments, and never said what else was owed; the Animated /
MVP video ticks lived only in the editor's Ad set tab.

- **`dlChips(a)`** in `lookRow`: under a started look's two tiles, "Also to deliver" and a chip per
  non-static cell of `dlRows(rs, a)` (Animated EN / AR, MVP video EN / AR; not-needed cells are not
  drawn). A designer link (`rs.tok.dd`, not view-only, not pm/ct) gets buttons, `data-a="dltick"`;
  others get the same chips as text. Ticked reads as Ready (green wash, tick), else Pending.
- **`dltick`** in `AV.click`: `rsset` with `dl: { key, id, on }`, the editor tab's own write; the
  page redraws from `r.rs.dl` and focus returns to the chip.
- **Counts**: each audience's head says "k of n ready" (every `dlRows` cell of its started designs,
  plus 3 or 6 for a planned branded design nobody has started); the section head says "k of n
  deliverables ready" for the phase. One sentence under it states the minimum (`.rvd-need`).
- **Quieter rows**: the look head lost its four step segments (label, then step and who has it);
  a Start tile shows only its title, the how-it-works line is its tooltip (CSS, `.rvd-lkc .rvd-ph`).
- **One column** when the side holds only the fold (`data-one` on `.rvd-cols`; the side is drawn at
  the foot of the main column). With an access request, or for pm/ct, the two columns stay.
- Verified on :8797 (seed, admin, Palm Springs Showcase): chips drawn; a real click ticked Animated
  EN (audience 1 > 2 of 12, phase 1 > 2 of 18), unticked back, focus kept; Preview as pm draws its
  gallery with no chips; 0 contrast failures on the new text in dark and light (each reloaded); no
  sideways scroll at 1440. **Not exercised:** a phone, the content team's and view-only pages, an
  unbranded look's chips, real Drive. The Google Drive bar at the top of the page is unchanged.

## Ad set settings, shorter (2026-11-27, branch home/streamline, by request)

`rsSettings`. The two tabs (Campaign | Plan), validation, the discard question and the sticky
footer are as they were; less is said and one switch is gone.

- **No Video switch.** The MVP video is in every campaign's minimum, so `d.video` is `true` in the
  dialog and a save writes it: an ad set that had it off gets its Video section at its next save.
  (`data-vidon` and `.rsp-vid` code is left, undrawn.)
- Lead: "For the whole campaign, and everyone working on it." (it spoke of links).
- Brand help is one short line per choice; the QR line is one short sentence.
- Plan: the phases help is one line about Broad; the count reads "n designs to make across k
  phases, each with its Animated version and MVP video".
- **Arabic by phase is folded** per audience tile: `details.rss-arpd`, its summary "Arabic in every
  phase" / "Arabic in 2 of 3 phases"; open state kept across the dialog's redraws (`arOpen`, a
  capturing `toggle` listener).
- Verified on :8797: both tabs draw; Cancel with nothing changed closes at once; the fold opens,
  stays open through a refused toggle (its lock message shows); a brief edit saved and showed on
  the page with the Video section; a changed name then Cancel asked Discard / Keep editing.
  **Not exercised:** a phone, a ticket's settings, real Drive.

# FEWER DRIVE TRIPS TO OPEN A PROJECT AND TO SAVE (2026-11-30, branch, not on main)

`dsApi1`'s `get` reads with `fast` (metadata and body at once) and reuses `dsResolve`'s read; a
write's `dsResolve` takes the project's ad set id (`review.rid`) from the cache and reads only the ad
set fresh (again from Drive if the ad set no longer lists the project); `rsset` names the file from
the metadata that read brought; `shareOpenLink` fetches all pictures at once. Open: 7 trips → 3.
Ad set settings › Save: 4 → 2. Details and numbers: `cas.md`, "CAS OPENS FASTER…".

# CARRY A DESIGN TO THE OTHER LANGUAGE, KEEPING ITS WORDS (2026-11-30, branch claude/loving-grothendieck-f52892)

By request: "a design was done on english, and arabic was generated, then revision was done on
english but arabic translation check is already done … what i need is to just carry over design
from english, or vice versa". Before, the only way was to delete the Arabic, make it again and send
it back through Translation. Decided with the user: whole project (every variant/page, every size);
new parts come with the source's words and are listed, Claude writing the Arabic for those lines
only; removed parts are dropped; the review step is never changed, Reopen is offered only when new
parts were added to an approved project; the button is in the Ad set tab's header. share-link.js only.

- **`carryTwin(rs, it)`**: the other language of the same market, audience and phase. `SP.carryOn()`
  returns it for a designer (`rs.tok.dd`) in a campaign ad set, else null; `adtRender` draws
  **Carry design to Arabic / English** (`data-a="carry"`, `adt-q`) beside Already approved.
- **`carryMerge(C, src, tgt)`** (local test handle `window.__carryMerge`): a copy of the source
  state; the target's `CARRY_KEEP` (pid, campaign, font, copyStatus, copyLog), its look's `fA`/`wA`
  and its `qr.rsq`; then every word component (`COPY_TYPES` + `cust`) takes the target's
  `CARRY_WORDS` (text, sub, chips, cols, f, serif) when the same id has the same type (and, for
  `cust`, the same field keys) on the same page. Carousel pages match by index; `s.modules` (pages
  without their own list) matches the target's `s.modules`. Returns kept / added (no match: a new
  id, a Turn into, a page the target lacks) / dropped (target parts the design no longer draws) /
  counts (chips or cols differ in number; the target's are kept).
- **`carryDesign()`**: flushes this tab's pending save (as rvStep does), `get`s the target by its
  own sid, merges, shows **`carryDlg`** (the summary, `.rnx-row` rows; the "Write the Arabic for the
  new parts" box for an Arabic target), then: `carryPhotos` (a slot whose stored hash differs is
  `putRec` into the target's store, a slot the design no longer has is cleared, `adstudio-qr` is
  never touched; the target's old pictures are fetched first for Undo, because dsPutRec reuses the
  file name), `carryClips` (a variant's `bgClip.f` copied into the target's Assets), `carryWriteAr`
  (arClaude → arTranslator on a sub-state of the added modules only), one `save` with
  `{kind:'design', text:'Carried the design from the English (n kept, n new, n removed)'}`, retried
  on a stale base, then the target's preview (`rvThumb(state, own photos)` + `thumb`).
  Done offers Open the Arabic/English, Reopen translation/copy check (`rvStep('copy-open:'+sid)`,
  only with new parts on an approved target) and Undo (saves the previous state and re-uploads
  the old pictures).
- **The same picture is recognised by the hash its own project stored** (`_sh.imgs[slot]`), or by
  hashing this tab's copy: a picture pulled from the store serialises differently, so hashing the
  local copy alone called an unchanged photo new and re-uploaded it.
- Verified on the Drive stand-in (:8791, signed in as a designer, a real campaign made from New ›
  A campaign, Arabic made with Make the Arabic, the Arabic hand-edited and marked Already approved):
  the English revised (styles, S/M/L, centred, gap, Scaling 83, order, Tags removed, a Body added, a
  third key fact, a new photo, and the hook's English changed); a real click on Carry design to
  Arabic → the summary (6 kept, Body new, Tags removed, key facts 3 vs 2) → Carry the design: the
  Arabic file's six kept parts' words identical byte for byte to before, its pid/campaign/font/
  copyStatus/copyLog identical, its design (state minus words and kept keys) deep-equal to the
  English, the English unchanged, the Body written in Arabic (Google Translate, since the stand-in
  has no Claude key), the item still approved, the open Arabic tab pulled it and drew it mirrored.
  The reverse (Arabic design → English) the same, with the English hook's "AED 2.1M" kept; Undo put
  the English state back byte for byte. Carousel merge checked through `__carryMerge` (page
  matching, Turn into as new, an extra page, a dropped part, a tag count). Whole-file diff: 243
  lines added to share-link.js, none on an artwork path; no studio file touched.
- **Not exercised:** real Google Drive; a real Claude call for the new parts (the stand-in has no
  key, so the Google fallback ran); a video background carry; the old share store (non-Drive ad
  sets) path; a phone width.
- **Known limits:** Undo re-uploads the target's old pictures from a downloaded copy, so they come
  back as the same picture under a new hash (other tabs fetch it once more); a video background the
  carry replaced is not restored by Undo (dsClipPut overwrote the target's file).

## Add video is one dialog (2026-11-30, by request)

"redesign the UI of this" (screenshot of the ad set page's Add video mid-upload, routed from the
Inbox; the user called it CASV). Mock https://claude.ai/artifact/838PRDno1FKP5aNP633oDN, approved
"Yes, build it". Architecture PDF Revision 1.94.
- `vidAdd(id, rs, by, after, rep, want)` is the whole flow; `vidAddFrom` and the first chooser are
  gone. "Make a new one in CASV" is the last tile of the From CASV list; it runs the old logic
  (`casvEnsure`, the QR on CASV's inbox, `#new=`, a 3 s outbox poll) and the new video lands in the
  list, picked, without closing the dialog.
- Layout: header band (`.vda-h`: icon, title, "MVP video · <ad set>", ×), Name + Audience in one row,
  `.vda-seg` switch (From CASV with a count | Your files), poster cards (`part=poster` from the outbox,
  object URLs revoked on close), two shaped drop slots (`[data-slot]`, native file drop — these are
  OS files, not an in-app drag), a per-file checklist while saving (`[data-row]` wait/run/done/skip,
  indeterminate bar: `dsUpsert` has no byte progress). The footer line (`.vda-st`) says what is
  next when there is no message. Add is disabled until a video or both files are chosen.
- Opens on From CASV when CASV answered; on Your files when it did not, or when the video being
  replaced was added from files. Close and Escape do nothing while saving.
- Choosing flags a wide Reel or a tall Square at once; the save still refuses a wide Reel.
- Verified on share-dev :8793 with the real CASV outbox (8794, read only): add from two files, add
  from CASV with a 119 MB `.casv`, Replace titled and filled; light and dark contrast; 375 px bottom
  sheet. Not tried: Safari, a drop from Finder, CAS's Ad set tab, the live site.

## The ad set page: MVP video on every ad set, tick boxes, no empty band (2026-11-30, reported)

Three reports from the user via the Inbox (on the live site, current main):
- "the place holder is not set to create an MVP video": `vidOn` waited for `rs.video.on`, which
  only a settings save sets since 28f1ec5 took the Video switch out — ad sets made before it (their
  DAMAC Hills Lilac) showed no video section at all. `vidOn = rs => !!rs` now; the section is
  headed **MVP video**, its placeholder says **Make the MVP video** (**Add another video** once one
  exists) and opens the same Add video dialog.
- "make these controls more obvious": the Also to deliver chips (099d288) were grey labels. A
  designer's chip is now a card-coloured button with a ring and a 16px check box, the lead says
  "· tick when delivered", ticked fills green. Read-only chips (PM, CT) keep the dot.
- "why the stats are not showing?": the four step counters left the phase card in 9545064 ("counters
  out", streamline) but `.rvd-now`'s top hairline stayed, so the card showed an empty band between
  two lines. `.rvd-phs+.rvd-now` drops it. The user then asked for the counters back ("Yes, bring
  them back", Rev 1.96): `steps` sits between the tabs and Waiting on again, drawn only when the
  phase has audiences (an empty phase keeps the single line).
- The "Open in the studio" box over a tile is the browser's own tooltip (a `title`), not ours.

## A design made outside CAS (2026-12-04, by request)

"on CAS, give option to upload on an adset a design created from outisde CAS". Plan agreed with
the user first ("Yes, build it"): same steps as a CAS design, one slot per Meta shape, files in the
audience's Drive folder, the package carries them.
- **It is an ad set item**, not a side list like Video: same cell (phase, market, audience,
  language), same `design` / `copy` / `task` / `to` fields, so Send to…, copy check, approval,
  Undo, Change audience, Remove, rsAuds and dlRows all work unchanged. The item carries `ext: 1`.
- **Its file is a stand-in project**: `<name>.outside.json` in the cell's own folder
  (`<Market>/<Audience>/<Language>`), app `provident-outside-design`, `state: { campaign, outside: 1 }`,
  `ext: { name, files: { sq|pt|st|ls: { f, name, w, h, bytes, type, mp4?, mp4Bytes? } } }` and a
  normal review block (rid, sum with `ext: 1`, thumb, log). Every read of a project file (rsget,
  rsinfo, dsResolve, Remove's dsTrashProject, Change audience's dsMove) works on it as is.
- **The images are named like CAS exports** beside it (`<name>_Variant A_feed.jpg`, `…_Portrait_3x4`,
  `…_Story`, `…_Landscape_1.91x1`, animated `…_Story_animated.mp4`), so a synced folder reads as
  exports too. `.outside.json`, not `.adstudio.json`, so nothing opens it as a project.
- **op `rsext`** (designer only): a new one takes `cell`, a replace takes `sid`; uploads with
  dsUpsert (overwrite by name), trashes what a replace drops (a removed shape, a .png replaced by a
  .jpg, a removed MP4), renames the stand-in when the name changes, logs on both files. The
  thumbnail is drawn in the page (320 px tall JPEG of the first shape).
- **The window** (`extAdd`, Tracker's ad set page only): **Upload** beside each Start slot (`.rvd-phw`),
  the tile (`data-a="extopen"`, tagged **Made outside CAS**, no ext icon) reopens it as **Replace
  the files**, read from Drive first. Built on Add video's `.vda-*` chrome plus `.xda-*`. A shape
  off its ratio by more than 3% is flagged "Meta may crop it", never refused. Animated MP4 only on
  the Feed and Story (where CAS animates).
- **RV.build** gives it a stand-in json and a `Variant A` folder of its Drive files (lazy, sized from
  the stored w × h), so the Ad sets window and RV.download read it like any design; `extMp4` maps
  an image to its MP4 for the package's `Animated/`. RV.projOf returns null (no studio to open).
- **Not done to it**: rsdup (Copy designs to another market) skips it; AV.heal never redraws its
  preview (the heal drew a blank CAS state over it and marked it stale for having `sum.anim`);
  opening its sid link in the studio says it has no project.
- **CAS**: `asXOnly()` — an audience holding only outside designs shows its images even in the
  words view (the content team's default), and the words editor says the words are in the images.
- Verified on share-dev :8797 with the Drive stand-in: upload 3 shapes + a Story MP4, wrong-ratio
  warning, replace (add Horizontal, remove Portrait — trashed on Drive), PM window tiles, the zip
  (Static/ three images, Animated/ the MP4, byte sizes match), the content team's view, Send to
  copy check, light and dark. Not tried: Safari, a real Finder drop, a real MP4 playing, the live site.

## Add video: "Failed to fetch" on a big Reel from CASV (2026-12-04, reported)

The user, via the Inbox: "fix this" (Add video from CASV, The Grounds by Aldar, a red "Failed to
fetch"). The helper's log (`~/Library/Logs/Provident/casv.log`) showed `GET /api/outbox/file?…
&part=9x16` answered 200 and then `BrokenPipeError` while streaming: the page dropped the 57 MB read
part-way, every time about 4 s after the dialog opened; the Square was never asked for. Successful
adds the same morning read both sizes in the same second. Not reproduced afterwards from the same
Chrome (the whole file in 35–114 ms, on the live Tracker page too). The likely cause: the read was
`r.blob()` into one 57 MB Blob (and the Square's, the 97 MB `.casv`'s, then a copy of each for the
upload), and Chrome keeps Blobs in one store for the whole browser, shared with CASV's own tab and
its video media. The disk was 97% full (7 GB free), so that store has little room to spill to.
Unconfirmed (chrome://blob-internals can't be opened from the tools).
- `casvRead(id, part, label, onBytes)`: reads the outbox file with a stream reader into page memory,
  joined once into a Uint8Array (no Blob), shows "n of m MB · from the Video Studio", checks the
  length, retries once; a 404 says to send it again.
- `dsPutBig(parent, name, body, type)`: create empty, then a media upload (as `dsClipPut`), overwrite
  by name; takes a File, Blob or Uint8Array. Add video uses it for both sizes and the `.casv`.
- One file at a time: read, upload, let go, then the next (it used to read both before uploading).
- Every failure names its step: "Taking the Reel 9:16 from the Video Studio failed: the connection
  dropped …", "Uploading the Reel 9:16 to Drive failed: …", "Opening the ad set's Video folder on
  Drive failed: …", "Saving the video to the ad set failed: …" (`vdaWhy` turns a bare "Failed to
  fetch" into "the connection dropped"). A failed row turns red (`data-s=bad`).
- Verified on share-dev :8797 with the real outbox (read only): From CASV with the 57 + 56 MB sizes
  and the 97 MB `.casv`, byte-exact on the stand-in, about 1 s; a read that drops once recovers; a
  read that keeps dropping and a dropped Drive upload each name their step; Your files with the
  same two MP4s. Not tried: the live site with real Drive. serve.py (video-studio) unchanged.

## Deliverables are counted, not ticked: Also delivers in the phase strip (2026-12-04, by request)
The user did not see why the "Also to deliver" tick boxes (099d288 / b158b43) sat under each design:
"i still dont understand whats the purpose of these tick boxes below", "but why are they on single
design set?", "i remember an instruction i gave, that MVP doesnt need to have arabic at least for
now", then, on the phase strip, "shouldnt it be included here? then it auto updates what
deliverables are ready on this adset?". Three faults: MVP video AR was drawn against the
English-only rule of 2026-11-21; Animated EN stayed unticked beside a design's Animated badge; and
the MVP video repeated on every design though there is one per campaign. Mocked on the live page
first (the user's "Yes, build it").
- **`dlRows(rs, a, an)`** now has two rows, Static and Animated. Animated is on when a project of
  that language has its badge (`an`: sid → true, from `sum.anim`) or a hand mark in
  `rs.dl[key]['anim-ENG'|'anim-ARB']` (cell `auto` / `hand`). The video row is gone; old
  `video-*` ticks stay in rs.dl and nothing reads them.
- **`dlVid(rs)`**: the campaign's one MVP video, done once `vidList(rs)` holds one.
- **Ad set page** (`AV.detHtml`): `anM` merges `d.anim` and each `proj[sid].sum.anim`. Under the four
  steps, `.rvd-also` "Also delivers": Animated on/n over every started design's cells and
  "MVP video · English" 0/1 or 1/1 (`data-i="3"`, green). Per audience "k of n ready" counts
  Static + Animated (a planned design owes 2, or 4 with Arabic); the section's total adds the
  video once. `dlChips` and its row are gone; `.rvd-need` reads "…and an Animated version. The
  campaign delivers one MVP video, in English. The counts above update by themselves."
- **Outside PDS**: the tile's ⋯ menu has **Mark as animated** / **Not animated** (`anMark`, the same
  `dltick` → rsset dl write) only for a design with no badge of its own; the hand mark shows the
  same Animated badge (`anBadge`), its title naming who marked it.
- **All work** (`dlv` from the inbox rows): `video` is `{ e: [0|1, 1] }` once per ad set (it was
  one per design); `anim` follows the badge or hand mark. index.html already treats video as
  English only (TK_EN), so it needed no change.
- **CAS's Ad set tab** chips (`.adt-dl`): Static and Animated only; the open project's own badge
  (`rvSum().anim`) counts at once; a badge-ticked chip is not a button.
- Verified on :8797 (seed, admin): Samana — Animated 0/2, MVP video 0/1, 0 of 7; a real click on
  ⋯ › Mark as animated → 1/2, 1 of 7, the badge with "marked by"; Palm Springs Showcase — MVP video
  1/1 with its video, a project given `sum.anim` in the Drive stand-in → Animated 1/2, no Mark item
  on it; All work's dlv video `[1,1]`; light and dark. Not checked: CAS's Ad set tab chips (the
  editor opened onto Projects on the test server), Safari, the live site.


## Pictures that fail to reach Drive no longer cut a project off its ad set (2026-12-10, reported)

Reported via the Inbox: "images are disappearing, and sometime i save but it doesnt go to the adset",
then a screenshot of Equinox Residences Abu Dhabi by Modon stopping at **Load the pictures ·
Failed to fetch**. Read off the real Drive (read only): the English project's six picture files
were all there, but in the user's Chrome every `alt=media` download of a picture failed with a
bare network error while the JSON reads of the same moment went through; ten minutes later all
of them downloaded fine (12 of 12 in a row, 16 in parallel). So Google Drive's picture transfers
fail now and then on this network, and three code paths could not survive one failure:
- **Make the Arabic left an orphan.** `dsReview` writes the project file, then each picture, then
  the ad set's item. In Local/Broad/Arabic there was a project file created 10:40:59 at rev 1 with
  no pictures and no Assets folder, and the ad set listed only the two English items: the first
  picture upload had failed. By then the tab was already the Arabic copy (new pid) and had left the
  English link, so nothing it saved reached the ad set, and a retry was refused ("This folder
  already holds…").
- **A save dropped a picture.** `shSave` took the slots off `S.dirty` before uploading; an upload
  that threw was never tried again, the next save wrote the state without it, and reopening lost
  the photo (or brought the old one back).
- **One failed download stopped the whole open** (the screenshot).

Fixes, `share-link.js` only:
- **`dsRetry`**: `dsPutRec` and `dsFetchRec` try three more times (0.8, 2, 4 s) on a network error
  or 429/5xx; no access / not found fail at once. Both are idempotent (dsUpsert overwrites by name).
  The project file's own create/write is not retried (a repeated create could make a second file).
- **`dsProject` takes over its leftover**: a single file of the same name whose `review.rid` is this
  ad set and that no item names is overwritten and reused, never a second file; anything else is
  still the 409.
- **`shSave`** puts every slot of a failed attempt back on `S.dirty`.
- **Make the Arabic / next audience** (`rsNext`): a failure after the tab became the new project
  shows **Try again** beside Close (`busyDlg.fail(t, again)`), which repeats only the save into the
  ad set. Drive ad sets only (the old share store would make a second link).

Verified on the Drive stand-in (:8798) with `window.fetch` failing Drive uploads, by calling
`dsReview` / `shSave` on a stub studio from the home page (the stand-in's link open reloads the tab,
so the full UI path was not driven): all picture uploads failing reproduced the live leftover exactly
(rev 1, no pictures, not in the ad set, 4 tries in 6.9 s); the retry with two failures took the
leftover over (one file, item added, both pictures in Assets, tab bound to it); a save whose upload
failed kept the slot dirty and the next save put the photo on Drive (same hash). Try again shown and
re-armed. **Not exercised:** real Google Drive, the download retry on its own, a real click on Make
the Arabic. The live leftover (Equinox Local/Broad/Arabic) was left as it is: Make the Arabic run
again after this lands takes it over.

## THE AD SET PAGE, THIRD PASS (2026-12-11, Revision 1.121)

By request ("keep visual but try different layout"; tiles "too much"). The page is one column: the
hero, then the phase panel as a wide band (phase figures in a row, Also delivers in its own column
after a hairline, Waiting on beneath), then the Brief as a section (label column + the brief in two
text columns, no max-height). A project tile is a quiet row on a hairline: thumb, language + state,
**Send to…** as a 32px round outlined arrow (its name in the `title` tooltip, label visually hidden),
and ⋯. An empty "Not needed" slot draws no box. At ≤1024 the band and the brief go to one column.
All in `home.css` under `#cas-host .rva`; share-link.js only gained the `title`.

## AN OLDER COPY OVERWROTE THE FINISHED DESIGN (2026-12-16)

Reported: "this was suppose to be branded, but for some reason when this is downloaded as a package
it turned to unbranded" (The Grounds by Aldar, Teaser · Local · Broad · Design 2, English). The
package was right: it drew the project as saved. The file's log showed revision 48 (14 Dec, branded,
project logo, 3:4 and 1.91) followed by revision 49 at 16:45 GST, which was the 12:50 version again:
Unbranded on, no logo, 1:1 and 9:16 only.

**Cause.** A project has several copies: each workspace's own, its Recent card, a saved file, other
browsers. `shRejoin` merged whichever was opened over `provident-share-pid:<pid>`'s base, the last
state the COMPUTER had synced, or over Drive's own state when it had none. Either way an old copy's
differences read as edits just made and won. `shareInit` had the same hole for a Recent card opened
in the tab already following that project. Which browser or computer sent revision 49 is not known;
the main Chrome's own records stop at 48.

**Fix.** `state.shB` (in `LOCAL`, so never sent; left out of both `strip()`s) names the version a copy
was last in step with: `markOf(canon(base), picture hashes)`. `shMark` keeps it current (start, save,
pull, every tick). On reconnecting:
- mark = the computer's record, or = the link's version now: a three-way merge as before, so edits
  made offline survive, also beside someone else's;
- anything else, or no mark (every copy from before this): the link's version opens, its pictures
  too, nothing goes up, and the older copy is one Undo away. The flash says so.
- in a tab already following it, with the link unreadable: it follows from revision 0 with this copy
  as the base, so the first read brings the newer version in.
`shMark` skips the state `shApply` is replacing (`_shWas`): marking that one would have stored the
OLD state under the NEW mark.

**Tested** on the stand-in, against the pre-change files: old code put the morning copy over the
finished one (rev 2 to 3); new code kept it, from another window, in the same tab, with no stored
base, with an older photo, offline first, on a Drive file, and in OPS. Offline edits, alone and
beside another person's, still went up. Plain reloads are untouched.

Not done: two projects of the same ad set (New Banner Copy, Broad and Broad · Design 2, Arabic) are
Unbranded on purpose or by a click; their logs show no older copy. Nothing warns when a project in a
Provident ad set is on the Unbranded look.

## AN OLDER COPY WRITTEN BACK BY ANOTHER PAGE (2026-12-18)

Reported: "go on Seed Residences by Modon adset on design 2 and 3 english i save a different design,
but the design saved was different, roll back the changes for 1:56". Read off Drive's revisions of
both project files and their picture files (the Drive connector cannot download a revision; the
Drive API with the page's own token can, from any page on the PDS origin):
- Design 2 EN: rev 24 saved 13:49:01 GST (partner logo added), then 13:49:04 a write with rev 23
  and a new preview put the older file back. Design 3 EN: rev 17 saved 13:57:37 (photo replaced),
  rev 16 written back the same second, again with a preview.
- After that each editing tab was stuck: its S.rev (24 / 17) was above Drive's, `shPull` returned
  early on a lower revision, so every save was stale for good. Each try uploaded the pictures again
  over the same Drive files (Assets/background-variant-a.webp is overwritten in place): Design 3's
  photo file was rewritten every ~25 s from 14:00 to 14:05 while its project file stayed at rev 16,
  so the file's record (hash) named the night photo and its picture file held the pool photo.
- The work from 14:00 to 14:05 survived only in that computer's Recent card.

**Cause.** `dsQueue` serialises one page's writes, but `save` and `thumb` each read-modify-write
the whole project file, and a SECOND page on the same project (another CAS tab, the home's preview
healer) has its own queue and cache. It read the file, CAS saved, and its write landed after.

**Fix** (share-link.js):
- `dsStill(fid, v)`: `save` and `thumb` re-read Drive's `version` right before `dsWrite`; if it
  moved, they read again (up to 3 tries; a preview gives up quietly). They work on a copy of the
  cached file, so a retry never sees its own half-made change. Drive has no compare-and-set on
  content, so the gap is narrowed to one request, not closed.
- `shRegress(d)`: a Drive project whose revision is BELOW the tab's (from `shPoll`, `shPull` or a
  refused save) means this tab holds the newer version. It takes Drive's revision and state as the
  base, marks every picture slot whose hash differs (or that Drive has and the tab removed) dirty,
  and the next save puts the tab's state and pictures on top; the log shows what the older copy
  undid. `S.regressed` is cleared by the next successful save. Only for Drive ids (`isDs`): there a
  read is never older than the page's own last write (`dsRead`'s `_w` guard).
  Caveat: someone restoring an older version by hand in Drive's own Manage versions, while a CAS tab
  is open on it, gets that tab's version put back. Restore with a higher `review.rev` (as below).

**Tested** on the stand-in (8798), two pages: page B's preview write with its content read held
2 s, page A saving in that gap. Pre-change file (served as `_PRE`): A saved rev 5, the file ended
at rev 4 without A's change. New: rev 4 kept, B's preview on top. Then CAS open on a project: an
older copy written over its rev 6 by another page was put back within 10 s with no new edit; the
same with a photo (the photo record came back); later saves carried on (rev 8, no error).

**The restore** (the user chose from a board of previews: 2C, 3B). Current revisions of the two
project files and three picture files were pinned (keepForever) first. Picture bytes were written
back from their own Drive revisions (Design 2: the balcony photo its stuck tab was uploading
13:51–13:55; Design 3: the wide pool photo of the lost 13:57 save, and its 9:16 as at that save),
then each project file got the lost save's state and imgs with NEW `h` values (so every copy
fetches the picture again: `fetchRec` reads by `f`, `h` only marks a change), `review.rev` above
any copy's (25, 18) and a log note. Verified in CAS on the live site; the user went on editing
Design 2 a minute later.

## One Done: Already approved merged into Send to… › Done (2026-12-23, Revision 1.151)

Commits 80879f0 (code, guide, Grok bot, help) and bb357e0 (architecture PDF). Reported with two
screenshots: for an ad signed off outside the review the designer pressed **Already approved** (tile
⋯ menu) and then still had to confirm **Mark done** in Send to…, "im not sure why you need to press
them both". The user picked the merged Done over keeping Already approved in the ⋯ menu.

**Why they merged.** Both recorded one fact: the ad needs nothing more from the content team.
`approved` already set design + copy, so the audience counted as ready to run (`rsAuds` d1/d2,
`lgDone`, PM's download); the tile still read "Copy approved" and the button "Send to…", and Send to…
› Done only added `task:done`, a second Roam "done" note and a second log line. Done on an unapproved
project was also a second, unlabelled bypass of the content team.

**What writes the approved state now.**
- **`stoAct(it, 'done')`** is `approved` when `!it.copy`, else `task-done`. Send to…'s Done row says
  "Signed off outside the review: skips the content team's check" and its inline ask names the bypass;
  one confirm. `rvStep` skips `APPROVE_Q` when the dialog already asked (`pre`).
- The legacy rows (`itemActs`: the review panel, RsView) keep the bypass, renamed **Mark done**.
- Drive store log: "Marked it done — signed off before the review". The KV share store
  (api/share.py) is untouched and still logs the old text.
- **Approved is done**: `itState` reads **Done** for `it.copy` with no open task; `sendToDlg`'s `cur` is
  `done` then (Here now). `lastSend` reads an `approved` entry as a Done receipt (with Undo).
- **Gone**: Already approved in the ad set page's tile ⋯ menu (and its `approve` handler) and in the
  Ad set tab header (`adt-q`).

**What was kept, and why.**
- **Mark done on an open task** (Arabic, Animated, MVP video): it records a different fact, that the
  designer's task is finished (`task-done`).
- **The one confirm**: the bypass skips the content team's check, so a mis-click must not do it silently.
- **Send to… on an approved project**: it still goes on to Arabic, Animated or Video, or reopens the check.
- **OPS posts** (`isPost`): their own `approved` path and `POST_*_Q` confirms are unchanged.
- **Stored data**: no new fields, so existing ad sets on Drive read as before. Records with `copy` and
  no task now read Done instead of "Copy approved".

**Verified** on the Drive stand-in (:8798, seeded; an In design English project): ⋯ menu = Change
audience / Mark as animated / Remove; arrow › Something else › Done › Mark done → tile Done, the
audience on to its Arabic, one Activity line, one Roam attempt; reopened in dark, Done is Here now.
ngrok served the new share-link.js the same morning. **Not run**: the CAS editor's Ad set tab (the
editor does not open on the dev seed), real Drive, Roam.

## The review pages have a way back (2026-12-23)

The content team's and performance marketing's pages (`RV.pmHead`) had no way out but the browser's Back, and an
emailed link had none at all. **My work** stands before the title (`asHomeOn`, `asHome` → `RV.goHome`), which
saves words typed a moment before (`aeFlush`, then `RV.save` until nothing is pending) and asks only if a save
failed. The role was said twice (the line over the title and a pill beside it); the pill is hidden where the
line shows. On a phone the audiences are a strip under the title and the page has the whole width.

## The door in front of the server (2026-12-24, Revision 1.174)

The live address is behind ngrok's own Google sign-in, before any request reaches PDS. When it runs out every
call is answered 302 to another origin. A plain `fetch` fails there with a bare TypeError, the same as a dropped
connection, so both studios said "Check the connection" and **Try again** could never work.

`access.js` asks with `redirect: 'manual'` (`accstatus` and every `post`): `type === 'opaqueredirect'` is the
door (`shut()` sets `A.door`). A refusal with no words of PDS's own asks `accstatus` once more, in case the door
answers a POST with a bare 401. The gates then say **Your sign-in has ended** with **Sign in again**, a reload.
A closed check is still a closed door: nothing opens that did not open before.

Tested with a stand-in for the door (a proxy that redirects to a second origin, whose button lets you back in
without the #): Home and both studios, a project open in OPS coming back as it was, the server not answering, a
503, a bare 401. **Not run**: ngrok's real sign-in running out.
