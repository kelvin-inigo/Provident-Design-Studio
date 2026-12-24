# Video Studio — prototype (branch `video-studio`; merged into main 2026-12-08 by request)

Merged into `main` on 2026-12-08 ("merge video-studio into main"), so the page is on the site too.
It still needs `tools/video-dev/serve.py` on the designer's Mac for generation, the outbox and the
inbox. The installer (`casv-local.sh`) follows `main` since 2026-12-24. Older lines below
that say "local only" or "never pushed" describe the branch before the merge.

Started 2026-11-12 by request: a simple video editor beside CAS and OPS. Lives in a worktree
(`.claude/worktrees/video-studio`); nothing in CAS, OPS or the shared scripts was changed.

| file | what it is |
|---|---|
| `Provident Video Studio.html` | the page; its chrome is `design-system/` (`pds.css`, `skins/casv-skin.css`, `skins/casv-phone.js`) over `video-kit.css`, the few rules it still used from the old kit |
| `video-studio.js` | the whole editor (plain JS, no DC) |
| `video-dev-logos.js` | a COPY of `CampaignStudio.DEV_LOGOS` — regenerate from CAS when that list changes |
| `video-icons.js` | Material Symbols Rounded wght300 paths for the chrome |
| `tools/video-dev/serve.py` | static server, port 8794 (`python3 tools/video-dev/serve.py`) |

- **Sizes: Reel 9:16 (1080×1920, margins 100/260/100/460) and Square 1:1 (1080×1080, margins 80)** — only these two, by request.
- **Tracks:** Text, Logos, Video, Music, Sound. The Video track is magnetic (clips sit end to end;
  trim an edge, drag to reorder, S cuts at the playhead). The others are free, snap to edges and the
  playhead, and stack into lanes when they overlap.
- **Text** follows the Reel thumbnail (`RCV`): headline Regular 400 on Small–Jumbo (140/1.2 … 168×1.2),
  −0.046em, one lead; it steps DOWN the scale to stay under 42% of the canvas. Eyebrow tracked caps 500,
  sub line Light 300. Wash under the copy only. Effects: None, Fade, Rise, Line by line, Word by word,
  Focus pull in, Focus pull out, Parallax push in, Parallax drift, Glued to a surface, Standing in the scene, Pinned to a point,
  3D swing in, 3D tilt back, 3D fly in, 3D card turn
  (2026-12-08, see "Text motion: …").
- **Collaboration logo** = CAS's co-brand lockup: `StudioBase.CO` ratios, laid out from the mark's ink
  box, Match canvas / Original. Logos added here are kept per computer in `provident-video-dev-logos`
  (localStorage on this origin — NOT CAS's `adstudio-dev-logos`, which a different origin cannot read).
- **Canvas reads `ART` literals only**, never a `--ps-*` token.
- **Playback:** one master clock; every `<video>`/`<audio>` element is slaved to it and runs through a
  WebAudio gain (volume, fades, and the export mix share that path). The clock holds while the active
  clip is seeking; the next clip is pre-rolled 1.2s ahead.
- **Export records in real time** (`canvas.captureStream(30)` + the mix into `MediaRecorder`), MP4
  (H.264/AAC) where the browser supports it, else WebM. The tab must stay in front. A frame-exact
  offline export would need WebCodecs and a muxer — not built.
- **Storage:** the project is JSON in localStorage (`provident-video-project`); uploaded files are blobs
  in IndexedDB (`provident-video`). One project at a time; no Drive, no sign-in gate, no Recents.
- The Browser pane's launcher cannot start a server from inside `.claude/worktrees` ("Operation not
  permitted"); run `serve.py` from a shell instead.

## Second pass (2026-11-12, from the first test)

- **Scrubbing.** The playhead line is a 13px grab strip the full height of the timeline (it used to be
  grabbable only on the 24px ruler). Scrubbing lands on whole frames (1/30) and is magnetic to the start
  and end of every clip and item (`magnet()`, 9px). A click on the video clip moves the playhead to the
  click; a click on any other item moves it only if the playhead is outside that item.
- **Track labels are `position:sticky`** — an `absolute` after it used to win, so they scrolled away.
- **Graphics.** The track is called Graphics. Any uploaded image can be placed (Logos tab), and an image
  dropped on the video becomes a graphic, not a photo clip, once there is a video. A graphic placed at the
  very end steps back so it is on screen. Colour per graphic: Original / White / Navy (`flat()`).
- **Lockup colour.** "Match canvas / Original" looked dead because four of the five developer files are
  already white. The wordmark now has Colour White / Navy and the partner is Match wordmark / Original,
  so the control visibly does something for every file.
- **Drag guides and the Reel overlay** (`.vs-guide`, a DOM layer over the canvas, never exported) were
  added by a Side chat session in the same pass: safe-area bands, the Reel interface in outline, centre
  lines that light on lock, edges magnetic to the safe area, Alt frees it. The phone button in the
  transport keeps the overlay on.
- **Layer colours**: Text violet, Graphics rose, Video blue, Music green, Sound amber — a bar on each
  track label and the same colour on its items (`--tc`).

## Third pass (2026-11-12)

- **Placement preview** (top bar › Preview): CAS's phone frames and Facebook / Instagram chrome, ported
  by `tools/video-dev/build-preview.py`, which reads CAS's `.mk-*` rules and phone template and writes
  `video-preview.css` and `video-preview.js` (both GENERATED — rerun the script when CAS's preview
  changes, never edit them). 9:16 shows Reels + Story, 1:1 shows Feed. Each phone holds a
  `<canvas class="mk-shot">` the editor mirrors the live canvas into (`pvMirror`, called from `draw`),
  so the video plays inside the phones.
- **Scrub lag, the real cause.** The paused tick ran `sync(); draw();` — so a moving scrub started the
  NEXT seek before the frame that had just arrived was painted, and the picture only caught up when the
  pointer stopped. It is `draw(); sync();` now. Measured with `VideoStudio.stats.seeked`: ~27–30 new
  frames a second while sweeping the 1080×1920 test file, every source frame on a slow sweep.
- **Logo colour is one switch** (Logos tab › Logo colour): Match wordmark / Original. It sets the
  collaboration logo AND every placed graphic (`l.tint`), and a new graphic takes the current setting.
  **A logo on a flat background is keyed** (`keyed()`): when every edge pixel is opaque and the four
  corners agree, the background colour is removed so the mark can be painted; the lockup then measures
  the keyed mark's ink box. A photo (corners disagree) is left alone.
- **Brass highlight in text**: `**marked**` runs print in `ART.brass` #B0905C (headline and the line
  under it; it can start inside a word and run across lines). The Headline field has a Brass highlight
  button that wraps the selection, or the word under the caret, and unwraps on a second press.
  By request — the same exemption OPS records for its brass highlight.
