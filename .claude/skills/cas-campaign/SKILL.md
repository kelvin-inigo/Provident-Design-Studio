---
name: cas-campaign
description: Set up a new Campaign Ads Studio (CAS) campaign and its first designs. Takes the team's ad-copy brief (one block per AD CREATIVE, "Header:" … "CTA:", DELIVERABLES = N) and usually a developer brochure PDF. It picks the brochure's best photos, builds one CAS project per creative with the copy word for word, checks the real renders and hands over session files the designer opens in CAS. Also works from a raw fact sheet or script, writing the copy itself. Use when the user runs /cas-campaign, pastes an ad creative brief, or asks to set up, start or kick off a CAS campaign or its initial design.
---

# /cas-campaign — a brief becomes a CAS campaign with its first designs

The user pastes the ad copy and usually attaches the developer's brochure PDF. You turn each ad
creative into a **CAS project** (an `.adstudio.json` session file). Each one holds the copy as CAS
components, a photo taken from the brochure, and the permit. You look at the real renders and fix
what reads badly. Then you hand over: the designer opens each project in CAS with **Open Session**.

The studio does the drawing. `scripts/studio.py` runs the real `Provident Campaign Studio.dc.html`
in a private headless Chrome, through the same engine as `tools/studio-mcp`. So a preview here IS
the export, and the brand rules (type, colours, margins, logo, QR place) are enforced for you. You
supply the words, the pictures and the layout choices.

**Out of scope.** Tell the user these stay in CAS:

- **Set up the campaign** on the PDS home page. That files the ticket and the ad set: brief,
  deadline, audiences and Drive folder. It needs their Google sign-in.
- The Arabic version, made from the finished English in CAS.
- Audience projects (Family / Investor), from phase 3.
- Animated, the MVP video, and Send to copy check.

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
  fit, say so; don't edit it.

| brief line | CAS component |
|---|---|
| `Header: …` | `hero`, in 2 lines of about equal length ("Explore Refined\nLiving in Meydan"). The 9:16 column is narrower; a long first line wraps there and leaves one word alone, so check the `st` render. |
| the first line after the header (unit mix, price) | `hook` |
| a line that is only a price label and figure ("Starting Price AED 2.1M") | `price`, with `sub` "Starting Price" and `text` "AED 2.1M" |
| a line of points split by `\|` | `tags` style `rule` (a divided strip), one chip per point |
| `CTA: …` | `cta` |

The `New launch` template (eyebrow, hero, hook, tags, cta) fits this shape. Add a `price` after the
hook when the block has a price line.

**Without this format**, for example a raw fact sheet, a script or a WhatsApp brief, write the
copy yourself first. See *Writing copy from a raw brief* at the end.

## Steps

### 1. Check the facts and settle the setup

Read the brief and the brochure text (`text.txt` from step 2). Flag, don't fix:

- a number in the copy that the brochure contradicts;
- a deadline that has passed;
- a missing **permit**. A Dubai project needs its **Trakheesi QR**, and an Abu Dhabi project its
  **ADM** number.

A missing permit does not stop the build. Leave the QR on, so CAS asks for it and the export
refuses until it is in. Name it in the hand-over.

Settle these without asking unless the brief says otherwise:

- **Market.** AED prices mean Local, with the QR printed.
- **Audience.** Broad. Audience projects come from phase 3.
- **Where to save.** The campaign folder the user names. Otherwise
  `~/Documents/Provident Studio/<Project>/` (or `~/Claude/Provident Studio/` when `~/Claude`
  exists). Use one sub-folder per creative, `Creative N/<Project> - Creative N.adstudio.json`,
  because **Open Session** opens the newest session file in the folder it is given. Keep a
  `Photos/` folder beside them.

### 2. Get the photos from the brochure

This Mac has no poppler, so render with PDFKit:

```bash
S=.claude/skills/cas-campaign/scripts
swift $S/brochure.swift "<brochure.pdf>" <scratchpad>/brochure        # every page at 500 px, sheet1.jpg …, text.txt
```

