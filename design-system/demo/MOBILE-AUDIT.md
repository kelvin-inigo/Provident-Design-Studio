# Phone audit — new design system on the dummies (2026-12-11)

Read-only audit of `_PDS-dummy Home.html`, `_PDS-dummy Campaign Studio.dc.html` (CAS),
`_PDS-dummy Organic Studio.dc.html` (OPS) and `_PDS-dummy Video Studio.html` (CASV) at
375×812 and 390×844, dark and light, in the Browser pane with touch emulation
(`pointer:coarse` true, so the `--pds-*` touch values were live: `--pds-h` 44px).
Each state was measured with `design-system/demo/census.js` plus a phone probe (scrollWidth,
taps under 44, text under 12px, fixed/sticky bars, nested scrollers).

**How the pages were reached** (for whoever repeats this):
- Home: `tools/share-dev/serve.py 8797` with `provident-drive-base` = origin and a dev token
  in `provident-drive-tok`, which signs in the mock admin (Kelvin). Real data was empty, so
  list and card states with rows were **not seen**.
- CAS/OPS: the studios jump to Home after about 700 ms on their start screen
  (`StudioBase.goHome`), so `goHome` was stubbed in the tab, then a blank project or a template
  was opened (`?ws=paudit3`, `?ws=oaudit1`).
- CASV on :8796 with the project already loaded there. The theme was set on the element only,
  never in localStorage, because that origin's storage is shared with the other session's tab.
  Nothing was saved, generated or sent.

**Screenshots** (the worst six) are in the shared notes folder, `mobile-audit/`:
`1-home-projects-overflow.jpg`, `2-ops-guided-foot.jpg`, `3-casv-add-bar-rides-up.jpg`,
`4-cas-preview-contrast.jpg`, `5-cas-more-sheet.jpg`, `6-casv-assistant.jpg`.

**Clean everywhere:** no off-scale corners and no contrast failures on the rebuilt Home pages
(My work, All work, New); the Home tab bar and navbar respect `--pds-safe-*`; the More sheet
detents; no sideways scroll except where listed below.

---

## Ranked findings (most visible first)

### 1. Home › Projects — page scrolls sideways; tab bar pushed off screen · both themes, 375 and 390
- **What:** the filter segment "Everything / Campaign ads / Organic posts" doesn't fit. The page
  becomes 449px wide, so a phone zooms the whole page out. The fixed tab bar is re-centred on
  449px (w418, top 898) and leaves the screen.
- **Measured:** `documentElement.scrollWidth` 449 (viewport 375 and 390). The buttons are
  124 + 152 + 150px inside a 343px `.pds-segment` with `flex-wrap:nowrap`, `overflow:visible`.
