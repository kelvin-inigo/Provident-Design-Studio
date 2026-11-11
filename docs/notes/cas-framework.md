# CAS under the Ad Creative Engine — branch `cas-framework`

Started 2026-11-09. Source: *Provident AI Ad Creative Engine — Build Spec* (Loai, 8 Nov 2026):
developer pack → project facts → angles × hooks → static and video variants → review → Meta.

## Isolation rule

This work lives on the `cas-framework` branch only, until the user has tested and iterated and
says to merge. The user's words: no half-baked features in the main CAS.

- **Do not edit `Provident Campaign Studio.dc.html` for framework screens.** New surfaces go in
  their own file(s) that share `studio-base.js`, the way OPS Home lives in `post-flow.js`. Live
  CAS changes only where the framework needs a hook into it (for example, opening a variant).
- A change this branch makes to a shared file (`studio-base.js`, `runtime.js`,
  `share-link.js`) must leave `main`'s behaviour identical; prove it with the usual op-signature
  census against a `_PRE` copy.
- Never push or open a PR from this branch unless asked.

## What CAS does and does not do here

- **CAS does:** the project facts table, batch board, record-bound copy, the storyboard
  (scenes, overlay frames, timings), hook-frame checks, compliance blockers, statics, and the
  overlay/end-card layers a video is composited from.
- **The engine does (server side, not this repo):** extraction, the Creative Director LLM
  chain, video and voice generation, Remotion assembly, Meta upload, metrics. No API keys in
  this public repo; CAS never generates video in the browser.

## Screens (mockups)

Private canvas: https://claude.ai/artifact/SqqsarGPT6ka67p69S9FuG

1. **Pack** — drop the pack; facts with source and confidence; `[NEED: …]` gaps become
   questions that block briefs; commission locked as internal only; formats this pack can make.
2. **Batch** — variants grouped by angle (persona, framework); card = thumbnail, hook, hook
   type, critic score, format, status; asset library tagged real / illustrative.
3. **Editor, storyboard mode** — framework beats on a timeline (on screen, clip, voice,
   music); hook frame checks (text cover under 20% in the first 3s, under 8 words, project name
   not in the first words); live fact chips in copy; 9:16 / 4:5 / 1:1 and 6 / 15 / 30s cuts.
4. **Review** — queue, Reels preview, weighted critic score, claims traced to sources,
   compliance checks, approve / edit copy / regenerate with a note, approval tiers.

## The lab — now AEL, `Provident AI Engine Lab.dc.html` (working build of the four screens)

Open on the branch server: `http://localhost:8791/Provident%20Ad%20Engine%20Lab.dc.html`
(started from the worktree: `python3 tools/share-dev/serve.py 8791`). No sign-in; it loads
`support.js` only and keeps everything under `localStorage['provident-adlab-v1']` (screen and
selection in `sessionStorage`). It reads and writes no studio file or key, so it cannot reach the
live CAS. **Reset** goes back to the Hartland II Waves sample; **Export** downloads the batch JSON.

**CAS chrome (second pass, same day, by request "keep the UI similar to CAS").** Top bar with the
CAS wordmark SVG, rails left and right with `grp` sections, grey stage with a white status bar,
pill buttons 14/600, navy primary 13.5/600, grey segmented controls, filled inputs — values
measured off the running CAS, not read from its sheet. It does not link CAS's stylesheet.

**Pack intake, simulated (by request).** Drop or choose files, or paste text. PDFs are read with
pdf.js 3.11.174 from unpkg (text layer only; a scanned PDF reports "no text layer"); images are
shrunk to a 360px JPEG thumb and become assets (Real or Illustrative toggle); .txt/.md/.csv read
as text. **Generate batch** runs five visible stages and then:
- `extractFacts()` — regex rules over all sources, first source to answer wins (USPs merge across
  sources): developer and area from lists, price (1.3M / 1,300,000), price per sq ft, payment
  plan (two numbers adding to 100), booking %, handover, unit types ("1, 2 and 3 bedroom"), DLD
  waiver, no service charge, post-handover, deadline ("next 3 days"), commission (internal),
  RERA permit. Whitespace is collapsed first: pdf.js text carries double spaces.