Read the contact sheets (`sheetN.jpg`, 20 pages each), then choose **one photo per creative**
that tells that creative's header:

| header is about | look for |
|---|---|
| living, interiors, "refined living" | a living room with a view: warm, uncluttered, the subject off-centre |
| the building, "landmark", location | the tower exterior at dusk, with skyline or water |
| a concept or lifestyle theme | the brochure's lifestyle photography that matches it (equestrian → people with the horse) |

Reject these:

- pages that are mostly type, quotes or orange colour plates;
- black-and-white craft close-ups;
- collages;
- small inset photos;
- anything with a logo or text baked into the area the copy will cover.

Prefer photos whose subject sits in the **top half**, because the copy clusters at the bottom.

Render the chosen pages large and cut each photo out:

```bash
swift $S/brochure.swift "<brochure.pdf>" <scratchpad>/hi 5000 3 35 43
python3 $S/crop.py <scratchpad>/hi/p35.png <folder>/Photos/c1-living.jpg --trim
python3 $S/crop.py <scratchpad>/hi/p03.png <folder>/Photos/c3-equestrian.jpg --half left --trim
python3 $S/crop.py <scratchpad>/hi/p43.png <folder>/Photos/c2-tower.jpg --half left --trim --top 200
```

- Pages are often **spreads**. Use `--half left|right` for one side.
- `--trim` cuts the white margins and the white strip under full-bleed photos.
- Section labels ("CHAVELLE | INTRODUCTION", "LOCATION") sit in the top ~4% of a page. When one
  falls inside the photo, drop it with `--top`.
- **Read every crop** before using it. No label, no white edge, no page text.

### 3. Build each creative in one batch

Write one batch per creative to the scratchpad, then run it:

```bash
python3 $S/studio.py batch <scratchpad>/build1.json --shots <scratchpad>/shots1
```

How the batch runs:

- It boots Chrome once.
- `"$project"` in any argument becomes the file that `studio_new_project` just made.
- It stops at the first error and prints it.
- Previews are saved as JPGs, and their paths are printed for you to Read.

```json
[
 {"tool":"studio_new_project","args":{"studio":"cas","template":"New launch","name":"Chavelle by Imtiaz - Creative 2",
   "path":"<folder>/Creative 2/Chavelle by Imtiaz - Creative 2.adstudio.json"}},
 {"tool":"studio_edit","args":{"path":"$project","edits":[
   {"op":"component","id":"m1","variant":0,"fields":{"text":"Chavelle by Imtiaz"},"style":"rule"},
   {"op":"component","id":"m2","variant":0,"fields":{"text":"A New Landmark\nin Meydan Horizon"}},
   {"op":"component","id":"m3","variant":0,"fields":{"text":"1–3 Bed Apartments, Duplexes & Penthouses"}},
   {"op":"add_component","variant":0,"type":"price","after":"m3","fields":{"sub":"Starting Price","text":"AED 2.1M"}},
   {"op":"component","id":"m4","variant":0,"fields":{"chips":["Only 20% Booking","40/60 Payment Plan","Handover Mar 2029"]},"style":"rule"},
   {"op":"component","id":"m5","variant":0,"fields":{"text":"Register Your Interest"}},
   {"op":"variant","variant":0,"fields":{"ptOn":false,"wide":false,"scrimH":80}}
 ]}},
 {"tool":"studio_set_image","args":{"path":"$project","slot":"adstudio-bg-0","file":"<folder>/Photos/c2-tower.jpg"}},
 {"tool":"studio_preview","args":{"path":"$project","sizes":["sq","st"]}}
]
```

Add these calls when they apply:

- **Permit.** For a Trakheesi QR, add
  `{"tool":"studio_set_image","args":{"path":"$project","slot":"adstudio-qr","file":"<qr.png>"}}`.
  For Abu Dhabi, add the edits `{"op":"set","path":"qr.mode","value":"adm"}` and
  `{"op":"set","path":"qr.adm","value":"<digits>"}`.
