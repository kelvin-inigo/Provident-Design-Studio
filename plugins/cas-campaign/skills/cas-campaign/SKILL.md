---
name: cas-campaign
description: Set up a new Campaign Ads Studio (CAS) campaign and its first designs in Cowork. Takes the team's ad-copy brief (one block per AD CREATIVE, "Header:" … "CTA:", DELIVERABLES = N) and usually a developer brochure PDF, picks the brochure's best photos, builds one CAS project per creative through the provident-studio connector with the copy word for word, checks the real renders and hands over session files the designer opens in CAS. Also works from a raw fact sheet or script. Use when the user pastes an ad creative brief, or asks to set up, start or kick off a CAS campaign or its initial design.
---

# CAS campaign: a brief becomes a CAS campaign with its first designs

The user pastes the ad copy and usually attaches the developer's brochure PDF. You turn each ad
creative into a **CAS project** (an `.adstudio.json` session file). Each one holds the copy as CAS
components, a photo taken from the brochure, and the permit. You look at the real renders and fix
what reads badly. Then you hand over: the designer opens each project in CAS with **Open Session**.

**The provident-studio connector does the drawing.** It runs the real Campaign Studio on the
user's Mac, in a private headless Chrome. So a preview IS the export, and the brand rules (type,
colours, margins, logo, QR place) are enforced for you. You supply the words, the pictures and
the layout choices. The tools are:

- `studio_catalog`
- `studio_new_project`
- `studio_edit`
- `studio_set_image`
- `studio_preview`
- `studio_read_project`
- `studio_list_projects`
- `studio_export`

**Out of scope.** Tell the user these stay in CAS:

- **Set up the campaign** on the PDS home page. That files the ticket and the ad set; it needs
  their Google sign-in.
- The Arabic version.
- Audience projects (Family / Investor), from phase 3.
- Animated, the MVP video, and Send to copy check.

## 0. Before anything: the connector and the folder

**Check the connector.** Call `studio_list_projects`. If the provident-studio tools are not
there, stop and tell the user:

> This needs the Provident studio connector on your Mac. In the Provident Design Studio repo, run
> `sh tools/studio-mcp/install.sh`, then quit Claude (⌘Q) and reopen it. It needs Google Chrome.

Its answer's `folder` is where projects are saved on the Mac, for example
`/Users/<name>/Claude/Provident Studio`.

**Map the folders.** The connector runs on the **Mac**, and you run in Cowork's sandbox. A photo
reaches the connector only as a path **on the Mac**, inside a folder that is also mounted in
your sandbox. Cowork's own folder is `~/Claude`, and the connector saves under
`~/Claude/Provident Studio` when that folder exists, so it is the shared ground:

- Find where `~/Claude` (or the folder the user picked) is mounted in your sandbox, then work in
  its `Provident Studio/<Project>/` folder.
- A file you write to `<mount>/Provident Studio/<Project>/Photos/x.jpg` is
  `~/Claude/Provident Studio/<Project>/Photos/x.jpg` on the Mac. That is the path you give the
  connector.
- If the user's folder is not `~/Claude`, ask them for its path on the Mac once.
- The first `studio_set_image` proves the mapping. "file must be the path of an image on this
  Mac" means the mapping is wrong. Ask; don't guess.

**A remote connector** (the office https one, used by the Grok bot) only takes pictures as https
links, which this sandbox cannot serve. With it, build the copy, leave the photo slots empty, and
say so.

## The brief as it usually arrives

```
Chavelle by Imtiaz
1 AD CREATIVE - Feed Size & Story Size

Header: Explore Refined Living in Meydan
1–3BR Apartments starting from AED 2.1M
40/60 Payment Plan | Handover Mar 2029
CTA: Register Your Interest

_______
Chavelle by Imtiaz
1 AD CREATIVE - Feed Size & Story Size
Header: A New Landmark in Meydan Horizon
…
_______
DELIVERABLES = 3 AD CREATIVES
```

How to read it:

- **Blocks are split by the `____` rules.** Each block is one ad creative and becomes **its own
  CAS project**. A single CAS ad shares one set of words across its design variants, and these
  creatives have different words.
- **Count the blocks against `DELIVERABLES = N`.** Say so if they differ.
- **The first line is the project name.** It goes in the small label (`eyebrow`, style `rule`).
- **`N AD CREATIVE - <sizes>` names the sizes.** For "Feed Size & Story Size", that is 1:1 and
  9:16 only: set `ptOn: false` and `wide: false` on the variant. "Portrait" adds 3:4 (`pt`), and
  "Landscape" or 16:9 adds `ls`.
- **The copy is already written and approved. Use it word for word**: same case, same
  punctuation, same units. Don't rewrite it, shorten it or reorder its lines. If a line will not
  fit, say so.