- `generateVariants()` — an offer angle when there is a waiver/deadline, then one angle per
  selected buyer, each with a framework and four hooks from the spec's hook types; the three
  whose facts all exist are kept. Scenes, clips (the uploaded images, rotated), voiceover,
  primary text and headline are built only from facts that exist, so `[NEED: …]` appears only
  where a hook truly lacks one.
- Image thumbs are stored as data URLs but rendered through `blob:` URLs, because the DC style
  parser splits style strings on `;`.

Tested with a one-page brochure PDF, one image and a pasted WhatsApp offer: 12 of 13 facts read
correctly (RERA correctly missing), 4 angles, 16 hooks, 12 variants, 11 using the image.

What works, and was walked through in the browser (2026-11-09):

- **Pack** — facts editable; a required fact left empty (RERA) is an error; a fact read under
  80% confidence needs Confirm; commission is internal only. Campaign goal, buyers, placements,
  languages (Arabic on adds an Arabic primary-text field and a check).
- **Batch** — grouped by angle; critic score; filters by format and status; *Send N to review*
  sends only drafts with no red checks.
- **Editor** — hook, primary text, headline, CTA; `{fact_key}` tokens resolve to the fact and
  follow it; scenes (beat, on-screen text, clip, voiceover, length) on a timeline sized by
  duration; Play steps through the scenes; 9:16 / 4:5 / 1:1 frames with the Reels safe margins;
  6 / 15 / 30s cut target.
- **Checks (live, per variant)** — red: missing or unconfirmed facts, `[NEED: …]` placeholders,
  banned phrases, any number in the copy that matches no fact (1.3M and 1,300,000 compare equal),
  an internal fact in the copy. Amber: hook 8+ words, project name in the hook's first words,
  first-frame text over ~20% (estimated from hook length), hook past the 125-character fold,
  Arabic missing, scenes not adding up to the cut. Red caps the compliance part of the score at 4.
- **Review** — queue of everything not in draft; phone preview with playback; weighted score
  (40 / 20 / 25 / 15); every number traced to its fact and source; approver tiers (first batch:
  Loai or the marketing lead); Approve stamps name and time; Regenerate needs a note; any edit
  sends an approved variant back to draft.

**Import format** (what Claude produces from a pack): `{ "project": { "name", "facts": [{ "k",
"label", "v", "src", "conf", "required"?, "internal"? }], "files"?, "assets"? }, "briefs": [ the
spec's ad brief: "variant_id", "persona", "framework", "angle", "hook_type", "hook_text",
"format", "script": [{ "t": "0-3s", "beat", "vo", "visual", "overlay" }], "primary_text",
"headline", "cta", "scores": { "stop", "spec", "intent", "comp" } ] }`. A bare array of briefs
also works. Importing replaces the batch.