- **The wash is the brand navy** (`ART.wash` 26,41,66), under text and behind the lockup.
- **The preview always shows Feed, Reels and Story** (by request, same day). A 9:16 in the feed is the
  centre 4:5 crop, as Meta does — which cuts off a wordmark at the top margin (260 < the crop's 285);
  a 1:1 in Reels and Story sits centred on black.

## Photos to video with Higgsfield (2026-11-12)

By request: a photo clip can be animated with a directed camera move, the way Higgsfield's Cinema
Studio offers them. **The studio never talks to Higgsfield.** It queues; Claude generates.

- **Picker** on a photo clip (inspector › Animate with Higgsfield): ten moves in `MOVES` (Push in,
  Pull back, Pan left/right, Tilt up/down, Crane up, Orbit, Slide, Hold), a length (5 / 8 / 10 s) and
  an optional extra direction. In Cinema Studio a move is a phrase in the prompt, so each move is one
  phrase and `MOVE_BASE` is the fixed real-estate prompt around it. **The studio writes the whole
  prompt** so the skill decides nothing — that is what keeps a run to a few short tool calls.
- **Send to the animate queue** renders the photo exactly as the clip frames it, at the video's size
  (so the generated clip drops in unreframed), and POSTs it to the local server.
- **The queue is `_animate/`** (git-ignored) served by `tools/video-dev/serve.py`:
  `POST /api/animate/job` · `GET /api/animate/jobs` · `POST /api/animate/placed` · `/cancel`.
  `<id>.json` (status queued → working → done / failed → placed), `<id>.jpg`, `<id>.mp4`.
- **The skill** is `.claude/skills/animate-photos/` (`/animate-photos`): reads the queue with
  `scripts/animate.py`, shows the credit cost and waits for a yes, uploads the frames, generates with
  `cinematic_studio_video_v2` (start image, sound off, std), waits, and runs `animate.py done` which
  downloads the MP4. It is told not to look at the photos or the results.
- **The studio polls every 4 s** while a clip is queued or generating (`animWatch` / `animPoll`),
  loads the MP4 into the library, and points the SAME clip at it (in 0, out = its length, muted).
- Tested end to end with a stand-in MP4 for the result — **no real Higgsfield generation has been run
  through it yet**, so the result URL's shape and the model's settings are unproven.
- The main checkout has a symlink `.claude/skills/animate-photos` → this worktree's copy, so the
  skill is listed in sessions started from the main folder. Untracked there.

## First real Higgsfield run (2026-11-13)

One photo went through `/animate-photos` end to end: queued from the studio (Push in, 5 s, 9:16),
`cinematic_studio_video_v2` with `start_image`, `sound: "off"`, `mode: "std"`, and the studio
swapped the clip on its own (job file ended `placed`).

- **Cost: 5 credits** for 5 s std. `get_cost: true` works without an upload.
- **About 2.5 minutes** to generate one clip.
- **The result is 720x1280**, not 1080x1920, and 5.04 s long. The compositor scales it to fill, so
  it is softer than native footage. A sharper result needs another mode or an upscale; not tried.
- `jobs_wait` returns the MP4 as `result_url` (a plain cloudfront link `animate.py done` downloads).
- The server filled `genre: auto`, `speedramp: auto`, `multi_shots: false`, `cfg_scale: 0.5`.
- Nobody has judged the motion yet: whether "Push in" reads as a push in is still the user's call.

**Pro mode (same day):** `mode: "pro"` returns **1080x1920** (5.04 s, about 21 MB against 8 MB) for
**7.5 credits per 5 s** (15 for 10 s; std is 5 and 10), again about 2.5 minutes. The photo clip's
inspector now has **Quality: Draft 720p / Full 1080p** (`genMode` on the clip, `mode` in the job,
read by the skill; a job without one is `std`) and a credit estimate (1 or 1.5 per second).

**Model choice (same day):** the user's own Higgsfield habit is Seedance 2.5, 10 s, 1080p, High
bitrate (160 credits). The photo clip now has **Model: Cinema Studio / Seedance 2.5** (`genModel`
on the clip, `model` in the job). Seedance goes as `mode: "omni_reference"` with `start_image`,
`generate_audio: false`; Draft = 720p standard bitrate (7 credits/s), Full = 1080p high (16/s; bitrate
and audio do not change the price). Priced with `get_cost` only: **no Seedance clip has been
generated through the skill yet**, so its `start_image` round trip is unproven.

**Name (2026-11-13):** the user calls the Video Studio **CASV**. Use it in replies; file names are unchanged.

**Seedance only (2026-11-13, user: "all needs to run on seadance"):** the Model choice is gone;
CASV always queues `seedance_2_5`. Quality stays Draft 720p (7 credits/s) / Full 1080p (16/s).
The skill's table still lists Cinema Studio for old jobs. Kling was priced but never built in.
A real Seedance run through the skill is still unproven.

**Three models again, and Generate now (2026-11-13, by request):** Model is Seedance 2.5 (default) /
Kling 3.0 / Cinema Studio (`GEN_MODELS` in video-studio.js holds ids and credits per second:
7/16, 1.25/1.5, 1/1.5, sound off). **Generate now** runs Higgsfield's command-line tool from
`tools/video-dev/serve.py` (`@higgsfield/cli` 1.2.2, installed globally with npm; `higgsfield auth
login` is the user's step): `/api/animate/cost` prices the job (`generate cost`), the page shows
"This will spend N credits" with Generate / Cancel, `/api/animate/run` starts a thread that runs
`generate create`, `generate wait`, `generate get`, downloads the MP4 and marks the job `done`; the
page's existing poll places it. Send to the animate queue (the Claude skill) is unchanged.
UNPROVEN until the tool is signed in: the param flag spelling (`--aspect_ratio`, `--bitrate_mode`,
`--generate_audio false`), the JSON shapes (the server only regex-reads a UUID, a credits number
and an .mp4 URL), and any real run. Kling's output size is not measured.

**Tool signed in and priced (2026-11-13):** `higgsfield auth login --port 8766` — the default 8765 clashes with a Logitech service on [::1]:8765, so Safari hands the callback to Logitech and the login times out. One workspace (Private) must be selected once with `higgsfield workspace set <id>`. Param flags are the model param names as written (`--aspect_ratio`, `--bitrate_mode`, `--generate_audio false`); `generate cost --json` answers `{"credits": N}` (Seedance 720p 5 s = 35, Kling std 5 s = 6.25, matching the connector). Generate now reached the confirm step in the page and Cancel cleared it. A real run through the tool (create, wait, get, download) is still unproven.

**Generate now proven (2026-11-13):** one Kling 3.0 draft (Pull back, 5 s, 9:16) went from the page through the tool with no Claude: price 6.25, confirm, `generate create` -> `wait` -> `get` -> download, and the page placed it (job file `placed`). About 2 minutes. Result 720x1280, 5.04 s, 8.4 MB; balance 2794.92 -> 2788.67. Kling Full and any Seedance run are still unproven.

## Captions timed to a voiceover (2026-11-13, by request)

Asked for after two reference reels (word-by-word captions under a voiceover). Captions belong to
an AUDIO item, not a new track: select the voiceover, Captions On, paste the script. Fields on the
item: `capOn, cap, capN (1-3 words), capStyle (plain | pill), capSize (S/M/L = 41.5/49.8/59.7),
capCase, capHi (spoken word in brass), capY (% of the safe area, default 90), capShift (s)`.
`drawCaption` runs in `draw()` after the logos, so preview and export share it.

**No transcription.** `capTiming` spreads the script's words over the SPOKEN stretches of
`media.peaks` (40/s, threshold 14% of the 95th percentile, breaths under 0.15 s bridged) in
proportion to word length. First cut drifted across sentences (a short first sentence pulled the
next one early), so sentences are now anchored: with S sentence breaks in the script, the S
longest silences (>= 0.3 s) are taken as those breaks, unless a sentence's share of speech would
be more than 2.5x off its share of letters, in which case it falls back to one global spread.
A pause longer than 0.8 s clears the caption. Trailing . , ; : are not drawn.

Tested with a macOS `say` voiceover (3 sentences, 11.4 s): twelve sampled frames all showed the
right words, and the two pauses cleared. NOT tested: a real recorded voice, music under the
voice (the threshold will read music as speech), a script that does not match the audio, 1:1.
The default height collides with a bottom-anchored text block; the user moves one of them.

**Make a voiceover (2026-11-13, by request):** Audio tab > Make a voiceover: script, voice, button. `/api/voice/list` gives Mac voices (`say`, free, offline) and the account's Higgsfield voices (3 of the user's own + 114 presets, from `higgsfield voices list`); `/api/voice/cost` and `/api/voice/make` use `text2speech_v2` with `--variant elevenlabs`. The result is added to the library and the Sound track at the playhead with captions on and the script filled in. Tested: Mac voice end to end (8.1 s file, captions on); Higgsfield price step (0.45 credits for 140 characters) then Cancel. NOT tested: an actual Higgsfield voice generation (the audio URL regex and download are unproven).

**Higgsfield voice proven, after one bug (2026-11-13):** the first real run (Grady, 0.45 credits) placed a 2.2 s file: the server regex-read the first .mp3 URL in `generate get --json`, which was the VOICE'S PREVIEW sample inside `params.voice.source`, not the result. Fixed with `hf_result()`, which reads `result_url` only, for audio and video alike. The paid result (10.4 s) was fetched and put in place by hand; the fixed path has NOT been re-run end to end (that would cost another generation).

## Shot markers, voice preview, smaller text (2026-11-13, by request)

- **Shot markers.** `findCuts(rec)` plays each video once, muted at 2x, into a 36x64 canvas via
  requestVideoFrameCallback; a frame whose mean RGB difference from the previous one is over
  `max(40, 5 x median)` is a cut (cuts within 0.5 s merge to the strongest). Stored on the media
  record as `cuts` (file seconds) with `cutsV: 2`. At 3x it missed one of the test video's nine
  cuts; at 2x it finds all nine (2.58 5.88 9.21 11.83 12.75 15.38 18.33 20.04 21.79). Seeking
  frame by frame does NOT work for this (frames are not decoded for an off-screen video).
  `markers()` maps cuts inside each clip's used range to timeline time; `renderTimeline` draws
  them (`.vs-mk`, dashed line with a diamond) and `edges()` includes them, so the playhead
  (`magnet`) and every dragged or trimmed item (`snapT`) lock to them. Dissolves are not found.
  NOT tested with a real pointer: an item actually snapping to a marker (same code path as the
  existing snapping, which was).
- **Hear this voice.** Higgsfield's listing in the CLI has no preview link; the MCP's does. The
  117 links were saved once to `_animate/voice-previews.json` (git-ignored; the user's own voices'
  links contain their account id) and `voice_list()` merges them in with gender. A voice added
  later has no sample until that file is refreshed. Mac voices read one line through `say`.
- **Text sizes.** Headline ladder was 116.7 / 140 / 168 / 201.6; now 59.7 / 86 / 123.8 / 168.
  Captions were 41.5 / 49.8 / 59.7; now 34.6 / 41.5 / 49.8. Existing items keep their size NAME,
  so they shrank.

## Voiceover to an exact length (2026-11-13, by request)

The Higgsfield voice model has no speed or length setting, so length is fitted, not asked for.
- **Audio items have a speed**, `rate` (default 1, limits `RATE = [.75, 1.35]`): the item's timeline
  `dur` covers `dur * rate` seconds of the file. `sync` sets `playbackRate` with `preservesPitch`;
  the waveform, captions, both trims, the Lasts field and split all multiply by it.
- **Inspector > Speed > Fit to exactly (seconds)** (`data-n="fit"`) sets the rate so the same stretch
  of audio lasts that long; past a limit it stops there and says to edit the script.
- **Make a voiceover > Length** (`VO.target`): a live hint counts words against `PACE = 2.5` words a
  second and says fits / too long (cut N words) / too short. Mac voices are generated near the pace
  (`say -r`, wpm x 1.12 because `say` runs slow of its nominal rate), then every voice is fitted.
Tested: 28 words, target 10 s, Mac voice -> 9.21 s file at 92% = exactly 10.00 s; Fit 4 s clamps at
135% (6.8 s) with the message; Fit 8 s -> 115%. NOT tested: how a stretched voice sounds, a
Higgsfield voice with a target, and export of a speed-changed item.

## Transitions, callouts, generated sound (2026-11-13, by request)

- **Generated clips carry sound.** The user's line ("Add natural sound of the environment in each
  scene, every interaction with the environment, accurate sound details") is appended to
  `MOVE_BASE`; `hf_args` and the skill now send `sound: on` / `generate_audio: true`; a placed clip
  is no longer muted. Prices with sound on, per second Draft / Full: Seedance 7 / 16 (unchanged),
  Kling 1.75 / 2, Cinema Studio 1.5 / 2. No clip has been generated with sound yet.
- **Transitions.** A clip has `tr` (cut | fade | wipe | slats | dip) and `trD` (0.2-1.5 s, default
  0.5): how it ARRIVES. The track stays end to end; for the first `trD` seconds of the incoming
  clip, `draw()` paints the previous clip underneath, held on its last frame (`sync()` parks that
  video at `out - 0.04`), then the incoming one through alpha, a clip rect, twelve slats, or a navy
  dip. `picOf(c)` is the one place that says whether a clip can be drawn. Audio still cuts.
- **Callouts.** Text-track items with `call` (ruler | count | box), drawn by `drawCallout`, added
  from the Text tab. x/y/w/h are % of the canvas, set with sliders (no canvas drag). White only:
  gold is not on the recorded exemptions list, though the reference reel used gold.
Checked on a contact sheet: count 50 -> 72 -> 73, the ruler growing then its figure, the box
drawing round its label, a fade mid-way and slats mid-way. NOT checked: wipe and dip, transitions
during real-time playback and export, 1:1, a photo-to-video transition.

**Make music (2026-11-13, by request):** Audio tab > Make music: a description, a length (defaults to the video), Sonilo or ElevenLabs Music v2.5 (always `force_instrumental`). `/api/music/cost` and `/api/music/make` in serve.py, same shape as the voiceover; the track is added as the music bed. Prices: Sonilo 1.88 credits for 30 s, 3.75 for 60 s; ElevenLabs 4.36 and 8.72. Tested to the price step for both models, then Cancel (driven by script in Chrome because the Browser pane was closed, so not real clicks). NOT tested: an actual generation and download. OpenMusic (IRCAM, a composition environment, not a generator) was installed to /Applications at the user's request and is not connected to CASV.

## End card, and music proven (2026-11-13, by request)

- **End card** (`call: 'cta'` on the Text track, `drawCta`, added from Text > End card at the last
  four seconds). After OPS's CTA page and the user's screenshot: a centred frosted panel (the
  canvas drawn onto itself through `ctx.filter = blur(46px)` inside a rounded clip, under a 34%
  navy veil; "Navy" is the plain fallback and what a browser without canvas filters gets), the
  brass overline, a Light line, the Regular headline (steps down past two lines), an outlined pill,
  and `provident.` in Light. Fields `line, head, btn, mark, glass, y`; an empty field drops its row.
  It draws last, over captions, and `drawBrand()` is skipped while it shows so the wordmark appears
  once. Seen rendered on a real project at 9:16. NOT seen: 1:1, Navy, export, Safari.
- **Music proven.** One Sonilo track (30 s, 1.88 credits) went end to end from the page: priced,
  confirmed, generated, downloaded as .m4a through `hf_result`, placed on the Music track at 30.0 s.
  That is also the first full run of the repaired `result_url` download path.
- The user now works in CHROME (their project and a Seedance clip they generated are there); the
  app's Browser pane was closed. Test there, and remember two open tabs share one saved project.

## Export tested with transitions and the end card (2026-11-13)

In Chrome on the user's 8-clip, 32.07 s project, with fade / slats / wipe / dip set on clips 2-5
for the test only and the end card on. Four exports:
- Runs 1 and 2 (the first two after a page load; run 2 with NO transitions or end card): the clock
  ran at about half speed and the file was 1.6 s / 2.9 s and 1.6 / 2.5 MB. So the failure is not
  caused by transitions or the end card. Cause NOT found. Plain playback at the same moment ran at
  full speed (6.0 s in 6.0 s, 60 rAF/s), so it is export-specific; the shot scan (`findCuts` plays
  every video at 2x after a load) is the suspect, unproven.
- Runs 3 and 4: correct. Run 4 with everything on: 32.28 s, 1080x1920, 48.9 MB, audio 32.3 s with
  signal; frames pulled from the file show the fade blending, the slats, the wipe edge, the navy dip,
  and the end card arriving and settled.
Guards added, NOT yet exercised in a browser: `rec.onstop` measures the recorded file and refuses to
save one shorter than 90% of the timeline ("came out short ... Press Export video again"); and
`findCuts` does not start during an export.
Test hygiene: the download was intercepted (anchor click patched), and the test's transitions were
never saved. The saved project DID change during the test (the user was editing in another tab) and
the test wrote its starting snapshot back over it — do not restore a snapshot while the user works.

### Short exports: cause found and fixed (2026-11-13, later)
**Cause: the AudioContext was suspended.** The earlier test pressed Export from a script, so the
page had no user activation; `actx.resume()` does nothing then. With the context suspended the
recording's audio track carries no time and the MP4 comes out a few seconds long, and unmuted
videos refuse `play()`, so `drive()` re-seeks every frame, `sync()` holds, and the clock crawls at
about half speed. Runs 3 and 4 were fine only because the page had been clicked by then. The shot
scan was NOT the cause. A person's own click on Export gives activation, so the user was unlikely to
hit this, but nothing guaranteed it.
Reproduced on a fresh load with a script click: context `suspended` for the whole run, 0.45 s of
timeline per second, short file (the 90% guard refused it — that guard is now proven).
**Fix:** `exportVideo` waits in `ready()` until `actx.state === 'running'` (retrying `resume()` for
1.5 s) before it waits for the first frame and starts the recorder; otherwise it closes the overlay
and says "The sound could not start, so nothing was exported. Click anywhere on the page, then press
Export video again."
Verified in Chrome on the 8-clip 32.07 s project: script click on a fresh load → refused in under
2 s with that message; real click immediately after a fresh load → context `running`, 32.25 s,
1080x1920, 48.9 MB, done in 40 s of wall time. Nothing was written to the saved project this time.
**Testing rule: drive Export with a real pointer click, never `el.click()` from a script.**

### End card: move it, and captions under it (2026-11-13)
The user's end card sat on top of a caption. Three ways to clear it, all on the end card's panel:
- **Drag the card on the picture**, up and down only (`cdrag.cta`), snapping to the middle (Alt frees it).
  `drawCta` now registers a hit box and clamps the card inside the safe area wherever `y` puts it.
- **Position** Higher / Middle / Lower (`y` 32 / 50 / 62) plus the "Up or down" slider (15–85).
- **Captions while it shows** Shown / Hidden (`capHide`, default shown): hidden skips `drawCaption`
  for as long as that end card is on screen.
Verified in Chrome with a real pointer on the user's project, saving blocked in the test tab: drag up
→ 36%, caption clear below; drag far down → stops at 54% (safe area); Higher → 32%; Hidden → the
caption is gone. 1:1 not checked.

### Headline line spacing (2026-11-13)
By request: a wrapped headline at Small was too tight (the Reel thumbnail's 158/168 leading).
`ART.leads = { tight: 158/168, normal: 1.1, open: 1.26 }`, per text as `lead`; unset = Normal at
Small and Medium, Tight at Large and Jumbo (`leadOf`). "Line spacing" Tight / Normal / Open sits under
Size on the text panel. Seen in Chrome: the user's two-line Small headline now sets at about 1.1.
The Tight / Normal / Open buttons themselves were NOT clicked in a browser (the user was working in
the test tab). Test hygiene: never `delete Storage.prototype.setItem` to undo a patch — it removes the
native method; keep the original and assign it back.

### End card background wash; the preview's Feed shows the Square (2026-11-13)
- **Wash.** By request, a navy wash over the whole picture while the end card shows (`ctaWash`,
  `t.wash` 0–80, default 45, "Background wash" slider). It fades with the card and is painted BEFORE
  the captions, so they sit on top at full strength. Seen in Chrome at 77%.
- **Preview.** The Feed phone showed a 4:5 crop of the 9:16, which cut the headline off. It now shows
  the Square 1:1 version of the same frame: `pvSquare()` swaps `cv` / `cx` (now `let`) and `P.size`
  to an offscreen 1080 canvas, runs the one `draw()`, and restores them, the hit boxes, `pTint`,
  `dirty` and `draw._had`. Synchronous, guarded by `pvBusy` (draw() ends in pvMirror()). Only runs
  while the preview is open, so export is untouched. Verified: Feed shows the square with the whole
  headline; the main canvas hashed identical before and after opening the preview (1080x1920).

### Graphics per size; text block gaps (2026-11-13)
- **Two graphics landed on each other in Square.** A graphic's x / y / w are shares of the canvas, so
  two stacked on the Reel keep their widths on the Square while the gap between them (a share of the
  height) shrinks to 56%. Now each size has its own: x / y / w are the 9:16's, `l.sq = {x, y, w}` is
  the Square's, written only when the graphic is moved or resized IN Square (`lgeoW`). Until then the
  Square derives it (`lgeo`): same place, width x 1080/1920. So a lone graphic is also smaller in
  Square than before this change. Drag, the Size slider, Centre it and Bottom corner all go through
  `lgeoW`.
- **Eyebrow / headline / line sat too close** at the smaller sizes, because the gaps were a share of
  the headline size only. Now `max(px * .2, eb * .8)` under the eyebrow (was `px * .16`) and
  `max(px * .26, sb * .7)` above the line (was `px * .22`). Slightly more air at Large and Jumbo too.
Seen in Chrome on the user's project, both sizes: the Palm Springs and Nakheel marks are apart in
Square and unchanged on the Reel; "Aliso Townhouses / 3 to 4-BR townhouses / From AED 3.8M" has clear
gaps. Moving a graphic in Square (the `sq` write path) was NOT exercised.

## Chrome redesign to match CAS (2026-11-13, branch `casv-redesign`, by request)

"Redesign the UI and UX of CASV, make the design of the UI same to CAS." Chrome only: the diff touches
`renderLib`, `renderInspector`, the handlers and the wiring; nothing between `setFont` and `fitCanvas`
(the paint path) changed except the waveform's fill, which now reads the track tint from the stylesheet.
Built on its own branch and worktree (`.claude/worktrees/casv-redesign`, served on 8798) because another
session was committing to `video-studio` at the same time.

- **Measured off CAS's Design tab** (computed values, light and dark): section heads 13/600 with a quiet
  11.5 meta beside them (no tracked caps anywhere in the chrome), switches as a fill track with the chosen
  half on the resting tint (`--ps-accent`, never the navy), rows as label left / control right, tiles as a
  swatch over an 11.5/500 label three across, dashed 14px drop, 16px cards with a ring and no shadow.
- **Top bar is CAS's**: wordmark (links home), a file group (Start a new video, which used to hide in the
  idle inspector, now behind a small dialog), the size switch, then theme, Undo / Redo (moved up from the
  transport), Preview, Save frame, Export video (ghost) and Send to CAS (the one navy action).
- **Left rail = what can be added.** Media, Audio, Text, Graphics. Text presets and callouts are specimen
  tiles; Make a voiceover and Make music fold away under Your audio (`ACC`).
- **Right rail = Selected | Whole video** (`rtab`). Whole video holds what is set once: comments from CAS,
  the wordmark, the collaboration logo, the logo colour. These left the old Logos tab, which is now
  Graphics and carries a pointer ("Looking for the wordmark?"). Selecting turns the rail to Selected,
  deselecting turns it back. `brandClick` serves the brand controls wherever they are drawn.
- **Stage** has CAS's size heading (Reel · 9:16 · 1080 × 1920 · length) with Safe zones at its right.
- **Timeline**: layer colours kept, as tints of the desk (`--tc` mixed into the card, a light and a dark set)
  instead of saturated fills; the playhead and the selection are the ink; shot markers are dim; comment
  pins are the link colour so they do not read as the playhead.
- **Help** (How to cut, Keys) left the idle inspector for a Shortcuts card on the transport bar (popover).
- **Dialogs**: `ask()` (a `<dialog>`) replaces `confirm()` and Send to CAS's `prompt()`; the export box
  shows time recorded.
- **Phones** (≤860px): picture, bar and timeline on top; the two rails become one panel behind Add / Edit.

Checked in the Browser pane at 1440, 1280, 1100 and 375, both themes: no console errors, the top bar fits,
no sideways scroll, every inspector kind renders without overflow, quiet inks ≥ 4.9:1 after a reload into
each theme. Canvas hashes at six times in both sizes equal the pre-change page served alongside (after a
reload; a logo uploaded in the same session hashes differently until then, in both versions).
NOT exercised: Export and Send to CAS end to end (real click needed), the generators' paid steps, the
comments list with real comments, drag on the picture, the placement preview, Safari.

### Filmstrips on the Video track (2026-11-13, by request)
Every piece of a split clip showed the file's first frame (the poster, repeated). Now each video file
gets a sprite of frames (`buildStrip`: one every 0.5 s, or dur/200 for long files, 92px high, by
seeking a spare in-page `<video>`), and `paintStrips` lays the frames inside a clip's in..out along
its `<canvas data-strip>`. In memory only, so it is rebuilt after each load (the 27.5 s test file
took a few seconds); one file at a time; it waits while the video plays or exports. The poster stays
underneath until the frames arrive. Photo clips are unchanged.
Seen in the Browser pane: a 27.5 s clip cut at 6.92 and 13.92 shows three different stretches, and
trims follow. NOT checked: a very long file, Safari, and whether the seeking slows scrubbing while a
strip is still being built.

### Taller timeline; the scrubber selects the clip it lands on (2026-11-13, by request)
- **Timeline height.** The top edge of the transport bar is a handle (`#tlRz`, `setTlh`): drag it up or
  down, or focus it and press the arrow keys; double-click puts the default back. It sets `--vs-tlh`
  (120px up to the window less 294px), kept per computer in `provident-video-tlh`. Hidden on phones.
- **Scrubbing shows the clip's options.** `landOn()` runs on a ruler click, a playhead drag and the
  arrow keys: the video clip under the playhead becomes the selection, so the right rail turns to it.
  It leaves a selected text, graphic or sound alone, and does nothing during playback or export. Side
  effect: a click on an empty part of a track no longer leaves nothing selected when a clip is under the
  playhead; Esc or the Whole video tab still does. This was my reading of "show option of the frame
  when scrubber lands on it"; the user has not confirmed it.
Seen with a real pointer in the Browser pane: drag 269 -> 419px and the picture refits; double-click
resets; ruler click and a drag across a cut switch the selected clip; a selected text stays selected.


### Send to CAS, comments back, Apply to all (2026-11-13)
**Send to CAS** (top bar): asks a name, then records the Reel 9:16 and the Square 1:1 through the one
`exportVideo(cb)` (twice the video's length), takes a poster a third of the way in, and PUTs all three
to the local server's **outbox** (`_outbox/`, git-ignored; `/api/outbox/file|meta|list|notes` in
serve.py). `P.cas = { id, title, at }` keeps the outbox id, so sending again replaces the same entry.
CASV never signs in: CAS's Add video (share-link.js, see reviews-sharing-drive.md) reads the outbox
from the website and uploads to Drive. The outbox answers only the site's origin, localhost origins
and `CASV_ORIGINS`, and answers Chrome's private-network preflight.
(2026-11-24: `SITES` also lists `https://design-studio.ngrok-free.dev`, PDS served from the office
server. Until then CAS's Generate from the photo, Add video and the comments were refused there.
A running server must be restarted to pick the list up.)
**Comments back:** CAS posts a video's timeline comments to `/api/outbox/notes`; `casNotes()` polls
every 15 s and shows open ones as numbered pins on the ruler (`.vs-nt`) and all of them under
"Comments from CAS" in the Whole video rail. Read-only here.
**Apply to all** (Selected rail, by request): copies a GROUP of settings from the selected item to
every other item on its track (`ALLG`, `allOf`, `allApply`): Sound / Transition / Fit and zoom for
clips; Volume and fades / Caption style for sounds (same track only); Size, place and effect for
texts; Size for callouts of the same kind; Size, opacity and colour for graphics. Never words, files
or timing. One undo step.
Verified in Chrome with real clicks, saving blocked in the test tab: a real Send to CAS of the 32 s
project parked 47.7 MB and 47.4 MB files and put the size back; two posted comments showed as a pin
(the open one) and two list rows; Volume and fades went from one sound to the other four.

### Marker options (2026-11-13, by request)
A **Markers** button on the transport bar opens a card with four switches (`MK`, kept per computer in
`provident-video-markers`, not in the project). `markersAll()` returns `{t, k}`; `markers()` is its
times, so the playhead (`magnet`) and dragged items (`snapT` via `edges`) snap to whatever is on.
- **Scene changes** (dim, dashed, diamond): the existing `findCuts` markers, now switchable.
- **Clip cuts** (solid, round head): where two clips meet, so a split shows as a marker.
- **Voice pauses** (amber): `voiceStops(m)` on the Sound track, from the 40-a-second peaks with the
  captions' own threshold: 0.2 s or more of speech followed by 0.3 s of quiet, or the end of the file.
- **Music beats** Off / Bars / Beats (green, faint line): `findBeats` decodes the file once and
  `beatGrid` reads the rise in loudness at 100 a second, takes the tempo from its autocorrelation
  (70-180 a minute, leaning to 120), tunes period and phase on a comb, and drops the grid when the comb
  scores under 1.4x the mean (no steady pulse). Bars = every fourth beat, starting on the loudest of
  the four. In memory only, so it is worked out again after each load.
Tested: a synthetic click track at 100 a minute, first click at 0.30 s, came back as 100 with beats at
0.30 0.90 1.50 and bars 2.4 s apart; the Sonilo bed read 149 (nobody has checked that by ear); the two
test voiceovers gave pauses at 1.30 3.78 7.40 10.40 and 4.47 8.98; Scene changes off and on with a real
click changed the count 9 -> 0 -> 9. NOT tested: whether the pauses and bars sit where a person hears
them, snapping to the new kinds with a real drag, music under a voice, a tempo that changes.

### The project travels with the video: .casv, the outbox and the inbox (2026-11-16, by request)
The project used to exist only in one browser. Now **Send to CAS** also parks `<id>.casv` in the
outbox (`part=project`, up to 2 GB): `casPack` writes 'CASV' + the header's length + the header
JSON (`project`, this computer's own logos, a row per media file) + the media blobs end to end.
Only media whose id appears in the project goes in. CAS saves it in the ad set's Drive folder.
- **Back:** CAS's Open in Video Studio PUTs the file to `/api/outbox/back` -> `_inbox/<id>.casv`
  + `<id>.json` (git-ignored). `casInbox` (every 15 s, and 2.5 s after load) asks before opening,
  because it REPLACES the one project here; declining deletes the inbox copy.
- **Opening** stores the new media first, sets `loading` (which makes `save()` a no-op so a pending
  autosave cannot write the old project back), writes the project, deletes media the new project
  does not use, clears the inbox and reloads. A full browser store changes nothing.
- `DB.tx` now rejects on `onabort` too: a quota failure aborts the transaction without `onerror`.
- Test on another port (another origin) — never on 8794, where the user's project lives.

## START NEW KEEPS THE LAST VIDEO; CAS'S "MAKE A NEW ONE" STARTS ONE (2026-11-16)

The user: "when I'm creating something new on CASV, the old session is still there." CASV holds ONE
project (localStorage `provident-video-project`) and reopens it on every load; Status's Add video ›
Make a new one in CASV only opened the page. Now:

- `startNew(name, from)` replaces the old `#newBtn` handler: asks when the timeline has anything
  (naming the ad set when CAS sent it, and saying when it was never sent to CAS), keeps the
  replaced project in `provident-video-project-prev` (PREV), starts `fresh()` keeping the size,
  sets `P.name` (Send to CAS's suggested name, after `P.cas.title`). `fresh()` has no `P.cas`, so
  the new video's Send to CAS is a new outbox video and the old one's comments stay with the old.
- **Reopen the last video** (`#prevBtn`, in the empty-timeline card, shown while PREV holds one)
  swaps PREV and the open project (asks first when the open one has anything).
- `#new=<name>` on load: the hash is dropped, then `startNew(name, name)` after 600 ms. Status
  (share-link.js on main) opens `CASV_PAGE() + '#new=' + ad set name`.
- Verified on a throwaway server (:8796, its own storage — :8794 is the user's): a seeded old
  video, `#new=Palm Springs by Nakheel` → "Start a new video for Palm Springs by Nakheel?" → empty
  timeline, `P.name` set, PREV holds the old, Reopen the last video brings it back and empties PREV.
  Not run: a real Send to CAS from a new video, media-heavy projects (PREV is the project JSON
  only; its media stays in the library because Start new never deletes media).

## Playback froze at the cut when a clip ran to the end of its file (2026-11-17)

Reported as "when the playhead is on the next timeline layer, it glitches". Measured in the pane on
a three-clip project: playing from 4.3 s, the clock stopped at 5.039 s (the cut is at 5.042) and
never reached clip 2. Cause, in `drive()`: a video that has run out is `ended`, which reads as
`paused`, and `play()` on an ended video restarts it from 0. So each frame it restarted, was sought
back to the tail, went `seeking` (which holds the clock in `tick`), and ran out again. Only clips
whose out point is the end of the file were hit, which is every untrimmed clip.

Fix: within the last 30 ms of the file (`tail`), or when `ended`, `drive()` pauses the element on
its last frame and does not call `play()`.

- Tested: before, real playback in the pane, 50+ consecutive frames held at 5.039. After, with the
  clock stepped by hand (the pane was hidden, so `requestAnimationFrame` did not run): clip 1 rests
  paused at 5.00, clip 2 is playing at 5.3 s, 2 `play()` calls and 1 seek across the cut.
- NOT tested: real-time playback after the fix, Export across a cut, Safari.

## Several texts at once on the Text track (2026-11-17, by request)

Shift- or Cmd-click adds a text to a group (`multi`, a Set of ids beside `sel`; `group()` returns
the members only while `sel` is a text inside it, and `renderAll` drops a stale set). Dragging
either end of any member scales the whole group about its far end, so starts, lengths and the gaps
between them all scale by one factor (no member goes under 0.2 s). Dragging a body moves the group;
Delete removes all of it; a plain click on a member goes back to that one; a second Shift-click
takes one out. The right rail shows "N texts selected" in place of one text's controls.
`edges(skipId)` takes a Set so the group does not snap to itself. Text track only: clips, sounds
and graphics still select one at a time.

- Tested in the pane with synthetic pointer events: three texts 2–12 s pulled 100 px in from the
  right end became 2–10.4 s, each scaled by 0.84 and still butted up; a pair pulled in from the left
  kept its end at 12 s; move shifted both by the same amount; undo restored each step.
- NOT tested: a real pointer (Shift-click and the drag), Cmd-click, Delete on a group, phones.

## Left rail: Media and Audio panels (2026-11-17, by request)

- Upload is one 56 px row (icon, label, formats) on all three tabs that have it, not an 80 px block.
- Media: two tiles across (`.vs-grid[data-m]`, 4:3 thumbs) so a name reads on two lines; an
  "In video" pill (×n) on files already on the video track; a plus over the thumb on hover says what
  a click does, so the instruction line under the grid went into the section meta ("click to add").
- Audio: a row is two lines, not three: name, then length (whole seconds) with "used" beside the
  two targets, now labelled Music and Sound (the note explaining them sits above the list). The
  round button plays the file in the library (`hearToggle`, one `Audio` outside the timeline graph,
  so it cannot reach an export); playing the video or removing the file stops it.
- Tested in the pane, dark, 1440: no horizontal overflow, rows 61 px (were about 124), play/stop
  toggles the row state and label, text contrast 6.5 or better. "used ×2" ellipsises (title carries it).
- NOT tested: light theme, 1280 and phone widths, hearing the preview, the hover plus with a real pointer.

## The library is organised: search, filters, stars, folders, names, grid or list (2026-11-17)

Asked for after the rail pass above, which only restyled it: with 17 files named by hash there was
still no way to tell them apart. Media, Audio and Graphics now share one builder (`libSec` /
`libList` / `libPick`), under the upload row:

- Search by name (also matches the folder name). Typing repaints only `#libList` and the count
  (`libRefresh`), so the field keeps its caret.
- Filter chips, one at a time: All, Starred, In video, Not used; Media adds Videos and Photos.
- Folders: a select (All folders, Not in a folder, each folder) with New, and Rename and Delete
  when a folder is open. Deleting a folder leaves its files in the library. One folder list for
  all three tabs.
- A star and a "more" menu on every file (on the thumbnail in the grid; at the right of a row):
  Rename, Star, Move to (folders, New folder), Remove from the library. The old × is gone from
  these lists (it stays on the collaboration-logo tiles).
- Media has a Grid / List switch (`LIB.view`); the list shows a thumbnail, the name on two lines,
  kind, length, use and folder. Audio is always rows; Graphics always a grid.
- Storage: stars, folders and the view in localStorage `provident-video-lib` (`LIB`), keyed by
  media id and dropped when the file is removed. Rename writes `media[id].name` and the IndexedDB
  record (`dbRec`), so the timeline label follows. Search, filter and open folder are per tab and
  last for the session. `LKEY` was already the developer-logo key, hence `LIBKEY`.
- Tested in the pane (scripted clicks, dark, 1024 wide): search 5 → 1 with focus kept; star and the
  Starred filter; list view; the menu opens; New folder from the menu files the item; folder
  rename; file rename reaches the timeline label; folder delete unfiles; no console errors; no
  horizontal overflow in grid, list or folder view.
- NOT tested: a real pointer and keyboard on the star and menu, light theme, 1440 and phone widths,
  many folders, Graphics tab beyond rendering, the menu near the bottom of the window.

## Animate panel: one state at a time, a visible queue, results come home (2026-11-17, by request)

The panel was a form with two dead-looking buttons and the missing step named at the very bottom;
a running job showed one line of text; the queue was invisible; a finished clip only arrived if a
clip on the open timeline was still waiting for it.

- `animHtml(it)` builds the section ("Animate this photo"). No job: the form, "choose one" beside
  Camera move, then a summary line (what will be made, about how many credits), **Generate now** as
  the one primary, and "Or add it to the queue for Claude" as a link, each with its own line saying
  what it costs and when. With a job the form is replaced by a status card (`.vs-job`): Ready to
  generate (exact credits on the button), Waiting in the queue (position: "2nd of 3 waiting"),
  Generating (busy bar, step, running clock), That did not work (the error, form back, "Try again").
- No percentage: Higgsfield's tool reports none, so the bar is indeterminate beside a clock
  (`jobSince`, ticked each second through `time[data-since]`). `serve.py` now writes `started`,
  `step` (sending / rendering / downloading) and `done_at` into the job; the page falls back to
  `at` and a generic step until the server is restarted.
- The queue is in the Media tab (`queueHtml`, "Animating · 1 generating · 2 waiting"): every job
  on the server that is waiting or generating, with its start frame, move, length, state, clock,
  and a remove button; a row for a clip in this video selects it. A job "working" for over 40
  minutes reads "Stalled" (the tool gives up at 25).
- Polling is always on (`animPoll` at start; 4 s while anything is active, 20 s otherwise), not
  only while a clip here has a job. `JOBS` holds the last answer.
- Finished clips: one waited for by a clip still replaces the photo and is in Your media
  (`jobToMedia`). One nobody here is waiting for (photo deleted, page closed, another video) is
  added to Your media once per browser (`provident-video-anim-got`); its server status is left
  alone, so CAS can still collect a job it asked for.
- Tested in the pane: the queue lists the server's three live jobs with counts; form disabled
  until a move is chosen, then the summary and "about 35 credits"; the four cards render from a job
  set by hand; no overflow at 320; no console errors.
- NOT tested: a real generation end to end (it spends credits), the orphan import with a real
  finished job, the restarted server's `step` values, cancel from the queue row, light theme.

## The library rail can be resized (2026-11-17, by request)

Drag the left rail's right edge (`#libRz`, `.vs-rzx`, a child of `.vs-body`). Width is `--vs-lw`
on the root (default `--vs-lwd`: 272, 240 under 1180), clamped 220 to 640 and so the stage keeps
380; kept per browser in `provident-video-libw`; double-click resets; arrow keys step 24 while the
handle has focus; hidden on phones. The left rail's grids are now `auto-fill` (media tiles 108 min,
other tiles 72 min), so a wider rail shows more across.

- Tested in the pane at 1385 (scripted pointer events; `elementFromPoint` reaches the handle):
  272 → 432 on a 160 px drag, media grid 2 → 3 across, stored, no page overflow; arrow key −24;
  capped at 640 with the stage at 464; double-click back to 272 and the key removed.
- NOT tested: a real pointer, reload restoring the width, light theme, 1180 and below.

## A selected clip is plainly selected (2026-11-17, by request)

The 2 px ink outline on a selected Video-track clip disappeared against a pale filmstrip. The clip
now carries a two-tone ring drawn over the frames (`::after`: 2.5 px `--ps-ink`, then 2 px
`--ps-sb` inside it) and its name chip inverts (ink ground, rail-ground text). Other tracks keep the
plain outline, which reads on their flat tints. Seen in the pane, dark theme; light theme not checked.

## One Generate panel in the right rail (2026-11-18, by request)

Everything that is generated moved out of the left rail (which is now only what can be added) into
the right rail's third tab, **Generate**, with one inner tab each: **Animate** (the queue,
`queueHtml`), **Voiceover** (`voHtml`), **Music** (`muHtml`). This supersedes "the queue is in the
Media tab" and "Audio tab > Make a voiceover / Make music" above.

- It is its own container, `#gen`, beside `#insp`; `renderInspector` shows one or the other. Its
  handlers are on `#gen`, so the inspector's `mark()` on focus and its `rtab !== 'sel'` guards never
  see it. The folding sections (`acc` / `ACC`) are gone.
- `renderGen()` replaces `renderLib()` in the voiceover and music code and on a queue change.
  `paintGen` puts the caret back after a repaint, because the 4 s queue poll repaints while a script
  is being typed.
- The rail tab reads "Generate · 3" while jobs are waiting or generating (`genTab`), since the queue
  is no longer in view on Media. A generator that is working or showing a price pulls its inner tab
  forward.
- Selecting something still turns the rail to Selected (a queue row selects its clip). Animate's
  settings for one photo stay under Selected.
- Tested in the pane on a spare port with an empty project: the three tabs, the server's three live
  jobs, typing a script through a poll (caret kept, hint updated), the script kept across tabs, no
  console errors. Not tested: making a voiceover or music from the new place, light theme, phones.

## Several video clips at once (2026-11-18, by request)

The texts' group selection (`multi` / `group()`) now also works on the Video track (`GK`): Shift- or
Cmd-click adds a clip, a second one takes it out. Clips sit end to end, so the group is not a span:
dragging an end of any member multiplies every member's length by one factor (right end moves each
`out`, left end each `in`; each clamped to 0.2 s and, for video, its own footage, so a clip at its
limit stops while the others carry on). Dragging a body moves the members as one block, in their
order. Delete removes them all. The inspector shows "N clips selected".
Tested in the pane with three photo clips: Shift-click, the right end shrinking two of three by the
same share with the middle one untouched, ⌘Z. Not tested: the left end, the block move, Delete,
video clips at their footage limit.

## QR code for the whole video (2026-11-18, by request; positions agreed first)

Right rail › Whole video › **QR code**, under Collaboration logo: Upload a QR code, then Position
(Bottom left / Bottom right / Top right), Size (60–160%), Remove, Replace.

- Stored in the project itself: `P.brand.qr = { name, u }` (a PNG data URL, at most 600 px), with
  `qrPos` and `qrScale`, so it survives a reload and travels in the `.casv` bundle.
- `qrBox()` is the one geometry, `drawQr()` paints it in `draw()` right after `drawBrand()`, so the
  preview, Save frame and the export all get it. It rests while an end card shows, like the wordmark.
- 16% of the width (173 px at 100%), on a white rounded plate (`QR`). Bottom positions end on the
  safe area's bottom edge (460 up on 9:16); Bottom right is pulled 170 further in on 9:16 for the
  Reels buttons; a bottom wordmark lifts a bottom QR above its row. Top right is offered only while
  the wordmark is shown top left (brand rule: in the wordmark's row); otherwise it draws bottom left.
- Text is not moved out of its way.
- Tested in the pane on a spare port: upload, the plate's pixels at each of the three positions on
  9:16, reload keeps it, labels fit. Not tested: 1:1, a bottom wordmark, the export file, Send to CAS,
  scanning a real code.

## Top bar and right rail tidy-up (2026-11-18, /impeccable, by request)

- **Top bar:** the quiet buttons (theme, Preview, Save frame) carried the class `vs-q`, which is
  also the library search box (`flex:1`, icon absolutely placed). That is why they stretched across
  the bar with the icon far from, or on top of, the label. They are `vs-tq` now; never reuse `vs-q`.
- **Right rail, every Selected panel:** the title row (`.vs-cap`) sticks under the tabs and
  Duplicate / Delete (`.vs-foot`) stick to the foot, so what is selected and its actions are always
  in view. `#insp` is a flex column so the foot sits at the bottom of a short panel.
- **Photo clip:** Lasts is a compact row with a small number field (`.vs-num`), Transition's style
  is a row, Framing comes before Animate, and **Animate this photo** is folded (`details.vs-acc`,
  `animOpen`) until opened, or once a move is chosen or a job exists. The whole panel fits one view.
- **Camera moves** are filled chips, so they read as buttons.
- **Whole video:** the three long notes are one line each.
- Checked in the pane at 1385 wide, dark theme: top bar positions, photo clip folded and open,
  Whole video, no sideways overflow, no console errors. Not checked: light theme, phones, the text,
  graphic, audio and end card panels beyond the shared sticky title and foot.

## Camera moves show themselves (2026-11-18, by request: "so i know what i will generate")

Each camera move button carries a small copy of the selected photo (`.vs-mvp u`, the media's own
blob URL, placed with the clip's Left to right / Top to bottom) that loops the move in CSS
(`@keyframes vs-m-<move>`): push in and pull back scale, pans and tilts slide the picture the
opposite way, crane rises while widening, orbit turns in perspective, slide travels further, hold
stays still. No GIF files. It is an indication of direction only: Higgsfield's result adds depth and
parallax the flat preview cannot. Off under reduced motion; paused while a job is running.
Animate this photo is open by default (`animOpen = true`).
Checked in the pane: ten previews, each with its own running animation, buttons 70 px, no sideways
overflow. The pane cannot play animations, so the motion itself was not watched.

## Start from a video script (2026-11-19, by request: "can this skill be built in inside CASV")

The video-script skill (it runs in Cowork, not in this repo) writes a Markdown file: a header,
Table 1 `# | Time | Voiceover | On-screen text` and Table 2, the image map
`# | Time | Scene | Image | PDF file | Page | Treatment`. Writing the script stays in Claude: it
needs the brochure read and every fact checked against the developer's pages. CASV only **reads**
the result. Top bar › the page icon beside Start new, or "Or start from a video script" on the
empty stage: choose the `.md` and the brochure PDF together (or the PDF when asked).
`importScript` / `parseScript`, also on `window.VideoStudio`.

- **Parsing.** Header bullets (`- **Format:**`, Total length, Voice, Music mood, Developer, End card
  with its indented Line above / Headline / CTA / Legal), Open items, both tables. Columns are found by
  name, and each is also kept under its first word ("Image (what it shows)" reads as `image`). Page
  column: "19 (alt 17)" uses 19 only; lists and ranges are read; "p24 is text" drops p24.
- **Pictures.** pdf.js 3.11.174 (`vendor/pdfjs/`, UMD build, loaded only when importing) renders
  each page the script names, once. **The picture on the page, not the page**: brochure pages are
  spreads with type around the photo. `pageImage` walks the page's drawing list for the images and
  where they land, and picks the one the script means: a pixel size from its low-res notes
  ("p7 map (1840x1197)") first, then "portrait" / "landscape" in its words, then the biggest. Strips
  lying edge to edge are joined. The pick is rendered alone at its own resolution (never below what
  fills the frame, at most 4096 a side). The Wilds p19 is the case that needs it: the biggest image
  is a full-page paper texture, the photo is the 2608x3376 portrait on it.
- **Timeline.** One still per page; a scene's pages share its time equally (scene 5: five cuts of
  1.2 s). Framing from the crop words (`aimOf`: "right 40%", "centre-left", "50% across, 45% down")
  turned into Left to right / Top to bottom for a filled frame (`focusFor`). Camera move from
  "Animate this photo: …" (`moveOf`; Hold = stays still); **nothing is queued or spent**. Each
  clip carries `sc` (its scene). On-screen text: "A / B" is headline + line under, three parts add
  the eyebrow; Medium, bottom, Rise. The last scene is the end card (CAS-style CTA: Line above,
  Headline, CTA) with the Legal line as a Small centred text under it.
- **Generate panel.** Voiceover gets the script's voiceover lines and Length = the total; Music gets
  the mood and the length (`scriptFill`, again on load when those fields are empty).
- **Whole video › From the script:** what is still needed (missing developer logo, [NEED: …] in
  the image map, on-screen placeholders, pages with no photo), each with a link to its scene; the
  script's open items folded; Voiceover, Music, and **Queue N camera moves** (free; `/animate-photos`
  generates). A generated clip for a script clip keeps its scene's length (`animPoll`), so the
  voiceover and texts stay on cue.
- **Export and Send to CAS ask first** while any text still says [NEED: …] ("Record anyway").
- **Fixed in passing:** `#insp{display:flex}` (e32d045) beat `[hidden]`, so the Generate tab
  opened BELOW Whole video / Selected, off screen. `#insp[hidden]{display:none}`.

Tested in the pane with The Wilds script and its real 36-page, 98 MB brochure: 10 scenes, 17
clips, 11 texts, 57.00 s, in 18 s; the right photo on every portrait page; scene link, Voiceover
button (filled, "Fits 57 s"), Export gate with Cancel (nothing recorded); no console errors.
Aldar is not among the preloaded developer logos, so it is listed as needed.
**Not tested:** the native file picker itself (the import was called with the same files), the
Queue button against the live queue (it calls the existing `animSend`), Square 1:1, light theme.
**Known limits:** type printed on top of a photo in the PDF comes with it (The Wilds p23
"AMENITIES", p20's tagline); the crop words are approximate (the p7 marker lands right of centre);
floorplan pages are filled like photos, not placed on a background.

## The prompt is the photo-to-video framework (2026-11-19, by request: "bake this skill in CASV")

The photo-to-video-prompt skill (`.claude/skills/photo-to-video-prompt/`, now tracked here; the
main checkout has a symlink to it, like animate-photos) reads a photo in three passes (analysis
sheet, word bank, prompt) and writes a Higgsfield prompt in 14 fixed sections: Scene context,
Active references, Location map, First frame / blocking, Format mode, Optics, Camera, Action,
Performance, Physics, Lighting, Audio, Style, Positive locks. It was built from a Higgsfield prompt
the user liked (a couple in a lounge, 5 s, 9:16).

- **Every animate prompt is now those 14 sections.** `MOVE_BASE` is gone. `promptFor(c)` fills them
  from what the studio knows: the move (MOVES' third field is now the CAMERA line, "Slow dolly in at
  1 km/h …"), the length (three ACTION beats at 30 / 40 / 30 %), Extra direction, and a new
  **People in it: No / Yes** on the photo clip (`c.people`), which changes Scene context,
  Performance and the locks. The user's sound line is the AUDIO section (`SOUND`).
- **Animate › Prompt** (`promptBox`, folded `details.vs-pr`): the prompt that will be sent, who
  wrote it (the studio's template / Written by Claude from the photo / Edited by you), a count
  against `PMAX` 2,500 (Kling's cap; every model gets the same text; animSend refuses longer).
  Typing keeps the edit (`genPrompt`, `genPromptBy: 'you'`). A written prompt remembers what it
  was written for (`genPromptFor` = `promptSig`: move, length, size, people); when those change it
  is flagged, not dropped. "Back to the studio's template" clears it.
- **Have Claude write it from the photo** queues a free **describe** job (`kind: 'describe'`,
  status `describe`) with the start frame (`frameFor`, shared with animSend) and the settings
  (`jobBase`: move, move_phrase, duration, aspect, note, people, sig). `/animate-photos` reads the
  frame, runs the framework's passes with CASV's rules (the move is the user's, AUDIO keeps the sound
  line, locks end "No new people, objects, text or logos appear"), and runs
  `animate.py prompt <id> <file.json>` (refuses over 2,500 or without the headings), which marks it
  `described`. `animPoll` copies the prompt to the clip and cancels the job. The queue row reads
  "Prompt to write · free".
- **Add it to the queue for Claude** with the template prompt sends `read: true`: the skill writes
  the prompt from the photo first, then generates with it. Generate now (Higgsfield's tool, no
  Claude) sends whatever the Prompt box holds. Old jobs and CAS's jobs carry no `read` and are
  used verbatim, as before.
- `serve.py` keeps the new job fields (`kind`, `move_phrase`, `note`, `people`, `sig`, `read`);
  cost and run still accept only `queued`, so a describe job can never spend credits.
- **Fixed in passing:** the inspector repaint (the 4 s queue poll) now keeps the caret in the
  prompt; a queue row whose clip was already selected now switches the rail to Selected (it stayed
  on Generate, so its clip's buttons were dead).

Tested in the pane on a spare port (8797) with a frame of the couple clip: template at 5 s and at
10 s with People Yes (beats 0–3 / 3–7 / 7–10, people lines in), describe job queued with the right
settings, `animate.py list` showing `write_prompt`, a 2,479-character prompt written from the frame
and stored, the page picking it up in one poll ("Written by Claude from the photo", job removed),
the stale flag after a length change, queue jobs carrying `read: false` with Claude's prompt and
`read: true` with the template, first hand edit (caret kept, way back shown), the reload keeping
it, no sideways overflow, no console errors.
**Not tested:** a real generation with a 14-section prompt (whether Seedance, Kling and Cinema
Studio follow it better than the old one-line prompt is still the user's call), a real
`/animate-photos` run in a fresh session, light theme, phones, Square 1:1.

**Follow-ups (same day):** "Have Claude write it from the photo" checks the server's answer: a
server from before this change drops `kind` and would file the photo as a video to generate, so the
page takes it straight back off the queue and says to restart `serve.py` (tested against the old
`serve.py` on a spare port). The home's Help (on `main`, `bfb881b`) has two CASV guides, **Start a
video from a script** (`casv-script`) and **Turn a photo into video** (`casv-animate`), with frames
captured from a demo script and the Palm Springs brochure in this checkout's `_test-media/`
(`palm-springs-demo-script.md`, `palm-springs-brochure.pdf`; git-ignored, needed to recapture).
When Script, Media, Generate or Edit changes, change `help-content.js` on main and recapture with
`tools/help-capture/capture.py --casv http://localhost:<a port of its own> casv,casv-script,casv-media,casv-gen,casv-take`
(2026-12-23; the import replaces the open video, so never 8794 and never a port someone uses).

## Open project: a .casv file from disk (2026-11-19, by request)

The user: "add an open project button, because theres casv made by grok bots". Until now a `.casv`
only came back through CAS's Open in Video Studio (the inbox).

- `#openBtn` (top bar, after Start new, `ICS.folder`), `#emptyOpen` (the empty timeline's link) and
  a `.casv` dropped anywhere on the window (the drop handler looks for one before `addFiles`) all
  call `openProject(file)`; the picker is a hidden input made in JS (`accept=".casv"`).
- `openProject` reads it with `casUnpack`, asks when the timeline has anything, stores the file's
  media, keeps the replaced video in PREV and reloads. **Unlike the inbox it deletes no media**, so
  Reopen the last video brings the old one back whole.
- Not a project → a toast, nothing changes.
- Verified on :8797 with built files (no media): the wrong-file toast, the question, the project
  replaced and PREV written. Not run: a real drop, a file carrying media, the empty-card link, a
  bot-made file (nothing in the bot bridge writes a `.casv` yet — a direct hand-over tool is a
  separate step, on `main`).

## Redesign for clarity: named video, two menus, Selected · Brand · Queue (2026-11-19, by request)

The user: "with all these new feature built the UX is so confusing". Plan shown first, then built.

- **Top bar.** `#fileBtn` shows the video's name (`P.name`, else `P.cas.title`, else "Untitled
  video") and opens `#filePop`: rename (`#nameIn`, writes `P.name`), Start a new video, Open a
  project file, Start from a video script, Reopen the last video (`#prevBtn2` clicks `#prevBtn`),
  the theme switch. `#outBtn` (Export) opens `#outPop`: Export the video, Save this frame. **The
  old buttons keep their ids and handlers; they only moved into the menus** as `.vs-mi` rows.
  `popUnder` places a menu under its button (`popAt` places above, for the timeline's popovers).
- **Right rail tabs** read Selected · Brand · Queue (`rtab` values unchanged: sel / doc / gen).
  Brand is the old Whole video; Queue is the old Generate, still tabbed Animate / Voiceover / Music.
- **Nothing selected** offers Add footage / Add text / Add a graphic (`data-ltab` clicks the left
  tab) and Logos and QR code (`data-go2`).
- **Audio tab** has Voiceover and Music under "Or make one" (`data-mk` → `gtab`, `rtab = 'gen'`).
- **Animate** shows the camera move, length and one Generate button; model, quality, extra
  direction, people, the prompt and "Add it to the queue for Claude instead" are under More options
  (`details[data-acc=more]`, `moreOpen`; opened when Claude is asked to write the prompt).
- Verified on :8797 with real clicks: both menus, the tabs, the empty state, the Audio shortcuts,
  the folded Animate (1374 → 1083 px), the top bar at 1327 and 1280 (no overflow, no overlap).
  Not run: the light theme, phones, renaming by typing, an export from the new menu, the help
  page's CASV frames (they show the old top bar and tab names).

## The bot's door: VideoStudio.bot, and hand-overs that name who sent them (2026-11-19, by request)

The Grok bot's four video tools (`tools/studio-mcp/video.py` on **main**; see main's
`docs/notes/architecture.md`) drive this page in their own headless Chrome through
`window.VideoStudio.bot`: `ready`, `push`/`take` (files in, base64 pieces), `start(name, size)`,
`open(key)` (a .casv), `addMedia(key, name, type)` (library only — it undoes addFiles' "first video
goes on the timeline"), `edit(ops)` (add_clip, add_text, add_audio, set, remove, wordmark, size,
name; values checked against the studio's own lists), `summary()`, `pack()` + `chunk(i, n)` (out).
Text is stored plain (`**` is the only markup), never HTML-escaped.

- `serve.py`'s `/api/outbox/back` keeps `from`; `casInbox` asks "Open … from <from>?" for such a
  row and goes through `putProject` (shared with Open project): the open video is kept as PREV and
  no media is deleted. CAS's rows (no `from`) behave as before.
- **The user's running server (:8794) must be restarted to carry `from`** — an older one drops it
  and the hand-over reads as if CAS sent it (and replaces without keeping the last video).

## Time stretch on video clips and sounds (2026-11-19)

- A video clip carries `rate` (absent = 1). `clipLen(c) = (out - in) / rate`: the clip still covers
  `out - in` seconds of its file, played `rate` times as fast. Every reader of a clip's length goes
  through `clipLen`; the places that map timeline time to file time multiply by the rate (`sync`,
  the filmstrip, scene markers, `split`, the trims). Export records what `sync` plays, so it follows.
- Sounds already had `rate`; the range is now `ARATE` 50–200% (was 75–135%). `RATE` 75–135% stays as
  the natural-voice range: the voiceover's automatic fit uses it and the Speed note warns past it.
  Video is `VRATE` 25–400%. Pitch is kept (`preservesPitch`).
- One setter, `setRate(it, kind, r)`. Three ways in: Option-drag an end on the timeline
  (`drag.st`, single clip or sound; a group ignores it), the Speed section in Selected (`speedSec`:
  slider, Fit to exactly, Back to natural speed), and the bot's `speed` (percent) on `add_clip`,
  `add_audio` and `set` for a clip. Photos have no speed.
- Tested with synthetic pointer events for Option: the Browser pane's drag tool sends no modifier.
  The handle itself was proven reachable with a real pointer.
- The bridge's `video_edit` description on main does not mention `speed` yet.

## The Higgsfield library (2026-11-19)

- Media tab › **From Higgsfield** (and a link in the empty state, both `data-hf`) opens `#hfOv`:
  a grid of the account's finished videos, the chosen one playing beside it, All · 9:16 · 1:1,
  tick several, **Import** or **Import and add to timeline**, Load more (24 at a time, to 120).
- `serve.py`: `GET /api/hf/list?size=` runs `higgsfield generate list --video` (free, read-only)
  and remembers id → result URL in `HF_SEEN`; `GET /api/hf/file?id=` fetches that URL for the page.
  The page names only an id, never a URL. Thumbnails and the preview play straight from Higgsfield.
- Imported ids are kept in `localStorage['provident-video-hf']` (hf id → media id) so a tile reads
  "Imported" and a second import reuses the file.
- While it is open no timeline shortcut fires (keydown returns early); Esc and a click on the
  backdrop close it.

## Have Claude write it from the photo runs on its own (2026-11-19, later)

- Reported "not working at all". Two causes: the button sat inside More options › Prompt (two
  folds deep after the redesign), and pressing it only queued a `describe` job that nothing
  answered until someone ran `/animate-photos`.
- The button now sits under **Length** (`.vs-prw`, outside the Prompt fold); the Prompt fold is on
  the panel too, no longer inside More options. While Claude writes, Generate is disabled
  ("Waiting for Claude's prompt").
- `serve.py` starts `desc_run` in a thread when a `describe` job arrives: Claude Code headless
  (`claude -p`, `--model sonnet`, `--allowedTools Read`, `--add-dir _animate`,
  `--json-schema {prompt, sheet, words}`, cwd `~` so the repo's CLAUDE.md and hooks do not load),
  given the photo path, the CASV rules (`CASV_RULES`) and the whole photo-to-video-prompt SKILL.md.
  It checks the result like `animate.py prompt` (≤2,500, SCENE CONTEXT…POSITIVE LOCKS) and sets
  `described`; anything else sets `failed` with a reason the clip shows.
- `claude_bin()`: `claude` on PATH, `~/.local/bin`, `~/.claude/local`, else the desktop app's
  bundled copy (`~/Library/Application Support/Claude/claude-code/<ver>/<hash>/claude.app/…`).
  `claude_env()` drops `CLAUDECODE*` / `CLAUDE_CODE_*` so a server started from a session still runs it.
- That copy is not signed in by itself (checked 2026-11-19: `auth status` loggedIn false). One-time:
  `python3 tools/video-dev/serve.py --claude-login` (runs `claude auth login`). Until then the clip
  reads "Claude is not signed in on this computer…" with that command.
- Tested: the button, the writing state, the not-signed-in message, all from a real click. After
  the sign-in (team plan): the couple test photo came back in 15 s (2,405 characters), and the
  button on The Wilds p19 in 24 s (2,429), both describing the photo, all 14 headings, the move
  phrase verbatim. The first try ran 2,625 characters, so the rules now aim for about 2,200 and an
  over-cap prompt gets one text-only tightening pass (`step: shortening`) before it is refused.

## Extend to 9:16 before animating (2026-11-20, by request)
A landscape photo came out cropped: `frameFor` drew the clip's own framing (Fill the frame) into the
1080×1920 start frame, so Higgsfield never saw the sides. Now a photo wider than the video
(`wideOf`: photo aspect over the canvas aspect ×1.03, so 3:4 counts for 9:16) shows **Extend to
9:16 · Yes / No** under Length, Yes by default (`genExt`).
- **The start frame** is the whole photo at full width, centred, between flat grey bands
  (`EXT_GREY` #808080, a working file for the model, never artwork); Fill the frame, Zoom and the
  sliders do not apply. The job carries `extend: true` and `ext: {y, h}` (the band).
- **The server** (`hf_run`, step `extending`) runs Nano Banana 2.1 (`nano_banana_2_1`, 2k, the
  job's aspect, `EXT_PROMPT`), downloads it, and pastes the original photo back over the middle
  with a 32 px feather (`ext_merge`, Pillow; without Pillow the painted frame is used as it comes),
  so the photo's pixels cannot drift. That `<id>.ext.jpg` is the video's start image (`start`).
  Cancel removes every `<id>.*` file.
- **Price**: the cost check adds the extension (2 credits at 2k; 1.5 at 1k) to the video's total,
  so the confirm reads e.g. 37 credits for a 5 s Draft. `EXT_CR` shows it in the panel.
- **Claude's prompt**: describe jobs get the grey-banded frame plus `EXT_RULE` (write LOCATION MAP
  and FIRST FRAME for the taller frame, never mention bands). The prompt's `sig` gains `|ext`, so
  switching Extend flags the prompt as written for other settings.
- **/animate-photos**: step 4b runs the same `extend_prompt` (stored on the job) through
  `generate_image`, then `animate.py extended <id> <url>` calls `serve.py --merge-ext` (one copy of
  the paste) and the extended frame is uploaded as `start_image`.
- Tested: trial on a Dubai skyline photo (band re-rendered at offset 0,0, mean difference ~9/255
  before the paste-back); on The Wilds p4 (3:4) from a real click: the row, Claude's prompt
  ("…with more sky above and more pool below"), the confirm at 37 credits, then the server's
  `ext_run` alone in 30 s (2 credits): more sky and pool, no visible seams. The video itself was
  not generated (Cancel). Not handled: photos taller than the video (would need left/right).

## Detach audio (2026-11-24)

- **Where:** a video clip's inspector, under Sound: **Detach audio** (`#detachBtn` → `detachAudio(c)`).
- **What it does:** adds a piece on the Music track that points at the SAME media record (no second
  copy of the file), at the clip's start, with the clip's `in`, length and `rate`, then mutes the clip.
  The piece is an ordinary audio item afterwards (volume, fades, speed, trim, split, captions).
- **No sound:** the loudness read (`decodeAudioData` → `media.peaks`, 40 a second, also the waveform)
  doubles as the test; a file with no audio track, or only silence, toasts "This clip has no sound to
  detach." and nothing changes. Peaks are stored on the video's record (the scene-cut `DB.put` now
  keeps them too).
- `findBeats` accepts a video record that has peaks, so a detached piece gets bar markers.
- It does not follow the clip: moving or reordering clips later leaves the piece where it is.
- Not on the bot's `edit` (that function is synchronous; the read is not).
- Verified on :8797 with two clips recorded in the page (tone / no audio track): piece at 0 s for
  3.99 s, clip muted, waveform drawn and still drawn after a reload, silent clip refused. Not checked:
  hearing it (the pane has no sound), export.

## Cut at markers (2026-11-24)

- **What:** `cutAtMarkers(kind, one)` cuts a video clip at each scene change in its file (`sceneCuts`,
  from `media.cuts`) and a Sound-track piece at each voice pause (`voiceCuts`, from `voiceStops`).
  File times, so speed and trims hold; a cut within 0.2 s of an end or of the cut before is skipped.
  Nothing moves. One `mark()` for the whole pass, so one Undo takes it back. Later clip pieces drop
  `tr`; inner audio pieces get no fades (the first keeps fade in, the last fade out).
- **Where:** Markers menu › **Cut at markers** (every clip / every Sound-track piece, with counts,
  disabled at 0), and on the selected item: clip inspector › Sound › **Cut at scene changes · N**,
  audio inspector (Sound track only) › **Cut at voice pauses · N**. All are `[data-mkcut]` (`cutBtn`).
- It works whether or not that marker kind is switched on in the menu. Music is never cut (beats).
- A voice pause marker sits where the speech STOPS, so each later piece starts with its silence.
- Captions: as with Cut, every piece keeps the whole script; set captions before cutting, or not at all.
- The scene-cut finder now repaints the inspector when the selected clip's cuts arrive (its count).
- Verified on :8797: a clip with two colour jumps → 3 pieces at 1.42 / 2.81 s; a WAV with two gaps →
  pieces of 1.0 / 1.6 / 1.6 s in place; counts drop to 0 after; Undo restores. Not checked: export.

## Extend photo: CAS's Generative fill in CASV (2026-11-25)

By request ("have the image extension generative fill (firefly) built in CASV as options for photos").

- **Where:** a photo clip's inspector, under Lasts: **Extend photo** (`#extBtn` → `extendPhoto(c)`).
- **What:** it opens CAS's own editor, `genfill.js` (`ProvidentGenfill.open`), unchanged. The file was
  brought onto this branch from `main` byte for byte, so a later merge is clean; never edit it here.
  Sizes offered: 9:16 and 1:1, with CASV's margins as the editor's "Copy margins"; it opens on the
  video's size. Both engines are there. Firefly is the one it opens on in CASV until the user picks
  another (`provident-genfill-engine` is seeded to `firefly` only when empty).
- **Transport:** the same helper, `tools/genfill/serve.py` on `127.0.0.1:7315` (a login item on this
  Mac, see `docs/notes/cas-genfill.md` on main). Firefly runs on the user's Adobe account through the
  Adobe connector; Nano Banana costs Higgsfield credits and shows its price on the button.
- **Use on 9:16 / 1:1:** the result becomes a NEW photo in Your media ("<name> extended 9x16"), and
  the clip is pointed at it with Fill, zoom 100, centred. The original stays in Your media; Undo
  points the clip back.
- CASV's key handler returns early while `.gf-ov` is open (Delete would otherwise remove the clip).
- **In the background (2026-12-08, main):** the run belongs to the page, so the editor can be closed
  and a pill bottom left (`.gf-tray`) shows it; `extendPhoto` passes `owner: 'casv:<clip id>'`,
  `title: 'Clip photo'` and `current()` (the clip's photo now). No `kind`, so no reload survival here:
  a CASV photo is a blob URL of the page. The pill sits over the timeline's track names; move it with
  `--gf-tray-b` if that ever matters. See `docs/notes/cas-genfill.md`.
- This is separate from the animate queue's own Nano Banana extend (`EXT_*` in serve.py), which
  still runs for wide photos sent to be animated. An already-extended photo needs none.
- Verified on :8797: the editor opens over CASV with Firefly chosen, bands above and below for a wide
  photo, Delete with it open leaves the clip; with a stand-in result the clip took the new photo, the
  new tile appeared and Undo restored the original. NOT run: a real Firefly or Nano Banana generation
  from CASV (the same request CAS sends).

## Higgsfield's own settings in Animate this photo (2026-11-25)

By request (screenshots of Higgsfield's panel: "can i have a built in higgs, specially the duration
slider, and make sure after generation it comes back to CASV placed in timeline and loaded in the library").

- **Animate this photo** now reads like Higgsfield's panel, in this order: Camera move, **Model**
  (Seedance 2.5 / Kling 3.0 / Cinema Studio, moved up from More options), **Duration** slider,
  Aspect ratio (read only: the video's size), **Quality**, **Bitrate**, Extend, Prompt, then
  **Generate · N credits**. More options keeps Extra direction, People and the queue link.
- **Duration** is a slider, one-second steps, with tick labels: Seedance 4 to 30 s (4 / 10 / 15 / 20 /
  30), Kling 3 to 15, Cinema Studio 3 to 12 (`GEN_LIM`, `genDurOf`). Limits were read from Higgsfield's
  tool with free quotes that day (it refuses 3 and 31 for Seedance). Switching model clamps the length.
  The old 5 / 8 / 10 buttons are gone; a script import now sets the scene's own length (4 to 30).
- **Quality** (Seedance): 480p / 720p / 1080p / 4K = 3 / 7 / 16 / 28 credits a second (`GEN_RES`).
  **Bitrate** Standard / High does not change the price. Kling and Cinema keep Standard / Pro.
  Stored as `genRes` / `genBit`; `genMode` is still written (pro for 1080p and 4K) for old jobs and
  the /animate-photos skill, which reads `mode` and does NOT know 480p or 4K.
- The button's figure is the table x seconds (+ the extension); pressing it still asks Higgsfield
  for the exact price and shows the confirm card before anything is spent.
- **Server:** the job carries `resolution` and `bitrate`; `hf_args` uses them for Seedance and clamps
  the duration to `HF_DUR`. An older running server ignores them (restart it).
- **Unlimited mode is not here:** Higgsfield's command-line tool has no such parameter
  (`use_unlim` is refused as unknown), so CASV always spends credits.
- **Coming back** was already built and is unchanged: the finished clip takes the photo's place on
  the timeline and is added to Your media (`animPoll` → `jobToMedia`), also after a reload.
- Verified on :8797: slider by a real click (13 s), 1080p → "Generate · 210 credits", Higgsfield's
  own quote on the confirm card 210, Cancel removed the job; nothing spent. NOT run: a real
  generation at the new lengths or at 480p / 4K.

## Critique, audit and declutter (2026-11-25, /impeccable)

Critique 27/40 and audit 13/20 (snapshot in `.impeccable/critique/`). The user chose: fix everything,
keep Higgsfield's four settings visible in Animate, keep the library's filters and folders always on.

**Removed**
- The inspector's sticky Duplicate / Delete footer (toolbar, Cmd-D and Delete remain; `#iDup` / `#iDel`
  handlers are dead code now).
- Markers menu › Cut at markers (the per-clip / per-piece buttons in the inspector stay; `cutAtMarkers`
  with no `one` is still there for a future bot op).
- Audio tab › "Or make one" buttons: one link, "Or generate a voiceover or music", opens the Generate tab.
- Animate › Aspect ratio row; End card › Position switch (the slider sets the same `y`).
- The "CASV · prototype" chip; the stage header's repeated size name (`#szName`, `#szRatio` hidden).
- About 20 `.vs-note` paragraphs: now `title` tooltips or gone. Kept: cost, failure and "run
  /animate-photos" notes. `rateNote` is empty at 100% (`.vs-note:empty` hides it).

**Collapsed** (`acc(key, title, meta, body)` → `details.vs-pr`, open state in `ACC`, in `#insp` and `#gen`)
- Animate: 6 moves then "More moves" (`mvAll`); Extend, the prompt box, direction, people and the queue
  link are under More options. Visible: Camera move, Model, Duration, Quality, Bitrate, Generate.
- Captions › Fine-tune (Letters, brass, Height, Earlier / later). Speed › Fit to a length.
  Apply to all. The Option-drag hint moved to the Shortcuts card.

**Changed**
- Right rail's third tab is **Generate** (was Queue); its count is this video's jobs only (`jobClip`).
  Jobs from other videos fold under "Other videos", with **Clear N stalled** (`#qClear`).
- Graphics tab lists a photo only once it is placed as a graphic (`libAll`).
- "From Higgsfield" is a link under the drop zone.
- Keyboard: every timeline piece is a tab stop with a name; Enter or Space selects it.
- `labelFields(root)` gives every `.vs-f` / `.vs-row` control its visible label as `aria-label`.
- Phone: the total time hides under 520 px (it ran under Markers), the Add / Edit switch sticks to
  the foot, the video name gets its width back, Send has a label. Star / more targets 24 px; ticks
  and tile badges 11 px.

**Not done:** `.p-in` field edge contrast (1.3:1; a kit change that fans out to CAS and OPS),
`prefers-color-scheme`, a `main` landmark and headings, roving focus in the tab lists.

Verified on :8797: photo inspector 2069 → 1092 px tall, 0 unlabelled fields, a clip selected by Tab +
Enter with focus kept, Generate tab folds 3 foreign jobs, phone at 375 with no overlap or overflow.

## Critique, audit and declutter (2026-11-25)

`/impeccable critique and audit`: design health 27/40, technical audit 13/20; the report is in
`.impeccable/critique/2026-11-25T12-26-06Z__provident-video-studio-html.md`. The user chose
"Everything", "Keep Higgsfield's four" visible in Animate, and to KEEP the library filters and folders.

- **Removed:** the inspector's sticky Duplicate / Delete footer (toolbar, Cmd-D and Delete remain);
  Animate's read-only Aspect ratio row and three notes; the End card's Position switch (the slider
  sets the same value); the "CASV · prototype" chip and the repeated size name over the canvas; the
  Markers menu's Cut at markers block (the per-piece buttons in the inspector stay); the Audio tab's
  "Or make one" (Voiceover and Music live in the right rail only); most `.vs-note` paragraphs (40 → 21,
  the rest are cost, consequence or error notes; several became `title` tooltips).
- **Renamed:** the right rail's Queue tab is **Generate**; its count is this video's jobs only.
- **Collapsed** (`acc(key, title, meta, body)`, open state in `ACC`): Apply to all, Captions ›
  Fine-tune, Speed › Fit to a length, Generate › Other videos. Animate shows 6 camera moves with
  **More moves**; Extend, Prompt, direction and the queue link sit under More options.
- **Merged:** "From Higgsfield" is a link under the drop zone; Graphics lists a photo only once it is
  placed as a graphic (`libAll`).
- **Accessibility:** every timeline piece is a tab stop with a name (Enter or Space selects it);
  `labelFields(root)` gives each `.vs-f` control its label's text as `aria-label`; Send has a label;
  targets 22 → 24 px; 10 / 10.5 px text → 11 px.
- **Phone:** the Add / Edit switch is pinned at the foot; the timecode keeps its own width and
  Markers and Lengths are icon-only under 520 px (they overlapped); the file name has room.
- Measured after: photo inspector 2,069 → 1,381 px tall, 5 notes → 1, no console errors.
- NOT done: the kit-level field edge contrast (1.29:1, it would change CAS and OPS too), following
  the system light/dark setting, a heading structure, roving focus in the tab lists, Clear stalled.

## Playhead snapping on clip resizes, and clip lengths (2026-11-25)

By request ("snap on play head when resizing clip layers, for all elements in timeline; a live preview
of how much time a clip currently is, maybe switched on with a toggle").

- Texts, graphics and sounds already snapped their ends to the playhead (`snapT` includes `T`). Now a
  **video or photo clip** does too, on either handle: clips sit end to end, so both handles move the
  clip's END on the timeline, and that end is what snaps (to the playhead and to other pieces' edges,
  8 px). **Option-drag stretch** snaps the same way for clips and sounds. A group of clips resized
  together does not snap.
- The playhead turns `--ps-link` while a dragged end sits on it (`.vs-tl[data-snapped]`).
- **Lengths** (`#lenBtn`, timeline bar, beside Markers; `provident-video-lens`): each piece shows its
  length ("2.2 s", m:ss from a minute). Off, the piece being resized or stretched still shows it
  while it is dragged (`lenTag`), and it goes with the release.
- Verified on :8797 with real drags: playhead at 1.50 s, a clip's right end dragged to within 5 px →
  `out` exactly 1.5; the tag showed during the drag and cleared after; toggle on showed "2.2 s" and
  was remembered; no overlap at 375 px. Not checked: Option-drag snapping (the pane sends no modifier
  keys), light theme.


# NOTHING IN THE BROWSER; SAVE TO THE AD SET'S DRIVE FOLDER (2026-11-26, by request)

"have the CASV creation saved on the ad set Google Drive folder, have a save button … avoid saving
in the browser, specially the media assets, all files need to be on Google Drive."

- **The working folder**: `_work/<port>/` beside the helper (git-ignored). `state.json` holds what
  localStorage held (`project`, `prev`, `logos`, `lib`, and `drive`, the save window's answer);
  each media file is `<id>.bin` + `<id>.json`. Routes in `tools/video-dev/serve.py`:
  `/api/work/state` (GET, POST {key, value}), `/list`, `/media` (GET, PUT), `/meta`, `/del`.
- **`WS`** (video-studio.js, before the project is read) replaces localStorage for those four keys.
  It reads the state with ONE synchronous request, because the project is needed before the first
  paint. **`DB`** keeps its put / del / all shape but writes to the working folder; writes for one
  item run in order. `await WS.flush()` before any `location.reload()`.
- **A helper started before this change has no `/api/work` routes**: `WS.ok` is false and the page
  uses the browser as before (`IDB`). Restart the helper to switch.
- **The move is once and automatic**: with `WS.ok`, what the browser still holds (the four keys,
  the `provident-video` IndexedDB) is copied to the working folder and removed only after every
  write answered. Small settings (theme, panel sizes, markers, the site address) stay in
  localStorage on purpose.
- **Save** (`#saveBtn`, between Export and Send to CAS; File › Open from an ad set, Save to another
  ad set). Google refuses a sign-in from localhost (`redirect_uri_mismatch`, checked with the
  client's own id), so `driveGo(mode)` opens `casv-save.html#<save|pick|open>.<port>` on the site
  (`CAS_SITE()`, on `main`). That page signs in, reads `/api/work/…` and writes
  `<ad set folder>/Video/<name>.casv` (project only) and `<name> Assets/<role>-NN.<ext>`
  (video, photo, music, voiceover, sound, graphic; numbered in timeline order; a name once given is
  kept in `P.drive.names`). Unchanged files (same name and size) are skipped. Files no longer used
  are left in the folder.
- **The answer comes back twice**: `postMessage` (`ready` → `go` → `saved`), and the `drive` key in
  the working folder, read on focus and at boot. `P.drive = { set, names, at, sig }`; the button
  reads **Saved** while `sig === driveSig()` (the project without `drive`).
- **Open from an ad set** rebuilds the one-file .casv in the save window and PUTs it to
  `/api/outbox/back`, so `casInbox` opens it (it asks first, and replaces the library).
- **Send to CAS still packs its own full .casv** with the same file name in `Video/`; whichever was
  written last is what is there. Both open.
- Verified on 8797 + the Drive stand-in (share-dev 8798): the move out of the browser, save, save
  again (nothing re-uploaded), open on a changed project. NOT exercised: real Google Drive, the
  postMessage path (the test pane opens the window in the same tab), files over a few MB.

# THE LIBRARY BELONGS TO ITS VIDEO (2026-11-26, standing instruction)

"assets are only related to the sessions". Every project has `P.id` (made by `fresh()`, given to an
older project at boot or on Reopen). Every media record carries `pid`: `DB.put` / `putStrict`
stamp the open video's id when there is none, `dbRec` keeps it, and `ownV(m)` (a record with no
pid belongs to the open video) filters `libM()`. So a new video starts with an EMPTY library, and
Reopen the last video, Open project, Open from an ad set and CAS's inbox show that video's own
files (`pidIn(u)` stamps a project's files with its id before they are written). A Higgsfield clip
imported for another video is copied into this one (`hfHas` is per video). Other videos' files stay
in `_work/<port>/`, hidden. First clean-up: 8 files of other projects moved to `_work/8794-removed/`.

Save (same day, by request): the media folder is `Video/Assets/` (no video name), and every save
writes every used file again, replacing the one there. NOTE: two videos saved into the same ad set
share that folder and their `photo-01.jpg`… overwrite each other; Open falls back to the older
`<name> Assets/` folder. Verified on 8797 + the Drive stand-in: two videos' libraries kept apart
across New, Reopen and a reload; save, save again ("replaced").

# SPEED, FINDER DROP ON THE TIMELINE, PLAYHEAD SNAP (2026-11-26, by request)

Measured on a clone of the St. Regis project (17 clips, 62 files) before and after:
- **renderAll 37 ms → 16 ms.** The library drew every photo from its full file (renders up to
  5504 px) as a CSS background; photos now get a 92 px `poster` at import (once, at boot, for older
  ones) and the library and timeline use it.
- **Scrubbing onto a clip** ran renderAll (library and all) at every clip crossed; `landOn` now
  calls `selPaint()` (the ring only) and `renderInspector()`.
- **Dragging or resizing** rebuilt the whole timeline (waveforms, filmstrips, markers) on every
  pointer move; `tlGeomSoon()` moves the boxes in place once a frame and the length tag follows;
  the full render runs on release.
- **Background scans**: `renderTimeline` started `findCuts` for every uncut video at once, each
  playing its file at 2×. Now one at a time (`cutBusy`, `nextCut`), never beside a filmstrip
  build, and both pause while `bgBusy()` (playing, exporting, or the pointer down on the timeline).
  Filmstrips (max 120 frames) are saved on the file as `stripU` / `stripM` and drawn back on load
  instead of being rebuilt by seeking every session.
- Not changed: drawing a photo on the canvas costs ~0.1 ms once decoded; boot reads the working
  folder in ~1.3 s.

**Finder → timeline**: `tl` dragover reads the file type (DataTransfer.items) and `dropPlan(e)`
picks the target: a photo over Graphics → a graphic at the pointer (snapped); a photo or video
anywhere else → a clip on Video in the gap nearest the pointer; a sound → Music, or Sound when over
the Sound track. The track lights (`.vs-trk[data-drop]`) and `.vs-dropmk` shows the gap (a line)
or the spot (a block). `addFiles(files, 'place', plan)` puts it there, one undo step.

**Playhead snap**: `snapT` lands any end within 14 px of the playhead on it before any other edge
or marker (8 px); every resize and move already goes through it. Alt frees a drag from snapping
(Alt on a video or sound end is still Stretch).

# LIBRARY SORT, GENERATION STRIP (2026-11-26, by request)

- **Sort** (`#libSort`, under the folder picker): Newest, Oldest, Name A–Z / Z–A, Longest,
  Shortest; `LIB.sort`, per computer. A file's `at` is stamped when it is added (`DB.putStrict`
  stamps one if missing); older files take the working folder's file time (`/api/work/list` now
  returns `mtime`). Files moved out of the browser on 26 Nov all carry that move's time.
- **The generation strip** (`#genBar`, a third row of `.vs-stage`, under the picture): the
  selected PHOTO clip's move, model, length slider and quality as compact controls with
  **Generate · N credits**; then, by the job's state, the price confirmation (Cancel / Generate),
  the progress (bar, step, "2:34 of about 2:45", Stop waiting) or "Waiting in the queue"; and this
  video's queue as chips (elapsed time and a thin bar while generating; click selects and seeks
  to the clip; Clear N stalled). Same job functions as the Generate tab (animSend, animRun,
  animCancel), so nothing spends without the quote and a yes. Hidden when there is nothing to show
  (`fitCanvas` runs when it appears or goes).
- **The bar's percentage is an estimate**: Higgsfield reports none. `jobEst(j)` is the median
  run time of that model's finished jobs on this computer (3 or more), else 200 / 160 / 150 s for
  Seedance / Kling / Cinema Studio. Past 90% it slows and stops at 99; past the estimate the text
  reads "taking longer than usual".
- **A video takes its id back**: if `P.id` is missing, or no library file carries it, boot adopts
  the pid most of its own timeline's files carry, so the library cannot empty itself.
- Verified on a separate test copy (own `_animate`) with stand-in generating / waiting jobs, and
  the Generate path up to Higgsfield's free quote (70 credits for Seedance 10 s 720p), cancelled.

**Redesigned the same day (/impeccable): the take deck.** The strip became a console card floating
on the stage (`.vs-gbar`, 12px from the stage's edges, card fill + hairline ring, no shadow). Its
thumbnail (`.vs-dk-pv`, 9:16) plays the chosen camera move on the photo with the move tiles' own
keyframes; the settings are labelled pills (Move, Model, Length with its slider, Quality) on one
line from about 1180px of deck width; one navy Generate. The same card turns into the confirmation
("Spend N credits on this take?") and into a progress band: the step and the take on the left, the
elapsed time large in tabular figures with "of about 2:45" beside it, a 6px track under both. The
queue is a column of 9:16 tiles at the deck's end that fill from below while they render (a row
under 760px). The chevron folds the deck to one 40px line (name, a thin bar, the time, the queue
count), kept per computer in localStorage (`provident-video-deck`). The deck reflows on its own
width (container queries at 1180 / 760 / 480). Measured: one row 116px at 1252px wide, 160 / 234px
in a 598px column, 40px folded.

**Right panel to the foot, duplicates out (2026-11-26, by request).** On a desktop (over 860px)
`.vs-body` is `display:contents` and its children are placed on the page grid: the right panel
spans the picture, the transport bar and the timeline (`grid-row: 2 / span 3`); the timeline and
its bar run under the library and the picture only. The library divider is placed in the picture's
grid area (`2 / 3`, or an absolutely placed item runs to the page's foot). Phones keep their own
layout. The Selected panel's **Animate this photo** keeps only what the deck does not have
(extend, prompt, extra direction, people, queue it for Claude) and hides while a job is in hand;
the Generate tab is **Voiceover | Music** (its Animate queue went to the deck; other videos'
jobs are no longer listed anywhere, and still come home when they finish).

# MOTION GRAPHICS (2026-11-26, by request)

The Graphics track and library tab are **Motion graphics**, and they take videos. A video added
from that tab, or dropped from Finder on the track, is marked `gfx` (kept in `dbRec`) and lists
under Motion graphics only, not Media; any video placed on the track lists there too.
`addLogo` gives a video its own length (to the end of the video at most), full width when it is
the frame's shape (else 60%), no fade, and `tint: 'orig'`; the inspector hides Colour for it (a
motion graphic keeps its own colours). `sync()` drives each one with the clock in its own
element pool `gvel` (muted, pre-rolled, holding playback while it seeks, like the clips);
`drawLogo` draws its current frame. It trims like a sound: the left end moves its `in`, the right
end stops at the file's end. A WebM with an alpha channel keeps its transparency (checked with a
VP9 WebM: the dot drew over the picture with nothing around it); MP4 has no transparency.
Not checked: an export with a motion graphic in it.

**Library tiles drag onto the timeline (2026-11-26, by request).** Pointer events on `#lib`
(never native DnD): past 6px a ghost of the tile's poster follows the pointer, `planFor(kind,
elementFromPoint…)` (the Finder drop's own planner) lights the track and the marker, and on
release `placeMid(mid, plan)` puts it there as one undo step: a photo or video over Motion
graphics becomes a motion graphic at that moment, over the rest of the timeline a clip in the
nearest gap; a sound goes to Music, or Sound. The click that follows a drag is swallowed, so a
plain click still adds the old way. Escape cancels. Checked with a real pointer drag: a Media
video landed on Motion graphics at 5.50 s, no extra clip.

**Across tracks (2026-11-26).** A photo or video clip dragged up onto Motion graphics becomes a
motion graphic at the pointer's time (its length and, for a video, its in-point kept); a photo or
video motion graphic dragged down onto Video becomes a clip in the gap nearest the pointer. While
dragging, `drag.x` holds the plan and the target track lights; on release the slide is undone
from the drag's own undo snapshot and the item moves across (one undo step). Checked both ways
with a real pointer drag.

Testing trap: the Browser pane is the user's own view of CASV. A test copy opened in the pane's
current tab, then its server stopped, left the user on a dead page ("not working"). Test in a new
tab and close it; put the user's tab back on 8794.

**A full-frame motion graphic covers the Square (2026-11-26, by request).** `drawLogo`: a video
graphic shaped 9:16 (within 3%) and at full width on the Reel (`l.w >= 99`) is drawn to cover
whichever size is open, centred, so on 1:1 it fills the square and is cropped top and bottom
instead of standing as a narrow column. Checked by pixels on a 1:1 frame: the graphic's centre
band landed at 300–780 px (cover), not 405–675 (the old fit).

**Videos Chrome cannot play are converted on import (2026-11-26, by request).** A ProRes `.mov`
(After Effects' usual export, often with alpha) fails `probe`; `addFiles` then PUTs it to the
helper's `/api/convert`, which runs macOS's own `/usr/bin/avconvert --preset
PresetHEVCHighestQualityWithAlpha` and returns an HEVC-with-alpha `.mov`. Chrome on a Mac plays
it and draws its transparency onto the canvas (checked: corner pixel alpha 0 in the clip itself;
on the canvas the photo showed through around the shape). No ffmpeg (none on this Mac, no
Homebrew). A 1 s 540×960 ProRes 4444 converted in about 2 s, 1.19 MB → 30 KB. Not checked: a long
or 4K ProRes file, Safari, and an export with one in it.

**Fix, same day: our own converter.** The user's 10.mov failed with avconvert's preset list
("…PresetMediumQuality"): `PresetHEVCHighestQualityWithAlpha` is refused for any file WITHOUT an
alpha channel (reproduced with a ProRes 422 clip), so their file has no transparency in it.
`/api/convert` now runs `tools/video-dev/casv-convert.swift` (AVFoundation: AVAssetReader → BGRA
→ CIContext scale/orient → AVAssetWriter `.hevcWithAlpha`, sound to AAC, longest side 2160, even
sizes), compiled once by `swiftc` into `_work/bin/casv-convert` (rebuilt when the .swift is
newer). It reports `alpha` or `opaque` from the first frame (`X-CASV-Alpha`), and the studio says
so: an opaque file is converted and placed, with "the file has no transparent background … export
ProRes 4444 with RGB + Alpha, or a WebM". Checked: ProRes 4444 with alpha → kept; ProRes 422 →
converted, told opaque; 1081×1921 and 4096×2304 sources → 1082×1922 and 2160×1216.

**And the two old codecs (same day).** The next 10.mov failed with "Cannot Decode": macOS has no
decoder for QuickTime Animation (`rle `) or PNG (`png `), After Effects' classic transparent
exports, since Catalina. `casv-convert` now reads those samples as they are (passthrough
reader) and decodes them itself: PNG through ImageIO, Animation with an RLE decoder (24 / 32-bit,
deltas onto the previous frame, as FFmpeg's qtrle). Any other codec it cannot read is named in
the error (ProRes RAW, HAP, CineForm, DNxHD …) with "Export it as ProRes 4444 with RGB + Alpha,
or a WebM". Checked with generated Animation and PNG movies that avconvert refuses: both converted,
box colour right, corners fully transparent.

**Navy wash behind a motion graphic (2026-11-26, by request).** The graphic's settings carry
**Navy wash behind it** (On / Off, `washOn`) and, when on, **Wash intensity** 10–90 % (`wash`,
40 by default). `drawWash(l)` lays the brand navy (`ART.wash`, an artwork literal, never a chrome
token) over the whole frame just before the graphic itself, at the graphic's own fade and
opacity, so it comes and goes with it. Checked by pixels: a corner of the photo went
61,103,147 → 47,78,114 at 40 % → 32,53,82 at 80 %, the graphic staying bright above it.

## CASV on demand: install on a new Mac (2026-11-26)

By request: CASV is not on a Mac by default; anything on the site that calls CASV offers to install it, with a progress bar.

- `tools/video-dev/casv-local.sh` is the whole payload manager: `install` (default) · `update` · `open` · `signin` · `status` · `uninstall`. The site copies one line, `curl -fsSL https://raw.githubusercontent.com/kelvin-inigo/Provident-Design-Studio/main/tools/video-dev/casv-local.sh | bash` (the `video-studio` branch until 2026-12-24); a web page cannot start an installer itself, so pasting it in Terminal is the one manual step.
- Install: Apple's Command Line Tools if missing (`xcode-select --install`, then it waits; Python 3 and `/usr/bin/swiftc` come from them) → the branch's files from codeload (the GitHub API gives the commit; `.casv-version` stamps it) rsync'd into `~/Provident Video Studio/` (outside Documents: no privacy prompt for the helper), never touching `_work _animate _outbox _inbox` → login item `ae.provident.casv` (`/usr/bin/python3 -u serve.py 8794`, KeepAlive, log `~/Library/Logs/Provident/casv.log`, PATH with `~/.local/node/bin`) → Higgsfield CLI if missing (Node 22 from nodejs.org, SHA-256 checked, into `~/.local/node`, then `npm i -g @higgsfield/cli`; failure is not fatal) → `~/Applications/Provident Video Studio.app` (osacompile, built locally so not quarantined) which runs `casv-local.sh open`: update if the branch moved (helper restarted), then open the page.
- Progress: while installing it serves `{pct,text,state:run|done|error}` on `127.0.0.1:8793` with a netcat loop (Python may not exist yet), CORS `*` and `Allow-Private-Network`. The site's dialog polls it every second.
- It refuses to install if something else already answers on 8794 without its login item (a hand-started dev copy, like this Mac's).
- Sign-ins stay the designer's: `casv-local.sh signin` runs `higgsfield auth login` and `serve.py --claude-login`.
- A changed `casv-convert.swift` deletes `_work/bin/casv-convert` so it is rebuilt on next use.
- Test overrides: `CASV_DIR CASV_PORT CASV_FEEDPORT CASV_LABEL CASV_APPS CASV_TARBALL CASV_NO_OPEN`. Tested on a scratch folder with ports 8797/8789 and label `ae.provident.casv-test` (installed, served, uninstalled); not yet run on a Mac without the Command Line Tools.
- Site side (main, `share-link.js`): `CasvGet.ensure({why})` — see docs/notes/reviews-sharing-drive.md.
- 2026-11-26, fix: an install on a designer Mac stopped at "Downloading CASV": GitHub's API (60 asks an hour per network, shared by the office) was used up. The newest commit now comes from `git ls-remote` (no such limit; git is there once Apple's tools are), the API only as fallback, and the error names which step failed.

## Claude Motion mographs (2026-11-26, by request: "build the claude motion to CASV, CM give links to every mograph")

- A CM link (`https://claude.ai/artifact/<id>`) is a Motion film: HTML/JS scenes in the artifact's private store, played live by the type's page. It holds no video file and the helper cannot sign in to claude.ai, so the file always comes from the film's own Export (MP4, GIF, or MOV overlay with alpha).
- Motion graphics tab › **Or bring one from Claude Motion**: paste the link (checked against `claude.ai/(code/)artifact/…`), the film opens in a new tab, and a "Waiting for Claude Motion" box (timer, Open the film again, Stop waiting) polls the helper every 2 s.
- Helper: `GET /api/cm/wait?since=<epoch s>` lists video files (mov/mp4/m4v/webm) directly in `~/Downloads` modified since then, newest first, plus `busy` while a `.crdownload/.download/.part` exists; `GET /api/cm/file?name=` streams one (plain basename only). No permission for Downloads → 403 with where to allow it.
- The page takes the newest file once its size is the same on two polls, and runs it through `addFiles` as a motion graphic (so a ProRes MOV overlay is converted with its alpha, as before). The media record keeps `cm` (its link); `dbRec` saves it.
- The graphic's inspector gets **Claude Motion › Open in Claude Motion / Update from Claude Motion**. Update waits the same way; the new export takes the old one's name, star and folder, replaces it at every place on the timeline, and the old copy is removed from the library.
- A file dropped on the Motion graphics tab while waiting counts as that export (it gets the link).
- Stops after 20 minutes. Tested on a copy (8797) with test files in Downloads: import with link, placed at the playhead, inspector buttons, Update swap saved. Not tested: a real CM Export (the test pane blocks the film's tab) and macOS's Downloads permission prompt on a new Mac.

## Mograph, and the wash takes CAS's scrim colours (2026-11-26, by request)

- "Motion graphics" is now **Mograph** wherever it shows: the left tab, the timeline track, "Your mographs", "Drop a mograph or logo", the inspector title and the Apply-to-all wording. Code names (`logo`, `logos`, `gfx`) are unchanged.
- "Navy wash behind it" is now **Wash behind it**, and its colour is picked from CAS's scrim swatches (`CampaignStudio.SCRIMS`, copied as `WASHES`: six dark, six light) or typed as a hex; stored per mograph as `washHex` (default Brand navy #1A2942), drawn by `drawWash` through `washRgb` (an invalid hex falls back to the brand navy). The swatches are the canvas's literals shown in the chrome, as CAS does.
- Checked on a copy: 12 swatches, the picked one ringed, the canvas under the wash shifts with each colour (White lighter, Black darker, Off unchanged).

- 2026-11-27, fix: cutting a video mograph (S) started its second piece from the video's first frame; `split()` now gives it `in` = the first piece's `in` + the cut point, as clips and sounds already did. Dragging its left edge already moved `in`.

## CASV is a Chrome web app (2026-11-27, by request: "instead of macos, have it as a chrome web app")

- Asked first whether to make a native macOS app: advised against (a SwiftUI rewrite duplicates the canvas CAS shares; a WKWebView wrapper swaps Chrome for WebKit, which CASV was never tested on; signing and notarising for other Macs). The user chose a Chrome web app instead.
- `casv-manifest.json` (linked from the page head with `theme-color`, a favicon and an apple-touch-icon): `id` and `start_url` are the page itself, `scope` the helper's root, `display: standalone`, `launch_handler: focus-existing` (opening the app again brings the open window forward and never reloads unsaved work). Chrome's app id is `http://localhost:8794/Provident%20Video%20Studio.html`, the same as a shortcut made earlier with Chrome's "Create shortcut…", so that shortcut is this app and picks up the name and icon on Chrome's next manifest check.
- Icons: the user's own mark, `casv-icon.svg` (their CASV.svg as supplied: navy #1A2942 square, white "p." and "CASV" in a rounded frame), linked as the SVG favicon beside the PNG one. `casv-icon-{180,192,512}.png` are rendered from it in headless Chrome (a 1:1 img page, `--window-size=N,N --force-device-scale-factor=1`), as PDS's icons were on main (5ed84fb); the 512 doubles as the maskable icon (the mark sits inside the safe circle). `tools/video-dev/casv.icns` is the 1024 render on Apple's 824-on-1024 rounded square, for the launcher. (A first pass drew PDS's "p." with a play mark for the dot; replaced the same day by the supplied SVG. Later that day the user supplied a revised CASV.svg with a smaller mark; all four files were rendered again. The first PNG pass had left the 180 a blank navy square, because the img had not painted when headless Chrome took the shot, so the renders now inline the SVG in the page with `--virtual-time-budget=1000`. The `.icns` is built with `iconutil` from a 16–1024 iconset: the 1024 render on an 824 rounded square (radius 185) on a transparent 1024.) The manifest's background/theme stay #131519, the chrome's dark ground.
- File menu › **Install CASV as an app** (`#installBtn`, after the theme switch): shown only after Chrome's `beforeinstallprompt` and never inside the installed window; `appinstalled` gives a toast. `paintTheme` sets `theme-color` to the chrome's `--ps-app`, so the app window's title bar follows the light/dark theme.
- `casv-local.sh`: `open_page` opens the installed Chrome app (`chrome_app` finds the shim in `~/Applications/Chrome Apps.localized` whose `CrAppModeShortcutURL` is on this port), else the page in Chrome, else the default browser. Install and the "Provident Video Studio" launcher both use it; `app_icon` puts `casv.icns` on the launcher (on install and on every open, so existing installs get it).
- Checked: headless Chrome with a fresh profile, `Page.getAppManifest` no errors, `Page.getInstallabilityErrors` empty, `beforeinstallprompt` showed the menu item; in the Browser pane the item sits in the file menu, and `theme-color` went #131519 › #FFFFFF › #131519 across two theme switches; `chrome_app` found this Mac's existing shim on 8794 and nothing on another port. NOT seen: Chrome's own install dialog, the existing shortcut taking the new name and icon, and the launcher opening the app window on a designer Mac.

## The PDS extension hands Claude Motion exports over (2026-11-27)

- `VideoStudio.cmDeliver(file, link)`: the PDS Chrome extension (branch `pds-extension`, `extension/`) sees a Claude Motion export finish downloading on claude.ai and gives CASV the file with the film's link (the download's referrer). While CASV waits (Bring from Claude Motion, or Update) it counts as that export (an Update replaces the old one); otherwise it comes in as a new mograph with `cm` set. No Downloads polling, no Downloads permission when the extension has file-URL access.
- Checked on a CASV copy (8799): a 21 MB mp4 arrived as a mograph with `cm`. Not checked: a real export downloading from claude.ai.

## CAS's design components in CASV (2026-11-27, by request: "import all the design components from CAS to CASV, as well as all their variants … function similar to CAS")

- **A copy, not a shared file** (the user's pick, so CAS on main is untouched): `cas-components.js` is GENERATED by `node tools/video-dev/cas-copy/make.cjs`, which loads CAS's class from `main` in Node (vm, stand-ins for the DOM) and writes the members CASV needs word for word (`Function.toString`): `modLayout`, `emitEls`, `tkFor`, `tkMod`, `modPx`, `VOPT`/`VDESC`, `iconUrl`, `newVariant`, `gapOf`, `railBox`, `inkSwatches` and everything they reach (115 members, ~89 KB), inside a class still named `CampaignStudio` so every `C.x` resolves; plus StudioBase's `meas`/`mctx`/`wrapRuns`/`fontAsc`/`dirOf`, runtime.js's `providentFillText`, and `paintOps` = CAS's `renderOpsToCanvas` drawing onto a canvas it is given (so glass blurs CASV's video). Stand-in: `mirrored()` → false (no Arabic mirror in CASV). Custom screenshot components (`cust`) and Graphic are left out (Mograph covers pictures). **Do not edit cas-components.js by hand; change CAS and run make.cjs.** It fails loudly if renderOpsToCanvas changes shape.
- In CASV a component is a Text-track item: `comp` (type), `m` (CAS's module record: text / sub / chips / cols / figTop / big / h / inkHex), `vr` (variant), `size` (s/m/l/xl, CAS's msize), `pos` top/bottom, `align`, `anim` (CASV's text effects; Line by line / Word by word stagger the component's pieces top to bottom), `icons` (Material Symbols names per slot, fetched as text into blob URLs so the canvas stays clean; defaults apartment, payments, event, verified, location_on, key).
- Placement = CAS's: tokens from `tkFor('st'|'sq')`, margins `tk.pad` (9:16 260/100/460/100, 1:1 80), the bottom group inside `railBox` (Reels rail), gap `gapS × gapOf` (1.5). Components on the same edge and on screen together stack in timeline order; the wordmark's own edge keeps `tk.logo + 80` clear.
- Left rail › Text › **Add a component** (Text: Eyebrow, Headline, Hook, Body · Data: Price, Key facts, Tags, Bullets, Steps · Action and structure: Button, Divider, Spacer), CAS's defaults. Right rail: the words (lists one field per item, Add / remove), **Style** tiles that are real renders of each variant (cached), Size S–XL, Ink (CAS's inkSwatches), Icons when the variant draws them, Position, Alignment, Effect, Timing; Apply to all for the same type. Split and Duplicate give the piece its own `m`.
- Checked on a copy (8789): all 12 tiles add; eyebrow, headline, key facts (Row, Icon row with icons, Glass row blurring the video) and button stack in the bottom group; the Square lays out on CAS's 1:1 tokens; playback without errors. Not checked: every one of the 55 variants one by one, export.

## Text library trimmed; a wash behind every text (2026-11-27, by request)

- Text tab: the callouts Measure, Count up and Outline box left the library; only **End card** stays (heading "End card"). Callouts already on a video still play and edit.
- "If there is a text on top of the video, there should be an overlay wash if content is centre, scrim if top or bottom — grab the controls from the mograph layers": texts and CAS components now have the mograph's **Wash behind it** controls (On/Off, CAS's 12 scrim swatches or a hex, intensity 10–90), one `washCtl` in the inspector for all three. Fields `washOn` / `washHex` / `wash`, as on a mograph.
- A centred text draws an overlay over the whole picture (intensity × .85); a top or bottom text a scrim from that edge to 320 px past the text, as the old `scrim` did. Components get one scrim per edge group, set by the first component there with its wash on. New texts and components start with the wash on at 55%.
- Texts saved before carry `scrim` only: `washOf()` reads it (on when > 0), and opening one in the inspector converts it. Apply to all covers the wash for texts and components.
- Checked on a copy: centred text darkens the whole frame (corner 129→80), Off restores it; bottom/top texts darken only their edge; a component's bottom scrim on/off.

## The Assistant: Claude or Grok edits the open video (2026-11-27, by request)

"give option for grok or claude cowork to take over, let me prompt instruction then they take over" (for CASV). Asked how: the user chose **live inside CASV** over a hand-off to the Cowork / Grok apps.

- Right rail › **Assistant** (`rtab = 'ai'`, `#ai`, beside Selected · Brand · Generate): an instruction box, **Claude | Grok**, **Let it work** (⌘Return). The page sends the instruction and `aiProject()` (the bot's `summary()` plus this video's whole library through `ownV`, the playhead and the studio's lists) to `POST /api/assist`; the answer is `{said, ops}` in the bot's own edit steps. Each step is applied with `VideoStudio.bot.edit([op])` and listed as it lands (green / red with the studio's reason); failed steps go back once for a fix. `aiHold` keeps the rail on the Assistant while the steps select things (an `add_text` selects its text, which used to flip the rail to Selected, then Brand).
- **Undo all** puts back the video as it was when the run started (`AI.before`); the same state is one ⌘Z step. The run saves like any edit (`dirty`, `save()`).
- `serve.py`: `ASSIST_RULES` (the steps, brand rules: sentence case but names keep their capitals, no invented prices / permits / listing numbers / dates, say what could not be done), `assist_claude` (Claude Code headless, `--model opus`, `--json-schema ASSIST_SCHEMA`, cwd `~`; same sign-in as Have Claude write it) and `assist_grok` (the xAI API, `grok-4` unless `CASV_GROK_MODEL`, JSON mode). The key lives in `~/Library/Application Support/Provident/casv-xai-key` (0600) or `XAI_API_KEY`, set with `serve.py --grok-key` (also step 3 of `casv-local.sh signin`); never in the repo. `GET /api/assist/status` says which of the two this Mac can run; Grok without a key greys out Let it work and names the command. A helper older than this answers 404, and the panel asks to restart CASV.
- Tested on a CASV copy (8799) with real clicks at 1440×900: Claude planned 4 steps in about 7 s (both clips 3 s, the headline at the top with Rise, the wordmark centred at the bottom), all applied, the rail stayed on the Assistant, Undo all emptied the timeline; Grok without a key showed the command; all four rail tabs fit. **Not tested:** Grok itself (no xAI key on this Mac; the model name `grok-4` is a default to check), the light theme, phones, a long instruction that needs the fix round.
- **The user's running helper (:8794) must be restarted** to answer `/api/assist`.

## Time stretch on video mographs (2026-11-27, by request: "anywhere video clip related, give option to time stretch")

- Video clips and sounds already had it (Speed: Plays at, Fit to a length, Back to natural speed; Option-drag an end). A **video mograph** now has the same: a Speed section (25%–400%, `VRATE`), Option-drag an end, the % on its timeline item. Its `rate` works like a sound's: the same stretch of the file, so its length follows (`setRate` treats every kind but a clip that way); playback sets `playbackRate` and seeks `in + rel × rate`; a cut piece starts at `in + d × rate`; Lasts can't run past the file's end. "Pitch is kept." shows only where there is sound.
- Checked on a copy: 200% halves the mograph (4.35 → 2.17 s) and tags it, survives a reload, 100% restores it. Option-drag on a mograph not tried with a real pointer.

## The Drive link: the library and the ad set's Video/Assets stay the same (2026-11-27, by request: "anything that is imported on the library should automatically go where the google drive folder assets is, then it automatically reads the existing files inside the google drive folder")

- Google refuses a sign-in on localhost, so the sync runs in the SITE's window: `casv-save.html#sync.<port>` (on main), the user's pick over handing CASV a token. It stays open beside CASV, holds the Google sign-in, and every 5 s: uploads each library file of the open video (`pid`) that Drive lacks into `<ad set>/Video/Assets/`, named by role like Save (`nameAll`), and writes the Drive id/name into the file's record (`gid`/`gname`, via `/api/work/meta`); downloads each video/image/audio file in that folder the library lacks into the working folder (`PUT /api/work/media`, meta with `pid`, `gid`, `gname`). A file Save already wrote (same name and size) is adopted, not uploaded again. Nothing is deleted on either side. Google's hour running out shows "Continue with Google".
- Linking: the first time, the window asks for the ad set (`findSets`/`choose`) and answers `{what: 'linked', set}` by message and in the working folder (`drive` key); CASV's `driveLinked` sets `P.drive.set` (Save's link, so Save goes there too). CASV also checks the `drive` key every 5 s while unlinked.
- Heartbeat: each round the window posts `{what: 'sync', state: ok|error, …}` to CASV and leaves it in the working folder (`sync` key, now in `WORK_KEYS`); CASV reads it when no message came (another tab, a reload). Closing the window clears it.
- CASV: a cloud button left of Save (`#syncBtn`): cloud_upload = not linked, cloud_off = link closed, cloud_done (`--ps-good`) = in step, red = error; click opens the window. Library tiles carry a dot once linked: green = in Video/Assets, grey = only on this Mac. `syncPull` takes in files the window downloaded (probe, poster, `DB.put`) and Drive ids it wrote. Importing while linked with the window closed says to open it. `dbRec` keeps `gid`/`gname`; the helper's `/api/work/meta` keeps them when CASV rewrites a record without them.
- Save: finds each file by its `gid` first, renames it to its role name if it differs, and writes `gid`/`gname` back, so Save and the Drive link never make two copies.
- Checked on the Drive stand-in (site 8788 + CASV copy 8789): link by choosing the ad set; 91 library files uploaded and a teammate's photo already in Assets came into the library; a new import uploaded by itself and turned green; another round changed nothing (92 files, no duplicate names); Save afterwards replaced and renamed in place (still 92). NOT exercised: real Google Drive, the window opened as a real pop-up (the test pane opens it in its own tab, so the message path was not used; the working-folder path was), large uploads.

## MAGI-2 is a fourth model (2026-11-27, by request: "build magi-2 on the CASV")

- `GEN_MODELS` gains `['magi', 'MAGI-2', 'magi_2', 2.5, 2.5]` (Sand AI on Higgsfield), second in the list; Seedance 2.5 is still the default. Limits `GEN_LIM.magi` 4 to 30 s (the tool refuses 3 and 31).
- One quality: 1080p with its own sound, 2.5 credits a second. The deck's Quality pill shows the single choice `1080p` (`genMagi`), the job always carries `resolution: '1080p'`, and `genMode` / `genRes` on the clip are left alone so switching back to another model keeps its setting.
- Server: `HF_DUR['magi_2']`, and `hf_args` sends `--resolution 1080p --generate_audio true` with `--start-image`. MAGI-2 refuses `mode` and `sound` ("Unknown params"), so a server started before this change fails a MAGI-2 take at the price step, nothing spent: restart it.
- The animate-photos skill's table has a `magi_2` row (this branch's copy; main's copy is not changed).
- Prices that day, free quotes at 9:16 with a start photo: 12.5 for 5 s, 25 for 10 s. For scale, per second: Kling 3.0 1.75 / 2, Kling 4.0 3.75 at 1080p, Seedance 2.5 16 at 1080p.
- Checked in the Browser pane on a blank project with a test photo: the Model pill lists MAGI-2; Length 4 to 30; the button reads 12.5 / 25 / 75 credits at 5 / 10 / 30 s; Kling and back keeps its own Quality. `hf_args` checked by calling it.
- Server restarted once the Kling clip had landed; the price step then ran through the page: Generate on a 10 s MAGI-2 take → "Spend 25 credits on this take?" → Cancel, job gone from `_animate/`.
- **Not tested:** a real MAGI-2 generation (nothing was spent), prompt length (every model still gets the 2,500-character prompt), and how long a take runs (`EST0` has no entry; the bar uses 180 s until three have finished).

## Every generation shows its time so far (2026-11-27, by request: "can we have all generation have time elapse")

- Photo takes already had a clock (the deck's bar and `m:ss of about m:ss`, the Generate tab's queue rows). The rest now do too:
  - **Voiceover and music** (Generate tab): the bold "Making the…" note is a `waitRow` — the words, a running `m:ss`, the busy bar. It also covers "Asking Higgsfield for the price…". These answer in one request, so the page times them itself (`VO.t0` / `MU.t0`, `<time data-el>`).
  - **Claude writing the prompt** (inspector): the fixed "about a minute" is the job's own clock (`data-since`); the words keep "usually about a minute".
  - **The deck's queue tile** for a prompt being written reads its `m:ss` instead of "Prompt" (the title says "Claude is writing the prompt"). A tile only Waiting for /animate-photos still reads Waiting: nothing is generating.
  - **The Assistant** reads `m:ss` like the others (was "12 s").
- One ticker: the 1 s interval repaints `[data-since]` (was `time[data-since]`) and `time[data-el]`.
- Checked on a second helper (port 8796, its own `_work/`): a Mac voiceover ran 0:46 → 0:48 with the bar and then cleared; music's price row showed; Claude's prompt ran 0:01 → 0:04 in the inspector and 0:33 → 0:36 on the tile, and Stop removed both. No console errors.
- **Not tested:** a paid music or Higgsfield-voice run, and the Assistant's clock (unchanged but for the format).
- **Trap met on the way:** the Browser pane on the user's port (8794) shares `/api/work/state` with their open tab. `bot.start()` plus any deck change saves a blank project over their working one until their tab saves again. Test on another port (`serve.py 8796`), which gets its own `_work/8796/`.

## A transition straddles its cut (2026-11-27, by request: "fix the transitions in CASV, currently it looks glitchy")

- **What was wrong (measured, a Fade between two generated 5 s clips, drawImage logged per frame):** the transition ran over the first `trD` of the incoming clip with the outgoing one frozen on its last frame underneath (paused at 5.033 for all 0.5 s). A moving shot stopped dead, then faded: a stutter at every cut. No flash, no seek, 60 fps; the freeze was the glitch.
- **Now:** half the transition runs before the cut, half after (`trOf(i)` gives `{tr, h}`, `trAt(T)` gives `{tr, p, from, to}`; `draw()` reads only `trAt`). Before the cut the outgoing clip is still playing and the incoming one waits on its first frame; after it the incoming one plays and the outgoing rests on its last. The still one is always the fainter. `h` is at most half of either clip, so two transitions on one clip cannot meet. Dip to navy now reaches full navy exactly on the cut.
- **Trimmed clips use their own footage:** `sync()` keeps a clip's picture running, silent, for `h` after its end (`drive()` rests it on the file's last frame when nothing is left) and for `h` before its start when `in` has that much ahead of it (`hIn`); the pre-roll seeks to `in - hIn * rate`. Sound still cuts on the cut. The old "park the finished clip at `out - 0.04`" line is gone: `drive()` does it.
- `tr` / `trD` on the clip, the inspector and saved projects are unchanged; the track is still end to end and the total length does not change. This supersedes the 2026-11-13 line "for the first `trD` seconds of the incoming clip".
- Checked on a second helper (8796) with the Browser pane shown (a hidden pane throttles to about 2 frames a second and makes every clip seek; do not read playback from it): full-length clips, A plays to its end while B's first frame fades to 0.5 by the cut, then B plays; trimmed clips (out 3 of 5, in 1) both play through a 1 s fade, no seeks, 17 ms frames; wipe and slats on video→photo→video by pixel probes either side of the cut; dip paused either side.
- **Not tested:** export, 1:1, a clip with a speed change, and how it looks on the user's own 16-clip video (not opened: its working state is shared with their tab).

## The Assistant lines texts up on the voice (2026-11-30, by request: "line up the overlay text on the voice over")

Asked that, Claude used to answer that it could not hear the voiceover, and moved nothing. Now it sees the voice as spoken.
- **Hearing, on this Mac:** `tools/video-dev/casv-listen.swift` uses macOS's own **SpeechAnalyzer / SpeechTranscriber** (macOS 26+): on device, free, nothing sent anywhere, and **no permission prompt** (the older `SFSpeechRecognizer` asks for Speech Recognition access and just hung from a helper, so it is not used). The first run may fetch Apple's English model. `serve.py` `PUT /api/listen?id=&ext=&lang=` compiles it once into `_work/bin/casv-listen` (like the converter) and answers `{words:[{w,t,e}]}` in the file's seconds. English (`en-US`) unless `lang` is passed; the page doesn't pass one yet.
- **The page:** Let it work first hears every voiceover on the **Sound** track that has not been heard (`listenVoices`, row "Listening to the voiceover on this Mac…"), once per file; the words are kept on the media record (`m.words`, saved through `dbRec` into the working folder). A helper without `/api/listen` or a failure is skipped quietly (`m._heard`), and the script is used instead.
- **What the Assistant sees:** `bot.summary()` gives each Sound-track piece a `voice` (`voiceOf`): `lines` (phrases split at punctuation or a 0.35 s gap, with `at` / `to`), `words` (start of each), `pauses` (`voiceStops`), all in **timeline** seconds (trim, position and speed applied), and `source`: `heard`, or `script` when only the voiceover's script is known (generated voices keep it as `a.cap`; timed from loudness by `capTiming`). With neither, only `pauses`. `ASSIST_RULES` says how to line up: each text starts at the line that says it or is about it, lasts until the next text, the last until its line ends + 0.5 s; wording kept.
- **Fixed in passing:** the Assistant's `add_audio track:'sound'` wrote a track named `sound`, which does not exist (the Sound track is `sfx`), and `summary()` showed `sfx`; both now speak `sound` / `music`.
- **Tested** on a test helper (8796), new Browser-pane tab, 1440×900, real clicks: a 15 s `say` voiceover (four sentences with pauses) and four texts back to back at 0 / 4 / 8 / 12 s. Typed "line up the overlay text on the voice over", Let it work: heard 26 words, Claude moved the texts to **1.44 / 4.68 / 9.24 / 12.96 s**, each the moment its line starts ("Zaya by Five" heard as "Zia by 5" still matched). Script-only path checked: lines within about 0.2 s of the heard times. **Not tested:** the user's own video, Grok, an Arabic voice, a voice longer than a minute, a direct "Line up on the voice" button (not built; it would need the placement shown first).
- **The user's running helper (:8794) must be restarted** to answer `/api/listen`; until then the Assistant uses the script timing when there is one.

## Sync in the library (2026-11-30, by request: "make the CASV library have a sync button that shows what media are already on the google drive Asset folder, so after sync all media can be seen in library")

- Built on the Drive link above, not beside it. The Media, Audio and Mograph tabs open with a **Google Drive** section (`driveSec`): the ad set's name › Video › Assets, and **Sync** (`data-dsync` → `dsSync`), or **Link and sync** while the video has no ad set. Sync opens the Drive link window if no heartbeat is fresh; if one is (this tab's window or another's), it posts `{what:'syncnow'}` to the window this tab opened and pulls at once. It never reopens a running window.
- The list under it (`dsOpen`, closed with ✕) shows every file in Video › Assets from the window's heartbeat: In the library · Added (came in after the click: record `at` ≥ the click) · Coming in… · Could not download (reason in the tooltip) · Not used here (not video, photo or sound, or a `.casv`). The summary line counts the files on Drive, those in the library, and those sent up. `dsPaint` re-renders only when the list's signature changes.
- **Shared folder kept (the user's pick, 2026-11-30):** every video of the ad set shares Video/Assets, so Sync brings in teammates' and other videos' files too.
- Window side (`casv-save.html` on main): the heartbeat carries `files` (up to 400: id, name, size, kind, `st` skip/fail with `why`) and `total`; a file that fails to download is listed and the rest still come in (it used to stop the round); a `syncnow` message from CASV runs a round at once (or right after the running one). A file's kind falls back to its extension when Drive gives no type (`TYPE`/`EXT`): the stand-in stores none, and files uploaded without one read application/octet-stream.
- CASV reads the heartbeat from the working folder every round now (it used to refresh only when 15 s stale), so the list keeps up without the message path. An older window (no `files`) says so instead of "the folder is empty".
- Checked on the Drive stand-in (site 8798 with the edited `casv-save.html`, CASV 8796, 1440×900): Link and sync → chose the ad set → 3 media files came in, notes.txt listed as Not used here; a file added before the click read In the library, one added after it read Added; "6 files on Drive · 5 in the library". Dark-theme contrast: names 18.3, states 10.9, Added (`--ps-good`) 6.7. NOT exercised: real Google Drive, a real pop-up (the pane opens it in the same tab), a failed download, light theme, phones.

## The Assistant makes a mograph for the voice (2026-11-30, by request: "give the assistant ability to if prompt to ask for mograph for voice over, it can listen to voice over, crop a version of it then imports to Claude motion and it asks for animation, then it saves to root folder")

Plan shown first; the user picked "Yes, build that" (no new buttons, inside the Assistant) and **"Video's library"** for "root folder".
- New Assistant step `{op:'mograph', from, to, brief}` (`ASSIST_RULES`). Asked e.g. "make a mograph for the voice over line about the marina", Claude picks the stretch from the voice's heard lines (here 9.2–11.6 s, "Private beaches and a marina at your door").
- `aiMograph`: cuts that stretch of the voice (decoded in the page, mono 16-bit WAV, `wavOf`), adds the cut to **this video's library** ("Voice 9.2–11.6 s"), and posts it to `serve.py` `POST /api/mograph`. That saves it in **`~/Downloads/CASV voice/`** and writes the prompt (`mograph_prompt`: the cut's words with times from its start, the size, an overlay with no full-frame background, the brand: Google Sans Flex 400/300/500, white + navy, no gold, no logos, no invented facts).
- **Claude Motion can't be driven from the helper.** Tried first: Claude Code started by the helper (the login applet's environment) has no Artifact / ArtifactData tools and no claude.ai connectors (38 tools against 365 inside the desktop app); the Claude Docs connector refuses the Motion type. Two attempts, no film made. So the user picked **"one paste in Claude"**: the step row shows **Copy for Claude** (clipboard; if the browser refuses, the helper's `pbcopy` via `POST /api/mograph/copy`, UTF-8) and **Show the voice file** (`POST /api/mograph/show`, Finder `open -R`). Paste it in a Claude chat in the desktop app, attach the file, Export the film as MOV (overlay).
- CASV is already waiting as Bring from Claude Motion does (`CMW` with no link, `at` = the line's start, `long` = up to an hour). The export (from Downloads, or handed over by the PDS extension `cmDeliver`) lands on the **Mograph track at the line's start**. Mographs play muted, so the voice in the film never doubles.
- A failed mograph step is not sent to the automatic fix round (it would start another film), and the summary says it failed.
- **Tested** on 8796 with real clicks: the instruction → one step, the cut in the library and in Downloads (2.4 s), Copy for Claude put the prompt on the clipboard (via `pbcopy`: the Browser pane refuses `clipboard.writeText`), a test mp4 handed in through `cmDeliver` landed at **9.24 s**. **Not tested:** a real Claude Motion film from the prompt, Show the voice file (opens Finder), a stretch spanning two voice pieces (only the first is cut), 1:1.
- The user's helper (:8794) needs a restart for `/api/mograph`.

## The Assistant floats, and knows what is highlighted (2026-11-30, by request: "i want the assistant ui to be sort of floating window in the right bottom corner, and on the timeline, what ever i highlight, even as group it recognize it when i prompt it")

Placement sketched first; the user said "Yes, build it".
- **Floating window** `#aiw` (fixed, bottom right, 344 px, up to 72 vh, z 40; phones: full width at the foot) with its header (Assistant · Claude or Grok edits this video · minimise). Minimised it is the **Assistant** pill `#aiPill` in the same corner. Open or not is kept per computer (`provident-video-ai-open`). The **Assistant tab left the right rail** (Selected · Brand · Generate); the `#ai` panel moved into the window, so selecting things no longer flips anything. The sketch's separate × was folded into the one minimise button (both only hid it). New chrome icon `remove` in `video-icons.js`.
- **What is highlighted:** `aiSel()` reads `sel` and the Shift/Cmd group (`group()`, clips or texts) and shows a chip, e.g. "Using: 3 clips (2, 3, 4)", "Using: the text “…”", voice / music, mograph. The chip's × leaves it out ("Not using the selection") until the selection changes. `aiProject()` sends `selected: {kind, ids, what}`; `ASSIST_RULES` SELECTED paragraph: "this / these / them / the selected" (or no other target) means exactly those items, change only them; clips play end to end, so lining clips up on the voice sets lengths so each starts on its line.
- The highlight survives a run (restored after the steps, which used to clear it).
- **Tested** on 8796 at 1440×900 with real clicks: four 4 s photo clips and the test voice; Shift-clicked clips 2–4, opened the pill, typed "line these up with the voice over": three steps, only clips 2–4 changed, starts 0 / 4 / **9.24 / 12.96** (on the voice lines; clip 2 kept its start because lengthening clip 1 was not asked), clip 1 untouched, the chip still showed the selection. Chip × and minimise checked. **Not checked:** light theme, phones, the window covering the timeline's right end at narrow widths, Grok.

## The Assistant reads CASV's guide (2026-11-30, by request: "feed the user guide of CASV to the assistant so it knows more how to execute all CASV's features")

- **`CASV-GUIDE.md`** (root of this branch) is CASV's user guide, written from the live labels on a test helper and these notes: the screen, starting a video, the library and Drive link, clips (Timing, Framing, Transition in, Speed, Sound, Captions, Extend photo, Animate this photo), Markers, text and components, Mograph and Claude Motion, audio and Generate, Brand, export and Send to CAS, and what the Assistant can and cannot do. The published help (main's `help-content.js`, five CASV guides) is older: Selected | Whole video, no Assistant, no Drive link.
- `serve.py` reads it fresh on every `/api/assist` (`guide_text`, up to 24,000 characters), so an edit to the guide reaches the Assistant without a restart; the restart is needed once for this change. `GUIDE_USE` tells it: do what its steps can, then say where to press in the guide's words in bold, never claim a press it cannot make, never press for credits; a how-to answer may run to four sentences with no steps.
- The reply paints `**…**` as bold (`.vs-ai-said`).
- **Keep it current:** a label, panel or flow change in CASV updates `CASV-GUIDE.md` in the same pass.
- **Tested** on 8796 with real clicks, a photo selected: "how do I turn this into a video, and put a fade between the two clips" → no steps, the answer named **Selected › Animate this photo**, **Generate · N credits** / **Or add it to the queue for Claude**, and **Selected › Transition in** → **Fade** on the second clip (7 bold labels). "make both clips 4 seconds and add the headline Welcome to Palm Central at the top" still applied (4 + 4 s, headline at the top) and pointed to Brand for the wordmark. Grok not run.
- Not done: steps for transitions, washes, components or the QR code (the bot's `edit` has none); the Assistant only explains those.

## Editor polish: a real editor, same tools (2026-11-30, by request: "i really want a UI polish of CASV, a proper video edito UI, to me the current ui design looks like buttons and text")

Mock shown first (artifact https://claude.ai/artifact/E9L9m3P8ztwo8hyHt9dhts), the user said "Yes, build it" without the optional per-track hide / mute (new behaviour, not built). Chrome only: one override block `EDITOR POLISH` in the stylesheet (before "narrower windows") plus small markup/JS changes; every id and handler kept.
- **A · Top bar:** **Export** (`#outBtn`) is the one navy `p-btn`, moved to the far right; **Send to CAS** is a `p-ghost` like Save. The size switch shows a shape glyph (`.vs-rg`).
- **B · Library:** the four tabs carry the track icons (Media `movie`, Audio `music_note`, Text `title`, Mograph `image`), icon over label. Media tiles in the grid are 4:5 with a hairline and a lift on hover. The Drive section (`.vs-ds`) is one card; the drop zone is a slimmer 1 px dashed row.
- **C · Viewer:** the transport moved from the timeline bar to `#tp` (`.vs-tp`) at the foot of the stage, under the take deck: 20 px time, **Back to the start**, **One frame back** (`#fbBtn`), **Play** (white disc), **One frame on** (`#ffBtn`), **To the end** (`#endBtn`, `skip_previous` mirrored), and **Save this frame** (`#shotBtn` clicks `#frameBtn`). The canvas has a soft shadow (`--vs-cvsh`, per theme). New icons `chevron_left` / `chevron_right` in `video-icons.js`. Under 520 px the frame steps hide.
- **D · Timeline:** `LBL` 92 → 112; each track head has its colour as a 3 px left edge; even tracks a faint band. The ruler draws minor ticks as its own background (`--mi` set by `renderTimeline`, a quarter or fifth of the label step) and short major ticks. The playhead is a pink line (`--vs-ph`) with its time on a flag (`#phT`, white on `#D81B5A` 4.97:1; blue `--ps-link` when snapped). Clip names sit on a top shade instead of the white sticker; a selected piece shows solid ink trim handles. Empty Music / Sound tracks say "Drop music here" / "Drop a sound here" (`.vs-trk-e`, no pointer events).
- **E · Right rail:** Selected · Brand · Generate are underline tabs; section heads are tracked caps (500, 11 px); every slider is one line (label, slider, value chip) via `.vs-f:has(> input[type=range])` with the label `display:contents`; `.vs-acts` ghost buttons are 8 px tiles two across (an odd last one spans).
- **Proved:** canvas frames hashed at 0.5 / 3 / 7.2 / 12 / 20 s on the test video before and after: identical. Top bar at 1280: no overflow (Export ends at 1274). Phone 375: no sideways scroll, transport fits. Light theme checked by reload. Contrast: flag text 4.97, playhead line 5.37 dark / 4.97 light, tabs 6.47 / 6.21.
- **Not checked:** Safari, every Brand / Generate / text / component panel in detail beyond a look, a real export (the drawing code is untouched). Help page screenshots need recapturing.

## Mographs have one house style (2026-11-30, by request: "change the mograph prompt to be in this style, so any future work will be consistently like this")

- The reference is the user's own film from the mograph prompt, `Lunaya by Zaya - Voice 17.4–20.7 s.mov` (LUNAYA's Video/Assets on Drive): QuickTime Animation (`rle `) with alpha, 608×1080, 60 fps, 3.3 s. macOS's AVFoundation no longer opens `rle `; `casv-convert` turned it into HEVC with alpha so its frames could be read.
- What it is: no text at all. Hairline white line art on transparent. A node (dot, thin ring, faint inner ring) about 37% down draws on and pulses; thin connector lines fan down to small outline icons about 60% down (trees with a ground line, a leaf, three waves), each drawing on stroke by stroke in turn, then everything holds.
- `serve.py`: `MOGRAPH_STYLE` describes exactly that and is part of every `mograph_prompt`. "Decide the style yourself" and the type/navy brand lines are gone; the brief is now "what it shows, as icons". `ASSIST_RULES` tells the Assistant to write the brief as one to three things in the order spoken, each as a line icon, never words, numbers or colours.
- `CASV-GUIDE.md` says so under The Assistant.
- Checked: the prompt printed for a three-icon sample. Not run: a Claude Motion film from the new prompt. The user's helper (:8794) needs a restart for it.

## People: Yes adds people (2026-11-30, bug: "this doesnt really work on higgs, if i turn on yes, it still didnt add people in the video")

- Cause: "People in it: Yes" only meant "keep the people already in the photo still". Both prompt writers then ended POSITIVE LOCKS with "No new people, objects, text or logos appear", and Claude's rule said "the photo wins", so an empty photo could never get anyone.
- Now Yes ADDS people. Anyone already in the photo stays as they are; a photo with no one gets one or two stylish residents who suit the place. They walk in from the frame edge in the first second (never popping in) and move unhurried through the space. With Yes, LOCKS ends "No new objects, text or logos appear." No is unchanged.
- In three places: `promptFor` (the studio's own prompt), `serve.py` `PEOPLE_YES`/`PEOPLE_NO` + `{locks_end}` in `CASV_RULES` (Claude's describe job), and the `animate-photos` skill (branch and main copies).
- The row reads **People**, with a tooltip saying what Yes and No do.
- Still true: a prompt Claude wrote, or one edited by hand, before People changed is flagged as written for other settings but is still used as it is. Write it again after switching to Yes.
- Checked by building the prompt: Yes at 12 s with a note is 2,376 characters (cap 2,500), asks for residents and drops the people ban; No is 1,681 and keeps it. No real Higgsfield generation run.

## The Assistant's selection spans tracks (2026-11-30, by request: "i picked 3 clips in video time line the i select the voiceover clip, so it should understand i need to work with those layers")

- **`pick`** (a Set of `kind:id`) beside `multi`: a Shift/Cmd-click on another track (or on a second sound or mograph, kinds with no group) carries what was picked before (`sel` plus its `group()`) into `pick`, and the click starts there as usual. Picked items are highlighted (`on()`). Shift/Cmd-click a picked item again takes it out. A plain click on anything outside the current item or group, a keyboard select, the Brand-tab clip link, or clicking off clears it; `renderAll` drops picked items that no longer exist.
- `multi` / `group()` are unchanged: dragging, trims, Delete, Duplicate and the inspector still act only on the current track's item or group.
- `aiSel()` merges `pick` with the current item or group per track (clips in timeline order) and names them, e.g. "Using: 3 clips (2, 3, 4) + the voice / sound “voice.wav”". `aiProject` sends `selected.kind: 'mixed'` with `parts {clips, texts, audio, mographs}`. A run keeps `pick` as it keeps `multi`.
- `ASSIST_RULES` SELECTED: a mixed selection is one request about those items together; clips plus a voice means work the clips against that voice and change only the clips unless asked; a selected voice or music is the one to use.
- **Tested** on 8796 at 1440×900 with real clicks: four 4 s photos and a `say` voice (four lines). Click clip 2, Shift-click clips 3 and 4, Shift-click the voice: all four highlighted and the chip shown. "line these up with the voice over": clips 2–4 changed only (clip 3 at 5.04, clip 4 at 7.38, on their lines), the voice untouched, the four stayed highlighted, and Claude said clip 2 could start on its line only if clip 1 were shortened. A plain click on clip 1 left only clip 1. No console errors.
- Not tested: texts or mographs in a mix, Grok, phones.

## A restarted helper finishes the clips it left (2026-11-30, bug: "higgs is already done with the video generation but its not placed back in CASV timeline, progress bar is stuck")

- Cause: Higgsfield finished job `xk2rbexms5` (MAGI-2) at 16:13, but the helper on 8794 was restarted at 16:25 while `hf_run` was waiting. The wait lived in a thread, so it died with the old process, and nothing ever picked the job up again: it read "working" forever. The clip was recovered by hand (downloaded from `generate get`'s result, job marked done) and CASV placed it at 16:34.
- Fix (`serve.py`): the wait-and-download half is now `hf_finish(jp, job_id)`; `hf_run` calls it. At startup `hf_resume()` looks at this port's `working` jobs. One with a `job_id` is waited for and downloaded again (free: Higgsfield already made it). One without (stopped while extending or sending) is marked failed, with a note to check Import from Higgsfield before pressing Generate, so nothing is paid twice. Jobs now carry `port`; `_animate/` is shared with test helpers, and a job without `port` counts as 8794's.
- Not covered: voiceovers and music. Their waits are also threads, with no job file to resume from. **Before restarting the 8794 helper, check `pgrep -fl "higgsfield.*generate"` is empty.**
- Checked on 8796 with two test jobs: one pointing at the already-finished Higgsfield job came back done with its 9.8 MB clip; one stopped at "sending" was marked failed; the user's jobs were not touched.

## People: Yes means people enjoying the place (2026-11-30, by request: "if this is turned on i want to add in people enjoying and interacting with the environment, make it natural, no weird movement, correct physics and perspective scale, make them blend in the background")

- Changed in all three writers: `promptFor` (the studio's own prompt), `PEOPLE_YES` in `serve.py` (Claude writing from the photo) and the animate-photos skill. Still one or two residents only when the photo is empty, walking in from the edge in the first second.
- New: they use what is in the photo (sit, lean on a rail, take in the view), unposed and unaware of the camera, calm movement with nothing sudden or robotic; PHYSICS asks for planted feet, contact shadows, hands touching what they hold, scale to the perspective where they stand and matching light, shadow and focus; kept in the midground or background so they blend in; POSITIVE LOCKS adds "People never float, slide or morph."
- **Length:** the first draft took the worst case (longest move, 30 s, People on, a short Extra direction) to 2,899 characters, over the 2,500 cap; the wording was cut until it read 2,468 (it was 2,386 before). The Prompt box's counter still flags a longer Extra direction.
- `promptSig` is unchanged, so a prompt already written for People: Yes is not flagged; press Have Claude write it again for the new wording.
- Not run: a real Higgsfield generation with the new wording. Claude's version needs the helper restarted.

## 43 camera moves and Set up the take (2026-12-01, by request: "study the camera movement of this … https://aicameramovements.com" and "build this and include the preview from this website … leave the horizontal strip as queuing window … a pop up to show more of the preview")

- `MOVES` is now `[id, name, CAMERA wording, group, tip]`, holding 43 of the site's 46 moves in its seven groups. The user left out Follow, Chase and Snorricam. The ten old ids stay, so old takes still work: `hold` is renamed Static, `push_in` Dolly in, `pull_back` Dolly out, `slide` Slider right, and `orbit` Arc right (its 15° arc). Each move's wording is CASV's own (what moves, how fast, how it ends), written from the site's catalogue rather than copied. All 43 stay under the 2,500 cap with People on, a long note and 15 s (longest 2,496).
- Prompt: zoom moves get their own OPTICS line ("the focal length changes only as CAMERA says"), since "no zoom" used to be fixed text. Tilt-shift gets its lens. Time-lapse counts as a still camera, like Static.
- **Two previews, chosen above the big frame (per computer, `provident-video-tkview`):** **On your photo** plays a CSS keyframe set per move (`.vs-mvx[data-m=…]`, transform and filter only) on the user's photo at its framing; tilt-shift adds blurred bands (`.vs-tk-ts`). **Their example** (by request, same day: "i mean get the actual preview from the website") plays the site's own clip for the move, straight from its server (`ACM_FILE` → `aicameramovements.com/previews/hq/<file>-hq.mp4`, posters `.jpg` on the tiles), credited "Preview: aicameramovements.com", with **Open this move on aicameramovements.com** going to its card (`ACM_SHOT` → `#shot-NN`). Nothing of theirs is copied into CASV or the repo, so if the site renames or removes a clip, that one preview goes blank. A frame of their page was tried first and dropped: their page reorders after loading and landed on the wrong card. Their clips are 16:9, so the big frame is 16:9 in that view.
- **The strip under the picture is the queue.** Its settings row became **Set up the take / Change the take** plus Generate. The pop-up (`#tkOv`, `tkOpen`/`tkRender`/`tkBig`/`tkFoot`) holds the 43 tiles by group; tiles animate on hover or focus, and the chosen one keeps playing. The big preview plays the move under the pointer, marked "(preview)", or the chosen one. Model, Length and Quality are there too (`genSet` is shared with the strip). **Generate** closes the pop-up and asks for the credits in the strip as before. Esc closes it, as a modal.
- Checked on 8796 at 1440×900 and 1024×768 with real clicks: 43 tiles in 7 groups (7/6/7/11/1/5/6); choosing Orbit clockwise updated the big preview, the summary, the credits (37) and the strip ("Change the take"); hovering Crash zoom in previewed it without choosing it; Generate showed "Spend 37 credits on this take?", which was cancelled (no job left, nothing spent). NOT exercised: a real generation of any new move, Square 1:1, light theme, phones.
- Same day: the Google Drive section's title truncates instead of running under Link and sync in a narrow library.

## The Drive link runs in CASV, with progress (2026-12-01, by request: "redesign this and dont make it as a pop window, make it still a pop but part of the main window, and have progress bar and indicator of completed")

- The user picked the brief sign-in over a frame of the site inside CASV. A frame would hit ngrok's Google login, which can't run inside another page. This reverses the 2026-11-27 choice of keeping the Google token out of CASV; the user chose it knowingly.
- **Sign-in:** `casv-save.html#auth.<port>` (main), opened from a click (`syncGo`). It signs in, often silently through the site's own renewal, asks for the ad set if the video has none, then sends `{what:'token', at, exp, base}` to CASV by message and to the helper (`POST /api/drive/token`, memory only: `DRIVE_PASS`, cleared when the helper stops, never written or logged). Then it closes. The helper allows the site's pre-check and POST on that path only; `GET /api/drive/token` is same-origin, so CASV can restore the token after a reload (`dlRestore`).
- **Engine (`DL`, `dlRun`):** CASV calls Google Drive directly (`gd`/`gq`/`gfolder`; `gput` with XHR upload progress, `gget` streaming download progress). Each round first plans every file that has to move, so the bar is right from the start, then moves them one by one. The rules are the old #sync window's: role names (`dNames` = the window's `nameAll`), a Save's same-size file adopted, a same-name clash numbered, nothing deleted, extension fallback for a type. A failed file is listed and the rest continue. A 401 means the hour ran out: phase `signin`. It runs on link, on Sync now, and every 20 s while signed in and the tab is visible. The old `#sync` window's heartbeat is still read, for older CASV copies.
- **Panel (`driveSec`, `dlPaint`, `dlTick`):** the library's Google Drive section shows the status line (signin / checking / "Downloading 3 of 12 · 41 MB of 96 MB" / Completed · N of M in step · checked hh:mm / problems), an overall bar, and a folding "Files in Video › Assets (N)" list. Each file has two lines: the name, shortened in the middle so its ending stays, then size · state, plus a bar while it moves. The bars update in place (`dlTick`) without redrawing. The cloud button opens the same panel.
- Checked on the Drive stand-in (site 8798 from a main checkout, CASV 8796): Link and sync → sign-in window chose the ad set → token held by the helper → CASV linked, then 3 files in, `photo-01.jpg` up, notes.txt skipped, Completed; an 80 MB file's bars went 3% → 100% → Completed · 6 of 6. Not exercised: real Google Drive, a real pop-up's message path (the pane opens the window in its own tab, so the helper path was used), the hour running out, light theme.
- Names like "SCENE CONTEXTPhotoreal real esta 469091 6XK" are not CASV's. They look like Higgsfield's own download names, carried in by import. CASV names its clips "<photo> · <move>".

## Voiceover controls (2026-12-01, by request: "on CASV is there more controls on creating voice over?")

- What really reaches the voice was checked with `higgsfield model get` and free `generate cost`. `text2speech_v2` (what CASV used) takes only prompt, variant, voice_id and voice_type. `elevenlabs_v4` and `elevenlabs_v4_turbo` take `dialogue` ([{text, voice_id (UUID), voice_type}]) plus `stability` and `similarity_boost`, and the user's own element voices work with them. Free quotes: v4 0.23 and v4 Turbo 0.15 credits for one short line, the same as text2speech_v2 at 0.15. `realtor_studio_voice` (Property Studio voice) has the same shape. Mac `say` takes a rate and `[[slnc ms]]` silences.
- Built (Generate › Voiceover): **Engine** (v4 by default for Higgsfield voices, v4 Turbo, Standard), **Delivery** (Expressive ↔ Steady = stability 0–1), **Likeness** (Freer ↔ Closer to the voice = similarity), and **Tone** chips that insert `[warm]` `[confident]` `[calm]` `[excited]` `[whispers]` at the cursor. **Pause / Long pause** insert `[pause]` / `[long pause]`. **Say it as** (`P.sayAs`, per video) swaps whole words before sending; captions keep the real spelling, with tags removed (`voCap`).
- Helper: `tts_args` builds the v4 call (values clamped 0–1). `tts_text` keeps tags for v4; for Standard it drops them and makes a pause "…". `mac_text` turns pauses into `[[slnc 600/1200]]` and drops other tags. The length hint counts words without tags.
- Not covered: emphasis on single words (neither model has a reliable control) and ElevenLabs pronunciation dictionaries (not exposed by the CLI); Say it as is the stand-in for those.
- **Paid test, 2026-12-01 (1.84 credits, quoted then approved):** four takes of "Welcome to Dah-mack Hills Lie-lack. Your new home is ready." on v4 with the Provident Presenter voice, measured after conversion with afconvert (no ffmpeg on this Mac). Tags work: take 4 ([excited] … [pause] [whispers] …) has a 0.6 s pause where the others have 0.25–0.3 s; its first sentence is 1.2 dB louder and its second 11.7 dB quieter (the whisper); its loudness varies more (7.5 dB against 5.9). Stability barely shows on one short line: Steady 4.13 s and 6.4 dB of variation, Expressive 4.36 s and 6.2 dB, Plain 4.21 s and 5.9 dB. Whether the tags are ever read aloud was left to the user's ears. Takes are in `exports/casv-voice-test-2026-12-01/` in the main folder.

## Photos from a PDF, expanded by Firefly (2026-12-01, by request: "create a feature where i upload a PDF, it scans alll the image assets, lets me select which one i want to extract, then holds those images in the same google drive folder of the CASV project, then … with fix prompts, firefly will batch process them in 1 click, then auto downloads them in the same drive folder, then removes the rest that was not processed by firefly")

- **Settled with the user first:** the "fix prompt" they pasted was the 14-section photo-to-video prompt ("ideal to remove people"). Firefly can't make video, so they picked "Firefly cleans only". Then the Adobe connector turned out to refuse generative removal (its `image_select_by_prompt` says so; `image_fill_area` is a solid colour). Offered Nano Banana (2 Higgsfield credits a photo, free quote), the Firefly Services API (needs Adobe developer keys) or Firefly Generative Expand; **the user picked Generative Expand**. Credits: "just run it" (the estimate rides on the Run button, no extra confirm). "Removes the rest": **Drive and library**.
- **Where:** Media tab, under "Or import from Higgsfield": **Or take photos from a PDF** opens `#pxOv` (the Higgsfield pop-up's frame). Steps: Choose a PDF → tick → **Keep N on Drive** → Reel 9:16 / Square 1:1 → **Run Firefly on N · about N Adobe credits** → Done.
- **Extraction (`pxScan`, `pxImage`):** pdf.js (vendor, already loaded for script import) walks each page's operator list; every `paintImageXObject` is read from `page.objs` at its own pixels (ImageBitmap, or RGB/RGBA data), so text drawn over a photo is not in it. Repeats (same object, or same size on another page) and anything under 300 px on its short side are left out.
- **Keep (`pxKeep`, `pxAdd`):** each pick goes into the library (`DB.putStrict`) and straight into `Video/Assets/` with `gput`, named `<pdf>-p03-1.jpg`; the record gets `gid`/`gname`, so the next Sync round counts it as in step. Not a subfolder: Sync only lists Assets' own files.
- **Firefly (`pxFire`, `pxOne`):** CAS's helper on `127.0.0.1:7315` (`POST /expand`, `GET /job/<id>`), two at a time. The photo is sent at ≤ 2048 on the long side; `pxPad` gives the reach per side for 9:16 (pad top/bottom of a landscape, sides of a tall one) or 1:1. Results go to the library and Assets as `…-9x16.jpg` / `…-1x1.jpg`. A test copy points elsewhere with `localStorage['provident-casv-ff']`.
- **The rest (`pxAside`):** kept extracts left out of the run: on Drive moved to `Video/Assets/Removed/` (PATCH addParents/removeParents), here `removeMedia(id, true)` → `DB.aside` → helper `POST /api/work/aside`, which moves the files to `_work/<port>-removed/`. `/api/work/del` still deletes, as before. Processed originals and failed ones stay.
- **Checked on the Drive stand-in** (site copy of `origin/main` on 8798, CASV 8796, a free stand-in for 7315 that pads with grey): a 3-page test PDF with 4 embedded images → 3 listed (the logo and a repeat left out) → kept 3 → p3 unticked, 9:16 + 1:1 → 4 of 4 in 12 s; Assets held the 2 originals + 4 results at 1600×2844 / 1600×1600 / 900×1600 / 1400×1400, p3 sat in Assets › Removed and in `_work/8796-removed`; Sync then read "6 of 6 in step", nothing uploaded twice.
- **Real paid run, 2026-12-01 (the user's yes on "1 photo, 9:16, about 1 Adobe credit"):** the real brochure `_test-media/palm-springs-brochure.pdf` (54 MB, 85 pages) gave 62 photos in about 100 s (3 graphics under 300 px left out). Kept p5 and p7, ran p7 (3311×1864 night aerial) to 9:16 through the real 7315 helper: 1 of 1 in 56 s (Firefly 52 s), a seamless sky and sea above and city below, 2048×3641. It reached the Drive stand-in's Assets and the library; p5 moved to Assets › Removed. Tested on 8792 (8796 was taken by another session).
- **Limits seen:** the photo is sent at ≤ 2048 on its long side, so a large photo comes back smaller than its original (3311 wide → 2048). Scanning a large PDF takes about a second a page. When a new port opens, CASV's existing animate-queue pickup brings finished clips into that library (not this feature).
- **Not yet:** real Google Drive; light theme; Adobe's real credit charge per expand was not read (the estimate says about 1).
## Set up the take, redesigned (2026-12-01, by request: "/impeccable redesign the UX and UI of this")

- What was wrong: 43 tiles of the same photo (paused until pointed at), so moves could only be told apart by their labels; big 9:16 tiles meant a long scroll; Model/Length/Quality sat under a huge preview with Quality cut off; the price only showed in a footer where Done and Generate looked alike; the header showed a file name at title size.
- Now three columns. **Left:** Find a move (filters by name, group and tip; Arrow down goes into the moves) and the groups with counts (click jumps; the group at the top is marked while scrolling, `tkSpy`). **Middle:** "Suggested for property" first (`MV_SUGGEST`: Dolly in, Slider right, Arc right, Crane up, Drone push in, Static), then the seven groups in sentence case. Each move is a 16:10 tile with a drawing of what the camera does (`MV_GLYPH`/`mvGlyph`: the frame in dim strokes, the camera's path in ink, which draws itself on hover or focus; heavier strokes and speed lines for whip and crash moves). The chosen tile is filled navy. **Right:** the photo playing the move (or Their example), the move's drawing, name, a Chosen/Preview tag and tip, Model / Length / Quality as compact rows, and **Generate · N credits** pinned to the bottom of the column with a line saying the credits are confirmed under the picture. Done and the footer are gone; ✕ or Esc closes.
- Keys: arrows walk the tiles by rows and columns, Enter chooses, ⌘Enter generates (the same credits question in the strip). Opening it focuses the chosen move, or the search box when there is none, so nothing is previewed until asked.
- Checked at 1440×900 and the pane's 1024×768 with real keys: typing "orbit" left the two orbits and greyed out the empty groups; Down, Right, Enter chose Orbit counterclockwise, and the preview, take card, credits (35) and strip followed; Esc closed it. Built on branch `casv-take-redesign` because the PDF chat had uncommitted edits to the same files in the video-studio worktree.

## Extra direction always reaches the model (2026-12-01, by request: "is extra direction works? i dont feel like the extra instructions i put are considered in the prompt")

- Two leaks. (1) A prompt Claude wrote, or one edited by hand, was sent as written: the direction never reached it, and changing the direction didn't even flag it. (2) In the studio's own prompt the direction was a trailing clause in SCENE CONTEXT ("Direction: have a group of people"), outvoted by "No people in frame; none appear" and "No new people … appear".
- Now: the direction is its own **DIRECTION** section right after SCENE CONTEXT, capitalised, ending "(The user's direction: it overrides the rest.)". POSITIVE LOCKS end with "DIRECTION overrides these." A direction that names people (`NOTE_PPL`: people, group, family, couple, residents, guests …) turns the people wording on even with People set to No; the generic people sentence then defers to it ("The people are as DIRECTION describes …"). A written prompt that doesn't carry the direction word for word gets the section added when it is sent (`withNote` in `promptOf`). The direction is in `promptSig`, so changing it flags a written prompt. Claude's rules (`serve.py`) and the animate-photos skill (branch copy) say the same.
- Room for it: three fixed lines were tightened (ACTIVE REFERENCES "everything in it", LOCATION MAP, FORMAT MODE "One continuous shot, no cuts."). At 15 s, across all 43 moves, the longest is 2,486 with People on and a 56-character direction, 2,387 with a people direction, and 2,343 with none. A much longer direction can still pass 2,500; Generate then says so, as before.
- Not changed: LIGHTING still says the photo's light stays, so a lighting direction ("golden hour") relies on DIRECTION overriding it.

## People: In the scene, and Add people to this photo (2026-12-01, by request: "most of the time, i need people included in the scene acting like they are in the middle of what their doing … dont have all of a sudden people appearing from nowhere" and "i need them randomize, not like moving in unison")

- Why the entrances happened: since 2026-11-30 the People prompt said people "walk in from the side in the first second". The deeper limit is that image-to-video starts on the exact photo, so people who aren't in it can only walk in or pop in.
- **People** is now No · **In the scene** · Walk in (`c.pmode`; `pplMode` reads an older `people: true` as In the scene). In the scene: SCENE CONTEXT "already in the middle of what they are doing and simply carry on … No one enters, leaves or appears"; FIRST FRAME "everyone starts mid-action, exactly as posed"; ACTION "each person carries on at their own pace: talking, a gesture, a laugh, a glance at the view"; PERFORMANCE "relaxed and happy, talking to each other; each person moves on their own timing, never in unison"; LOCKS "no one enters, leaves or appears". Walk in keeps the earlier wording, plus "never in unison". A direction that names people still turns people on (as In the scene). The mode is in `promptSig` and goes with the job (`pmode`); Claude's rules (`PEOPLE_SCENE`, and `PEOPLE_YES` for walk-ins) and the animate-photos skill say the same.
- **Add people to this photo** (shown under In the scene): the original photo goes to `/api/people/cost` for a quote, then a yes in the ask dialog, then `/api/people/make`. Nano Banana 2.1 at 2K with aspect auto paints people in (`PPL_PROMPT`: mid-activity, each in their own pose and doing something different, never lined up or mirroring, real scale and contact shadows, kept in the midground or background, everything else unchanged). The Extra direction says who and what. The result is a new photo, "<name> with people", on the clip (like Extend photo); the original stays and Undo works. A written prompt is dropped, because it described the old photo. Quote: 2 credits at 2K, 1.5 at 1K.
- Prompt cap: across all 43 moves × 3 modes × three directions at 15 s, the longest is 2,495.
- Checked on 8796: three-way People control; In the scene shows the button; the quote came back (2 credits) and the ask dialog read "Spend 2 credits"; cancelled, nothing spent. Not yet run for real.
- **2026-12-24:** the prompt and arguments moved to `tools/genfill/people.py`, shared with CAS. CAS's first real runs showed the model can repaint people already in the photo. CAS now guards against that; **CASV still uses the whole picture**, so check the result on a photo that has people in it. Restart CASV's server to pick up the new prompt lines.

## Claude's prompt is 2,500 at most (2026-12-01)

By request: "limit claude prompt to only 2500 characters". The helper already refused a written prompt over 2,500, but it measured before the studio added the DIRECTION section (`withNote`, when Claude paraphrased the Extra direction), so a 2,4xx prompt could reach Generate over the cap.
- `serve.py` `with_note()` mirrors `withNote()` and adds DIRECTION on the helper before measuring, so the length checked is the length sent. CASV_RULES says the cap includes DIRECTION.
- Over 2,500: up to two shortening passes (no photo, quick), each kept only if it is shorter and still has SCENE CONTEXT…POSITIVE LOCKS. Still over: the clip fails with "even after shortening it twice … or shorten the Extra direction".
- The Prompt box has `maxlength` = `PMAX`, so a hand edit stops at 2,500. Generate's check stays.
- Tested with a stand-in `claude` (2,700 → 2,600 → 2,300 + DIRECTION = 2,394 kept; stuck at 2,600 fails after three calls). Not yet run with the real Claude.

## Workflow pages: the page bar, Edit first (2026-12-01, by request via the Inbox: "my ideal workflow is Script + Text Graphics + Voice over · Media pool import + PDF image extract re-render and clean up + image extension · Image to Video Generation · Cut + Refining … goal is this app should translate to how i work")

Critique and mock first (artifact https://claude.ai/artifact/WsWqgdrRJWVMVC8hfDVNEF): tools sat in 7 places; stage 1 used 6 surfaces, stages 2 and 3 four each (a photo can be extended or animated only once it is a clip). Proposal: four DaVinci-style pages over one project, built in the order Edit → Generate → Media → Script, each shown before it is built. The user: "Yes, start with Edit".
- **Page bar** `#pgBar` (`.vs-pg`, 40 px, `--vs-pgh`) at the foot across the whole window: Script · Media · Generate · Edit with key chips 1–4. `:root[data-page]` names the page; `setPage()` keeps it per computer (`provident-video-page`); keys 1–4 switch (not while typing, not with ⌘/⌥). `PG_BUILT` lists the pages that open: only `edit`; the other three are `disabled` with a title saying they are shown before they are built.
- The Assistant window and pill sit above the bar; the timeline height cap allows for it. Phones (≤ 860 px) hide the bar for now.
- **Tried and dropped:** a taller Edit timeline (36 vh): five tracks fill ~230 px, so it left empty rows and shrank the picture to 299 px tall at 1440 × 900. Edit keeps today's height until the library moves to Media.
- Checked on 8796: 1440 × 900 dark and 1280 × 800 light, top bar fits (scrollWidth = clientWidth), no sideways scroll, key 1 does nothing while Script is unbuilt, key 4 / click select Edit. A cached `video-studio.js` hid the change once: fetch it with `cache:'reload'` before trusting a test.
- **Taken from "Yes, start with Edit", to confirm before the Generate page is built:** the Generate page takes over the take strip's controls and the rail's Generate tab (two standing rules change then); four pages, no Deliver.

## "CASV's helper did not answer" while the helper was up (2026-12-01, bug report from the Inbox)

- **Reported:** "split and line up the text based on the voice over" (Claude) showed "CASV's helper did not answer. Is it still running?". The helper was up (pid 62717 since 15:11) and `casv.log` had no `POST /api/assist` for that run: the request never left the page.
- **Cause (mine, from 72f1b95, the selection across tracks):** `aiProject` read `s0.kind` outside the `if (s0 …)` guard, so with **nothing selected** it threw `TypeError` while building the request. `aiRun`'s single catch turned every error into "did not answer". Any run with nothing highlighted failed this way, so this broke the Assistant for most uses.
- **Fix:** the guard covers both lines. `aiRun` tracks a `stage` (page / ask / read) and says what failed: the request itself ("did not answer (Failed to fetch)… reload"), an answer it could not read ("answered (500) but not with steps…"; `res.json()` no longer throws), or the page ("Something went wrong in CASV before or after asking (…)"), and logs it to the console.
- **Tested** on 8796 with a real click, nothing selected, a 4-line `say` voice and one caption holding all four sentences: the user's instruction split it into four texts at 0 / 2.16 / 5.04 / 7.38 s on the voice lines. With `fetch` stubbed: a refused request and a 500 HTML answer each showed their own message. Not tested: the page-stage message (no page error left to trigger).
- Only the page changed: the user needs a **reload** of their CASV tab, no helper restart.

## The Generate page (2026-12-01, by request: the workflow pages' "Image to Video Generation" stage; mock https://claude.ai/artifact/W12EwYJUqcJAbqBTWePVbN, user: "Yes, build it")

The mock's three open questions were taken as answered by that yes: the strip leaves Edit, the rail's third tab is **Voice & music**, and one yes covers several takes.
- **Layout** (`:root[data-page="gen"]`): `#gp` (`.vs-gp`) takes the library, stage, transport and timeline's place (rows 2–4, columns 1–2): `#gpL` the shots (≤ 600 px) and `#gpV` the move playing; the right rail (400 px, `--vs-rw`, no tabs) is the take. Phones (≤ 860 px) stay on Edit (`setPage`).
- **Shots** (`gpRender`, `gpRow`): every photo clip on the Video track, plus clips that came out of a take (`c.genDone`, set when `animPoll` puts the finished video in the photo's place). `gpState`: none / set / ask / wait / run / fail / done / video. Filters All / To do / Generating / Done; ticks only on set or failed rows (`GP.tick`); **Tick all N ready**; arrows and Enter walk the rows. Clocks and bars tick every second (`gpTick`, `jobProg`).
- **The take** (`gpTake`, rendered into `#insp` so the inspector's own handlers keep working: `data-mv`, `data-gm`, `data-gr`/`data-gq`, `data-ir=genDur`, and all of `animHtml`): Camera move (Find a move `#gpFind`, Suggested + the seven groups as chips, the drawn tiles `mvGlyph`), Take (Model as a 2×2 switch, Length, Quality), then Animate this photo as before, and **Generate this one**. Pointing at a move previews it in the middle (`GP.hover`, `gpPrev`, On your photo / Their example shares `tkView`). While a take is out, its controls are disabled and it offers Stop waiting / Take it off the queue.
- **One yes** (`gpGenerate`): `animSend(c, true)` per ticked shot (the free quote; status confirm), then `ask()` lists each take's quote and the total ("Spend N credits on M takes?"); yes runs them (`animRun`), Cancel takes them all off (`animCancel`). `#askN` keeps line breaks.
- **Edit**: `#genBar` (the strip) is hidden, so the picture gets its height back; a photo's Selected panel shows **Animate this photo** with where it stands and **Open on Generate** (`data-gpopen`). The Set up the take pop-up is no longer reachable (its code and the strip's went on 2026-12-24). On the Generate page the timeline keys (Space, S, Delete, arrows) do nothing.
- **Checked on 8796** with real clicks at 1440 × 900 dark and 1280 × 800 light: Open on Generate, key 3, choosing Dolly in and Arc right, ticking both, Generate → Higgsfield's real quotes (35 + 35) in one dialog "Spend 70 credits on 2 takes?" → **Cancel**: no credits spent, both jobs gone from the queue. No sideways overflow; top bar fits.
- **Not built from the mock:** photos still only in Media (not on the timeline) as rows; "Make another" on a done row; before / after on a done row (the middle plays the finished clip instead). **Not run:** a real paid batch.
- The 8796 helper stopped by itself once during the test (the next start emptied the test video); unexplained, test data only.

## Polish against DESIGN.md (2026-12-01, /impeccable polish, by request: "Polish the UI design")

A pass over Edit and the Generate page measured against DESIGN.md's named rules. Several breaks came from this chat's own earlier passes (the editor polish and the Generate page) and are corrected here:
- **No Uppercase Rule:** the rail's section heads (`.vs-rail.r .vs-h b`) are the Section style again (600, 13 px, ink, sentence case), not tracked caps; so are the Text tab's component group labels (`.vs-cg > s`, 500 12 px dim) and the Generate page's "On the Video track".
- **Ring-Not-Shadow Rule:** the canvas and the Generate preview carry a 1 px hair ring (`--vs-cvsh`), not a drop shadow; media tiles hover with the line ring instead of lifting with a shadow; shot rows hover with the line ring.
- **Labelled actions are pills:** the rail's action pairs (Detach audio, Cut at scene changes …) are ghost pills again, still two across.
- **The Rest Is Not Action Rule:** the chosen page in the bar, the Generate filters and the move groups sit on the resting tint (`--ps-accent`), not solid ink; page chips are pills with round key discs.
- **Status as marks:** the shot tags are neutral fill pills with a coloured dot (link = ready, warn = generating, good = done, bad = failed or no move); "waiting" tags use ink-2.
- **One Loud Thing:** the page's batch Generate is the one navy action; the rail's **Generate this one** is a ghost.
- Rows use the system's 16 px radius and a little more padding.
- **Fix:** opening CASV straight onto the Generate page showed "No shot chosen" (the page was set before the video loaded); `gpRender` now picks the first photo when nothing is selected.
- Checked on 8796: 1440 × 900 dark (Generate, Edit), light (Generate), 375 phone (stays on Edit, no sideways scroll); computed: heads `none 600`, tag ink on fill, chosen page `#243352` (dark) / `#DADDE1` with navy (light), preview ring only. No console errors.
- Left alone: the floating Assistant keeps its shadow (the Assistant chat's surface); the rail's underline tabs (approved in the editor polish mock).

## Clean-up of the clunky bits (2026-12-01, by request: "i dont need you to restructure it, i just need you to clean the designes of the UI, Polish it, currently it looks clunky")

A `/impeccable redesign` was started first (a direction page: The Drawing Set, The Grading Suite …); the user stopped it in favour of a clean-up, so nothing of it was built. Style only, one block `CLEAN-UP` before "narrower windows"; nothing moved:
- Top bar: Drive, Save and Send to CAS are quiet (transparent, fill on hover); Export stays the one navy button.
- Timeline bar: cut / duplicate / delete are icons on the bar, no outlined box with dividers.
- Drive card: tighter (10 px inset), 16 px icon, smaller Link and sync, so "Google Drive" no longer truncates at 1440; its note is an 11.5 px dim caption.
- Drop zone: the formats line stays on one line (ellipsis).
- Settings rail: slider values are plain tabular numbers (no filled chip); actions are 30 px pills sized to their words on one line, wrapping as a row ("Cut at scene changes" no longer breaks onto two lines); folded rows keep a hairline.
- Checked on 8796 at 1440 × 900 dark and light, Edit and Generate: top bar fits, Drive title not clipped, every action 30 px tall.

## Icons, fewer words, one size scale (2026-12-01, by request: "use more icons rather than text button, hide unnecessary explanation" and "even the size of buttons, padding, radius")

- **Icons** (the words move to `title` / `aria-label`): top bar Preview, Drive, Save, Send to CAS (Export keeps its word); Safe zones, Lengths, Markers; Drive's Link and sync (`.vs-mini.vs-icb`, words kept while signing in or syncing); Hear this voice (play / pause). Icon plus a short word: the library's sources as chips (`.vs-srcs` / `.vs-src`: Higgsfield, From a PDF, Make voice or music), Detach audio, Scene cuts · N, Add people to this photo.
- **Explanations hidden** (kept as tooltips where useful): Drive's idle "Press Sync now…" line, Voice & music's four notes (words per second, Mac voices, Say it as, where it lands), the People note, "from the clip before". Error and server-off notes stay.
- **One scale** (`--vs-hb` 32 bars, `--vs-hp` 28 panels, `--vs-hc` 24 chips, `--vs-rc` 12 cards): labelled actions pills, icon buttons 8 px squares, fields 8 px, cards / drop zones / shot rows 12 px. Measured at 1440 × 900: button heights 24 / 28 / 32 apart from the switch segments (26 inside a 32 track), the tab strip (40), the library tabs and tiles.
- Checked on 8796 dark and light; top bar fits at 1440.

## Select with a box on the timeline (2026-12-04)

By request, from the Inbox: "on CASV give user ability to click and drag within the timeline to select multiple clips in each layer".
- Press on empty space anywhere in the timeline except the ruler and drag: `drag.mode 'box'` draws `.vs-box` (a `--ps-focus` ring and wash, 6.5:1 on the dark timeline) and lights every `.vs-it` it touches, measured from client rects; past an edge it scrolls. Shift / ⌘ at the press adds to `hiKeys()`. On release `setHi(keys, prim)`: the topmost, leftmost hit becomes `sel`, the rest of its track `multi`, other tracks `pick`.
- A click without a drag on empty space does what it did: deselects (on a track) and moves the playhead, now on release. The ruler and the playhead still scrub. Empty track space no longer scrubs on drag; that is the box now.
- `GK` now covers sound and mograph too (Shift / ⌘-click groups on every track).
- Pressing one of a highlighted set keeps the set (`setHi(hiKeys(), it)`); releasing without moving collapses to that one.
- A drag on any highlighted text, sound or mograph moves every highlighted one of those three kinds by the same time (`drag.g` carries `kind`; `put` writes through `listOf`). Video clips move as their own block. An end scales the group only when every member is a text; otherwise it trims the one item.
- `del()` removes everything highlighted (`hiKeys()`), across tracks. ⌘Z brings it all back in one step.
- Inspector for a sound / mograph group: "N sounds selected … and M on other tracks".
- Proved on 8796 with a real pointer (box across text, video and music; drag a text moved both texts and the highlighted sound by 1.65 s, clips and the other sound still; Delete removed six, ⌘Z restored them; click on empty space cleared and moved the playhead; ruler scrub; click a member collapsed to one). Shift-drag added to the selection with dispatched events (the pane's drag does not carry Shift). The saved project carries no stray `kind` field. No console errors.

## ADM & CN in place of the QR (2026-12-04)

By request, from the Inbox: "add an area on CASV where user can upload ADM and CN number, same as we have in CAS". Mirrors CAS (`CampaignStudio.admEls`, 2026-11-18).
- Brand › QR code: **Print** QR code | ADM & CN (`P.brand.qrMode`, unset = QR). ADM & CN shows the **ADM** field (`P.brand.adm`, `admDigits`: digits only, 24 at most, one undo step per focus) and the fixed **CN** (`CN_NO` 6323926, the same as CAS's). Position (`qrPosHtml`) serves both; Size only the code.
- `drawAdm()` (called from `drawQr()` when `admOn()`): "ADM: …" over "CN: …", tracked caps (.1) at the eyebrow size (28.8, ×.85 on 1:1, floor 24), Light 300, the wordmark's ink, lead 1.25, hugging the corner's outer edge inside `qrBox()` — so the safe area, the Reels rail (bottom right) and a bottom wordmark's lift hold as for the code. A blank ADM prints CN alone. No scrim, as in CAS.
- The canvas is the export, so preview and export are one draw. With `qrMode` unset nothing paints differently.
- Proved on 8796: typed "12a3456" with a real keyboard → field and project hold 123456; crops of the frame at bottom left (on the safe corner), top right (in the wordmark's row) and bottom right (right edge at the 170 rail). Back to QR code shows the upload again. No console errors.
- Not done: the ad set hand-off (`#new=…&qr=`) does not bring CAS's ADM across.

## A clip stuck playing, and Video groups that would not resize (2026-12-04)

By request, from the Inbox: "theres a glitch in CASV can you check. one video clip is stuck playing and i cannot group resize the clips".
- **Group resize (my regression in `3c50d81`):** the rule "an end scales a group of texts only" tested `t.kind` on every member, and a Video group's members (from `group()`) carry no `kind`, so a handle threw the group away. The rule now applies to non-clip groups only. Proved with a real pointer on a copy of The Canopies: two clips grouped, the right end dragged, both widened by one factor (243→287, 154→182 px).
- **Stuck playing (older):** while one element seeks or loads, `tick()` holds the clock; the other elements played on, drifted past .3 s, were sought back and held the clock again. With two videos on screen at once (clip 1 and the Yas Point Location Map video mograph, 0–5.2 s) they pulled each other back: 3 s of timeline in 22 s while the pictures kept moving. `sync()` now pauses every playing element (clips, video mographs, sounds) while it holds; `drive()` restarts them in step. Proved on the same copy: real time from 0 to 7.6 s and 16 to 30.5 s (sped-up 3.6–3.7× clips included); short waits only while files load on the first pass.
- Reproduced on 8796 with a copy of the open project's state and its 34 files; 8794 untouched.

## The stages show where you are; the start card follows them (2026-12-07, by request via the Inbox: "this is always grayed out regardless of the stage, and does the start video still made sense with the new flow")

- **Why it was grey:** Script and Media were disabled in the page bar until their own pages exist. Now all four open: **Script** and **Media** show Edit's screen on their own panels (`setPage`: Script sets the library to Text and the rail to Voice & music; Media sets the library to Media) until they get pages; `:root:not([data-page="gen"])` hides the take strip on all three.
- **Done and in progress** (`pgPaint`, called from `renderAll`): Script done = a script was brought in or a text is on the timeline; Media done = a clip on the Video track; Generate in progress = a take is out (warn dot on the key disc), done = clips came from takes and no photo still has a move waiting; Edit is never done. Done = a green disc with a drawn check (no glyph); the chosen stage keeps the resting tint. The state is appended to each button's title.
- **Start a video** (the empty card): the stages in the bar's order: **1 Script** (`#emptyScript`, the script and its brochure), **2 Media** (`#emptyUp`, upload; chips From a PDF and Higgsfield), then 3 Generate and 4 Edit as quiet rows; footer **Reopen the last video** and **Open a project file**. All ids and handlers kept.
- Checked on 8796: empty card, Media ticks once a clip is in, Script and Media switch the panels (also after a reload), light theme.

## The Media page (2026-12-07, mock https://claude.ai/artifact/K7xvSiVWyatxCLam85A4JS, user: "Yes, build it")

The mock's three questions were taken as answered by that yes: video and photos only; extending several runs straight away with the estimate on the button (as the PDF batch); Edit keeps its library.
- **Layout** (`:root[data-page="media"]`): `#mpg` (`.vs-mpg`) takes the library, stage, transport and timeline's place: `.vs-mp-l` (248 px: `driveSec()`, Bring in, Folders) and `.vs-mp-c` (the pool, its tray); the right rail (400 px, no tabs) is the chosen file (`mpFile`, from `renderInspector`). Phones stay on Edit.
- **Shared state, not a copy:** search, filter and folder are `LQ.media`, sort `LIB.sort`, stars and folders `LIB.meta` / `LIB.folders`, the list `libPick('media', libM())`, so Edit's library and the page agree. Media no longer just opens Edit's Media tab (`setPage`).
- **Pool** (`mpRender`): grouped by folder when no folder is chosen; tiles carry a tick box (`.vs-mptk`, shown on hover or while anything is ticked), length or Photo, In video, a green Drive dot. Click chooses (`MP.sel`), double-click adds. Tray: Add (`mpAdd`, `addClip` in tick order, one undo), Move to… (`lset dir`), Remove (`mpRemove`, asks, `removeMedia(id, true)`: moved aside), sizes and **Extend** (`mpExtend`: `/health` first, then `pxSmall` + `pxPad` + the 7315 helper's `/expand`, two lanes; results named `<name>-9x16`, folder **Extended**, `LIB.meta.from` = the source, `size`). A photo already that shape (`mpShaped`) is skipped and not counted.
- **Chosen file:** original and extended side by side (`mpKids` via `from`; an extended one shows its source), facts (folder, Drive, use, extended from), **Extend this photo…** = `extendPhoto({ mid })` (the Generative fill editor; its result now records `from` too), Add to the video, star, rename (`libRename`), remove, folder.
- **PDF photos keep together:** `pxAdd` puts each kept photo in a folder named after the PDF (`pxBase()`).
- **Checked on 8796** at 1440 × 900 dark and light with real clicks: tiles and facts, choosing, ticking a photo and a video, the tray on one line ("Already that shape" for a 1080 × 1920 photo), Add put both at the end of the Video track in tick order. **Not run:** a real Firefly batch (not paid for in testing), Remove, folder moves, the PDF folder (needs a PDF run), Drive dots on real Drive.

## The Script page (2026-12-07, mock https://claude.ai/artifact/BBKshFU4DiDA3GcsNcKpyJ, user: "Yes, build it")

Defaults from the mock taken with that yes: one voiceover for the whole script; older videos get **Re-read the script**; a video without a script shows **Import a script** and Add text.
- **Kept with the video now:** `P.script.list` = each scene's `n, at, end, pages, screen, vo` (set by `importScript`, or by `spReread` from the same .md without touching the timeline); every text the import makes carries `sc` (as clips did), and `spReread` tags older texts by start time.
- **Layout** (`:root[data-page="script"]`, ≥ 861 px): `#spg` (`.vs-spg`, 440 px) runs the full height on the left; the stage, the timeline bar and the timeline sit in column 2; the timeline shows only Text and Sound (`.vs-trk[data-trk=logo|clip|music]` hidden); the rail keeps Selected · Brand · Voice & music. **Add text** (`SP.tab`, `:root[data-sptab=text]`) shows Edit's own library (`.vs-rail.l`, Text tab) under the page's tabs.
- **Cards** (`spRender`): header (file, Replace, counts as status tags), Still needed (`P.script.needs`, an on-screen need dropped once its scene's text no longer has one), then cards: thumbnail (the scene's first clip), time and pages, **On screen** (`data-spw` → `spSetWords`: " / " parts to eyebrow / text / sub, a text made if the scene had none; the end card is read-only here), **Voice** (`data-spv` → `spSetVoice`: the scene's `vo`, `P.script.vo`, and `VO.text` while it still equals the script's), marks Text / Photo / Voiced (`spVoiced`: a Sound-track piece covering the scene's start). A card the playhead is in is current. Clicking a card (`spGo`) seeks to it and selects its text. Typing never repaints the list under the caret; focus out does.
- **Replace** asks first (the timeline is rebuilt; the video is kept as the last video). The import's toast now points to the Script page.
- **Checked on 8796** with `_test-media/palm-springs-demo-script.md` + its brochure: 4 cards, 5 texts with `sc`, Still needed showed Scene 4's [NEED: quarter]; a real click on Scene 2 jumped to 0:05 and selected its text; typing "Est. completion Q4 2027" into Scene 4 changed the text on the timeline and cleared its [NEED]; Add text showed the Text library; cards survived a reload; Edit still shows all five tracks and its library; light theme. **Not run:** voicing the script for real, Re-read on an old video, phones (pages stay on Edit there).

## Sharp thumbnails and a size slider (2026-12-08, by request via the Inbox: "have the thumbnail to have a clear quality, currently is blurred, and give me ability to scale the thumbnail")

- **Why blurred:** tiles showed the stored poster, drawn 92 px tall at import, so a ~143 px tile on a 2× screen stretched it about four times.
- **Now** (`mpThumb`): each tile asks for a thumbnail at its real pixel size (`thPx`: the widest tile on screen × devicePixelRatio, rounded to 40, 480–1200 px), made from the photo's own file (`createImageBitmap`) or a video frame a second in (one hidden video at a time, `thVid`), JPEG .86 as a blob URL, once per session; nothing is stored. The poster shows until it is ready, then the tile is repainted in place (`[data-th]`). Used by the Media page and by Edit's library (grid and list). Declared with `var` / function declarations because the library can draw before that part of the script has run.
- **Size:** a slider beside the sort on the Media page (`#mpSize`, 96–300 px, `--mp-tile`), kept per computer (`provident-video-mptile`); letting go re-asks for sharper thumbnails if the tiles grew.
- Checked on 8796 at 1440 × 900, DPR 2: thumbnails 480 px for 143 px tiles; at size 260 (tiles stretched to 371) 760 px; the size came back after a reload; Edit's library tiles use the same thumbnails.

## Unbranded, as in CAS (2026-12-08, by request via the Inbox: "can we have a feature where we can toggle for unbranded design similar to CAS")
- **CAS's own code.** `tools/video-dev/cas-copy/make.cjs` now also roots `LOOK_DEF`, `ROLES`, `lookAssign`, `lookExtract`, `lookGen`, `LOOK_FONTS`, `fontLoad`, `lookWeights`, `gfList`, `onInk`; regenerated from main `728acf3` (130 members, was 115). The diff is additions and a reorder only: no member CASV already had changed.
- **`P.look` is CAS's `state.look`** (one per video, saved with it). `lookSync()` (run at the top of `draw()` and `renderAll()`, keyed on the look's JSON) publishes it like CAS: `CK._look` (components: `lookPal`, `lookEls` corners/glass, `trackOf`), `window.providentFont` / `providentFontHead`, and points `ART` at it (`ink` = Text, `brass` = Accent, `navy` = Button, `wash` = Scrim, `font` / new `fontHead`, new `eyeTrack`). Off, `ART` is restored from the snapshot `ART0`.
- `setFont(px, wt, track, hd)`: `hd` picks the headline face (CASV headlines, the end card's headline). While a look is on, the weight snaps to the nearest one the family has (`lookW`).
- **Hidden while Unbranded** (`brandOn()` = wordmark on and no look): the wordmark, its lockup and its clear space (`layoutText`, `drawComps`), the QR and ADM & CN (`drawQr`), the end card's wordmark row and its inspector row; the end card's Navy panel is called Solid. Every wash takes the Scrim (`washRgb` ignores a text's own hex).
- **Palette**: `lookFromPicture` runs CAS's k-means on the clip under the playhead (first clip otherwise), scrim strength .55; first switch seeds it. Shuffle = `lookGen`. A hand-picked colour locks, as in CAS.
- **Fonts**: the datalist holds CAS's shortlist then all 1,950 of `google-fonts.js` (loaded on first typing); only a family the catalog knows is taken, with its weights. `exportVideo` waits for the look's faces (`lookReady`, 6 s cap).
- **Proved on a copy of The Canopies (port 8797)**: Provident frame hashed, switched to Unbranded and back with real clicks: the frame is byte-identical. Unbranded frames checked: no wordmark, headline in Playfair (then Fraunces, typed), end card with no "provident." line and the scrim panel, a Button component in the Button colour and corners. Not done: CAS's Saved looks and the Arabic face; the "Dip to navy" transition dips to the Scrim but keeps its name; the CAS ad set hand-off does not carry a CAS look over; a real export was not recorded.

## Hover-scrub and the preview's player (2026-12-08, by request via the Inbox: "a scrubber that plays the video back and forth depending on the mouse scrub on the thumbnail, also in preview window give me a timeline control")

- **Hover-scrub:** on any `[data-th]` tile of a video (Media page and Edit's library grid), the first pointerover adds a hidden muted `<video class="vs-scrubv">` and a 1.5 px line (`.vs-scrubl`); pointer x maps to the clip's time (`fastSeek` for long jumps, else `currentTime`; one seek in flight, the latest wanted time kept); the frame shows once the first seek lands; leaving the tile (or the window losing focus) removes both. Touch is ignored. Badges and the tick stay above it (`z-index:1`).
- **Player in the Media preview:** `#mpVid` with a bar under it: play / pause (`#mpPlay`), the bar (`#mpBar`, click or drag with pointer capture, pauses while dragging and resumes; arrow keys a frame, Shift a second, Space plays), the time (`#mpTime`), sound on / off (`#mpMute`); painted from one rAF loop (`mpTick`) that does nothing off the Media page. `mpFile` keeps the panel (and the player's position) while the same file is shown (`el._h`).
- Checked on 8796 with real pointer moves: hovering at 16 % of palm-springs-v2 showed 0:04.53, at 86 % 0:23.57, the line followed and cleared on leave; Pause paused; dragging the bar to 74 % landed at 0:20.31 of 0:27.50 and the time read the same.

## One scale across the four pages (2026-12-08, polish, by request: "just polish dont restructure")

A full redesign was asked for through the Inbox and its direction round opened twice (round 1 re-shown, round 2 re-rolled); the user stopped it: polish only. Measured every visible control on Script, Media, Generate and Edit at 1440 × 900 and fixed the strays in one block (`ONE SCALE ACROSS THE FOUR PAGES`): status tags 22 → 24 px (11.5 px type), the Script cards' fields 30 → 28, the Script tabs 44 like the rail's, one tick box (20 px, 6 px corners) on Media and Generate, the Assistant pill 32 like the bars, Edit's library tabs and tiles on 8 px corners. A second measurement found no control off the 24 / 28 / 32 scale (tab strips 40–44 and tiles aside) and no stray radius; no sideways scroll; top bar fits at 1280; light theme checked. Icon-only buttons report the browser's 13.33 px font: they hold no text, left alone.

## Pro edit tools: Ripple (2026-12-08, by request via the Inbox: "https://www.blackmagicdesign.com/products/davinciresolve/edit — add these editing feature in CASV"; the user ticked six: ripple trim + delete; roll, slip, slide; J K L and I O; insert / overwrite / replace; ducking + fades + level line; captions as .srt)

The user's choices (2026-12-08): a Ripple switch on by default; Trim mode like Resolve for roll/slip/slide; ducking −12 dB on by default; an .srt with every export that has captions. Left out on purpose: keyframes, speed ramps (added 2026-12-15, below), multicam, Fairlight, OpenFX, colour, collaboration. Sub-chat "Features › CASV › Pro edit tools"; UI polish set its restyle aside as `casv-finish-restyle.patch` (side-session notes) so this work goes on today's `.vs-bar`.

- **The Video track was already magnetic** (`clipStarts` sums `clipLen`); what Ripple adds is the other tracks. `RIPPLE` (localStorage `provident-video-ripple`, on unless `'0'`), chip `#ripBtn` beside Lengths (icon `ripple` in `ICS`).
- `ripPlan(t0, lane, skip)` lists every audio/text/logo starting at or after `t0` (optionally one lane: `laneOf` = `a:music`, `a:sfx`, `text`, `logo`) with its start; `ripApply(plan, d)` sets each `at = a0 + d`.
- **Drag:** on pointerdown on an end with Ripple on, `drag.rip` = the rightmost clip being changed (one clip, or the last of a Video group) and the plan from its old end; for a text/sound/mograph only the right end (`trimr`) and only its lane. pointermove applies `clipEndOf(id) − e0` (or the item's new end − e0) after the trim is computed, so stretch (Option) ripples too. `ripSkip` keeps the moving pieces out of `edges()` while they move (no snapping to themselves). Undo is still the one `drag.snap`.
- **Delete** (`ripDel`, latest first): a clip pulls everything from its old end back by its length; elsewhere the lane's own hole closes, only as much as nothing else on that lane still covers (`cover` = the furthest end of lane items starting before it).
- Things starting inside a changed clip are not moved (Resolve keeps unlinked items too).
- **Proved on 8798** (copy of `_work/8796-removed/unbranded-2026-12-08`, 13 clips, 4 voiceovers, music, 8 texts, 4 mographs), real pointer drags and keys: clip 2's end dragged 1.89 s shorter moved the 7 pieces at ≥ 10.0 s by −1.89 and none before; Delete on clip 3 (10.0–13.05) moved the pieces at ≥ 13.05 by −3.05, the text at 11.85 stayed; Delete on the voiceover at 19.89 moved the next voiceover 25.11 → 19.89, music, texts and mographs byte-identical; a voiceover's end 0.82 s shorter pulled the next one by the same; Ripple off: same trim, texts and sounds byte-identical; ⌘Z restored the project byte for byte each time.

## Pro edit tools: Trim mode — roll, slip, slide (2026-12-08)

- `TRIM` (session only, not remembered), key **T** toggles, **A** leaves, button `#trimBtn` (stroke icon `trim`) first in the bar's edit group; `setTrim` sets `tl[data-trim]`. **⇧R** toggles Ripple.
- `trimZone(itEl, e, h)`: an end with a neighbour → roll (pair a, b); the top 22 px (the name strip, `.n`) → slide (pair before, after; needs both, else `none` with a toast); the rest → slip; a photo's body slides. An end with no neighbour returns null and the normal trim (with Ripple) runs. Shift/⌘ presses skip Trim mode.
- `rollPair(A, B, oa, ob, x)`: A's end +x, B's head −x, held so both stay ≥ 0.2 s and inside their files (B video: `in ≥ 0`; photo: its `out` changes, `in` stays 0; limit 120 s like a photo trim). Roll and slide are both this; slide just moves the clip between them.
- Snapping uses `dg.edges`, `edges()` taken at pointerdown minus the moving cut(s) (`tmSnap`): live edges include the moving cut, which would hold the drag on itself. Slide snaps either the clip's start or its end. Alt frees.
- The tag (`.vs-tmtag`, ink on the sidebar colour, in `tlin`) shows Roll / Slip / Slide on hover and the amount while dragging, with "· no more footage" when clamped. Cursors: roll `col-resize`, slip `ew-resize`, slide `grab`, none `not-allowed`.
- Undo is the one `drag.snap`; no ripple (the total never changes).
- **Proved on 8798** with real pointer drags: roll of the cut 2|3 to the right held at +0.24 s (clip 2's file ends at 5.04 s), clip 3's in 0 → 0.24, total 43.265 both; slip of clip 3 by 0.6 s: in/out 0–3.05 → 0.6–3.65, every other clip byte-identical; slide of clip 3 left held at 0 (clip 4 starts at its file's frame 0, tag "no more footage"), right +0.24 s with clip 3 byte-identical, clip 2 +0.24, clip 4 −0.24, total unchanged; hover showed the right tag and `col-resize` at the cut; ⌘Z restored byte for byte; T, A and the button switch it.
- **Every track (2026-12-08, later the same day).** Reported: "i dont feel these pro edits are on CASV … even hovering through clips, i dont see the icons changing". The user's video had 11 texts and no Video or Music clips, and the mode only answered Video clips, so nothing changed under the pointer. Now `freeZone(itEl, e, h)` serves Text, Mograph and the sound lanes (`laneOf`): an end TOUCHING a neighbour in its lane (within 0.05 s) → roll; a sound's or video mograph's body below the 22 px strip → slip (`in` inside the file); otherwise → slide inside its gap (a touching neighbour before changes `dur`, one after changes `at`/`dur`/`in`; an untouching one is a wall). `freeMove` does the moves with `growEnd`/`reachBack` limits (file length for sources, 0.2 s minimum). Hover answers on every piece; an end with nothing beside it shows "Trim". `#trimBtn` is now a `vs-chipb` with the word **Trim** (lit by `aria-pressed`), and `.vs-tl[data-trim]` gets a 2 px accent inset frame. Cursors apply to every `.vs-it`.
- **Proved on 8798** on a copy of the user's 8794 working folder (cloned with `cp -c`), real pointer: hover at the cut of two touching texts → tag Roll, cursor col-resize, `data-tz=roll`; over a text → Slide. Roll +0.6 s: 8.82/1.288 + 10.108/1.169 → 8.82/1.888 + 10.708/0.569 (outer ends fixed). Slide −0.3 s of the next text: the one before 0.569 → 0.269, it moved 11.277 → 10.977, the one after 12.48/4.398 → 12.18/4.698 (its end fixed). ⌘Z twice restored all four exactly; T leaves and the frame goes. No console errors. Not exercised: slip on a sound (the copy has no audio), a video mograph. No canvas drawing code changed (timeline interaction only).

## Pro edit tools: J K L and I O (2026-12-08)

- **Shuttle:** `SPD` (forward multiplier) and `REV` (backward speed) beside `pause()`. `shuttle(1)` = L: plays at 1×, again ×2 up to 8×; `shuttle(-1)` = J: stops forward play and runs `REV` 1→2→4→8. `tick` advances `T += dt * SPD`; `sync()` multiplies every element's `playbackRate` by `SPD` (clips, video mographs, audio; pitch kept), so the 0.3 s drift check holds at speed. Backwards no element can play: a `REV` branch in `tick` lowers `T` and paints like a scrub (`sync()` with `playing` false seeks each element; silent), stopping at 0. `play()` and `pause()` reset both, so Space and Export always run at 1×. K: `kHeld` (keyup / window blur clears); with it held J / L step one frame (1/30 s) and pause. The speed shows in `#shTag` after the time ("2×", "1× back"; words, not glyphs).
- **I / O:** `trimTo('in'|'out')` acts on the selection if the playhead is inside it (0.05 s from either end), otherwise on the clip under the playhead. A video clip's `in` moves by `(T − start) × rate`, a photo's `out` shortens; its start stays, so after I the playhead goes to the clip's start (the frame it was on is now the first). Ripple (when on) plans from the old end and shifts by the length lost. On Sound/Text/Mograph: I trims the start in place (`in` follows for sound and video mographs), O sets the end and ripples the lane. One undo step (`mark()`).
- **Proved on 8798** with real key presses: L at 3.0 played; a second L showed "2×" and ran 2.4 s in 1.5 s (the clock waits on loading, as at 1×); K stopped (no movement in 0.8 s, tag hidden); J ran 5.73 → 4.43 in 1.5 s with "1× back", again "2× back". O at 7.0 in clip 2 (5.2–10.0) set its out 4.80 → 1.80 and moved the five pieces at ≥ 10.0 by −3.0; ⌘Z restored byte for byte; I at 7.0 set its in 0 → 1.80, moved the same pieces by −1.80 and put the playhead at 5.2. Hold-K stepping checked with dispatched keydown/keyup (the tool cannot hold a key): 7.0 → 7.067 (L, L) → 7.033 (J).

## Pro edit tools: Insert, Overwrite, Replace (2026-12-08)

- Library tile drags only (`#lib` pointerdown → window pointermove/up, `placeMid`). Over the Video track (when it has clips) `planFor`'s gap plan is replaced by `vPlan(mid, e)`: no modifier = `ins`, ⌘/Ctrl = `over`, ⌥ = `rep`. The time is the pointer's, snapped to the playhead (14 px) or a whole frame.
  - `ins`: a cut within 16 px wins (`i` = that cut); otherwise `split: true` at the pointer inside the clip under it. `cutClipAt(t)` splits a clip (photo: `out`s; video: `in`/`out`; the new half drops `tr`/`trD`, the transition belongs to the first). Ripple plans from `t` and shifts by the new clip's length.
  - `over`: from the nearest cut when within reach, else the pointer; `cutClipAt(a)`, `cutClipAt(a + len)`, the clips between are spliced out for the new one. Nothing else moves; past the end it simply makes the video longer.
  - `rep`: the clip under the pointer is swapped in place: length = the slot (a photo) or `min(file, slot)`; its `tr`/`trD` carried over; if the new one is shorter and Ripple is on, what followed the old end moves up by the difference.
- The marker: `dropPaint` takes `pl.w` (overwrite = the new clip's length, replace = the slot) and draws the `at` box; `tmPaint` shows Insert / Overwrite / Replace by the pointer (the Trim mode tag). ⌘/⌥ pressed or let go mid-drag re-plans from the last pointer position (window keydown/keyup). Esc cancels as before. Finder drops (`addFiles(..., 'place', pl)`) are unchanged: nearest gap.
- **Proved on 8798:** a real drag of a 5.2 s video into the middle of clip 2 (5.2–10.0, pointer at 7.6) → clip 2 cut 0–2.4 | new 7.6–12.8 | 2.4–4.8, 13 → 15 clips, the six texts after 7.6 moved +5.2 (Ripple). The drag tool sends no modifier keys, so ⌘ and ⌥ were driven with dispatched pointer events (hit test is `elementFromPoint`, so the target was real): ⌘ at 7.6 → clip 2 cut at 7.6, new clip 7.6–12.8, the next clip's head trimmed to start at 12.8 (in 2.8), total 43.265 both, texts byte-identical, tag "Overwrite", marker 312 px = 5.2 s; ⌥ over clip 2 → new file in its slot 5.2–10.0 (0–4.8), "dip" transition kept, total unchanged, tag "Replace", marker over the slot. ⌘Z restored the project byte for byte after each; Esc mid-drag left it untouched with no marker or tag.

## Pro edit tools: ducking, level line and fade handles (2026-12-08)

- **Ducking** in `sync()` (the one audio path, so playback and the recorded export agree): `g *= duckGain(a, T)` after the fades. `a.duck` dB (undefined → −12, the user's default; 0 = off; slider "Drops under the voice" −24…0 dB on music's Selected, and in Apply to all's "Volume and fades" group). `isVoice(v)`: Sound track and a caption script (`cap`), heard words (`media.words`) or "voice"/"narrat" in the file name. The weight is 1 over each voice's span and ramps over `DUCK_EASE` 0.3 s each side (the music is already down when the first word starts); the gain is `1 − w·(1 − 10^(dB/20))`, set every frame.
- **On by default for existing music too** (as chosen). A project whose music was already turned down by hand (the test copy had 26 %) now drops to about 6.5 % under the voice; raise the music or set Drops under the voice to 0 dB.
- **Level line + fade knobs** (`audKnobs`, `audPaint`): `.vs-lvl` (9 px hit, 1.5 px white line) at `lvPct(vol)` = 100 − vol/1.5·100 % (clamped 3–97), `.vs-fk` knobs at each end of the line at `fi`/`fo` × pps (shown on hover / selected), `.vs-fade` wedges from the line down to the clip's foot, drawn with two-stop diagonal gradients (no SVG). Pointerdown on either (not with Shift/⌘) starts `drag.au` (`level` / `fade`): its own 3 px move threshold (a level drag is vertical, the shared one is horizontal), vol = o.vol − dy / height × 1.5 (0–1.5, 1 %), fades 0.05 s steps up to 5 s and never past the other fade; `audPaint` moves the pieces in place, a tag says "Volume 89%" / "Fade out 1.60 s"; release saves and re-renders (rail follows). One undo step.
- **Proved on 8798:** with `AudioParam.value` writes logged during real playback (Space at 29.6 s): music gain 0.065 under the last voiceover (0.26 × 0.251), 0.141 at 30.96 (0.6 of the way up the ease, as computed), 0.26 from 31.14; the voice stayed at 1. Real drags: the level line 8 px up took the music 26 % → 89 % (rail "89%", at/dur untouched); the fade-out knob 20 px in took fo 1.0 → 1.6 s (rail "1.6s", wedge 96 px at pps 60); the line and the ramp were looked at at 1100 × 700; ⌘Z restored byte for byte.

## Pro edit tools: captions as .srt (2026-12-08)

- `srtCues()` / `srtText()` beside `drawCaption`: for every audio piece with `capOn`, `capTiming(a)`'s groups mapped to the timeline (`a.at + (fileT + capShift − a.in) / rate`), clamped to the piece; the end follows the screen rule (the next group's start when the gap is ≤ 0.8 s, else 0.35 s after the last word); cut where a `cta` with `capHide: 'hide'` is on screen; < 0.05 s dropped. Words are the script's (`g.ws[].w`, case and punctuation kept), not the upper-case display. Sorted, numbered, `HH:MM:SS,mmm`.
- `exportVideo`'s `give()` (the download path only, not the `cb` hand-overs to Drive / the ad set) clicks a second link 0.4 s after the video: same name, `.srt`, `application/x-subrip`, and the toast names it. `VideoStudio.srt()` returns the text (for the Assistant, the bot and tests).
- **Proved on 8798:** with captions off the text is empty (no .srt); captions turned on for the second voiceover with a real click (a piece cut from the full voiceover, `in` 4.63) → 19 cues from 00:00:05,200 ("water.", the tail of the sentence that was cut, as the screen shows it) to 00:00:19,890 ("cabanas."), the piece's end. A real export (Export › MP4, 53.3 s) finished with "Saved provident-video_9x16.mp4 and its captions (.srt) to Downloads." (the length check passed). The Browser pane does not put downloads in ~/Downloads, so the saved files themselves were not opened.
- Not done: the .srt is not sent with Save to Drive or the ad set hand-over (those take only the video blob).

## Pro edit tools: the artwork did not move (2026-12-08)

Pre-change files (`6e1af4a`) served as `video-studio_PRE.js` + `Provident Video Studio_PRE.html` beside the new ones on 8798, same project (one voiceover's captions on), each build run twice warm: SHA-256 of `#cv.toDataURL()` at 1, 7.3, 12 and 20.5 s identical across both runs and across both builds (`d194d27f…`, `c56cb0b9…`, `d4af07c5…`, `1159e895…`). The six features change editing and sound only; the picture is the same. Test state moved to `_work/8798-removed/pro-edit-2026-12-08/` (with the `_PRE` files); helper 8798 stopped. Nothing pushed.

## Picture first, Next, Generate ready (2026-12-08, critique P1s)

From the full critique (27/40, `.impeccable/critique/2026-12-08T07-44-08Z__…`); the user chose the three P1s, picture first, no restyle.
- **Picture:** `#pgBar` moved into `.p-top` between two `.vs-sp` (`--vs-pgh:0`, so the Assistant and toast offsets drop with it); `.vs-szh` hidden, `#szMeta` (now `.vs-tpm`) and `#safeBtn` moved into `#tp` with a new `#focusBtn`. `.vs-stage` rows are now `minmax(0,1fr) auto auto` (with `.vs-szh` gone the picture box otherwise lands in the `auto` row and the transport overflows onto `.vs-bar`). `--vs-tlh` default `clamp(176px,28vh,252px)`: five single-lane tracks are 250 px (39/39/55/45/45 + ruler 27), so 180 px would have hidden tracks; lanes grow with stacked texts anyway. `.vs-cvw` padding 12/18 and `fitCanvas` subtracts 24 vertically (was 36).
- **Measured** (`#cv`): 1440×900 199×355 → 262×467; 1280×800 150×267 → 222×395; **F** (`setFocus`, `:root[data-focus]` hides `.vs-tl` and `.vs-bar`) 432×769 at 1440.
- **Narrow:** `.vs-stage` is a container: ≤720 px hides `.vs-tpm` (it collided with the play buttons on Script at 1440), ≤470 px (a very wide library) hides home/end/frame-step and the time drops to 16 px. Top bar: ≤1440 gap 10 and the size switch drops "Reel"/"Square"; ≤1240 only the current page tab keeps its name (`font-size:0` keeps the accessible name). Fits at 1280 (11 px spare each side).
- **Next:** `pgNext(cur)` → `[target, label]` (Script skips Media when clips are in; Media/Script skip Generate when no photo); `pgNextBar` at the foot of `#spg` (scenes tab) and `.vs-mp-c`; Generate's `.vs-gp-ft` gets `pgNextBtn('gen', …)` as ghost while shots are ready, main otherwise. One document click delegate `[data-pgnext]`; `stepPage(±1)` on ⌘→/⌘← (⌘→ follows `pgNext`).
- **Generate:** with nothing ticked and `ready > 0` the main button reads "Generate N ready · about X credits" and sends `gpReady()`; Copy settings only shows while something is ticked.
- **Artwork:** canvas SHA-256 at 0.5/3/10/20/29 s identical to the pre-change files (4a091a4) served as `_PRE` on 8797, same project, both warm.

## Nothing under the Assistant or the toast (2026-12-08, critique P2)

- `#insp::after,#gen::after` add a 56 px tail so the settings panel's last control scrolls clear of the Assistant pill (1440×900, Brand scrolled to the end: last control bottom 826, pill top 852).
- `.vs-toast` bottom `calc(var(--vs-tlh) + 112px)` (was + 66, which put it over the play bar's Play); `76px` in Picture only. Measured: toast 496–536, play bar 547–598. CSS only; no artwork path touched.

## The Script page's panel (2026-12-08, critique P2)

- `renderInspector`: on Script (`dataset.page`, not `spOn`, which is declared later in the file) a fresh selection key gives `rtab = it ? 'sel' : 'gen'`, and `doc` is turned into `gen`; `#rtabs [data-rtab="doc"]` hidden on Script. `setPage('script')` drops a clip or mograph selection (the page cannot show one) and opens Voice & music.
- `spGo` selects only the scene's text; a scene with none goes to Voice & music (it used to select the photo clip, which showed Edit's framing panel).
- "Not voiced" is a `button.vs-gp-tag[data-spvo]`: seeks to the scene and opens Voice & music › Voiceover (`gtab = 'vo'`).
- **Proved on 8797** with real clicks on the Palm Springs script: Script opens on Voice & music with tabs Selected | Voice & music; Scene 2's card → Selected shows its text; Scene 3's Not voiced → Voice & music at 10.05 s. Canvas hashes at 0.5/4/9/14/19 s identical to `92c64a1` served as `_PRE`.

## Type floor, corners, targets (2026-12-08, critique P3)

- CSS only (`video-studio.js` untouched, so no artwork path): ruler ticks, the playhead's time (now 20 px tall, still inside the 26 px ruler), clip names, lengths, media tile labels and Generate's caption tags at 12 px (were 10.5–11); page-bar discs, count badges and safe-zone labels at 11 (were 10–10.5).
- Corners: 5 → 6 and 7 / 9 → 8 on chrome (`.vs-m .k`, queue tiles, `.vs-mr > i`, PDF size buttons, the library tabs, the playhead tag, clip-name and length tags). `.vs-mpbar`'s 9 px is half its 18 px height (a capsule) and stays.
- Left as drawn on purpose: the Text library's template thumbnails (`.vs-m` 5.5 / 8.5 / 9 px): they are the artwork scaled down, which the detector flags as tiny text.
- `.vs-gpck` keeps its 20 px look; `::before` inset −4 px gives a 28 px hit area. The right rail's segmented buttons are 24 px inside a 28 px track (the switch is 28) and stay.

## Text motion: focus pull (2026-12-08, by request via the Inbox: "add more text animation like parallax, tracking, DOF, perspective tracking, 3d"; the user ticked all four, built cheapest first in sub-chat "Features › CASV › Text motion")

- Two new `ANIMS`: `focus` "Focus pull in", `defocus` "Focus pull out". Browser only: canvas `filter: blur()`; no depth model (a whole-picture lens blur; matching the scene's real depth would need a depth pass on the helper, later).
- `focusAt(t, rel, still)` → `{ tb, pw, a }` (text blur 0–1, picture blur 0–1, text opacity); `FPULL` holds the timings (in .9 s, out .6 s, rack 1 s, each capped to a third / half of a short text) and sizes (text 22 px, picture 9 px at 1080 wide; scaled by `g.w / 1080`, so the Square matches). `FOCUS` was taken (Picture-first's F key), hence `FPULL`.
  - `focus`: w = min(ease(rel/in), ease((dur−rel)/out)); text blur 1−w, picture w, opacity eases in over 40 % of `in`.
  - `defocus`: picture softens with the text's 0.45 s fade-in (text sharp), and over the last `rack` s the text blurs and fades while the picture sharpens.
  - Still (paused on the selected text) = the held state: text sharp, picture soft.
- `picBlur()`: the strongest `pw` of the plain/component texts on screen (end cards and callouts never pull focus). In `draw()`, after the picture and its transitions, before washes and texts: the canvas is drawn over itself through `blur()` (as the end card's glass already does); the sharp copy underneath fills the blur's soft rim at the edges. Washes, mographs, texts, captions, wordmark and QR are drawn after it, so stay sharp.
- `drawText`: a `fo` branch per row (`cx.filter` inside the row's save/restore), and the wash follows `fo.a`. `compPaint`: a component pulls focus as one piece (no rise offset); `drawComps`' shared scrim follows it too.
- **Proved on 8797** (copy of `_work/8798-removed/pro-edit-2026-12-08`, 13 clips, 8 texts): canvas SHA-256 at 1 / 10 / 13 / 17 / 22 / 27 / 51 s identical between this build and `d3bcb9d` served as `_PRE`, both run twice warm (`d194d27f…` at 1 s as before). Effect set with the real Selected › Effect select on "700 metre waterfront promenade" (19.89–25.11): contact sheets at 19.85–25.08 s show the text coming out of the blur as the pool softens and the reverse at its end; Focus pull out shows the sharp text on a soft picture and the rack to the boardwalk in the last second. `draw()` with the blur on costs ~21 ms against ~9 ms without (forced read-back included), inside a 30 fps frame. Export records `#cv`, so it records the same pull; a real export was not run.

## Text motion: parallax (2026-12-08, sub-chat "Features › CASV › Text motion", user: "Yes, do parallax")

- Two new `ANIMS`: `parallax` "Parallax push in", `pardrift` "Parallax drift". Plain texts on a **photo** clip only (`isPar`: not `call`, not `comp`); components treat them as a fade (no rise offset); on a video clip nothing extra happens (per-frame mattes on the helper are for later).
- **The foreground** is the rembg cut-out service's PNG (login item on 127.0.0.1:7311, `bria-rmbg` + `vitmatte`, CPU; see `docs/notes/architecture.md` "AGENT PHOTOS ARE CUT OUT…"). The page never calls 7311: `serve.py` `GET /api/work/matte?id=` posts the photo's `.bin` there once (timeout 180 s) and keeps the answer as `_work/<port>/<id>.fg.png`, then serves it; 503 with a message for a person when the service is off, 422 when the model refuses. `/api/work/aside` and `/del` carry the `.fg.png` with the photo. Not uploaded to Drive (another Mac cuts it again). The test photo (996×1771) took ~20 s cold, model load included.
- `matteOf(mid)` (`mattes` cache, one fetch per photo per page, toasts "Cutting the foreground out…" and the failure); a failure stays `no` until reload. `matteWait()` makes `exportVideo` wait (90 s cap) for every photo under a parallax text, before the look's fonts.
- **The camera belongs to the clip** (`parFor(c)`): the first parallax text overlapping the photo clip sets it, `u` = (T − text start) / text length clamped 0–1, so it is held at 0 before the text and at 1 after it (the first build tied it to the text and the photo snapped back when the text ended before the clip). Paused on the selected text: u = 1. `parCam(z, k)`: push in = scale 1 → 1 + k about the centre; drift = scale 1 + k held, x from +k/2 to −k/2 of the width (the scale covers the shift). `PAR`: background .05, text .08, foreground .14 (drift moves a centred text ±43 px at 1080).
- `draw()`: `pzs` = the clip under the playhead, or both sides of a transition (`X0`); `put` draws a parallax clip under its background camera; after the mograph washes, each parallax text that is on (`z.on`) is drawn with `drawText.pz` set (its rows under the text camera; the wash stays put), then each foreground over it under the foreground camera, faded with its own side of a transition (smoothstep, as the fade transition); then the other texts. The focus-pull blur (`picBlur`) still runs on the picture before all this.
- **Proved on 8797**: the Canopies p25 photo (couple at a barbecue in front of the building, copied from 8794's folder) put in clip `mw3rbsw` (17.25–22.3) under a centred Jumbo "Waterfront living" (17.4–22.2), effect set with the real Selected › Effect select; the helper cut and cached the matte (684 KB). Contact sheets: push in — the man's head and the couple cover the word "living" and grow faster than the building; drift — the couple slide further than the building, the text in between; 22.25 s (text gone, same clip) held at the end of the move. **Artwork unchanged:** with the effect off, the 19.5 s frame of the new build is pixel-identical (0 pixels differ) to `ff3ee76` served as `_PRE`; frames at 1 / 10 / 13 / 17 / 22.25 / 27 / 51 s hash identical. (Captions on a voiceover make the 19.5 s frame depend on what was shown before it, in both builds; compared with that voiceover's captions off.)
- Not tried: the cut-out service off (the 503 path), a real export, a transition into or out of a parallax photo (written, not looked at), the Square.

## Text motion: tracking — glued to a surface, pinned to a point (2026-12-08, user: "can you make the 3d track text first" → "Glued to the scene", which was also the yes to install OpenCV)

- **OpenCV** lives outside the repo and the system Python: `~/Library/Application Support/Provident/casv-track/venv` (Python 3.9 venv, `opencv-python-headless` 5.1 + numpy 2.0, 96 MB, FFmpeg backend reads CASV's `.bin` clips). `tools/video-dev/casv-track-install.sh` makes it on another Mac (not yet called by `casv-local.sh`).
- **`tools/video-dev/casv-track.py`** (stdin job → stdout JSON): Shi-Tomasi corners inside the text's box at t0 (400, grown 1.1, or 1.6 if < 8), pyramidal LK frame to frame with a forward-backward check (< 1 px), RANSAC homography start → now (3 px); a homography that moves a corner > 8 % of the box diagonal in one frame, folds the box or changes its area beyond 0.85–1.18 is refused and the last held; points topped up inside the current box when < 40 % remain (mapped back through H⁻¹); corners smoothed over 5 frames, H rebuilt from them. Works at ≤ 960 px wide; answers H in source pixels, one per decoded frame, time = the frame's presentation time. 1.3–1.8 s for a 5 s 1080×1920 clip.
- **`POST /api/track`** in `serve.py`: `{id, t0, t1, box}` (file seconds, source px) → the script's answer; 503 with how to install when the venv is missing, 422 with the script's own message (e.g. "Not enough detail behind the text to track…").
- **Page** (`video-studio.js`, beside `drawText`): `ANIMS` gain `glue` "Glued to a surface" and `pin` "Pinned to a point" (plain texts; `isTrk`). `trkClip` = the video clip under the text's start (2026-12-09: replaced by `trkSegs`, every clip under the text, see Tracking fixes); `clipFrame` = drawCover's mapping (s, ox, oy) for that clip; `textBox` = the drawn rows' box. `trkNow` builds the key (clip media, file t0/t1, box in source px, size), asks once per key through `trkAsk` (600 ms debounce; not while `drag`; `TRK[id]` wait/err), keeps the answer as `t.trk` {key, mid, box, t0, frames} (saved with the project) and meanwhile uses the last track of the same clip. File time = the clip's `<video>` `currentTime` when it is up (the frame on screen), else the clock's; held at t0 / t1 outside; the last frame at or before it (no blending, so it matches the decoded frame). Canvas homography `M = C·H·C⁻¹`.
  - **glue:** the rows are drawn (as a fade) into `drawText.oc` (a canvas the size of the picture) by swapping the module's `cx`, then `warp()` (one WebGL program: per pixel `M⁻¹`, premultiplied, discard outside) and `drawImage` onto the picture. No WebGL: drawn flat. **pin:** the rows are translated by where `M` carries the box's centre. The wash is not moved.
  - Inspector (plain text, Effect section): `#trkNote` (`.vs-wn`, `trkLine`) and **Follow again** (`#trkAgain`, existing `p-ghost p-sm`), no layout change. `matteWait()` also waits for tracks under way before an export.
- **Proved on 8797**: `whkn3of` (barbecue, facade behind, slow camera move) put in clip `h1jgnms` (38.07–43.27) under a top-centred Large "The Canopies" (38.3–43.1); Effect set to Glued to a surface with the real select; after a reload it tracked on its own (122 frames, box 217,358 646×126 in source px). Crops at 38.5 / 41.0 / 43.05 s: the words stay on the same balcony band while the facade moves; pinned keeps them upright. `draw()` 13.7 ms glued, 8.5 ms pinned (read-back included). Recordings: `exports/casv-text-motion-2026-12-08/glued-to-a-surface.mp4`, `pinned-to-a-point.mp4` (5.3 s each, recorded live from `#cv`). Script checks on three clips: the facade held; `xvuuyra` (facade behind moving leaves) slipped upward over the clip; water (`627n6bf`) is not a surface. **Artwork unchanged:** with the effect off, canvas hashes at 1 / 10 / 13 / 27 / 40 / 51 s identical to `c1f3989` served as `_PRE`, same session state (both fresh loads).
- Not done: corner handles to pick the plane by hand (the plane is the text's own box), tracking through a cut (held after the clip), components, a real export.

## Text motion: 3D (2026-12-08, user: "Yes, do 3D text"; correction relayed earlier: "well not really 3d with depth, i just want it moving in 3d space")

- **No extrusion.** Flat text moving in 3D: each piece is a card projected with focal length `D3.f` × canvas width (1.2), vanishing point at the text's centre, `V + (p − V)·f/(f + z)`.
- **Page** (`video-studio.js`, beside `drawText`): `ANIMS` gain `swing` "3D swing in" (rotY about the piece's left edge, 75°), `tilt` "3D tilt back" (rotX about its foot, 72°), `fly` "3D fly in" (z = a·`D3.far`·f), `card` "3D card turn" (rotY about its centre, 88°); `is3d`. `D3` holds the timings: in 1.1 s (`eio`, cubic in-out), out 0.5 s, stagger 0.12 s per line / 0.07 s per word, a 4° drift while up.
  - `d3Draw(tx, L, rel, still)` splits the rows into pieces (per line, or per word when `tx.by3 === 'word'` and the row has several words), draws each flat into the reused `d3Draw.pc` (pad 6) by swapping the module `cx`, takes the four projected corners from `d3Corners`, solves the 4-point homography (`homog`, 8×8 elimination) and draws through tracking's `warp()` with the scissor at the projected box. At rest with no drift a piece is drawn flat (pixel-for-pixel the plain text). No WebGL: drawn flat.
  - Inspector: **Moves by** (`segv('by3', Line | Word)`) only for 3D effects; the inspector now re-renders when Effect changes (`d.s === 'anim'`), so effect-only rows appear at once.
  - Components: `compPaint`'s 40 px offset now applies only for rise / lines / words (same as before for every old value); a 3D effect on a component fades.
- **Proved on 8797** on text `qjsy4bv` "Waterfront living" over the Canopies photo (17.4 s, 4.8 s): demos rendered frame by frame (seek + `toBlob`, 30 fps, assembled with OpenCV, because the hidden pane throttles live recording to 13–20 fps): `exports/casv-text-motion-2026-12-08/3d-{swing,tilt,fly,card}.mp4`. **Artwork unchanged:** with the effect off, canvas hashes at 1 / 10 / 13 / 27 / 40 / 51 s identical to `c7c3a98` served as `_PRE` (fresh loads); at 17.6 / 19 s with the voiceover's captions off, 3–4 pixels differ by 1–2 levels (GPU rounding).
- Not done: a real export; per-letter motion.

## Text motion: standing in the scene (2026-12-08, user, after the 3D export: "what are these???? i want the 3d text tracking in the videos 3d motion....." → picked "Standing in the scene")

- The 3D effects above are screen animations; this is the one that lives in the video's 3D space. `ANIMS` gains `stand` "Standing in the scene" (`isTrk`); the page sends `stand: true` with `/api/track` (key ends `|stand`, so a glued track and a standing one never stand in for each other) and draws the answer exactly like `glue` (same warp).
- **`casv-track.py` `stand()`**: the tracked surface is the ground. Focal length unknown: for f = 0.5–2.0 × the long side, `decomposeHomographyMat` on the 8 frames that moved most, visible-point filter, the normal nearest "ground ahead and below"; the f whose normals agree best wins (spread > 0.35 rad, i.e. too little travel → f = 1.0 and the guessed normal). A 5×5 grid in the box is put on the plane nᵀX = 1 in the first camera; each frame's pose by `solvePnP` IPPE against the grid carried by that frame's homography; an upright card (the text's aspect, foot = the box's bottom edge on the ground, up = −n) is projected and the answer is the homography box → card. Answer gains `stand: {f, normal, spread}`.
- **Proved on 8797** with video-04 (drone orbit over the lawn, text rjfi07k "Nad Al Sheba Gardens", 129 frames): f 0.5, normal (0.03, 0.97, 0.23), spread 0.002; the card stays planted on the same patch of lawn and turns with the orbit. Recording: `exports/casv-text-motion-2026-12-08/standing-in-the-scene.mp4` (live in Chrome). Artwork unchanged: hashes at 1 / 10 / 13 / 27 / 39 / 40 / 42 / 51 s identical to `659d966` served as `_PRE` (glued title and every 3D effect on screen); 19 s: 4 px at ≤ 3 levels (GPU rounding).
- Limits: no occlusion (things in front of the sign do not cover it), no contact shadow, the f search hits its low end on video-04 (plausible for a wide drone lens, not measured), a camera that only pans gives no ground tilt (falls back to the guess).

## Tracking fixes (2026-12-09, user: "tracking text is really not working")

Measured on the user's own edit (8794 project `ckmxy3n508nbgd`, copied to 8796). Three faults:
- **Text over a cut**: only the clip under the text's start was tracked. "Private & gated" (14–17.1 s) began 0.05 s before a cut, so it got one frame and sat still on the next two clips. Now `trkSegs(t)` lists every video clip under the text (a sliver under 0.12 s stays flat) and each gets its own track in `t.trks[clip id]`, from where the text is laid out when that clip takes over; `trkNow` asks for all of them at once (a cut finds its track ready) and shows the one under the playhead (before the text: its first; after: its last). `TRK` / `trkAsk.k` are keyed `text id|clip id`; `t.trk` (2026-12-08) is still read for the clip it was made on; **Follow again** clears both.
- **Cuts and whip pans inside one clip** (the MAGI montage `7sqdsbt`): the sanity guard compared each new homography with the last *held* one, so after one rejection it never caught up and the text froze for 105 of 130 frames. `casv-track.py` now starts again (identity, fresh corners in the laid-out box) after a cut (under 25 % of points survive one step) or 3 frames without a hold, waiting for a sharp frame (Laplacian variance ≥ 60, ≥ 30 corners) so the blur of a whip pan does not restart it every frame: 3 shots found, matching the montage. Smoothing never crosses a restart; `stand()` runs per shot. Answer gains `shots`.
- **Standing text vanished**: on the street clip `y6qqt6b` the solve took the other decomposition (normal (0, 0.48, 0.88), a surface facing the camera); the upright card on it was edge-on (top corners on the foot line). Now a normal with y < 0.7 is replaced by an ordinary camera 20° down, and the card is the upright plane through the foot line with its top corners where the laid-out text's top corners fall on it, so frame 0 is exactly the layout. Lawn orbit `qfdf8hq` unchanged (normal (−0.02, 0.97, 0.22)).
- Track keys end `|v2`, so every track made by the old tracker is redone once (the stand test is `/\|stand(\||$)/`).
- Proved on 8796 (served from this worktree, test state filed under `_work/8796-removed/`): "Why here?" stands on the lawn at its layout and drifts with the orbit; "Private & gated" tracked on both clips under it (68 + 13 frames) and is visible on every frame across the cut. Only the tracked-text path changed (`trkNow` is called only for `isTrk` texts), so other texts are untouched.
- Still true: these clips move slowly, so the motion is small; no occlusion or shadow.

## A timeline under the Placement preview's phones (2026-12-09)

- The 8 Dec request "in preview window give me a timeline control" meant the **Placement preview** (`pvRender`, the Feed / Reels / Story overlay); it was routed as the Media page's preview, so 18a3bf4 built `#mpBar` there (kept). Correction from the Inbox on 9 Dec.
- `.mk-tp` under `.mk-row`: `#pvPlay` (moved down from the top bar), `#pvBar` (the `.vs-mpbar` look, `role="slider"`), `#pvTime`. `pvBarPaint()` runs at the top of `pvMirror()` (so every drawn frame moves it) and after Play/Pause; pointerdown on the bar pauses and `seek()`s, pointermove keeps seeking; ← / → (⇧ one second) while it has focus. All three phones are `pvMirror` copies of `#cv`, so they follow the seek with no extra code.
- The phones are 60 px shorter than CAS's (`.mk-ov .mk-row .mk-phone` `calc(100vh - 270px)`, in CASV's own sheet; `video-preview.css` is generated from CAS and not edited) so the bar and the note fit: 1440×900 stage content 843 of 843.
- **Proved on 8797** with real input: drag 260 → 420 on the bar → 0:18.70 with all three phones on that frame; Play advanced the time and the button turned to Pause, Pause back. Canvas hashes at 0.5/3/10/20/27 s identical to `2faca97` as `_PRE`.

## Never pay twice for a take (2026-12-10)

Inbox bug: "the render is done higgs but it doesnt import it right away on CASV library and it shows error … i ended up generating twice". Jobs `h72cu8liil` and `c3petocuzb` (same photo, same `sig`) both finished on the helper (`done`, MP4 downloaded); the page's one `fetch('/_animate/<id>.mp4')` broke mid-body (BrokenPipe in casv.log at 13:01:52), `jobToMedia` threw, and the clip was set to `failed` with "the finished video could not be loaded" plus a **Try again** that generates (and pays) again. A failed clip was never polled again.
- `jobBlob`: three tries per poll (checks `ok` and Content-Length). On failure the clip stays `working` (`landTry`) and the next poll tries again; a toast at the third poll says nothing is charged again.
- A clip saved as `failed` whose helper job is `done` with a video lands on the next poll (recovers takes lost before this fix).
- Orphan pickup (`GOT`) gives a take three polls (`GOTTRY`) instead of one.
- `takeOf(c)` / `animSend(now)`: a take for this clip (`job.clip`, new in jobBase and stored by serve.py; older jobs match by photo name) with the same `sig` and aspect that is `working` or `done` with a video is attached instead of creating a job. No price step, no charge.
- Media records carry `job`; `jobToMedia` reuses one already in Your media instead of a second copy.
- Proved on 8800 with the page's fetch stubbed: four broken downloads → landed on the second poll, no failure shown; Generate on a photo with an unplaced finished take → no `/api/animate/job` or `/cost`, one download, placed.


# THE 8794 HELPER RUNS FROM THE MAIN CHECKOUT (2026-12-11, by request)

"serve CASV from the main checkout instead", after the user's CASV did not get the design-system
redesign: the CASV Helper login item (`~/Applications/CASV Helper.app`, an AppleScript loop running
`tools/video-dev/serve.py 8794`) `cd`-ed into `.claude/worktrees/video-studio`, whose branch sat 30
commits behind main. Now it `cd`s into the main checkout, so a push to main reaches CASV with a page
reload (a change to `serve.py` still needs the helper restarted, only with no Higgsfield generation
running). Moved with the helper stopped (same disk, renames): `_work/8794` (the open video, 3.9 GB),
`_work/bin` (the compiled converter and listener), `_animate`, `_inbox`, `_outbox`, `_test-media`. The
app's `main.scpt` was recompiled with the new path and the app re-signed ad hoc (machine config;
nothing in the repo changed). Checked: 8794 answers from the main checkout, serves
the skinned page, and `/api/work/state` returns the open project. Not in the repo: the helper app
itself (install path, casv-local.sh's own login item on other Macs is unchanged).

## THE TAKE'S MODEL PICKER FITS (2026-12-11, Revision 1.123)

By request ("fix this design"): the Animate rail's **Take › Model** segment put four model names
(Seedance 2.5, MAGI-2, Kling 3.0, Cinema Studio) in the 168px control column and they overlapped.
The Model row now stacks (name above), the models a 2×2 grid across the rail: box r-sm, cells r-xs,
32px each, chosen = light fill + hairline. `casv-skin.css` only (`.vs-row:has(> .vs-gp-mdl)`).

## START A VIDEO AND THE ANIMATE INSPECTOR, AS CAS (2026-12-11, Revision 1.125)

By request ("improve the UI Design"; "apply the same design decision we did with CAS").
- **Start a video** (`#empty`): head left-aligned; Script and Media are the only pressable rows
  (ringed, r-sm); From a PDF / Higgsfield are outlined helper pills under Media; a hairline and a small
  THEN set Generate and Edit apart (no ring, not pressable); the foot is a hairline and two equal
  outlined pills (Reopen the last video, Open a project file — no underline).
- **Animate inspector**: move groups one scrolling row of chips (fade at the edges), not three wrapped
  lines; **Extend to 9:16** is a switch (`video-studio.js` marks its seg `.s`, Yes first = on, as every
  CASV switch); **People** stacks like Model (three answers across the rail); "optional" sits beside
  Extra direction; **Add it to the queue for Claude instead** an outlined pill; **Generate this one**
  the rail's one solid. Census clean in both themes.

## DROPDOWNS AND THE TAKE (2026-12-11)

By request ("dropdown"; Take "improve this UI design"; Quality "improve this"). A choice that is a list
is a dropdown: the camera move's **groups** (beside Find a move, one row) and the Take's **Model**
(label left, compact control right). `design-system/skins/casv.js` builds a `<select>` after CASV's own
button group, mirrors the chosen button and clicks the one picked; the buttons stay, hidden
(`.casv-dd-src`), so `video-studio.js` is unchanged. This replaces the 2×2 model grid from earlier the
same day. The Take's rows share one control column (label 96px): Length's bar is longer and Quality's
four answers are equal cells. Census clean in both themes.

## Speed ramps, nine new transitions, transitions on the timeline (2026-12-15, by request)

Asked for: "add a speed ramp effect for video clips on CASV and a new set of transitions, make the transition on the timeline clip visible and intuitive to use". Branch `casv-ramp`.

- **Ramp model:** `c.ramp = { k, lo, hi, at, a?, b? }`. `k` up | down | hero (slow middle) | rush (fast middle); `lo`/`hi` percent of natural; `at` 0–1. The curve is over the FILE (u = (ft − a) / (b − a), eased in log speed); `a`/`b` unset = the clip's in/out, so it follows a trim. `rate` multiplies it. `clipLen` integrates it (240 steps, cached per clip in `rampTabs`).
- **One time map:** `fileAt(c, t)`, `timeAt(c, ft)`, `spdAt(c, ft)`, `fitEnd(o, len, head)` (the out/in that makes an exact length). Never write `in + t * rate` for a Video clip again. Strip, scene markers, cuts, I/O, trims, roll, slip, insert, tracking and sync all use them. **Ramp objects are replaced, never changed in place** (drag and cut copies share them).
- **A cut pins the curve** (`rampPin` sets a, b), so both halves keep the motion. Choosing a shape again unpins it.
- **Playback:** the speed changes every frame, so `sync()` steers `playbackRate` onto the curve (±20%) instead of letting it drift to the 0.3 s seek. Export records the same elements, so it is the same.
- **Sound:** follows the ramp, pitch kept. A detached sound has only one speed: it takes the clip's average (same length) and the toast says so.
- **Ripple:** `retime()` moves what follows when a ramp, Plays at or Fit to a length changes a clip (one plan per gesture). Plays at and Fit did not ripple before.
- **Fixed on the way:** `sync()` counted `SPD` twice for video clips and mographs, so at 2× (L, L) the picture was sought to twice its place; `split()` copied the transition onto the new cut.
- **Transitions:** `trFx(tr, p, side, dir, W, H)` is the one geometry, painted by `trSide` / `trVeil` for the picture, a parallax foreground (push, whip, cover and zoom carry it along; others fade it as before) and the gallery's tiles. New: blur, zoom, push, whip, cover, soft, doors, iris, flash. `trDir` (l r u d) for the ones in `TRDIR`. A ground is painted behind a side only when it is opaque: behind a see-through one it darkens the mix.
- **On the timeline:** `trNode` at every cut, 18 px at the clip's foot so the trim handles stay free above; empty ones hide when a neighbour is under 30 px. `#trPop` is the gallery; it steps beside the big picture when it can.
- **Proved on 8796** with clips that carry their own clock: live playback of a ramp 0 seeks, 60 fps, worst 0.08 s from an independent integration; the exported mp4 within 0.01 s on average once the recorder's own 0.22 s lead-in is taken off (recorder code unchanged; same for both clips); exported push/whip frames match the preview; a 440 Hz tone stays 440 Hz with no gap through 50–250%; a cut at 2.0 s lands on the same frame; the tracker is asked for the ramped file times; L L plays exactly 2×. Cut, fade, wipe, slats and dip: 35 of 35 frames pixel-identical to the code before (both pages freshly loaded: reading a canvas back moves it to software drawing and changes every hash).
- **Not tried:** real footage and voices, a parallax photo inside a moving transition, the phone layout, roll / slip / slide on a ramped clip by hand.
- **The buttons, second pass (same day, "improve the buttons uis"):** the empty cut is a 20 px dark glass square that turns white under the pointer; a transition is a solid bar with two ink grips and a pale clip-high band showing its reach. Gallery: names the two clips, 60×84 tiles with every name on one line, Moves as four arrows beside Lasts, one solid action (Play it) and one quiet (Use on every cut; "Clear every cut" when the cut has none and another has). Ramp tiles are 2×2 with the curve beside the name; Even became a Remove that shows only when there is a ramp. Transition in is one row button. Checked in both themes; the Placement preview shows a transition in all three phones (`pvSquare` needs nothing extra: ramps and transitions keep no state between frames).

## HALF-BUILT LOADS, AND THE POLISH PASS (2026-12-15, Revision 1.137)
- **About one load in ten opened without its scripts** (tabs but no icons, an empty timeline). Python's
  `ThreadingHTTPServer` queues 5 connections and the page opens more at once; macOS reset the rest. A burst
  of 24 at a time lost 197 of 480 requests; with `request_queue_size = 128`, 0 of 480, and 12 of 12 page
  loads were whole. Same line in `tools/share-dev/serve.py`. A running helper needs a restart to get it.
- **Polish:** see `chrome-and-design-system.md`. The library's Filter is an icon; the current step shows its
  number (a done step's white tick was drawn over it); Export is an icon at 1024 and below; a phone's top bar
  is two rows.
- **The price-step freeze (Revision 1.134), tested again** with a stand-in model list locked all at once: 6
  mutations, then quiet. Not tested against a real Higgsfield price, so no credits were used.

## PREVIZ: PLAN THE CAMERA AND THE PERSON IN 3D (2026-12-17, by request)

Asked for: "i need a Previz workflow on the image to video generation … control the movement of the camera,
action of the subject (if human)", without Blender, from GitHub if possible; then "i will use MAGI 2 as my main
model" and "this needs to be inside Generation Window in CASV". Branch `casv-previz`.

- **The stage is ShotRef 1.15.0** (MIT), vendored unmodified in `vendor/shotref/` (see its README for the hash).
  Never edit that file: `previz.js` starts it in an iframe by `srcdoc`, with a head shim (storage in memory, no
  network by CSP, PDS colours, its file / export / shot-list buttons hidden) and drives it through
  `contentWindow.__shotref`. A newer ShotRef must be checked against those names and the hidden ids.
- **Names:** `pv*` in video-studio.js is the post preview. Previz is `pre*`; its clip data is `c.pv`
  (`on, scene, mid, dur, size, frame, say, ask, said, edited, prompt, promptFor`), its media flag is `pv`.
- **The room** (`POST /api/previz/room`): headless Claude (Opus) gets the photo and a copy with a numbered grid,
  and answers in percent of the photo: where things meet the floor, their tops, the horizon, view width.
  `roomScene` turns that into metres through the perspective. Asking for places in the picture instead of metres
  is what makes the blocks line up. On the test hall: camera 1.1 m (measured by hand 1.06), under a minute.
- **The clip is plain blocks, with no photo in it.** Tried: the photo projected on the set hardly moves, and a
  photo floor mixes a still photo with moving blocks; both hide the camera move. The photo is only a guide over
  the first frame.
- **Models:** MAGI-2 refuses a start image beside reference media, so it gets the photo as `@Image 1` and the clip
  as `@Video 1`, and the prompt asks for the photo as the opening frame. Seedance takes the start image and the
  clip. Kling and Cinema Studio take no video reference: disabled.
- **MAGI-2 is first in `GEN_MODELS`**, so it is the default for a clip with no chosen model.
- **The prompt** (`prePrompt`) is written from the scene: ShotRef's own words for the move and the action, the
  metres the camera travels, and the block names as stand-ins. Editing the stage never edits a prompt typed by hand.
- **Storage:** the scene is in the project (saved every 1.5 s while the stage is open); the clip is a media file of
  the video, hidden from the library and swept when nothing uses it. Both travel in the `.casv`.
- **Proved on 8796** (9:16, test photo and a blank one): room built by Claude and opened over the photo, a person
  and a move added by hand, the clip made (1.5 s for 5 s), reload, `.casv` contents, size switch, off / on,
  1180 wide, light theme, a finished take landing (stand-in file). Higgsfield's real quotes: MAGI-2 5 s 12.5
  credits, Seedance 720p 35. Both cancelled, nothing spent.
- **Two real MAGI-2 takes** (the user's own, 5 and 6 s): compared frame by frame with their clips, the camera path, the
  framing and where each person is all follow the plan, stand-ins become real people, and the room is the photo's. The
  take opens on the plan's first frame, not the photo's, when the plan starts somewhere else.
- **Back to the plan** (user: "how do i go back to the previz build after i generate?"; a landed take was a dead end).
  The clip keeps `c.pv.photo` when a take lands and `c.pv.take` once gone back. `preBack` / `preForth` swap them at the
  same length; a take from before this finds its photo in `c.pv.frame`. No file is deleted by either.
- **Not tried:** building a 1:1 plan, outdoor photos, the phone layout, the Drive link with a plan.

## MUSE Video is a fifth model (2026-12-21, by request: "add MUSE Video on the model option for CASV")

- What it is: Meta's **Muse Video 2.0** on Higgsfield, id `muse_video_2_0` (Higgsfield connector `models_explore` and `higgsfield model get`). Modes generate / video_edit / video_extend; CASV uses `generate`. Durations 4 to 30 s (the tool refuses 3 and 31). Aspect ratios include 9:16 and 1:1. No resolution or audio parameter: the connector tags it 720p with native sound.
- **No start image.** Its only picture input is `image_references`, so `hf_args` sends the photo as `--image-references`, never `--start-image`. The clip follows the photo but may not open on it exactly; the Quality note's hover says so.
- Price: 1 credit a second, the same at 9:16 and 1:1 (free `generate cost` quotes: 4 / 5 / 10 / 30 credits at 4 / 5 / 10 / 30 s).
- `GEN_MODELS` gains `['muse', 'MUSE Video', 'muse_video_2_0', 1, 1]`, last in the list (MAGI-2 stays the default). `GEN_LIM.muse` 4 to 30. MAGI-2's single-quality case became `GEN_ONE` / `genOne(c)` (`magi` 1080p, `muse` 720p), used by the Quality pill, the take strip, `genQ` and the job's `resolution`. Not in `PRE_FOR`: it cannot follow a previz (the Model choice disables it while a plan is on, as for Kling and Cinema Studio).
- `serve.py`: `HF_DUR['muse_video_2_0'] = (4, 30)`; extra params `--mode generate` only. The `/animate-photos` skill's settings table has the row too.
- Checked on 8796 with a test photo: the Model list shows MUSE Video; Length 4 to 30; Quality "720p only"; Generate read "about 5 credits", and Higgsfield's own quote through the helper (with the photo attached) said 5 credits; Cancelled, nothing spent.
- **Proven end to end the same day (user approved 4 credits):** on 8796, Slider right, 4 s, 9:16. Higgsfield quoted 4 credits in the confirm step, took the job with the photo as an image reference (job `27129a89…`, CASV `f28glk7vco`), rendered in about 65 s, and the helper downloaded a 4 s 720×1280 clip with `hf_result()`, which CASV put on the timeline in place of the photo (Done). The clip's frames follow the photo's composition closely, so in practice it does open on the photo's view.
- Not covered: 1:1 (quoted, not generated), long takes, `EST0` (no entry; the bar uses 180 s until three have finished).

## Only the open video's files are loaded, and a failed read changes nothing (2026-12-23)

- **Blank thumbnails** came from boot reading every video's files (341 files, 2.4 GB) into the browser until
  blobs failed. `DB.all(want)` now filters by the facts in `/api/work/list` before any bytes are read: the open
  video's files and those its timeline uses (the last video's too until Revision 1.155, below). `casPack` filters too.
- **`DB.bad`:** set when the list or a file cannot be read (six tries, then the rest is not attempted). Then no
  clip is dropped, nothing is packed, `animPoll` stays off (it would bring finished takes in twice), and a toast
  says to reload. Proved with a relay that failed the list: 12 clips kept, saved project byte for byte the same.
  With files failing after the tenth, the first run brought finished takes in twice; after the `animPoll` guard
  it keeps all 12 clips, adds nothing and leaves the saved project unchanged.
- **A new video inherits nothing:** `voFresh()` clears the voice and music forms on Start new and Reopen the last
  video (the old script was still there), then fills them from the video's own script. `dirsHere()` lists only
  folders holding this video's files, folders with nothing in them yet, and any made this session.
- **Generate** always has a shot chosen; a finished one shows **Finished take** with **Next: Trim and frame it on
  Edit**. "Queue N camera moves" no longer counts finished clips.
- **Names:** `nmOf(m)` shows a hash name as "Photo 1046"; the stored name is untouched.

## Voiceover without Mac voices; the look, Brand and Assistant beside the play bar (2026-12-23, Revision 1.155)

By request: "fix the Generate bottom panel so it doesn't scroll", "improve the UI of this, remove macos voices, they
are irrelevant", and on a drawn-over screenshot "put provident and unbranded here" (left of the play bar), "put brand
and assistant here" (right of it).

- **Voiceover (`voHtml`):** Higgsfield voices only. The helper still lists and can make `mac` voices (the older notes
  above); the page ignores them, so 8794 needed no restart. The script and its Pause / Long pause / Tone line are one
  box that grows with the words; Voice has its sample button beside it; Length is a row; Delivery and Say it as fold.
  The voice chosen is remembered in `provident-video-voice`. Styles: section 29 of `casv-skin.css`.
- **Beside the play bar (`beside()` in `casv-brand.js`, section 28):** `.casv-side.l` and `.r` in `.vs-stage`.
  `data-casv-side` on the root says how much fits each side of the bar: `full` (216px: the switch and words), `mid`
  (172), `icon` (80), or none: then the look is in the top bar, Brand is a rail tab and the Assistant is in its corner.
  The Brand button presses the hidden `[data-rtab=doc]`; `docAsked` lets it open on Script. The look's panel opens
  upward. The Assistant's window stands on the stage when 392px are free beside the picture (`data-casv-ai=stage`),
  and its pill is now a toggle (`aria-expanded`), not hidden while open. Media and Generate have no play bar: the
  Assistant goes to its corner, and the look button is not shown (it opened nothing there before either).
- **Generate upright:** the foot's grid row is `auto`, at least `--pt-foot` and at most 52dvh, and the Previz note and
  Open the stage share one row. It measured 509 in 499 before; 499 in 499 now, with and without a plan.
- **Empty clips after a reload:** found while testing. The browser's room for files is tied to the free disk (7 GB free
  gave well under 1 GB), and right after a reload it still holds the last page's files. The open video's files plus the last video's
  (479 + 294 MB) did not fit. So boot reads the open video's only; a file is asked for again for about half a minute,
  not 4 s (one of three reloads needed 22 s); and **Reopen the last video swaps the two in the working copy and
  reloads the page** instead of holding both. Undo does not reach back across a Reopen any more; Reopen again does.
- Checked on 8799 (a copy with no Drive link) at 2000×1200, 1440×900, 1280×800, 1080×1920, 1440×2560 and 390×844,
  dark and light. Nothing was generated, so a voiceover made from the new form is not proven end to end.

## ONE LAYOUT FOR EVERYTHING ON THE CANVAS (2026-12-23, Revision 1.156, by request)

By request: "make these text work altogether, in current, they look like theyre from different library, so when you
place from each they overlap, i want them recognize each other ... the qr code should not overlap".

- **Why they overlapped:** three placers that did not know each other. `layoutText` put each text at its own edge,
  `drawComps` stacked components only among themselves, `drawCta` took the centre; QR, captions, callouts and
  mographs were fixed. All the bottom ones landed in the QR's corner, and their washes added up.
- **One plan, `alPlan()`** (the AL block before `draw()`): a box per item for the whole video, memoised per size on
  `alSig()`. Preview, export, Square preview, Send to CAS, hit-testing and the inspector read it. A new kind of
  canvas item must join it (`alMake`) or be listed in `alFixed`.
- **Who takes part:** items with `auto: 1` (`alJoin`, every add path incl. the script import and the bot). Reserved:
  `alQr()` (QR or ADM & CN) and the wordmark's band (`alBounds`). Laid around: `hand` (per size: middle of the box,
  % of the height), captions (`alCap`), callouts, mographs put by hand, older items.
- **No jumps:** each item has ONE y for its whole life; only items that overlap in time push each other.
- **Fit:** sizes step down, then the last one added is `held` (not drawn) and said in four places: `#alFit` over the
  picture, dashed on the timeline, Selected, and `needsOk()` before export or send (`alMissing`, both sizes for CAS).
  A word wider than its column steps down, then shrinks to it. Copy over 40% of the height steps down, then a note.
- **End card:** centred, may drift 14%; what still meets it rests (`plan.rest`), fading just before and after.
- **Washes:** `alWash` paints one scrim per edge however many items share it.
- **Older videos are drawn as they were.** No `auto` and no `P.lay` = the old geometry. **Tidy layout** (`alTidy`)
  converts one, as one undo step. Never convert on load.
- **Paused with something selected,** what arrives with it is drawn settled too (`alStill`); otherwise a stack built
  at the playhead showed only the last one added. Playing and exporting are unaffected.
- **The Text tab is one library:** one head, four groups, one tile. The Headline text preset has no tile (the
  component is the one Headline); `add_text preset: 'headline'` still works.
- **Proof** (8796, headless Chrome): 514 single items (every kind, size, alignment, edge, both sizes): painted pixels
  within 10 px of the box, and the gap is 36 to 45. 1,400 random layouts: no overlap, none on the QR or in the
  wordmark's band. 288 frames of old-shaped projects against the old code: same, bar one frame mid-fade that also
  differs from itself. Exported MP4s, 9:16 and 1:1, four frames each: mean difference under 1 of 255 from the preview.
  `VideoStudio.layout()` returns the boxes for a test.
- **By choice:** two things both put by hand may still meet; it is said, not moved. A mograph over 45% of the picture
  is a backdrop and is not laid around. A mograph put by hand steps off the QR in new videos only.

## Brand's options open above the button (2026-12-23, Revision 1.157)

By request, on the Brand button beside the play bar: "i want the options to reveal here when this is toggled".

- **`#brp`** (page markup; `brShow`, `paintBrp`, `brandHtml`, `brandInput` in `video-studio.js`) is a card above the
  button, outside the settings, so a selected clip stays in the settings while the brand is changed. `brOut()` says
  when it applies: `data-casv-side` is set and the page is Edit or Script. Otherwise Brand is the settings' tab and
  draws the same `brandHtml()`, so the two cannot differ.
- With Brand out, the settings with nothing chosen show **Whole video**: CAS comments, the script, Nothing selected.
  The look's options are still part of `#insp`, so they are added to it whatever is selected (Look used to swap the
  settings to Brand).
- Place: right end of the stage, but moved right to clear the picture, over the settings' edge if need be (1440 wide).
  Brand and Assistant close each other. It stays open while you work elsewhere: it is a toggle.
- `casv-brand.js` and `video-studio.js` talk by two document events: `casvbrandtoggle` and `casvside`.
- Checked at 2000×1200 dark, 1440×900 light, 1080×1920 light on 8799.

## A file's bytes are read when it is used (2026-12-23, Revision 1.158)

By request ("Yes, do it"), after "The media on this Mac could not be read" still came up: the browser's room for
files follows the free disk, and the open video's whole library was held at once.

- **Boot** takes `DB.facts()` for the open video's files and reads the bytes of the timeline's only. A file with no
  size, length or poster yet is read once at boot, to find them. A record without bytes has no `blob` or `url` and
  keeps its `type`; `putStrict` then writes its facts and never touches the file on disk.
- **Four ways to the bytes** (above `probe`): `need(m)` keeps them; `bring(m)` is the same from a paint and waits 10 s
  after a failure; `see(m, fn)` is for a file only looked at or heard, the last six are kept; `bytesOf(m)` is for one
  job. New code that reads `m.blob` or `m.url` of a library file must use one. Do not name a helper `want`: `sync()`
  has its own, and the picture went black.
- **`arrived()`** redraws once when bytes land. `sync()` holds the clock for a clip that is still coming.
- **Thumbnails:** a sharp tile reads the whole file, so every start read the library anyway. `thSoon()` watches the
  tiles and `thAsk()` makes only those on screen, three at a time; the others show their 92 px poster.
- **`DB.bad` is only for a list that cannot be read.** A timeline file that fails leaves its clip in place, saving goes
  on, it is asked for again every few seconds, and `exportVideo` waits for it or refuses. Packing still stops.
- **Found on the way:** Open from CAS's inbox deleted every video's files on the Mac (`DB.all()` with no filter).
  It now takes only the replaced video's.
- **Measured** on a 74-file video (8799, a copy): 20 files, 168 MB, 0.65 s; before, 72 files, 478 MB, 4.6 s. Three
  quick reloads, no message. Checked: library, Media page, listen, add, rename, pack, export, a used and an unused file
  made unreadable. An export in a covered Browser pane runs long (2 frames a second), with the old code too.

## Drag to a place on the canvas (2026-12-23, Revision 1.159)

By request: "i need to move around objects from the canvas, much like how in CAS components work that you can drag them to
which placement". Before, only items with `auto` could be dragged, up and down to a free height; the script's texts in
the user's own video had no `auto`, so a drag did nothing.

- **CAS's drag, on CASV's layout:** `LIFT` draws the item under the pointer (`lifted()` round every text and component
  paint), `alDropAt()` decides the place from the pointer: the item it is over (its top or bottom half), else the third
  of the picture; within the item's own box it stays in its zone, so a nudge changes nothing. `alDrop()` writes `pos`,
  `align`, `ord` (`alSeat`, shared with Move up / down) and clears `hand`, one undo step, only on release.
- **Sideways:** 16% of the width left = left, right = centred. There is no right alignment.
- **Option** = the old free height (`hand`, per size). **Esc** cancels any canvas drag.
- **Older items:** dragging one gives `auto` to it and to the older ones on screen with it, not to the whole video.
- **Also draggable now:** callouts (`callBox`, locks on the centre) and captions (`capY`). `cvHit` picks the smallest box under the
  pointer; a mograph used to win over the words on it.
- The line is `.vs-g-drop` in `.vs-guide` (chrome, never exported); `.vs-drop` is the upload box. `data-lift` hides the
  safe-area and Reel guides for this drag, unless they are switched on or Option is held.
- **Proof** (8799): 42 frames, both sizes, every kind of item, no drag: the same pixels as the code before. Real mouse
  drag and undo on 1:1; scripted pointer drags for the rest.

## The shared layout leaves no idle space (2026-12-23, Revision 1.160)

By request: "there are idle spaces being made you try to drag components around" (the user's Palm Springs video).

- **Cause 1, a brush in time:** two tags ran 0.05 s past the next headline (a drag on the timeline does that). They
  counted as on screen together, so the next headline and its tags sat 344 px lower for their whole life. `alMeet()`
  (the stack) now lets items overlap up to `AL.over` 0.4 s, at most a third of the shorter one, and share a place;
  `plan.gone` takes the first off just before the second starts, so both are never drawn. `alCo()` stays strict for
  the QR, captions, callouts, mographs and end cards. An older text that comes after counts too; one before does not.
- **Cause 2, one gap for everything:** `alPair()`: tags, body, hook, divider or a caption under words 24 (1:1: 20);
  anything else keeps `alGap()` 45 / 36.
- **Lay it out** on one older item takes the older ones on screen with it (`alJoinOn`), as a drag does.
- **Kept:** an item under something that leaves half way stays where it is; moving up would be a jump mid-clip.
- **Proof:** the video's texts and times on 8796: 725 to 381, no hole; 600 random layouts with brushing times: no
  overlap; a hand-over frame holds only the later item's ink; 288 older frames as before; both exports match.

## The clean-up: strays out, one way back (2026-12-24, Revision 1.177)

By request: "now do the same clean-up on CASV" (as CAS 1.170 and OPS 1.173). Polish inside the layout; no artwork code
changed.

- **Gone:** the generation strip (`#genBar`) and the Set up the take pop-up (`#tkOv`) with their code, the old `#sync` window
  and its heartbeat, the handlers nothing drew any more (`data-ltab`, `data-go2`, `data-scgo`, `data-qsel` …), and 235 CSS
  rules no element could match. `video-studio.js` is about 30 KB lighter, `casv-save.html` 9 KB. The save window still takes
  `#save | #pick | #open | #auth.<port>` with no theme, which is all the `video-studio` branch's copy (10 Dec) asks for;
  only a copy from before 2026-12-01 asked for `#sync`.
- **One way back** (`#bkBtn`, `bkSet` / `bkPath` / `bkPaint`): linked → the campaign's page, through Home's
  `#/tracker?at=<Drive folder>` (CASV knows the folder, not the campaign's id); not linked → `#/projects`.
- **Named tabs:** Home is `pds`, CASV is `casv`. `pdsGo()` in CASV and `CasvGet.go()` in `share-link.js` reuse them, and
  so does Edit in CASV (`anToCasv`). `#new=` is read on `hashchange` too, because the tab may be open already.
  A studio opened in Home's own tab clears the name (`runtime.js`), so CASV never replaces a design with Home. Named
  tabs only find each other in one browser window group: a PDS tab the user opened by hand and CASV opened as its
  own app may still get a second tab.
- **Edit in CASV** still starts without a question; a message now says the video that was open is kept.
- **After a Save** the Drive panel is redrawn: it said "Not linked" until something else repainted it.
- **Narrow desks** (≤ 1360): on Script the bars ran over each other at 1280 and over the panel at 1024. The scenes column
  gives way, Trim and Ripple are icons, the zoom is short; at 1024 the zoom, start, end and frame buttons go
  (Edit has them). On Media the search box had shrunk to 0 px at 1024: the size slider is short and the row wraps. The
  wordmark loses its DESIGN STUDIO tag.
- **The library's grid or list** is a **View** row in the filter menu.
- `casv-save.html` is on `pds.css` and follows CASV's own theme (`.light | .dark` after the port).
- **Proof:** 96 frames and 6 layouts (three projects, both sizes) the same as before the edits; a real 20 s export; Save and
  Link on the Drive stand-in; the way back linked and not linked, and one tab each after repeated clicks; the windows in
  light at 1440 and in dark at 1280, and pages down to 390. Not run: a paid Higgsfield take, the real Google sign-in.
- **Done since (2026-12-24, below):** `casv-local.sh` installs from `main`.

## Other Macs get the current CASV (2026-12-24, Revision 1.179)

`casv-local.sh` and the line the site copies (`CASV_LINE` in `share-link.js`) point at `main`. The installer had followed the
`video-studio` branch, last changed 2026-12-10, so other Macs never got the design system.

- **Crossing over:** a Mac already installed updates from the branch's copy of the script, so the branch must stay on GitHub. Its
  last commit, `55dfd1f` (pushed 2026-12-24, by request), is the 10 December version with only this installer changed. It takes
  two openings: the first brings the installer, the second brings the current CASV from `main`. Push nothing else to the branch.
- The local `video-studio` branch and its worktree are 30 commits ahead of `c93a0a4`, all of them already in `main`, and do not
  have `55dfd1f`: a push from there is refused, which is right.
- **Tested** in a throwaway home folder on its own ports and login item, then the crossing itself from the real GitHub, on a
  folder holding the 10 December version (the login item and Chrome replaced by stand-ins). The designer's folders are kept.
  Not tested: another person's Mac.

## CASV on a phone (2026-12-24, Revision 1.179)

By request (the phone pass over all of PDS). Everything is in the last block of `casv-skin.css` ("A PHONE") and
`design-system/skins/casv-phone.js`; nothing in the editor itself moved.

- **One screen, `100dvh`, no page scroll.** A grid: the top row, the picture, its play bar, the tools, the timeline, and the four
  stages as icons (`#pgBar`) at the foot.
- **The two rails are sheets**: `data-casv-sheet="add | edit"` on `<html>`. The picture stays above the sheet. A pull on the
  head puts it away; a small pull does not. Opening a file, a script or the 3D stage closes them.
- **More** (`#casvMore`, a popover) presses CASV's own buttons INSIDE the same tap. In a timeout Save's window counted as a
  pop-up and Chrome blocked it.
- **Touch on the timeline:** a selected layer has `touch-action:pan-y`, or the tracks could not be scrolled from it. Layers are
  30px high by design; a tap within 14px of one on its own track selects it. A `::before` reach does nothing there:
  the item is `overflow:hidden`.
- **Only the phone changes the Add / Edit switch.** Its icons are drawn at every width and shown at 760 and under; the words
  ("Add", "Edit") stay in the button. The first version wrote longer words into it and tablets changed: found by comparing
  every element at 820 before and after.
- **The 3D stage** is a frame, so its phone rules are the `PHONE` string in `previz.js`: picture on top, one panel (Build or
  Frame), the clock row sideways at the foot. The vendor reserves 46px above the camera's frame, so its buttons stay on ONE row.
- **Proof:** real touch events at 375 (swipe, tap, drag, undo, scroll, sheet pull, add); an iOS keyboard simulated over every
  field; 320, 375 and 430 photographed; 34 frames and layouts the same as before; at 820 and 1280 no element moved. Not
  tried on a real iPhone.