- **A second design of the same words**, only when the brief asks for one. Put `{"op":"add_variant"}`
  in its own `studio_edit`, then give variant 1 a different shape:
  `{"op":"variant","variant":1,"fields":{"align":"center","logoPos":"top","logoAlign":"center"}}`,
  other component styles, and its own photo in `adstudio-bg-1`.

**Traps. These were measured, not guessed:**

- **Every template starts with sample copy**, such as "New launch · Business Bay" and "10% rental
  yield". Overwrite or remove every component, then check the last edit's summary for leftovers.
- **Always pass `variant`.** Without it, an edit goes to the *active* variant, and after
  `add_variant` that is the new one.
- **Words are shared; looks are not.** A component's `fields` are the same on every variant of
  one project. `style`, `size` and `hidden` belong to the variant you name, and so do the variant
  fields (`align`, `bg`, `logoPos`, `logoAlign`, `scrimH`, `bgO`, `ptOn`, `wide`). `align` moves the
  copy only. A centred design also needs `logoAlign: "center"`, or its wordmark stays on the left.
- **Ids.** Template components are `m1`–`m5`. `add_component` returns a fresh id in the summary's
  `variants[].components`; read it there before you edit that component again.
- **`scrimH` is the scrim's OPACITY** in %, not its height. It defaults to 45, which is too weak
  on bright photos. Use 75–80 on dusk exteriors and lifestyle shots, and 90 with `bgO: 85` (the
  photo's opacity over black) on sunlit interiors. `scrimFade` is the fade.
- **An empty QR draws a white square** in the previews, and the export refuses until it is
  filled. That is the reminder, not a bug. International: `{"op":"set","path":"qr.show","value":false}`.
- **ADM on a centred variant.** The ADM and CN text is wider than the QR box the button clears.
  On a centred 9:16 it can run into the button. If it does, say so; don't move the permit.
- Sizes: `sq` 1:1, `pt` 3:4, `st` 9:16, `ls` 16:9. The studio draws AED as the dirham sign; that
  is correct.

### 4. Look, fix, look again

Put each creative's `sq` and `st` side by side (Pillow) and Read them together. Check:

- **legibility.** The small label is the first thing to vanish on a bright photo. Raise `scrimH`.
- the copy clusters at the bottom, and nothing collides with the logo, the QR or the 9:16 bottom
  band;
- a heading crossing the photo's subject, such as text over a tower. Try another crop or photo;
  if it stays, flag it.
- no sample copy left;
- the `provident.` wordmark is left or centre, never right.

**The brief's copy is fixed**, so a creative with six lines will cover more than ~40%. Flag it; do
not cut words. Fix with another `studio_edit` and preview only what changed:
`{"tool":"studio_preview","args":{"path":"<project>","sizes":["st"]}}`. Two rounds are usually
enough; the designer finishes in CAS.

Export only if the user asks: `{"tool":"studio_export","args":{"path":"<project>","format":"png"}}`.

### 5. Hand over

Save the side-by-side sheet as `<folder>/<Project> previews.jpg` and send it with SendUserFile.
Then tell the user, briefly:

- the folder, and the one project per creative inside it;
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

That gives one block per creative the user wants. Show the blocks, then build them exactly as
above.

## When it breaks

- **"The studio did not finish loading"**: a studio change threw on boot. Open the CAS studio in
  a browser and read the console.
- **"No component …"**: the id or the variant is wrong. Run `studio_read_project` and use the ids
  it lists.
- **`crop.py` cannot import PIL**: run it with the `python3` on PATH, which has Pillow, not
  `/usr/bin/python3`. `studio.py` works with either.
- **The engine API**: `tools/studio-mcp/README.md`. CAS's design rules and history:
  `docs/notes/cas.md`.
- If the **provident-studio** connector is attached (Claude Desktop or Cowork), its tools take the
  same arguments as `studio.py`.
