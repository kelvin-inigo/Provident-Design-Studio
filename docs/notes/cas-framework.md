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

## Open decisions

- Whose brand leads: the spec asks for developer typography and grade; the binding brand rules
  say Provident only.
- Does free composition survive beside framework batches, or does CAS move to locked formats?
- Does editing a video's on-screen words re-run only assembly (cheap) or generation (a regen)?
- One review surface: CAS ad sets / Status, or the engine's app — not both.