| brief line | CAS component |
|---|---|
| `Header: …` | `hero`, in 2 lines of about equal length ("Explore Refined\nLiving in Meydan"). The 9:16 column is narrower; a long first line wraps there and leaves one word alone, so check the `st` render. |
| the first line after the header (unit mix, price) | `hook` |
| a line that is only a price label and figure ("Starting Price AED 2.1M") | `price`, with `sub` "Starting Price" and `text` "AED 2.1M" |
| a line of points split by `\|` | `tags` style `rule` (a divided strip), one chip per point |
| `CTA: …` | `cta` |

The `New launch` template (eyebrow, hero, hook, tags, cta) fits this shape. Add a `price` after the
hook when the block has a price line.

**Without this format**, for example a raw fact sheet or a script, write the copy first. See
*Writing copy from a raw brief* at the end.

## Steps

### 1. Check the facts and settle the setup

Read the brief and the brochure text (`text.txt` from step 2). Flag, don't fix:

- a number in the copy that the brochure contradicts;
- a deadline that has passed;
- a missing **permit**. A Dubai project needs its **Trakheesi QR**, and an Abu Dhabi project its
  **ADM** number.

A missing permit does not stop the build. Leave the QR on, so CAS asks for it and the export
refuses until it is in. Name it in the hand-over.

Settle these without asking:

- **Market.** AED prices mean Local, with the QR printed.
- **Audience.** Broad. Audience projects come from phase 3.
- **Layout.** In the shared folder, one sub-folder per creative:
  `Provident Studio/<Project>/Creative N/<Project> - Creative N.adstudio.json`. Open Session opens
  the newest session file in a folder, which is why each creative gets its own. Keep `Photos/`
  beside them.

### 2. Get the photos from the brochure

The bundled scripts sit in this skill's `scripts/` folder. They need Pillow, plus PyMuPDF or
poppler; if neither renderer is there, `pip install pymupdf`.

```bash
python3 <skill>/scripts/pages.py "<brochure.pdf>" <work>/brochure      # pages at 500 px, sheet1.jpg …, text.txt
```

Look at the contact sheets (`sheetN.jpg`, 20 pages each). Choose **one photo per creative** that
tells that creative's header:

| header is about | look for |
|---|---|
| living, interiors, "refined living" | a living room with a view: warm, uncluttered, the subject off-centre |
| the building, "landmark", location | the tower exterior at dusk, with skyline or water |
| a concept or lifestyle theme | the brochure's lifestyle photography that matches it (equestrian → people with the horse) |

Reject these:

- pages that are mostly type, quotes or colour plates;
- black-and-white craft close-ups;
- collages;
- small inset photos;
- anything with a logo or text where the copy will sit.

Prefer photos whose subject sits in the **top half**, because the copy clusters at the bottom.

Render the chosen pages large, then cut each photo straight into the shared `Photos/` folder:

```bash
python3 <skill>/scripts/pages.py "<brochure.pdf>" <work>/hi --big 3 35 43
python3 <skill>/scripts/crop.py <work>/hi/p35.png "<mount>/Provident Studio/<Project>/Photos/c1-living.jpg" --trim
python3 <skill>/scripts/crop.py <work>/hi/p03.png "<mount>/Provident Studio/<Project>/Photos/c3-equestrian.jpg" --half left --trim
python3 <skill>/scripts/crop.py <work>/hi/p43.png "<mount>/Provident Studio/<Project>/Photos/c2-tower.jpg" --half left --trim --top 200
```

- Pages are often **spreads**. Use `--half left|right` for one side.
- `--trim` cuts the white margins and the white strip under full-bleed photos.
- Section labels ("CHAVELLE | INTRODUCTION", "LOCATION") sit in the top ~4% of a page. When one
  falls inside the photo, drop it with `--top`.
- **Look at every crop** before using it. No label, no white edge, no page text.

### 3. Build each creative

For each creative, call `studio_new_project`:

```json
{"studio":"cas","template":"New launch","name":"Chavelle by Imtiaz - Creative 2",
 "path":"~/Claude/Provident Studio/Chavelle by Imtiaz/Creative 2/Chavelle by Imtiaz - Creative 2.adstudio.json"}
```

Then `studio_edit` with the `project_file` it returned:

```json
{"path":"<project_file>","edits":[
  {"op":"component","id":"m1","variant":0,"fields":{"text":"Chavelle by Imtiaz"},"style":"rule"},
  {"op":"component","id":"m2","variant":0,"fields":{"text":"A New Landmark\nin Meydan Horizon"}},
  {"op":"component","id":"m3","variant":0,"fields":{"text":"1–3 Bed Apartments, Duplexes & Penthouses"}},
  {"op":"add_component","variant":0,"type":"price","after":"m3","fields":{"sub":"Starting Price","text":"AED 2.1M"}},
  {"op":"component","id":"m4","variant":0,"fields":{"chips":["Only 20% Booking","40/60 Payment Plan","Handover Mar 2029"]},"style":"rule"},
  {"op":"component","id":"m5","variant":0,"fields":{"text":"Register Your Interest"}},
  {"op":"variant","variant":0,"fields":{"ptOn":false,"wide":false,"scrimH":80}}
]}
```