- **Selector:** `.pds-page.hm-page > .pds-segment` (the system's `.pds-segment`, pds.css:424).
- **Fix:** give `.pds-segment` a phone rule: `max-width:100%; overflow-x:auto;
  scrollbar-width:none` with the children `flex:none`, OR (the iOS way) `display:flex` with
  children `flex:1 1 0; min-width:0`, and drop the counts (`> * > small`) under 761px. Add
  `overflow-x:clip` on `.pds-page` as a guard so one wide child can never zoom out the page.
  Screenshot 1.

### 2. OPS › guided run — three bottom layers; flow strip lost its ground and gutter · both themes
- **What:** at the foot sit the run's Back/Next bar (`.gd-nav`, 80px), the flow strip
  (`.p-flow`, 56px: "Not on Drive · Save to Drive"), and under the strip the panel tab bar
  (`.p-panelbar`: Template/Slide/Look), which is still painted. The real OPS covers the panel bar
  on purpose (`--ps-pbh:0` in guided). In the dummy, though, the strip is **transparent**, so the
  panel bar's capsule shows through behind it. Its padding is also gone, so "Save to Drive" runs
  into the right screen edge. That is about 136px of chrome at the foot.
- **Measured:** `.p-flow` background `rgba(0,0,0,0)`, padding `0px`, top 756, bottom 812,
  z 71. `.p-panelbar` top 757, bottom 812, z 70, visible. `.p-flow-go` right = 375 (0 gutter).
  The `.php-dockbtn` "Look" (z under) sits at 761–808.
- **Selector:** `.p-top > .p-flow` (ops-skin / cas-skin's shared `.p-flow` repaint, cas-skin.css:19
  sets its ground transparent), `.p-panelbar`.
- **Fix:** in the skin, under `:has(.gd[data-mode="guide"])`, give `.p-flow`
  `background:var(--pds-glass-bg); backdrop-filter:var(--pds-glass-filter)` and padding
  `0 calc(var(--pds-gutter) + var(--pds-safe-r)) var(--pds-safe-b) calc(var(--pds-gutter) + var(--pds-safe-l))`.
  Hide the buried bar (`.p-panelbar, .php-dockbtn {visibility:hidden}`) so it can't take taps.
  Better still, fold Back/Next into the strip: one foot bar, `--pds-tab-h` tall. Screenshot 2.

### 3. CASV › Edit page — the "bottom" Add/Edit bar rides up the page; segment inside a segment · both themes
- **What:** `.vs-mseg` is `position:sticky; bottom:0` in the page's flow, so it stays at the foot
  only until you scroll past it. Then it scrolls up and parks under the 137px header (measured
  top 125). It also has **no safe-area inset**. Under it, the Add pane opens with a second
  segmented control (Media/Audio/Text/Mograph), so it reads as tabs within tabs. The library
  thumbnail is cropped to a square, which breaks "photos shown whole".
- **Measured:** `.vs-mseg` sticky t753→t125 after `scrollTo(0,800)`; `padding-bottom` 10px, no
  `env()` (dummy line 1550, casv-skin has none). Header `.p-top` sticky 137px (3 rows).
  Add/Edit buttons 168×32, Media/Audio/Text/Mograph 34px tall.
- **Selector:** `.vs-mseg`, `.vs-seg`, `.p-top` (CASV), the media tile in `.vs-lib`.
- **Fix:** make the foot `position:fixed; bottom:0; padding-bottom:calc(var(--pds-sp-12) + var(--pds-safe-b))`
  and give the scrolling content `padding-bottom:calc(var(--pds-tab-h) + var(--pds-sp-32) + var(--pds-safe-b))`.
  Better, use the system's floating `.pds-tabbar` (Add · Edit as tabs, `--pds-tab-h` 64), so it
  matches Home. Turn Media/Audio/Text/Mograph into the sheet's header segment on its own row.
  Show thumbnails with `object-fit:contain` on `--pds-sunken`. Collapse the header to one
  `--pds-nav-h` (56) row with an overflow menu. Screenshot 3.

### 4. CAS › Placement preview (light) — captions near-invisible
- **What:** in light theme the captions under the phone mockups are light text on a light
  ground.
- **Measured:** "Reels" 1.16:1, "Story" 1.16:1, "9:16 · 2160 × 3840" 1.66:1 (need 4.5).
- **Selector:** `.mk-ov` caption spans (`.sc-interp` inside the preview's size labels).
- **Fix:** in light, colour them `var(--pds-ink-2)` (label) / `var(--pds-ink-3)` (size). Or keep the
  preview stage dark in both themes, as CASV does (`.mk-ov` = `rgba(6,9,15,.96)`). The header row
  ("Placement preview", Facebook/Instagram, Light/Dark, Close) takes 4 rows and 29px controls:
  put Close in the navbar's trailing slot, with the two segments `--pds-h` (44) on one row.
  Screenshot 4.

### 5. CAS › editor "…" sheet — opaque veil, bold title, off-scale groups · light (dark is the same build)
- **What:** opening the sheet paints an **opaque** grey over the editor, so you lose the sense of
  a sheet over the page. The title "Untitled campaign" is 600 weight (brand: headers 400). The
  row groups use 14px corners and the theme segment is 32px.
- **Measured:** `.php-sht` background `rgb(244,244,244)` (alpha 1) under the `.php-sht-s`
  scrim; H2 600 / 20px; `.php-l` radius 14px ×4; `.php-seg` 9px; Light/Dark buttons 64×32.
- **Selector:** `.php-sht`, `.php-sht h2`, `.php-l`, `.php-seg`.
- **Fix:** `.php-sht{background:transparent}`, scrim `var(--pds-veil)` + `var(--pds-veil-filter)`;
  title `font:var(--pds-t-title)` (400); groups `border-radius:var(--pds-r-md)`; segment to
  `.pds-segment` at `--pds-h`. Screenshot 5.

### 6. CASV › Assistant — a floating desktop card, not a sheet; 1px off screen · both themes
- **What:** the Assistant opens as a fixed card 368px wide, pinned 8px from the left. At 375 it
  overflows by 1px; at 390 it leaves 8 / 14px gutters. It floats above the Add/Edit bar with all
  four corners rounded. The prompt field is a filled box inside the card (box in a box). The help
  line says "⌘Return starts it", which is meaningless on a phone.
- **Measured:** `#aiw` l8 → r376 at 375 and at 390; `:root:root .vs-aiw{width:368px !important}`
  (casv-skin.css:336) beats the app's own phone rule (`left:8px;right:8px;width:auto`, dummy
  line 123). `#aiMin` 32×32, Claude/Grok 32px.
- **Fix:** scope the 368px to `min-width:761px`. On a phone use the system sheet:
  `left:0; right:0; bottom:0; border-radius:var(--pds-r-lg) var(--pds-r-lg) 0 0;
  max-height:var(--pds-detent-m); padding-bottom:calc(var(--pds-sp-16) + var(--pds-safe-b) + var(--pds-kb))`
  with a grabber (`--pds-grab-w/h`), and the field on `--pds-sunken` with no second card.
  Hide the ⌘ hint under `(pointer:coarse)`. Screenshot 6.

### 7. CASV › Google Drive (cloud button) — desktop popover over the video · both themes
- **What:** `#dsPop` drops from the toolbar as a 351×172 floating panel over the preview; the
  title is 30px.
- **Measured:** `.casv-dspop` fixed t136 l12 w351, radius 20.
- **Fix:** on phones, open it as a bottom sheet (same recipe as #6, `--pds-detent-m`). Title
  `var(--pds-t-title)`.

### 8. OPS and CAS start screens — the desktop splash, not a phone home
- **What:** at phone width both studios show the desktop splash flattened. The nav row
  "Home / Status / Templates 8 / Projects" and "Continue last / Open a post…" run off the right
  edge in a sideways strip, with no navbar or tab bar. In practice the dummies leave for Home within
  a second (see #9), so a phone user mostly sees this as a flash.
- **Measured:** OPS `.p-nav2` buttons 40px tall; "Open a post f…" and "Templates 8" clipped at
  x=375; CAS "Open a projec…" clipped.
- **Fix:** under 761px hide the splash nav (Home owns navigation on a phone), or render it as
  the system `.pds-navbar` + `.pds-tabbar`.

### 9. All dummies — every hand-off leaves the dummy for the real, unskinned app
- **What:** `StudioBase.goHome()` sends to `index.html`, and Home's New / Projects links point at
  `Provident Campaign Studio.dc.html` and `Provident Organic Studio.dc.html`. Opening the CAS
  dummy on a phone lands on the **real** Home (`index.html#/projects`) within about 0.7s. The dummies
  never reference each other (0 occurrences of `_PDS-dummy` in any dummy).
- **Fix (generator, `make-dummies.py`):** rewrite `'index.html'` in `goHome`, and the `CAS` /
  `OPS` constants in Home, to the `_PDS-dummy …` names, so a phone walkthrough stays inside the
  new system.

### 10. CAS › Design sheets — nested scroll, stacked sheets, off-scale corners · both themes
- **Components sheet:** the "On this ad" list is its own 101px scroll box inside the sheet
  (`.ol-list` 101/326). Its "Bottom" rows are clipped. Eye toggles `.ol-eye` are 26×26.
- **Variants:** a second sheet (`.php-dsheet`, 140px) stacks on the Layout rail, and both switch to
  18px corners (off-scale). The rail's tiles peek between the sheet and the bar.
- **Component sheet:** "Background image" is a filled 24px header box inside the sheet (box in a
  box), and `.p-acc-h` has 8px corners.
- **Layout:** `.lw-gl` 3px corners ×7; `.p-sw` 2px ring.
- **Panel bar:** labels at 11px. The capsule is inset 6px from the screen edges (Home's tab bar
  uses the 16px gutter), and "Variants/Look" is a separate fixed button (`.php-dockbtn`) whose
  label sits 1px lower than the others.
- **Fix:** let the sheet be the only scroller (`.ol-list{max-height:none;overflow:visible}`). One
  sheet at a time (Variants replaces Layout's rail, not stacks). Corners `var(--pds-r-lg)` for
  sheets and `var(--pds-r-sm)` for groups. Accordion head as a plain row (`font:var(--pds-t-heading)`,
  no fill). Panel bar labels `--pds-fs-12`, the capsule inset `var(--pds-gutter)`, and the fourth
  tab as a child of `.p-panelbar` so they share a baseline.

### 11. CAS/OPS editor canvas — chosen artboard ring is ~2px, and the art is off-centre
- **What:** the selected canvas frame draws a white (dark) or black (light) outline of 6.5–12
  canvas px, about 2px on screen. The rule for "chosen" is one 1px line. The 1:1 frame sits 10px
  from the left and about 40px from the right.
- **Measured:** `[data-cwpx]` outline `solid 6.5px` (scale 0.288), `9px`, `12px`; frame L16 R327
  on 375.
- **Fix:** outline `calc(1px / scale)` in `var(--pds-line-strong)`. Centre the stage column
  (`margin-inline:auto`, the gutter both sides). Prove the artwork didn't move with the census.

### 12. CAS › Ad set view (the copy view on phone) — two scrollers, textarea scroll box
- `div.cw` (fixed, 760/1002) scrolls over a still-scrollable `main.p-stage` (760/1648). The
  Copy textarea is a third scroller (176/264) with a resize grip and a visible desktop scrollbar.
- **Fix:** while `.cw` is open, `main.p-stage{overflow:hidden}`. Textarea `field-sizing:content`
  (or JS autosize), `resize:none`. Hide `::-webkit-scrollbar` under `(pointer:coarse)`.

### 13. CAS › Share and export sheet — different corner from every other sheet, no scrim
- `.p-share-m` uses `20px` (`--pds-r-md`) top corners where the other sheets use 28
  (`--pds-r-lg`). The page behind isn't dimmed. The campaign-name input is 36px tall.
- **Fix:** `border-radius:var(--pds-r-lg) var(--pds-r-lg) 0 0`, add `var(--pds-veil)`, input
  `height:var(--pds-h)`.

### 14. Text under 12px (rule: never under 12)
| where | element | size |
|---|---|---|
| Home › My work, All work | `.pds-tag` ("Waiting on you", "Due soon", "Overdue", "With others", "In motion") | 11px (`--pds-fs-11`) |
| CAS › editor | `.p-panelbar button` labels | 11px |
| CAS › Ad set | `span.adt-tip` | 10.5px |
| CAS › canvas bar | `.sc-interp` "Copy 50%" | 11.5px |
| OPS › guided | panel labels "Template/Slide/Look", strip step labels "Award/Finish" | 11 / 11.5px |
| OPS › guided | `i.tip` info glyph | 10–11px |
| CASV › timeline | clip names `span.n`, empty-track hints `.vs-trk-e`, `#libN`, the time `s` | 11–11.5px |

**Fix:** raise `.pds-tag` to `--pds-fs-12` and retire `--pds-fs-11` from text roles (keep it
only for `--pds-t-micro` on non-text badges, if anywhere). The studio labels map to
`var(--pds-t-label)` (13px on touch).

### 15. Tap targets under 44px (primary controls)
| where | control | size |
|---|---|---|
| Home › More sheet | accent swatches `.pds-swatch` | 36×36 |
| Home › More sheet, Access, Help, All work | segment buttons (inside a 44 capsule) | 38px tall |
| Home › every page | "Refresh" link in `.hm-fresh` | 48×16 |
| Home › Engine | commit link `.eg-sha` | 84×17 |
| CAS › top bar | Ad set / Design segment | 79×36; undo/redo 38×44 |
| CAS › canvas bar | `.p-szb` link/photo/eye | 32×32 |
| CAS › Components | `.ol-eye` | 26×26 |
| OPS › top bar | Guided / All controls | 67×30, 94×30 |
| OPS › Slide | section hide toggles `.gd-sec-f` | 24×24; place picker 1st–5th 38px |
| CASV › header | file, 9:16 / 1:1 (66×26), undo, redo, preview, Drive, save, send, export | 26–32px |
| CASV › transport/timeline | play 38, safe/focus/shot 32, trim/ripple 28, split/dup/del 32, Assistant pill 87×32 | |
| CASV › Add | filter chips `.vs-fc` 30px, grid/list 30×30, star / more on a tile 24×24 | |

**Fix:** any pressable under touch gets `min-height:var(--pds-tap); min-width:var(--pds-tap)`.
Where the visual must stay small (swatches, eyes, star), keep the glyph and grow the hit area
with an `::after` inset of `calc((var(--pds-tap) - 100%) / -2)`.

### 16. Home › Help — the sticky filter bar sits under the navbar
- `.hp-bar` is `sticky; top:0` (110px, z 5) while `#hm-bar` is sticky at top 0 (56px, z 30). On
  scroll the navbar's "Help" title overlaps the bar, and the bar's ground (`rgb(229,229,229)`) differs
  from the navbar's, leaving a hard line through the cards. Help thumbnails are cropped desktop
  screenshots (the Engine one reads "ngine"). `.hp-tr-r` draws 2px rings (×7–8). `.hp-sw` 9px and
  the inner button 7px corners are off-scale.
- **Fix:** `.hp-bar{top:calc(var(--pds-nav-h) + var(--pds-safe-t)); background:var(--pds-bg)}`;
  thumbnails `object-fit:contain`; rings to `var(--pds-bw)` 1px; corners `--pds-r-sm`.

### 17. Home › Access (not rebuilt yet) — off-scale corners, 18px medium select
- `.ac-tabs` 9px, its buttons 7px, `select.ac-sel` 11px corners; the role picker's text is 18px
  / 500. **Fix:** `.pds-segment` + `.pds-field` when this page is rebuilt (`--pds-r-full`,
  `--pds-t-control`).

### 18. Home › Engine (not rebuilt yet) — the hero headline is 28px / 500
- `b.eg-now-m` 28px weight 500 on a phone (brand: headers 400; touch title role is 22px). The
  commit link is 17px tall. **Fix:** `font:var(--pds-t-title)`.

### 19. One solid per region
- CASV (light): Export (`#outBtn`) and Play (`#playBtn`) are both solid black on one screen.
  Make Play `--pds-raised` with a line.
- CAS › Share sheet: the chosen format's solid check disc plus the solid Export button. Make the
  check `--pds-ink` on `--pds-selected`.
- Home › New: two solid buttons ("Start a campaign", "Start a post") in sibling cards. That's
  acceptable if each card counts as its own region; otherwise make the second one a line button.

### 20. CASV › Script, Media, Generate — not reachable on a phone (by design today)
- `setPage()` forces `edit` under 860px ("phones keep the one screen for now") and `#pgBar` is
  hidden. Listing it so it isn't mistaken for a skin bug. A phone build of the workflow would
  need the page stepper as a navbar title menu or a tab bar.

### 21. CASV › placement preview — the editor ghosts through
- `.mk-ov` is `rgba(6,9,15,.96)` with no backdrop filter, so the timeline and Assistant pill
  show faintly through the header and the caption rows. **Fix:** opaque `var(--pds-bg)` (dark)
  or add `var(--pds-veil-filter)`. The header row has the same 4-row/29px issue as CAS (#4).

---

### Census false positives seen (ignore)
`SPAN.sc-interp "100% opacity" 1.00` (text inside a collapsed CAS accordion head), the phone
mockups' 6–10px type and `.mk-phone` % corners (artwork), `DIV.qrbox` 4px/rings (artwork in
OPS template tiles), `.p-sw` swatch ring.

### Not covered
Home lists, cards and item pages with real rows (empty mock data); Home's ad set / post item
pages; CAS carousel and Arabic; OPS carousel pages and Send; CASV with a clip selected (Edit
pane), trim mode, export dialog; a real iPhone (safe areas measured as 0 in emulation, so
`env()` use was checked in the CSS, not on a device); the on-screen keyboard (`--pds-kb`).

---

## Against the seven standard mobile rules (added 2026-12-11)

The same four apps, measured at 390×844 (dark) against the standard mobile usability rules the
user supplied. Probe per state: solid buttons and where they sit (top / middle / bottom third of
the screen), every control's third, navigation bars and their item count, the size of running
text (40+ characters), padding/gap/margin values off a 4px grid, the share of the screen that is
neutral / accent / other colour / artwork (24×48 sample points), and controls with no
accessible name. Pressed states, focus and motion were counted in the CSS.

| rule | verdict | Home | CAS | OPS | CASV |
|---|---|---|---|---|---|
| 1 One screen, one main goal | **mostly met** | one solid at most per page | Design: none; Ad set: 1 | guided: 1 ("Next"); All controls: 0 | **2–3 solids** (Export at top, Play, "Let it work") |
| 2 Thumb zone | **Home met, studios not** | 5-item tab bar at the bottom; 0 controls in the top third on My work | 6 of 13 controls in the top third (segment, undo, redo, back, more); primary actions under "…" (top right) | 6 controls in the top third; Save to Drive at the bottom (good) | 11 controls in the top third, incl. **Export, Save, Send, Drive** (the frequent actions) |
| 3 Touch targets 44–48 | **not met in studios** | swatches 36, segments 38 | 26–38px (see #15) | 24–38px | 24–38px; most header/transport controls 32 |
| 4 Readable text 16–17, contrast | **body met on Home; studios lean small** | long text 16px; lede/meta 13px | help text 13px, tips 10.5px | field help 11.5–13px | help 13–14px, clip names 11.5px |
| 5 Familiar patterns, consistent UI | **partly** | iOS navbar + bottom tab bar (5) + sheets | bottom panel bar (3 + a loose 4th), desktop splash at top | panel bar (2 + a loose "Look"), flow strip, step bar: 3 foot bars | no tab bar; sticky Add/Edit segment that scrolls away |
| 5a 4/8-pt spacing grid | **not met (by token)** | 6–20 off-grid values per page | 33–73 per state | 38–82 per state | 64–76 per state |
| 5b 60-30-10 colour | **not followed, on purpose** | 93–99% neutral, 0% accent | 48–84% neutral, rest artwork | 48–74% neutral, rest artwork | 65–90% neutral, 0–3% colour |
| 6 Instant feedback | **met on system parts only** | `.pds-btn/.pds-icon-btn/.pds-tab/.pds-swatch/.pds-row :active` press scale; `.pds-skeleton` exists | the studios' own `:active` rules; **0 `:active` in cas-skin** | 0 in ops-skin | **3 `:active` rules** in the whole CASV dummy, 0 in casv-skin |
| 7 Accessibility | **mostly met; two gaps** | 0 unnamed controls, 0 images without alt, live regions present | same | same | same; **no `viewport-fit=cover`** |

### What each "not met" means in practice

- **Thumb zone (rule 2).** On a phone, the studios keep their frequent actions in the top bar:
  CASV's Export / Save / Send / Drive row, CAS's Ad set·Design switch and undo/redo, OPS's
  Guided·All controls. Only Home puts navigation under the thumb.
  **Suggest:** keep the navbar for title, back and one overflow; move a studio's main action to
  the bottom bar (CASV: Export as the bottom bar's one solid, Save/Send/Drive in the sheet behind
  "…"); put undo/redo in the bottom bar or behind a long-press.
- **Touch targets (rule 3).** Covered in finding #15. The system already has `--pds-tap` 44.
  The skins don't apply it to studio controls.
- **Running text (rule 4).** Home's body is 16px (`--pds-t-body` on touch). Studio help and
  field notes sit at 11.5–13px. **Suggest:** studio help text to `var(--pds-t-body)` 16px.
  Keep 13px (`--pds-t-label`) for labels only, never for sentences.
- **Familiar patterns (rule 5).** Each app has a different foot: Home a floating 5-item
  `.pds-tabbar`, CAS a 3-item panel bar plus a separate 4th button, OPS three stacked bars, CASV
  a sticky segment. **Suggest:** one foot pattern for all four, the system's `.pds-tabbar`
  (3–5 items, `--pds-tab-h`), with sheets opening from it.
- **Spacing grid (5a).** The token set itself is off a 4-grid: `--pds-sp-2` 2px, `--pds-sp-6`
  6px, `--pds-px` 18px, `--pds-px-sm` 14px (button side padding), the search field's 42px
  left padding, and segments' 2–3px insets. The studios add their own 3/5/10/11/102.5px.
  **Suggest:** decide whether the 4-grid is a rule. If it is, `--pds-px` 18 → 16 or 20,
  `--pds-px-sm` 14 → 12 or 16, `--pds-sp-6` → 4 or 8; keep `--pds-sp-2` only for hairline insets.
- **60-30-10 (5b).** The system is deliberately monochrome (accent 0% of the screen; the colour
  is in the artwork). This is the brand direction, not an error. If the rule is wanted, the 10%
  is `--pds-accent` on the one primary per screen and the active tab, and the 30% is
  `--pds-panel` / `--pds-raised` surfaces.
- **Feedback (rule 6).** The system's own parts press (scale .92–.97, row fill). Studio controls
  restyled by the skins (`.p-ghost`, `.p-btn`, `.vs-ib`, `.vs-chipb`, `.vs-fc`) keep only what the
  studio had. CASV has almost none. **Suggest:** one shared rule in each skin,
  `:is(button,[role=tab]):active{transform:scale(.97); transition:transform var(--pds-dur-press)}`
  under `(pointer:coarse)`.
- **Accessibility (rule 7).** No unnamed controls or missing alt text were found. Two gaps:
  - **CASV's viewport meta lacks `viewport-fit=cover`.** Every `env(safe-area-inset-*)` there,
    and any `--pds-safe-*`, resolves to 0 on an iPhone, so the bars won't clear the home
    indicator even after fix #3.
  - **Type is in px** (`--pds-fs-*` px, 0 rem in pds.css), so the browser's text-size setting
    can't enlarge it. **Suggest:** define `--pds-fs-*` in rem (16px root, so the values don't
    change by default).
  - Testing on a real device with real users (part of rule 7) was not possible here.