Not built: reading a pack (the engine's extraction), rendering video or statics, Meta upload,
results. The thumbnails and frames are placeholders, not CAS renders.

## Phases (agreed 2026-11-09: statics first, video second)

**Phase 1 — Static ads from the framework (now).** The lab plans and checks; CAS renders. No
second renderer: a static variant is drawn by CAS's own `buildOps` / `renderOpsToCanvas`.
1. **Lab → CAS hand-off.** "Open in CAS" turns a static variant into a CAS project (the session
   file format studio-mcp already writes): template, components filled from the facts and copy
   (eyebrow, hook, price, plan chips, CTA, QR), the variant's image as the background, its size.
   Opened in CAS on this branch only.
2. **Real renders back in the lab.** CAS's export of that variant returns to the lab, so Batch
   and Review show the actual ad instead of the placeholder frame.
3. **Sizes.** CAS has 1:1, 3:4, 9:16 and 16:9; the spec's Feed size is 4:5 (1080×1350). Decide:
   add 4:5 to CAS, or treat 3:4 as the Feed size.
4. **Copy travels with the ad.** Primary text, headline and CTA go into CAS's Copy view; the
   currency and language matrix (AED / USD / EUR, EN / AR) follows the existing
   meta-ad-design-copy flow.
5. **Checks hold in both places.** The lab's fact, banned-phrase, permit and hook checks also
   block export in CAS for a framework variant.
6. **Approve and export.** Approved statics export as a named set, the way CAS ad sets do today.
7. **Prove it on one real developer pack**, end to end.

**Built (2026-11-09): ticket → lab → previews → CAS.**
- **Ticket page** (`share-link.js` `AV.ticketHtml`): **Generate with Ad Engine** beside Use an
  existing design and Pick up. `toEngine()` downloads the ticket's Brief files with `dsFetch`
  (the token lives on the home page, not the lab) and puts `{dd, name, product, brief, deadline,
  cells, files:[{name,type,blob}]}` in IndexedDB `provident-adlab` › `files` › `ticket`, then opens
  the lab on `#ticket=<dd>`. The tab is opened inside the click and pointed at the lab after.
- **Lab `ticketIn()`**: the files go through the normal intake, the brief into the paste box (and
  `d.ticket.brief`, so a reload keeps it), audiences become buyers (Family → End-user family,
  Investor/Hybrid → GCC investor, International → European relocator). The ticket's name is the
  first source: "Developer · Project" gives the developer and area by the lists and the project.
- **Flyer text**: Tesseract.js 5.1.1 from jsdelivr reads every image; over 80 letters of text
  marks it **Text only, not a photo** (cycle: Real render › Illustrative › Text only), so a flyer
  feeds facts and never becomes a background.
- **Previews**: a hidden CAS frame (`?ws=labpreview`) gives CAS's own engine; each variant is
  `normState(casStateFor(…))` → `loadAssets(st, {adstudio-bg-0})` → `buildOps` → `renderOpsToCanvas`
  at 0.34, stored as `v.pv {k,u}` and redrawn when `previewKey` (modules + photo + size) changes.
  Statics show the CAS render in Batch, the editor frame and Review; videos show it as their first
  frame on the cards. Nothing is saved into CAS by a preview.
- **Open in CAS from a ticket** also writes `provident-rspick {dd}`, so CAS's `rsPickCheck` adds
  the lab's project (not a blank one) to the ticket as its next audience.
- Reading fixes found on the real brief: an area named as a distance ("15 minutes to Dubai
  Marina") is skipped; "1–3 bedrooms" with an en dash is a range.
- **Walked through on the stand-in, real clicks:** Status › Emaar Beachfront · Sea Haven ›
  Generate with Ad Engine › brief and audiences arrived › flyer PNG read (127 letters, Text only) ›
  Generate: 11 facts all right, 9 variants › 9 CAS previews › V02 Open in CAS › CAS joined the
  ticket as Local · Family · English ("Picked up the ticket", "Added Local · Family · ENG") with the
  lab's design. **Not exercised:** real Google Drive, a ticket with PDF files on Drive, Safari.

## AEL — the AI Engine Lab (named 2026-11-09, by request)

The lab is **AEL** now: `Provident AI Engine Lab.dc.html` (was "Ad Engine Lab"). **UH** is the
unified home. AEL is the draft maker between the ticket (UH) and CAS: it reads the brief, PDFs and
images, writes hooks and copy for every audience on the angle the designer sets, places the images,
and hands each audience to CAS to refine. The goal: nobody writes copy and then pastes it into CAS.

- **Where it opens**: `AEL#ticket=<dd>` (the ad set's designer link) from **Open in AEL** on the open
  ticket, **Open in AEL** on the ad set's page (designers only), the **AEL** button in CAS's Ad set
  tab, and the **AEL** tab in UH's top bar (opens the last one on this computer). It loads
  `studio-base.js` + `share-link.js` for `providentDsKit`, like UH does.
- **Saved on the ticket, in Drive** (the user's choice): `<campaign folder>/AEL/AEL draft.json`
  (everything but previews; `ticket` is re-read from the ad set) and `AEL/img_NN.jpg` (each picture's
  2400px copy, `asset.drive`). Every change saves 2.5 s later (`draftSave`; previews use `updLocal` and
  do not save). Opening a ticket opens its newest draft; with none it starts from the ticket: `rsget`
  for the brief, plan and Brief files (downloaded with `dsFetch`). Status chip in the top bar.
- **Positioning** (Pack's right rail): one card per audience — a ticket's planned cells
  (market · audience), else the buyers chosen — with Buyer, **Angle** (`ANGLES`: Payment plan, Entry
  price, Lifestyle and location, Handover timing, Space and layout, Investment case, The offer),
  Framework (Auto or one), number of hooks (1–5) and a note (kept; the rules cannot read it). **Lead
  every audience with the offer** puts the offer's hook first everywhere. `generateVariants(facts,
  positions, assets, {leadOffer})` writes each audience's hooks on its angle, statics first
  (`FORMATS`); the first is the audience's **lead** (the editor's "Make it the lead for …").
- **The copy goes to CAS as the ad set's reply** (`casReply` → `rsset {reply}`), the user's choice of
  "one copy set per audience": a ```cas-copy block, `"from": "AEL"`, one audience per cell named
  `Market · Audience`, its lead hook as `headline` and the other hooks (no `[NEED]`, no banned phrase)
  as `alts`, plus label, support, price, payment rows, proof and the CTA. CAS shows them as Heading
  Main / Alternate 1, 2 and **Fill with the … copy**; "each other audience fills from this reply".
  - `share-link.js` adtRender: a reply AEL wrote follows AEL's later edits; one the designer pasted
    is never replaced.
  - **CAS `brAudIdx` (branch change in the CAS file)**: a block named for the project's market too
    ("International · Investor") is preferred, so two markets of one audience get their own copy.
    Copy matching only; nothing that paints changed.
- **Open in CAS** is per audience (Batch's audience header, the editor, Review): it saves first; an
  audience that already has a CAS project opens it (`#share=<sid>`); one that has none gets a new
  project from that variant's design, which joins the ticket as that very cell
  (`provident-rspick {dd, cell:{market, aud, lang:'ENG'}}` → `rsPickCheck`).
- **Reading fixes found on the Rockefeller Tower brief**: "from AED 4,000 per sq ft" is a price per
  sq ft, not the starting price; Sheikh Zayed Road, DIFC and other addresses added to the areas.
- **Walked through on the stand-in, real clicks:** Status › Rockefeller Tower › Open in AEL (the pane
  opens popups in the same tab) › brief and both Investor cells arrived › angles set › Generate ›
  saved to the ticket (AEL folder, draft, reply) › reopened from Drive with 6 variants › lead changed,
  saved by itself, reply re-sent with both audiences › Open in CAS on International · Investor › CAS
  joined it as that cell, headline = the lead hook, Copy panel lists both blocks and picks
  International, Heading Main + Alternates 1–2, AEL link in the Ad set tab.
  **Not exercised:** real Google Drive, Safari, the AEL link from the ad set page, reopening an
  audience that already has a project. The first save made a second `AEL draft.json` (a race); saving
  now looks before it creates and loading takes the newest.
- **Known gaps:** the angle library is written for homes, so an office brief gets lines like "Still
  renting in …"; notes are not read; currency per market (AED/USD/EUR) is not handled.

**Phase 2 — Video.** Motion templates in the lab (hook frame, staging figure, plan line, offer
card, image push-in, end card), driven by the storyboard and filled from the facts, drawn frame by
frame to a canvas and encoded to MP4 in Chrome (WebCodecs plus a vendored MIT muxer), with a
generated or licensed soundtrack. 9:16, 4:5 and 1:1 from one storyboard. The Claude Motion trial
film (`https://claude.ai/artifact/Er7nQuCS5vPZX9Dy8cKuix`) is the reference for the first four
templates.

**Phase 3 — Generated media and automation (needs accounts, keys and a server).** Image-to-video
on real renders (Higgsfield or similar) replacing the push-in template scene by scene, voiceover,
Claude reading packs and writing briefs instead of the rules, Meta upload, results and the
learning loop. Not local-only, so it needs its own decision before it starts.

## Open decisions

- Whose brand leads: the spec asks for developer typography and grade; the binding brand rules
  say Provident only.
- Does free composition survive beside framework batches, or does CAS move to locked formats?
- Does editing a video's on-screen words re-run only assembly (cheap) or generation (a regen)?
- One review surface: CAS ad sets / Status, or the engine's app — not both.

## AEL's copywriter is GPT-6 Sol (2026-11-09, by request)

Generate's Copywriter step now asks a real model. The hook library (`generateVariants`) still lays
out each audience's slots (angle, framework, format, scenes, scores); `aiCopy` then sends the
facts (not internal ones), the brief text (24k chars max), the positions and the slots to
`api/share.py` op **`aelcopy`**, which calls **GPT-6 Sol through TokenRouter**
(`https://api.tokenrouter.com/v1/chat/completions`, JSON mode, `max_completion_tokens` — the model
refuses `max_tokens`). Each answer replaces that slot's hook, primary text, headline (and hook type).

- **Key**: `TOKENROUTER_API_KEY`, server only (main checkout's `.env`; Vercel once this branch
  ships). `AEL_MODEL` switches model. The key also has Claude Sonnet 5.5 and Haiku 5.5.
- **Who may**: the Drive sign-in token (`providentDrive.valid()`), checked by `acc_who` + active user,
  as `accteam` does. AEL does not load access.js.
- **Safety**: facts stay `{tokens}`; the server drops a line with a digit of its own, an unknown or
  missing token, or a banned phrase, and that variant keeps the library's words. A refusal or error
  keeps the whole batch on the library and the step says why (warn).
- **Verified** on the dev server (8798) with the Drive stand-in: a pasted Sea Haven brief → 9 of 9
  variants written by GPT-6 Sol in one call (~15–25 s); unsigned → 401. **Regenerate with a note
  still uses nothing AI** — the next step if wanted. Vercel's function time limit is untested.

## AEL runs the spec's whole brain: reader, strategist, writer, critic (2026-11-10)

The build spec's Phase 1 is "brain first": paste a pack, get scored briefs. Before this, only the
writer was a model; the reader was regex, the strategist a fixed residential angle library and the
scores were invented from the hook type. Now Generate is four model calls, each with a fallback to
what the page did before, and the step list names the model and says when a step fell back.

| step | op in `api/share.py` | model | what it returns |
|---|---|---|---|
| Reader | `aelread` | GPT-6 Sol | facts with the quoted line, source, confidence, `grounded`; `kind` (what is being sold) |
| Strategist | `aelplan` | GPT-6 Sol | per position on Auto: title, why, ask, framework, base angle, intent |
| Writer | `aelcopy` | GPT-6 Sol | as before; a slot with `fix` is a rewrite |
| Critic | `aelcritic` | Claude Sonnet 5.5 (`AEL_CRITIC`) | stop / spec / intent / comp 1-10, why, fix |

- **Grounding** is checked on the server, not trusted: the quote must be in a source and every
  number of the value must be in the quote. `mergeFacts` (page) then joins the model's reading with
  the rules reader: agree -> 95%; grounded text field -> the model's value at up to 90%; ungrounded
  -> 60% and Confirm; two different numbers -> 60%, Confirm, and the line shows what the rules read.
  Wording differences ("1BR, 2BR" against "1 and 2 bedroom apartments") are not a disagreement.
- **Critic** weights are the spec's (stop 40, spec 20, intent 25, comp 15, `weigh`). Under 7 gets
  one rewrite on the critic's note and is scored again; still under 7 stays in the batch flagged
  `weak` (not dropped, so the designer sees it). The lead per audience is the best weighted score.
- **No `temperature`**: TokenRouter's Claude Sonnet 5.5 refuses the parameter (HTTP 400), so the
  spec's "temp 0.2" is not sent; `response_format` is sent to `openai/` models only.
- **Angle select** has "Auto - the strategist picks" (the default); a designer's own angle is kept.
- **Review's Rewrite** (`regenOne`) sends one variant with the reviewer's note to writer + critic.
- **Server**: `sh tools/share-dev/ael-serve.sh [port]` (default 8792) reads only
  `TOKENROUTER_API_KEY` from the main checkout's `.env`, so the store stays in memory and Drive
  stays the stand-in. serve.py loads share.py once: restart after editing it.
- **Verified 2026-11-10 on 8792**, signed in as the test admin, two pasted briefs (Sea Haven
  apartments; Rockefeller Tower offices): all four ops 200, facts carry quotes, the office brief
  was planned and written as offices, a missing RERA permit blocks all nine, scores and the
  critic's reason show in Batch and Editor. A full run with the rewrite pass is six calls and took
  about two minutes; without rewrites about one.
- **Not verified / known gaps**: Review's Rewrite button (the queue was empty because the test
  batch was blocked); a ticket-driven run with real cells; files (PDF, image) through the model
  reader - it reads text only, no vision; Vercel's function time limit; the unsigned fallback
  after this change. With no ticket the audiences are the three default personas, so a brief that
  names its own buyers is not followed, and "End-user family" gets planned for an office. The
  critic was harsh on both runs (every first draft under 7, most still under after one rewrite).

### Audiences from the brief when there is no ticket (2026-11-10, by request)

`aelread` also returns `audiences` (label, nearest persona, quote): the buyers the pack itself
names, at most four, each dropped unless its quote is in a source. `runPipeline` swaps them in as
the positions (`src: 'brief'`) only when there is no ticket and every current position is
untouched (a stock persona on Auto with no note, or an earlier brief position). A ticket's cells
win, and one hand-set position keeps the designer's whole list. A pack that names no buyer keeps
the stock personas. The step line starts "Audiences from the brief".
Verified on 8792: "Target: UK and Indian investors, and end users already living in the Marina"
gave UK investors, Indian investors and Marina end users, three variants each. Not tested: a
ticket run (should be unchanged), and a hand-set position surviving a re-run.
The prompt has "20%" in it, so the persona list goes in with `.replace`, not `%`.

## Raw pack to a decent draft (2026-11-10, after "i dont see any improvement")

The user's bar: raw text, PDFs and images in, a decent draft ad with solid copy out. Judged by the
drafts, not by a list of fixes. What changed, all in `Provident AI Engine Lab.dc.html` and the
four prompts in `api/share.py` (`AEL_READ`, `AEL_PLAN`, `AEL_RULES`, `AEL_SCORE`):

- **Facts**: PDFs are read page by page (pdf.js, `intent:'print'`), every fact carries its quote
  and is dropped when the quote is not in a source. `AEL_READ` also returns `buyers` (who the
  product suits, with a reason) for packs that name no audience.
- **Audiences**: from the brief when it names them; topped up to three from `read.buyers` when
  it names fewer (label words must not overlap).
- **Pictures**: pulled out of the PDFs, hashed (`picHash`, hamming <= 10 = same picture), sorted
  and described by the vision model (kind, quality, text-on-image), then de-duplicated a second
  time on the sorter's own words (same kind + 60% shared stems). 16 kept at most.
- **Which picture on which ad**: `LEAD_PIC` by the variant's place in its audience (place and
  terms on the building, the buyer's situation on a room, daily life on an amenity); quality
  counts 1.5x; a picture is not repeated inside one audience. Then **the picture follows the
  line**: once the hook is written, a static whose picture shares no word stem with its hook is
  moved to the picture that does (project and developer words do not count).
- **The draft**: `FORMATS` starts 4:5, 9:16, 1:1 so Phase 1 gives three statics per audience;
  `casStateFor` builds wordmark, eyebrow, hook, figure row (`/^([\d][\d,.]*\+?)[\s-]+(.{2,22})$/`,
  so "87-floor tower" counts), chips, a button that says the variant's own ask when it is 30
  characters or fewer, `scrimH: 70`. A square gets the figures or the chips, not both. Every
  preview is drawn by CAS itself in a hidden iframe (`v.pv.u`).

Run on 8792 with `_aeltest/` (untracked): the office pack (factsheet + renders) gave 8 facts,
16 of 28 pictures, 3 audiences, 9 drafts; the Palace brochure (no price, plan or handover) gave
5 facts, 16 of 21 pictures, buyers from the pack, 9 drafts, and the critic scored all nine under
7 for thin commercial facts. Nine variants take about five minutes.

Still open: the QR is an empty square until a code is supplied; every variant is blocked without
a RERA permit (by spec); one picture can lead two different audiences; a hook about something no
picture shows (a hospital) keeps its dealt picture; persona chips on pack-derived audiences;
Review's Rewrite and a ticket-driven run are untested; Vercel's 4.5 MB body limit; 4:5 vs CAS 3:4.

## AEL copy: hooks first, two writers, two judges (2026-11-10)

Asked to push copy quality. The line on the picture is now found before anything else is written.

- **`aelhooks`** (`ael_hooks`, prompt `AEL_POOL`): one call per writer returns `n` hooks per audience,
  each with the one `proof` it rests on (a detail copied exactly, or a fact token), a `way` in
  (`AEL_WAYS`: number, contrast, day, stop, next door, record, question, ownership, tenant) and the
  picture id that should sit behind it. The server drops a hook whose proof is not in the pack.
- **Two writers**: writer 1 is GPT-6 Sol (`AEL_WRITER`), writer 2 Claude Sonnet 5.5 (`AEL_WRITER2`,
  `d.writer == 2`). Added without being asked for, because Sol alone wrote the flatter lines; to go
  back to Sol only, have `aiHooks` ask writer 1 alone.
- **Two judges**: every hook is scored by both families (`aelcritic` with `judge` 1 / 2) and the two
  are averaged; the why and fix shown come from the family that did not write the line.
- **Round two** (`AEL_BEAT`): the best four of each audience go back to both writers with the
  critics' notes, six more each. Measured twice: round two's average is lower than round one's and
  its best equals it, but it supplied 2 of the 9 kept lines on Palace, the top one included. It costs
  about a minute. Keep or cut on that evidence.
- **Picking** (`aiHooks`): per audience, best line with comp >= 6 on a proof no earlier variant took;
  no line twice in a batch. **Bodies** (`aiBodies`): the writer of the line writes primary text and
  headline; `AEL_RULES` says a slot with `hook` keeps its line, and a `fix` on such a slot is about
  the body only.
- **Under 7 after the full ad is scored**: stop >= 6.5 gets a body rewrite on the critic's note; lower
  swaps in the next best pooled line of that audience. Either way `aiBest` weighs it against `_was`
  (which now carries pool, proof, by) and the better ad stays.
- `AEL_RULES` body rules added: sentence one carries the hook one step further on the buyer's side;
  nothing is added to the place (not "beside", not "door to door", a space is not a class); no
  amenity list for an investor; "minutes", never "mins".

Results, weighted score per variant (`weigh`): Palace (thin pack, no price or plan) went from
5.2-6.3 to 6.2-8.3 with 5 of 9 at 7 or over. Offices: 5.8-8.6, 3 of 9 at 7 or over. A run takes about
six minutes (was five).

Known and not fixed: hook-only scores are noisy (a line at 7.1 alone scored 6.2 as a full ad); the
strategist can still give an audience an ask the pack does not support ("full-floor plans"), which
the critic then marks down on every variant of that audience; step 4's status names one critic.

## AEL: the ask and the angle name only what the pack states (2026-11-11)

`ael_plan` now checks each angle's title, why and ask against the pack (brief, facts, details) for
unit kinds in `AEL_UNITS` (full floor, penthouse, villa, shop, fitted, furnished ...). Anything named
but not stated sends the strategist back once with `avoid`; what still fails is cut: the title drops
the angle (page rules take over), the why is blanked, the ask falls back to "Ask for the floor plans"
or "Ask for the price list". `AEL_PLAN` no longer seeds "a full floor" in its own examples.

Offices rerun: asks came back plain ("location map", "floor plans"), compliance 7.5-9 on all nine
(the weakest audience was 4.5-6), 5 of 9 at 7 or over (was 3), range 6.3-8.3.

Correction to the note above: this pack does state full floors ("suites to full-floor layouts"). The
critic marked "full-floor plans" down because it is given facts and details only, not the brief, and
no detail carried it. So the guard keeps a stated unit; the critic's blind spot is still open.

## AEL: the critic reads the pack (2026-11-11)

`aelcritic` takes `brief` (the page keeps the run's pack text in `this._brief` and sends it from both
critic calls); `AEL_SCORE` tells the critic to look there before calling a claim unsupported, and not
to reward a line for echoing it. After a reload `_brief` is empty and the critic scores as before.

Offices rerun: no variant was marked down for a claim the pack states (the strategist chose "Full
floor headquarters near DIFC" and it stood). The low compliance marks left are real overclaims in the
body ("rent buys you nothing", "your cash stays in the business"). The total did not improve: 2 of 9
at 7 or over, range 5.8-8.3, against 5 of 9 the run before. Three offices runs gave 3, 5 and 2 of 9,
with different audiences each time, so one run is not a measurement; the spread between runs is
larger than any single prompt change so far. What holds the low ones down is stop power (padel and
level-87 lines picked for owners), not compliance.

## AEL: places go to the best whole ads, not the best lines (2026-11-11)

A line's score alone was a poor guess at the ad (padel and level-87 lines scored well alone, then
fell). `poolSpares` now builds two spare variants per audience on its next best pooled lines (a new
proof first, comp >= 6); they are written and scored with the rest (15 whole ads for 9 places), and
`poolKeep` gives each audience's places to its best whole ads: a spare that outscores a placed
variant takes its copy, line, proof and (if the writer named one) picture. Spares never reach the
batch; one whose body did not come back cannot take a place. Run time unchanged (about six minutes:
the extra bodies ride in the same two writer calls).

Offices run: 4 of 6 spares took a place; 6 of 9 at 7 or over, range 6.4-8.1 (earlier runs: 3, 5, 2
of 9). One run, so not yet proof the spread between runs has narrowed.

Seen and not fixed: a promoted spare can bring a picture another variant of its audience already has,
and a promoted line with no named picture can keep the loser's (a board-meeting line drawn on the
padel court).

## AEL: an art director deals the pictures (2026-11-11)

`aelpics` (`ael_pics`, prompt `AEL_PICS`, on the critic's model): after the places are settled, one
call sees every kept static (hook + primary) and every usable picture (id, kind, desc, q; floor plans,
maps, logos and text pages left out) and returns one picture per ad. The server drops an unknown id
and a second use of a picture inside one audience. The page marks those `picBy = 'art'`; an ad the
call left out falls to the old word-stem match, and failing that to the best unused exterior, aerial
or view. It runs inside the "picture follows the line" block of `runPipeline`, so the writer-named
picture from the pool is now only a starting point.

Offices run, drafts looked at: all nine dealt by the art director, none repeated in an audience, each
fits its line (DXB line on the skyline, padel on the court, Rockefeller arrival on the lobby, payment
plan on the entrance). Copy that run: 4 of 9 at 7 or over, 5.3-7.7 (five runs now: 3, 5, 2, 6, 4), and
it took seven minutes, the pool step being slow that time.