Then `studio_set_image`:

```json
{"path":"<project_file>","slot":"adstudio-bg-0","file":"~/Claude/Provident Studio/Chavelle by Imtiaz/Photos/c2-tower.jpg"}
```

Then `studio_preview` with `{"path":"<project_file>","sizes":["sq","st"]}`. The renders come back
as images for you to look at.

Add these calls when they apply:

- **Permit.** For a Trakheesi QR image, call `studio_set_image` with slot `adstudio-qr`. For Abu
  Dhabi, add the edits `{"op":"set","path":"qr.mode","value":"adm"}` and
  `{"op":"set","path":"qr.adm","value":"<digits>"}`.
- **A second design of the same words**, only when the brief asks for one. Make a separate
  `studio_edit` with `{"op":"add_variant"}`, then give variant 1 a different shape:
  `{"op":"variant","variant":1,"fields":{"align":"center","logoPos":"top","logoAlign":"center"}}`,
  other component styles, and its own photo in `adstudio-bg-1`.

**Traps. These were measured, not guessed:**

- **Every template starts with sample copy**, such as "New launch · Business Bay" and "10% rental
  yield". Overwrite or remove every component, then check the edit's summary for leftovers.
- **Always pass `variant`.** Without it, an edit goes to the *active* variant, and after
  `add_variant` that is the new one.
- **Words are shared; looks are not.** A component's `fields` are the same on every variant of
  one project. `style`, `size` and `hidden` belong to the variant you name, and so do the variant
  fields (`align`, `bg`, `logoPos`, `logoAlign`, `scrimH`, `bgO`, `ptOn`, `wide`). A centred design
  also needs `logoAlign: "center"`, or its wordmark stays on the left.
- **Ids.** Template components are `m1`–`m5`. `add_component` returns a fresh id in the summary.
- **`scrimH` is the scrim's OPACITY** in %, not its height. It defaults to 45, which is too weak
  on bright photos. Use 75–80 on dusk exteriors and lifestyle shots, and 90 with `bgO: 85` (the
  photo's opacity over black) on sunlit interiors.
- **An empty QR draws a white square** in the previews, and the export refuses until it is
  filled. That is the reminder, not a bug. International: `{"op":"set","path":"qr.show","value":false}`.
- **ADM on a centred variant.** On a centred 9:16, the ADM and CN text can run into the button.
  If it does, say so.
- Sizes: `sq` 1:1, `pt` 3:4, `st` 9:16, `ls` 16:9. The studio draws AED as the dirham sign; that
  is correct.

### 4. Look, fix, look again

Look at every `sq` and `st` render. Check:

- **legibility.** The small label is the first thing to vanish on a bright photo. Raise `scrimH`.
- the copy clusters at the bottom, and nothing collides with the logo, the QR or the 9:16 bottom
  band;
- no heading line holding a single word, and the heading not crossing the photo's subject (text
  over a tower). Re-break the heading, or try another crop. If it stays, flag it.
- no sample copy left;
- the `provident.` wordmark is left or centre, never right.

**The brief's copy is fixed**, so a creative with six lines will cover more than ~40%. Flag it; do
not cut words. Fix with `studio_edit`, and preview only what changed. Two rounds are usually
enough; the designer finishes in CAS.

Export only if the user asks: `studio_export` with `{"path":"<project_file>","format":"png"}`. It
writes beside the session file.

### 5. Hand over

Tell the user, briefly:

- the folder on their Mac (`~/Claude/Provident Studio/<Project>/`), and the one project per
  creative inside it;
- which brochure page each photo came from, and why;
- **flags**: the missing permit, copy over ~40%, a heading over the subject, a count mismatch;
- the next step in CAS:
  1. If the campaign has no ticket yet, start it with **Set up the campaign** on the PDS home
     page.
  2. Open each creative with **Open Session** on its `Creative N` folder.
  3. Put in the QR.
  4. Make the Arabic, then Send to copy check.

## Writing copy from a raw brief

Use this only when the user gives facts but no ad copy. Build a fact table:

- project and developer;
- location;
- unit types, sizes and prices, saying whether each is **starting** or **average**;
- the payment plan;
- the handover date (plots have none);
- the permit and any deadlines.

Never invent prices, yields, ROI or dates, and never relabel an average price as "Starting from".
Then write it in the brief's own format:

- a `Header:` of 3–6 words;
- one line of unit mix and price;
- one `|` line of payment and handover;
- a `CTA:`.

That gives one block per creative. Show the blocks, then build them as above.

## When it breaks

- **"The studio did not finish loading"**: a studio change threw on boot on the Mac. Update the
  repo (`git pull`), quit and reopen Claude.
- **"No component …"**: the id or the variant is wrong. Call `studio_read_project` and use the ids
  it lists.
- **"… already exists"** from `studio_new_project`: pass `"overwrite": true` only if the user says
  to rebuild. Otherwise use another folder.
