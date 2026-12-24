/* Generative fill — CAS's fill-the-frame editor. Added 2026-11-20; engines and redesign the same day.
 * Notes: docs/notes/cas-genfill.md.
 *
 * A photo dropped on a variant rarely has the shape of every size it feeds. This editor puts the photo in
 * the size's frame, snapped edge to edge on the axis that fits (a square in a 9:16 fills the WIDTH and
 * leaves bands above and below; a square in a 1.91:1 fills the HEIGHT and leaves bands left and right),
 * lets the user say what must stay in view (the focal crosshair) and where it sits (drag the photo), and
 * has a model paint the bands. The original pixels are pasted back over the middle, so the photo itself
 * cannot drift.
 *
 * TWO ENGINES (by request, "give option to choose from higgsfield or firefly"):
 *   nano     Nano Banana 2.1 (Google) through Higgsfield. The default. CAS composes the WHOLE frame
 *            (photo placed, bands roughed in) at the nearest shape the model makes, plus a mask of the
 *            bands; the model repaints only the mask; CAS crops back to the frame. Priced in credits
 *            before anything is spent: the button carries the price (/quote).
 *   firefly  Photoshop's Generative Expand (Adobe Firefly), through the Adobe connector.
 *
 * CHROME ONLY. Every colour is a --ps-* token. Nothing here paints artwork: the result goes into the photo
 * store like any upload, and the canvas draws it as it draws every photo.
 *
 * The transport is tools/genfill/serve.py on 127.0.0.1:7315 (override: localStorage 'provident-genfill-url').
 * A capability, never a requirement: with the helper off the editor still opens, shows the layout, and
 * says how to start it.
 *
 * window.ProvidentGenfill.open({ src, sizes: [{key, label, W, H, pad}], start, onApply(key, dataUrl),
 *                                owner, title, kind, current() })      (owner..current: see "runs in the background")
 * window.ProvidentGenfill.people(ctx)                                    Add people (CASV's button, 2026-12-24)
 * window.ProvidentGenfill.provide(kind, owner => ctx)                    a studio's runs come back after a reload
 *
 * RUNS IN THE BACKGROUND (2026-12-08): Generate hands the run to the page; the editor can be closed at once.
 * A pill in the bottom-left corner shows each run, then "ready · Review". Nothing is placed by itself.
 */
(function () {
  'use strict';
  var W = window;
  // ONCE PER PAGE. The studios' head scripts can run twice (measured on CAS, 2026-12-08: two copies, two
  // trays), and the run list must be one list, or a run resumed by the first copy never meets the studio
  // that registered with the second.
  if (W.ProvidentGenfill && W.ProvidentGenfill.provide) return;
  var URL0 = 'http://127.0.0.1:7315';
  try { var o = W.localStorage && W.localStorage.getItem('provident-genfill-url'); if (o) URL0 = String(o).replace(/\/+$/, ''); } catch (e) {}
  var ENGINE_LS = 'provident-genfill-engine';
  var MAX_SIDE = 4096;          // Generative Expand takes at most 4096 px per side; the frame is capped there
  var STORE_LONG = 3840;        // what goes into the photo store: the 9:16's 2x export height
  var NANO_UP = 2048;           // the frame Nano Banana is sent, long side
  var NANO_RES = '2k';
  // the shapes Nano Banana makes; a frame between them is composed at the nearest and cropped back
  var NANO_RATIOS = [[1, 1], [3, 2], [2, 3], [4, 3], [3, 4], [4, 5], [5, 4], [9, 16], [16, 9], [21, 9]];

  var ENGINES = {
    nano: { name: 'Nano Banana 2.1', by: 'Google, through Higgsfield', short: 'Nano Banana' },
    firefly: { name: 'Firefly', by: 'Adobe Generative Expand, on your Adobe account', short: 'Firefly' }
  };

  var CSS = [
    '.gf-ov [hidden]{display:none!important}',
    '.gf-ov{position:fixed;inset:0;z-index:4100;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,var(--ps-app) 64%,transparent);font-family:var(--ps-font);-webkit-font-smoothing:antialiased}',
    '.gf-in{width:min(1180px,100%);height:min(800px,calc(100vh - 48px));display:grid;grid-template-columns:minmax(0,1fr) 352px;grid-template-rows:auto minmax(0,1fr);border-radius:var(--ps-r);background:var(--ps-card);color:var(--ps-ink);box-shadow:0 0 0 1px var(--ps-hair),0 24px 64px rgba(0,0,0,.28);overflow:hidden}',
    '.gf-in ::selection{background:var(--ps-accent);color:var(--ps-accent-i)}',
    '.gf-hd{grid-column:1/-1;display:flex;align-items:flex-start;gap:12px;padding:18px 20px 16px 24px;border-bottom:1px solid var(--ps-hair)}',
    '.gf-hd .gf-tt{flex:1;min-width:0}',
    '.gf-hd h2{margin:0;font:500 18px/1.3 var(--ps-font);letter-spacing:-.005em;color:var(--ps-ink)}',
    '.gf-hd p{margin:3px 0 0;font:400 14px/1.45 var(--ps-font);color:var(--ps-ink-2)}',
    '.gf-x{width:36px;height:36px;margin:-4px -4px 0 0;border-radius:var(--ps-pill);border:none;background:transparent;color:var(--ps-ink-2);display:grid;place-items:center;cursor:pointer;transition:background var(--ps-motion) var(--ps-ease),color var(--ps-motion) var(--ps-ease)}',
    '.gf-x:hover{background:var(--ps-fill-h);color:var(--ps-ink)}',
    '.gf-x svg,.gf-i{width:20px;height:20px;fill:currentColor;flex:none}',
    // stage
    '.gf-st{position:relative;background:var(--ps-stage);display:flex;align-items:center;justify-content:center;min-height:0;overflow:hidden}',
    '.gf-fr{position:relative;box-shadow:0 0 0 1px var(--ps-hair);border-radius:4px;overflow:hidden;touch-action:none;user-select:none}',
    '.gf-fr canvas{display:block;width:100%;height:100%}',
    '.gf-ph{position:absolute;outline:1.5px dashed rgba(255,255,255,.92);outline-offset:-1px;box-shadow:0 0 0 1px rgba(0,0,0,.35);cursor:grab}',
    '.gf-ph[data-drag]{cursor:grabbing}',
    '.gf-ph[data-fixed]{cursor:default}',
    '.gf-fp{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.45),inset 0 0 0 1px rgba(0,0,0,.35);cursor:move;touch-action:none}',
    '.gf-fp::before,.gf-fp::after{content:"";position:absolute;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.35)}',
    '.gf-fp::before{left:50%;top:-9px;bottom:-9px;width:2px;margin-left:-1px}',
    '.gf-fp::after{top:50%;left:-9px;right:-9px;height:2px;margin-top:-1px}',
    '.gf-mg{position:absolute;pointer-events:none;outline:1px solid rgba(255,255,255,.6);outline-offset:-1px;box-shadow:0 0 0 9999px rgba(0,0,0,.14)}',
    '.gf-band{position:absolute;pointer-events:none;display:flex;align-items:center;justify-content:center}',
    '.gf-band span{display:inline-flex;align-items:center;gap:6px;font:500 12.5px/1 var(--ps-font);color:#fff;background:rgba(10,11,13,.6);padding:7px 11px 7px 9px;border-radius:var(--ps-pill);white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.14)}',
    '.gf-band svg{width:14px;height:14px;fill:currentColor}',
    // Add people: the photo itself on the stage
    '.gf-pp{max-width:calc(100% - 48px);max-height:calc(100% - 48px);object-fit:contain;border-radius:4px;box-shadow:0 0 0 1px var(--ps-hair)}',
    '.gf-ars{position:absolute;inset:0;pointer-events:none}',
    '.gf-ar{position:absolute;pointer-events:auto;padding:0;min-width:24px;min-height:24px;border:none;border-radius:8px;background:transparent;box-shadow:0 0 0 1.5px #fff,0 0 0 3px rgba(0,0,0,.55);cursor:pointer}',
    '.gf-ar:hover{background:rgba(255,255,255,.16)}.gf-ar[aria-pressed="false"]{box-shadow:none;outline:1.5px dashed #fff;background:rgba(0,0,0,.28)}',
    '.gf-ar:focus-visible{outline:2px solid var(--ps-focus);outline-offset:4px}',
    '.gf-cap-o:empty{display:none}.gf-cap.gf-cap-o{color:var(--ps-ink);background:var(--ps-card);padding:7px 11px;border-radius:var(--ps-pill)}',
    '.gf-cap{position:absolute;left:16px;bottom:14px;font:400 12.5px/1 var(--ps-font);color:var(--ps-dim);font-variant-numeric:tabular-nums;pointer-events:none}',
    // rail
    '.gf-rl{display:flex;flex-direction:column;min-height:0;border-left:1px solid var(--ps-hair)}',
    '.gf-sc{flex:1;overflow:auto;padding:20px 20px 24px;display:grid;gap:26px;align-content:start;scrollbar-width:thin;scrollbar-color:var(--ps-line) transparent}',
    '.gf-sec{display:grid;gap:10px}',
    '.gf-lb{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:0;font:500 14px/1.3 var(--ps-font);color:var(--ps-ink)}',
    '.gf-lb small{font:400 12.5px/1 var(--ps-font);color:var(--ps-dim)}',
    '.gf-tx{margin:0;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2);max-width:62ch}',
    '.gf-tx b{font-weight:500;color:var(--ps-ink)}',
    // engine options
    '.gf-eng{display:grid;gap:8px}',
    '.gf-eo{position:relative;display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:2px 12px;align-items:start;width:100%;padding:12px 14px 12px 12px;border:none;border-radius:var(--ps-r);background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair);color:var(--ps-ink);text-align:left;font-family:var(--ps-font);cursor:pointer;transition:background var(--ps-motion) var(--ps-ease),box-shadow var(--ps-motion) var(--ps-ease)}',
    '.gf-eo:hover{box-shadow:inset 0 0 0 1px var(--ps-line)}',
    '.gf-eo[aria-checked="true"]{background:var(--ps-accent);box-shadow:none}',
    '.gf-eo .gf-dot{grid-row:1/3;width:18px;height:18px;margin-top:1px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--ps-dim);display:grid;place-items:center}',
    '.gf-eo[aria-checked="true"] .gf-dot{box-shadow:inset 0 0 0 2px var(--ps-accent-i)}',
    '.gf-eo[aria-checked="true"] .gf-dot::after{content:"";width:8px;height:8px;border-radius:50%;background:var(--ps-accent-i)}',
    '.gf-eo b{font:500 15px/1.3 var(--ps-font);color:var(--ps-ink)}',
    '.gf-eo[aria-checked="true"] b{color:var(--ps-accent-i)}',
    '.gf-eo .gf-by{grid-column:2/4;font:400 13px/1.35 var(--ps-font);color:var(--ps-ink-2)}',
    '.gf-eo .gf-pr{font:500 12.5px/1 var(--ps-font);color:var(--ps-ink-2);background:var(--ps-fill);padding:5px 8px;border-radius:var(--ps-pill);white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.gf-eo[aria-checked="true"] .gf-pr{background:var(--ps-card);color:var(--ps-ink)}',
    '.gf-eo .gf-why{grid-column:2/4;margin-top:6px;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}',
    '.gf-eo .gf-why code,.gf-msg code{overflow-wrap:anywhere;font:400 12px/1.4 ui-monospace,Menlo,monospace;background:var(--ps-fill);padding:1px 5px;border-radius:4px;color:var(--ps-ink);user-select:all}',
    '.gf-eo[data-off] b{color:var(--ps-ink-2)}',
    // segmented (the kit's switch)
    '.gf-seg{display:flex;width:max-content;max-width:100%;flex-wrap:wrap;gap:2px;padding:4px;border-radius:var(--ps-pill);background:var(--ps-fill)}',
    '.gf-seg button{height:32px;min-width:40px;padding:0 14px;border:none;border-radius:var(--ps-pill);background:transparent;color:var(--ps-ink-2);font:500 14px/1 var(--ps-font);letter-spacing:.16px;font-variant-numeric:tabular-nums;cursor:pointer;transition:background var(--ps-motion) var(--ps-ease),color var(--ps-motion) var(--ps-ease)}',
    '.gf-seg button:hover:not([data-on]):not(:disabled){background:var(--ps-fill-h);color:var(--ps-ink)}',
    '.gf-seg button[data-on]{background:var(--ps-accent);color:var(--ps-accent-i)}',
    '.gf-seg button:disabled{cursor:default}',
    // framing
    '.gf-rg{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px}',
    '.gf-rg label{font:500 13px/1 var(--ps-font);color:var(--ps-ink)}',
    '.gf-rg input{width:100%;accent-color:var(--ps-link);margin:0}',
    '.gf-rg output{font:400 13px/1 var(--ps-font);color:var(--ps-ink-2);min-width:80px;text-align:right;font-variant-numeric:tabular-nums}',
    '.gf-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '.gf-gh{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border:none;border-radius:var(--ps-pill);background:var(--ps-fill);color:var(--ps-ink);font:500 14px/1 var(--ps-font);letter-spacing:.16px;cursor:pointer;transition:background var(--ps-motion) var(--ps-ease)}',
    '.gf-gh:hover:not(:disabled){background:var(--ps-fill-h)}',
    '.gf-gh[aria-pressed="true"]{background:var(--ps-accent);color:var(--ps-accent-i)}',
    '.gf-gh:disabled,.gf-seg button:disabled,.gf-eo:disabled{opacity:.5}',
    // prompt
    '.gf-ta{width:100%;box-sizing:border-box;min-height:84px;resize:vertical;padding:12px 14px;border:none;border-radius:var(--ps-r-field);background:var(--ps-fill);color:var(--ps-ink);font:400 14px/1.5 var(--ps-font);caret-color:var(--ps-link)}',
    '.gf-ta::placeholder{color:var(--ps-dim)}',
    // results
    '.gf-vs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
    '.gf-v{position:relative;padding:0;border:none;border-radius:var(--ps-r-sm);overflow:hidden;background:var(--ps-stage);cursor:pointer;box-shadow:inset 0 0 0 1px var(--ps-hair);aspect-ratio:1/1}',
    '.gf-v img{width:100%;height:100%;object-fit:contain;display:block}',
    '.gf-v[data-on]{box-shadow:0 0 0 2px var(--ps-link)}',
    '.gf-v span{position:absolute;left:6px;top:6px;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:var(--ps-pill);background:rgba(10,11,13,.6);color:#fff;font:500 12px/20px var(--ps-font);text-align:center;font-variant-numeric:tabular-nums}',
    '.gf-v[data-on] span{background:var(--ps-link);color:var(--ps-card)}',
    // footer
    '.gf-ft{padding:14px 20px 18px;border-top:1px solid var(--ps-hair);display:grid;gap:12px;background:var(--ps-card)}',
    '.gf-sum{margin:0;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2);font-variant-numeric:tabular-nums}',
    '.gf-sum b{font-weight:500;color:var(--ps-ink)}',
    '.gf-go,.gf-use{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;height:44px;border:none;border-radius:var(--ps-pill);background:var(--ps-primary);color:var(--ps-primary-i,#fff);font:500 15px/1 var(--ps-font);letter-spacing:.16px;cursor:pointer;transition:background var(--ps-motion) var(--ps-ease)}',
    '.gf-go:hover:not(:disabled),.gf-use:hover:not(:disabled){background:var(--ps-primary-h)}',
    '.gf-go:disabled,.gf-use:disabled{background:var(--ps-fill);color:var(--ps-dim);cursor:default}',
    '.gf-go em{font-style:normal;font-weight:400;opacity:.86}',
    '.gf-two{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px}',
    '.gf-two .gf-gh{height:44px}',
    '.gf-bar{height:4px;border-radius:2px;background:var(--ps-fill);overflow:hidden;position:relative}',
    '.gf-bar i{position:absolute;top:0;bottom:0;width:36%;border-radius:2px;background:var(--ps-link);animation:gfbar 1.4s var(--ps-ease) infinite}',
    '@keyframes gfbar{0%{left:-36%}100%{left:100%}}',
    '.gf-msg{margin:0;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2)}',
    '.gf-msg:empty{display:none}',
    '.gf-msg[data-bad]{color:var(--ps-bad)}',
    '.gf-v:focus-visible,.gf-x:focus-visible,.gf-fp:focus-visible,.gf-eo:focus-visible,.gf-seg button:focus-visible,.gf-gh:focus-visible,.gf-go:focus-visible,.gf-use:focus-visible,.gf-ta:focus-visible,.gf-rg input:focus-visible{outline:2px solid var(--ps-focus);outline-offset:2px}',
    '.gf-bg{width:100%;justify-content:center;height:44px}',
    // the tray: runs going on with the editor closed (2026-12-08)
    '.gf-tray{position:fixed;left:16px;bottom:var(--gf-tray-b,64px);z-index:4050;display:flex;flex-direction:column;align-items:flex-start;gap:8px;max-width:calc(100vw - 32px);pointer-events:none;font-family:var(--ps-font);-webkit-font-smoothing:antialiased}',
    '.gf-tray[hidden]{display:none}',
    '.gf-pill{pointer-events:auto;display:inline-flex;align-items:center;gap:2px;max-width:100%;padding:4px;border-radius:var(--ps-pill);background:var(--ps-card);color:var(--ps-ink);box-shadow:0 0 0 1px var(--ps-hair),0 8px 24px rgba(0,0,0,.18)}',
    '.gf-pm{display:inline-flex;align-items:center;gap:8px;min-width:0;height:36px;padding:0 14px 0 10px;border:none;border-radius:var(--ps-pill);background:transparent;color:inherit;font:500 13px/1 var(--ps-font);font-variant-numeric:tabular-nums;cursor:pointer;transition:background var(--ps-motion) var(--ps-ease)}',
    '.gf-pm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.gf-pm:hover{background:var(--ps-fill-h)}',
    '.gf-pm svg,.gf-pd svg{width:18px;height:18px;fill:currentColor;flex:none}',
    '.gf-pill[data-state="ready"]{background:var(--ps-primary);color:var(--ps-primary-i,#fff);box-shadow:0 8px 24px rgba(0,0,0,.22)}',
    '.gf-pill[data-state="ready"] .gf-pm:hover,.gf-pill[data-state="ready"] .gf-pd:hover{background:var(--ps-primary-h)}',
    '.gf-pill[data-state="failed"] .gf-pm svg{color:var(--ps-bad)}',
    '.gf-pd{width:36px;height:36px;flex:none;display:grid;place-items:center;border:none;border-radius:var(--ps-pill);background:transparent;color:inherit;cursor:pointer;transition:background var(--ps-motion) var(--ps-ease)}',
    '.gf-pd:hover{background:var(--ps-fill-h)}',
    '.gf-spin{width:14px;height:14px;flex:none;border-radius:50%;border:2px solid var(--ps-fill-h);border-top-color:var(--ps-link);animation:gfspin .9s linear infinite}',
    '@keyframes gfspin{to{transform:rotate(360deg)}}',
    '.gf-pm:focus-visible,.gf-pd:focus-visible{outline:2px solid var(--ps-focus);outline-offset:2px}',
    '.gf-sr{position:fixed;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    '@media (prefers-reduced-motion:reduce){.gf-bar i{animation:none;left:0;width:100%;opacity:.5}.gf-in *{transition:none!important}.gf-spin{animation:none;border-color:var(--ps-link)}}',
    '@media (max-width:860px){.gf-ov{padding:12px}.gf-in{grid-template-columns:1fr;grid-template-rows:auto minmax(240px,1fr) auto;height:calc(100vh - 24px)}.gf-rl{border-left:none;border-top:1px solid var(--ps-hair);max-height:54vh}.gf-hd{padding:14px 16px}.gf-hd p{font-size:13px}.gf-sc{padding:16px}.gf-ft{padding:12px 16px 14px}}'
  ].join('\n');

  var ICON_X = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-437.85 277.08-234.92q-8.31 8.3-20.89 8.5-12.57.19-21.27-8.5-8.69-8.7-8.69-21.08 0-12.38 8.69-21.08L437.85-480 234.92-682.92q-8.3-8.31-8.5-20.89-.19-12.57 8.5-21.27 8.7-8.69 21.08-8.69 12.38 0 21.08 8.69L480-522.15l202.92-202.93q8.31-8.3 20.89-8.5 12.57-.19 21.27 8.5 8.69 8.7 8.69 21.08 0 12.38-8.69 21.08L522.15-480l202.93 202.92q8.3 8.31 8.5 20.89.19 12.57-8.5 21.27-8.7 8.69-21.08 8.69-12.38 0-21.08-8.69L480-437.85Z"/></svg>';
  var ICON_SPARK = '<svg class="gf-i" viewBox="0 -960 960 960" aria-hidden="true"><path d="M767.69-645.38q-4.61 0-8.07-2.85-3.47-2.85-4.85-7.46l-15.31-57.08-57.07-15.31q-4.62-1.38-7.47-4.84-2.84-3.47-2.84-8.08t2.84-8.08q2.85-3.46 7.47-4.84l57.07-15.31 15.31-57.08q1.38-4.61 4.85-7.46 3.46-2.84 8.07-2.84 4.62 0 8.08 2.84 3.46 2.85 4.85 7.46l15.3 57.08 57.08 15.31q4.62 1.38 7.46 4.84 2.85 3.47 2.85 8.08t-2.85 8.08q-2.84 3.46-7.46 4.84l-57.08 15.31-15.3 57.08q-1.39 4.61-4.85 7.46-3.46 2.85-8.08 2.85ZM767.69-120q-4.61 0-8.07-2.85-3.47-2.84-4.85-7.46l-15.31-57.07-57.07-15.31q-4.62-1.39-7.47-4.85-2.84-3.46-2.84-8.08 0-4.61 2.84-8.07 2.85-3.46 7.47-4.85l57.07-15.31 15.31-57.07q1.38-4.62 4.85-7.46 3.46-2.85 8.07-2.85 4.62 0 8.08 2.85 3.46 2.84 4.85 7.46l15.3 57.07 57.08 15.31q4.62 1.39 7.46 4.85 2.85 3.46 2.85 8.07 0 4.62-2.85 8.08-2.84 3.46-7.46 4.85l-57.08 15.31-15.3 57.07q-1.39 4.62-4.85 7.46-3.46 2.85-8.08 2.85ZM360-235.39q-7.92 0-14.35-4.65-6.42-4.65-9.27-12.19l-37.15-97.08-97.08-37.15q-7.54-2.85-12.19-9.27-4.65-6.43-4.65-14.35 0-7.92 4.65-14.35 4.65-6.42 12.19-9.27l97.08-37.15 37.15-97.08q2.85-7.54 9.27-12.19 6.43-4.65 14.35-4.65 7.92 0 14.35 4.65 6.42 4.65 9.27 12.19l37.15 97.08 97.08 37.15q7.54 2.85 12.19 9.27 4.65 6.43 4.65 14.35 0 7.92-4.65 14.35-4.65 6.42-12.19 9.27l-97.08 37.15-37.15 97.08q-2.85 7.54-9.27 12.19-6.43 4.65-14.35 4.65Z"/></svg>';

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('The picture could not be read.')); }; i.src = src; }); }
  function ratioLabel(w, h) { var r = w / h; return r > 1 ? r.toFixed(2).replace(/0$/, '') + ':1' : '1:' + (1 / r).toFixed(2).replace(/0$/, ''); }
  function credits(n) { return (Math.round(n * 10) / 10) + (n === 1 ? ' credit' : ' credits'); }

  // A helper's sentence, safe to draw: what follows "In Terminal run: " is a command, shown as one click to select.
  function plain(t) {
    var s = String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return s.replace(/(In Terminal run: )(.+)$/, '$1<code>$2</code>');
  }
  // The browser's own words for "no answer" ("Failed to fetch", "Load failed") say nothing a designer can
  // use (2026-12-17, reported). Look whether the helper is there and say which of the two it is.
  var HELPER_OFF = 'The generative fill helper on this computer is not running, so this did not finish. Start it from the PDS folder, then generate again. In Terminal run: sh tools/genfill/install.sh';
  function unreachable(e) {
    if (!(e instanceof TypeError)) return Promise.reject(e);
    return helper.probe().then(function (s) {
      throw new Error(s === 'on' ? 'The helper on this computer dropped the request before answering. Generate again; if it keeps happening, restart the Mac.' : HELPER_OFF);
    });
  }

  var helper = {
    state: 'unknown', info: null, quotes: {},
    probe: function () {
      var c = new AbortController(); var t = setTimeout(function () { c.abort(); }, 4000);
      return fetch(URL0 + '/health', { signal: c.signal, cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { clearTimeout(t); helper.info = j; helper.state = j && j.ok ? 'on' : 'off'; return helper.state; })
        .catch(function () { clearTimeout(t); helper.state = 'off'; return 'off'; });
    },
    // what an engine needs: ok, or the sentence that says why not
    ready: function (eng) {
      if (helper.state === 'unknown') return { ok: false, why: 'Looking for the generative fill helper…', wait: true };
      if (helper.state !== 'on') return { ok: false, off: true, why: 'Needs the helper on this computer. In Terminal, from the PDS folder, once: <code>sh tools/genfill/install.sh</code> — it then starts with the Mac.' };
      var i = helper.info || {};
      if (eng === 'people') {
        if (!i.people) return { ok: false, why: 'The helper on this computer is older than Add people. In Terminal, from the PDS folder, once: <code>sh tools/genfill/install.sh</code>' };
        eng = 'nano';
      }
      if (eng === 'nano') {
        if (i.higgsfield === 'ok') return { ok: true };
        if (i.higgsfield === 'signin') return { ok: false, why: 'Higgsfield is not signed in here. In Terminal: <code>higgsfield auth login</code>' };
        return { ok: false, why: 'Higgsfield’s tool is not on this computer. In Terminal: <code>npm i -g @higgsfield/cli</code>' };
      }
      return i.claude ? { ok: true } : { ok: false, why: 'Needs Claude Code on this computer, signed in, with the Adobe connector.' };
    },
    quote: function (n) {
      var k = NANO_RES + ':' + n;
      if (helper.quotes[k]) return Promise.resolve(helper.quotes[k]);
      return fetch(URL0 + '/quote?n=' + n + '&res=' + NANO_RES, { cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'No price.'); helper.quotes[k] = j; return j; }); });
    },
    expand: function (body, path) {
      return fetch(URL0 + (path || '/expand'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .catch(unreachable)
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || ('The helper said ' + r.status)); return j.job; }); });
    },
    job: function (id) { return fetch(URL0 + '/job/' + id, { cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { if (r.status === 404) j.gone = true; return j; }); }); }
  };

  // ── runs in the background (2026-12-08, by request: "instead of me waiting for the screen to finish the
  // firefly extend, can it work on the background for me to do anything else") ─────────────────────────
  // A run belongs to the PAGE, not to the editor: closing the editor never stops it. The helper already
  // works on its own threads; the page polls by job id, finishes the pictures (crop, paste-back) when they
  // come back, and holds them as "ready" until the designer picks one. Nothing is placed by itself.
  //
  // ctx (what open() is given) names the photo a run belongs to: { owner, title, kind, src, sizes,
  // current(), onApply(key, url, dims) }. The result lands ONLY on the photo it started from: Use compares
  // current() with the photo the run began with, which also catches a variant deleted mid-run (its slots
  // shift) and another project opened. A studio that registers provide(kind, owner => ctx) gets its runs
  // back after a reload, while the helper still holds the job (2 hours).
  var RUNS_LS = 'provident-genfill-runs';
  var MAX_RUNNING = 3;
  var RUNS = [], KNOWN = {}, PROVIDERS = {}, SUBS = [];
  var PAGE = (W.location && W.location.pathname) || '';

  function fprint(u) {   // a cheap fingerprint of a photo's URL, stable across reloads (the store holds data URLs)
    u = String(u || ''); var h = 0, n = u.length, step = Math.max(1, Math.floor(n / 512)), i;
    for (i = 0; i < n; i += step) h = (h * 31 + u.charCodeAt(i)) | 0;
    for (i = Math.max(0, n - 256); i < n; i++) h = (h * 31 + u.charCodeAt(i)) | 0;
    return n + ':' + h;
  }
  function running() { return RUNS.filter(function (r) { return r.state === 'running'; }); }
  function runFor(owner, key) { return RUNS.find(function (r) { return r.owner === owner && r.size.key === key; }) || null; }
  function emit() { SUBS.slice().forEach(function (f) { try { f(); } catch (e) {} }); tray(); save(); }
  function drop(r) { var i = RUNS.indexOf(r); if (i >= 0) RUNS.splice(i, 1); emit(); }

  function save() {
    try {
      var old = JSON.parse(W.localStorage.getItem(RUNS_LS) || '[]');
      var keep = old.filter(function (x) { return x && !KNOWN[x.id]; });   // another tab's runs stay as they are
      var mine = RUNS.filter(function (r) { return r.kind && r.job; }).map(function (r) {
        return { id: r.id, job: r.job, page: PAGE, kind: r.kind, owner: r.owner, title: r.title, size: r.size, engine: r.engine,
          t0: r.t0, took: r.took, state: r.state, err: r.err, geo: r.geo, fp: r.fp, at: Date.now() };
      });
      var all = keep.concat(mine).filter(function (x) { return Date.now() - (x.t0 || 0) < 2 * 3600e3; });
      if (all.length) W.localStorage.setItem(RUNS_LS, JSON.stringify(all)); else W.localStorage.removeItem(RUNS_LS);
    } catch (e) {}
  }

  function ctxOf(r) {
    if (r.ctx) return r.ctx;
    var p = PROVIDERS[r.kind]; if (!p) return null;
    try { var c = p(r.owner); if (c) r.ctx = c; return c || null; } catch (e) { return null; }
  }
  // The original photo, for the paste-back. Kept from the start; after a reload, read again from the slot,
  // and only if it is still the same picture.
  function imgOf(r) {
    if (r.img) return Promise.resolve(r.img);
    return new Promise(function (res, rej) {
      var n = 0;
      (function tryit() {
        var c = ctxOf(r);
        if (!c) { if (++n > 90) return rej(new Error('Open the studio this run started in to finish it.')); return setTimeout(tryit, 1000); }
        var cur = c.current ? c.current() : c.src;
        if (!cur || fprint(cur) !== r.fp) return rej(new Error('The photo changed before the result could be finished, so nothing was placed.'));
        loadImg(cur).then(function (im) { r.img = im; res(im); }, rej);
      })();
    });
  }

  function fail(r, m) { r.state = 'failed'; r.err = m || 'It did not work.'; r.step = ''; emit(); }

  function track(r) {
    var misses = 0;
    (function poll() {
      if (RUNS.indexOf(r) < 0 || r.state !== 'running') return;
      helper.job(r.job).then(function (j) {
        if (RUNS.indexOf(r) < 0) return;
        misses = 0;
        if (j.gone) return fail(r, 'The helper was restarted, so this run was lost. Nothing was placed.');
        if (j.state === 'done') return land(r, j.results || [], j);
        if (j.state === 'failed') return fail(r, j.error || ENGINES[r.engine].short + ' could not fill this photo.');
        if (j.step && j.step !== r.step) { r.step = j.step; SUBS.slice().forEach(function (f) { try { f(); } catch (e) {} }); }
        setTimeout(poll, 1500);
      }, function () {
        if (++misses > 20) return fail(r, HELPER_OFF);
        setTimeout(poll, 3000);
      });
    })();
  }

  function land(r, urls, j) {
    r.step = 'Finishing';
    imgOf(r).then(function (img) {
      return Promise.all(urls.map(function (u) { return r.size.key === 'people' ? finishPeople(u, r.geo.P, img, j.who, j.added) : finish(u, r.geo.L, r.geo.P, ENGINES[r.engine], img); }));
    }).then(function (list) {
      if (RUNS.indexOf(r) < 0) return;
      r.results = list; r.pick = 0; r.state = 'ready'; r.step = ''; r.took = r.took || Math.round((Date.now() - r.t0) / 1000);
      if (r.engine === 'nano') helper.quotes = {};   // the balance moved; a fresh quote next time
      announce(r.size.key === 'people' ? r.title + ': people added. Review it in the corner.' : r.title + ', ' + r.size.label + ': ' + ENGINES[r.engine].short + ' is ready. Review it in the corner.');
      emit();
    }, function (e) { fail(r, e.message || String(e)); });
  }

  function startRun(ctx, size, engine, vars, req, geo, img, path) {
    if (running().length >= MAX_RUNNING) return Promise.reject(new Error('Three runs are already going. Wait for one to finish.'));
    var old = runFor(ctx.owner, size.key); if (old) { var i = RUNS.indexOf(old); RUNS.splice(i, 1); }
    var r = { id: Math.random().toString(36).slice(2, 10), job: null, kind: ctx.kind || null, owner: ctx.owner, title: ctx.title || 'Photo',
      size: { key: size.key, label: size.label, W: size.W, H: size.H }, engine: engine, vars: vars, t0: Date.now(), state: 'running',
      step: 'Sending the frame to ' + ENGINES[engine].short, err: '', results: [], pick: 0, geo: geo, fp: fprint(ctx.src), img: img, ctx: ctx };   // the photo actually sent
    KNOWN[r.id] = 1; RUNS.push(r); emit();
    return helper.expand(req, path).then(function (job) { r.job = job; emit(); track(r); return r; },
      function (e) { fail(r, e.message || String(e)); return r; });
  }

  // Use: only on the photo the run started from. Throws a sentence the editor shows.
  function applyRun(r, i) {
    var res = r.results[i]; if (!res) throw new Error('Pick a variation first.');
    var c = ctxOf(r); if (!c) throw new Error('Open the studio this run started in to use it.');
    var before = c.current ? c.current() : c.src;
    if (!before || fprint(before) !== r.fp) throw new Error('The photo here changed since this run started, so it was not placed. This result ' + (r.size.key === 'people' ? 'was made from' : 'extends') + ' the earlier photo.');
    c.onApply(r.size.key, res.url, { w: res.w, h: res.h });
    var after = c.current ? c.current() : c.src, nf = fprint(after);
    // a 1:1 result REPLACES the photo; the other sizes running on it extend the same picture, so they follow
    // (never across Add people: that result and an extension of the photo without them are two pictures)
    if (nf !== r.fp && r.size.key !== 'people') RUNS.forEach(function (o) { if (o !== r && o.size.key !== 'people' && o.owner === r.owner && o.fp === r.fp) o.fp = nf; });
    drop(r);
  }

  // ── the tray: one small pill per run, bottom left, just above the studios' footer row (CAS's project
  // name, OPS's post name). A page may move it with --gf-tray-b. ──
  var TRAY = null, LIVE = null, TICK = null, TRAY_SIG = '', OPEN = null;
  var ICON_OK = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="m382-354 339-339q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z"/></svg>';
  var ICON_BAD = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-280q17 0 28.5-11.5T520-320q0-17-11.5-28.5T480-360q-17 0-28.5 11.5T440-320q0 17 11.5 28.5T480-280Zm0-160q17 0 28.5-11.5T520-480v-160q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640v160q0 17 11.5 28.5T480-440Zm0 360q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"/></svg>';
  function css() { if (!document.getElementById('gf-css')) { var s = el('style'); s.id = 'gf-css'; s.textContent = CSS; document.head.appendChild(s); } }
  function announce(t) { if (LIVE) { LIVE.textContent = ''; setTimeout(function () { LIVE.textContent = t; }, 50); } }
  function pillText(r) {
    var E = ENGINES[r.engine];
    if (r.size.key === 'people') return r.title + (r.state === 'running' ? ' · Adding people · ' + Math.round((Date.now() - r.t0) / 1000) + 's' : r.state === 'ready' ? ' · People added · Review' : ' · Adding people did not finish · See why');
    if (r.state === 'running') return r.title + ' · ' + r.size.label + ' · ' + E.short + ' · ' + Math.round((Date.now() - r.t0) / 1000) + 's';
    if (r.state === 'ready') return r.title + ' · ' + r.size.label + ' is ready · Review';
    return r.title + ' · ' + r.size.label + ' did not finish · See why';
  }
  function tray() {
    if (!document.body) return;
    css();
    if (!TRAY) {
      TRAY = el('div', 'gf-tray'); TRAY.setAttribute('aria-label', 'Generative fill runs'); TRAY.setAttribute('role', 'region');
      LIVE = el('div', 'gf-sr'); LIVE.setAttribute('role', 'status'); LIVE.setAttribute('aria-live', 'polite');
      document.body.appendChild(TRAY); document.body.appendChild(LIVE);
    }
    TRAY.hidden = !RUNS.length || !!OPEN;
    var sig = RUNS.map(function (r) { return r.id + r.state; }).join('|');
    if (sig !== TRAY_SIG) {
      TRAY_SIG = sig; TRAY.innerHTML = '';
      RUNS.forEach(function (r) {
        var p = el('div', 'gf-pill'); p.dataset.state = r.state; p.dataset.run = r.id;
        var m = el('button', 'gf-pm', (r.state === 'running' ? '<i class="gf-spin" aria-hidden="true"></i>' : r.state === 'ready' ? ICON_OK : ICON_BAD) + '<span></span>');
        m.type = 'button';
        m.title = r.state === 'running' ? 'Open the editor on this run. It keeps going either way.' : r.state === 'ready' ? 'Open the results to pick one and place it' : 'Open the editor to see what went wrong';
        m.onclick = function () { reopen(r); };
        p.appendChild(m);
        if (r.state !== 'running') {
          var x = el('button', 'gf-pd', ICON_X); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss ' + r.title + ' ' + r.size.label);
          x.title = r.state === 'ready' ? 'Dismiss. The results are thrown away.' : 'Dismiss';
          x.onclick = function () { if (r.state !== 'ready' || confirm('Throw away ' + (r.results.length === 1 ? 'this result' : 'these ' + r.results.length + ' results') + '? Nothing was placed.')) drop(r); };
          p.appendChild(x);
        }
        TRAY.appendChild(p);
      });
    }
    [].forEach.call(TRAY.children, function (p) { var r = RUNS.find(function (x) { return x.id === p.dataset.run; }); if (r) p.querySelector('.gf-pm span').textContent = pillText(r); });
    if (running().length && !TICK) TICK = setInterval(tray, 1000);
    if (!running().length && TICK) { clearInterval(TICK); TICK = null; }
  }
  function reopen(r) {
    // the studio's photo as it is NOW (so Try again extends today's photo); else the one the run kept
    var p = PROVIDERS[r.kind], c = null;
    try { c = p ? p(r.owner) : null; } catch (e) {}
    c = c || ctxOf(r);
    if (!c) { alert('Open the studio this run started in to see it.'); return; }
    if (OPEN) OPEN.close();
    if (r.size.key === 'people') { openPeople(c); return; }
    open(Object.assign({}, c, { start: r.size.key }));
  }

  // after a reload: this page's runs come back, and are finished once the studio says where they belong
  function resume() {
    var list = [];
    try { list = JSON.parse(W.localStorage.getItem(RUNS_LS) || '[]'); } catch (e) {}
    list.forEach(function (x) {
      if (!x || x.page !== PAGE || !x.job || KNOWN[x.id] || Date.now() - (x.t0 || 0) > 2 * 3600e3) return;
      var r = { id: x.id, job: x.job, kind: x.kind, owner: x.owner, title: x.title, size: x.size, engine: ENGINES[x.engine] ? x.engine : 'nano',
        t0: x.t0, took: x.took, state: x.state === 'failed' ? 'failed' : 'running', err: x.err || '', step: x.state === 'ready' ? 'Fetching the results' : 'Checking on the helper',
        results: [], pick: 0, geo: x.geo, fp: x.fp, img: null, ctx: null };
      KNOWN[r.id] = 1; RUNS.push(r);
      if (r.state === 'running') track(r);
    });
    if (RUNS.length) emit();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resume); else setTimeout(resume, 0);

  // ── geometry ────────────────────────────────────────────────────────────────────────────────────
  // All in FRAME px (the size's own canvas, e.g. 1080 x 1920). `scale` 1 = edge to edge on the fitting
  // axis; below 1 the photo shrinks and every side is generated. The focus (fx, fy: 0-1 of the photo)
  // sits at the anchor (ax, ay: 0-1 of the frame), clamped so the photo never leaves the frame.
  function layout(st) {
    var F = st.size, k0 = Math.min(F.W / st.pw, F.H / st.ph), k = k0 * st.scale;
    var dw = st.pw * k, dh = st.ph * k;
    var ox = clamp(F.W * st.ax - st.fx * dw, Math.min(0, F.W - dw), Math.max(0, F.W - dw));
    var oy = clamp(F.H * st.ay - st.fy * dh, Math.min(0, F.H - dh), Math.max(0, F.H - dh));
    // snap sub-pixel slivers so "edge to edge" really is
    if (Math.abs(dw - F.W) < 0.5) { dw = F.W; ox = 0; }
    if (Math.abs(dh - F.H) < 0.5) { dh = F.H; oy = 0; }
    var r = st.pw / dw;                                   // source px per frame px
    var ex = { left: ox * r, right: (F.W - ox - dw) * r, top: oy * r, bottom: (F.H - oy - dh) * r };
    var fw = F.W * r, fh = F.H * r;                       // the frame in source px
    var down = Math.min(1, MAX_SIDE / Math.max(fw, fh));  // shrink the upload if the frame would pass 4096
    // round the FRAME first and give the far side the remainder, so the result is exactly the frame's shape
    var sw = Math.round(st.pw * down), sh = Math.round(st.ph * down);
    var ow = Math.max(sw, Math.round(fw * down)), oh = Math.max(sh, Math.round(fh * down));
    ex.left = Math.round(ex.left * down); ex.right = Math.max(0, ow - sw - ex.left);
    ex.top = Math.round(ex.top * down); ex.bottom = Math.max(0, oh - sh - ex.top);
    return { k: k, dw: dw, dh: dh, ox: ox, oy: oy, ex: ex, down: down, sw: sw, sh: sh, ow: sw + ex.left + ex.right, oh: sh + ex.top + ex.bottom };
  }

  // Nano Banana makes a fixed set of shapes. The frame is composed at the nearest one, the extra room split
  // evenly around it (also generated), and cropped back to the frame afterwards. In layout() px.
  function nanoPlan(L) {
    var r = L.ow / L.oh, best = null;
    NANO_RATIOS.forEach(function (q) { var d = Math.abs(Math.log((q[0] / q[1]) / r)); if (!best || d < best.d) best = { q: q, d: d }; });
    var R = best.q[0] / best.q[1], cw = L.ow, ch = L.oh;
    if (best.d > 0.004) { if (R > r) cw = Math.round(L.oh * R); else ch = Math.round(L.ow / R); }
    return { aspect: best.q[0] + ':' + best.q[1], cw: cw, ch: ch, px: Math.floor((cw - L.ow) / 2), py: Math.floor((ch - L.oh) / 2), fade: true };
  }

  // How far the model may paint into the photo on each generated side (and how wide the fade is), in
  // the units given by k: 3% of the photo's side, at least 8 px at 1x.
  function overlap(L, k) {
    var o = function (n, d) { return n > 0 ? Math.max(8, d * 0.03) * k : 0; };
    return { l: o(L.ex.left, L.sw), r: o(L.ex.right, L.sw), t: o(L.ex.top, L.sh), b: o(L.ex.bottom, L.sh) };
  }

  // The result is checked for shape, cropped from the composed shape back to the frame, the original
  // photo (img) pasted back over the middle (so its pixels cannot drift), and stored at most STORE_LONG on
  // the long side as a JPEG. Module-level since 2026-12-08: a run finishes with the editor closed.
  function finish(url, L, P, E, img) {
    return loadImg(url).then(function (gen) {
      var gw = gen.naturalWidth, gh = gen.naturalHeight;
      if (Math.abs(Math.log((gw / gh) / (P.cw / P.ch))) > 0.02) throw new Error(E.short + ' returned ' + gw + ' × ' + gh + ', not the shape it was asked for.');
      var g = gw / P.cw;                                  // result px per layout px
      var outW = L.ow * g, outH = L.oh * g, sc = Math.min(1, STORE_LONG / Math.max(outW, outH));
      var w = Math.round(outW * sc), h = Math.round(outH * sc);
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.drawImage(gen, P.px * g, P.py * g, outW, outH, 0, 0, w, h);
      var k = g * sc, rx = L.ex.left * k, ry = L.ex.top * k, rw = L.sw * k, rh = L.sh * k;
      if (P.cw === L.ow && P.ch === L.oh && !P.fade) {
        x.drawImage(img, rx, ry, rw, rh);                 // Firefly: its expand keeps the pixels; a hard paste
      } else {
        // Nano Banana: the original, faded over the strip the model was allowed to blend into
        var o = overlap(L, k), t = document.createElement('canvas'); t.width = Math.ceil(rw); t.height = Math.ceil(rh);
        var tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high'; tc.drawImage(img, 0, 0, rw, rh);
        tc.globalCompositeOperation = 'destination-in';
        [['l', 0, 0, o.l, 0], ['r', rw, 0, rw - o.r, 0], ['t', 0, 0, 0, o.t], ['b', 0, rh, 0, rh - o.b]].forEach(function (z) {
          if (!o[z[0]]) return;
          var gr = tc.createLinearGradient(z[1], z[2], z[3], z[4]); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
          tc.fillStyle = gr; tc.fillRect(0, 0, rw, rh);
        });
        x.drawImage(t, rx, ry);
      }
      var out = c.toDataURL('image/jpeg', 0.92);
      return loadImg(out).then(function (im) { return { url: out, img: im, w: w, h: h }; });
    });
  }

  function sidesText(ex) {
    var p = [], words = { top: 'above', bottom: 'below', left: 'on the left', right: 'on the right' };
    ['top', 'bottom', 'left', 'right'].forEach(function (s) { if (ex[s] > 0) p.push('<b>' + ex[s].toLocaleString() + ' px</b> ' + words[s]); });
    return p.join(' · ');
  }

  // ── the editor ──────────────────────────────────────────────────────────────────────────────────
  function open(opts) {
    css();
    if (OPEN) OPEN.close();
    var sizes = opts.sizes || [];
    var ctx = opts.owner ? opts : Object.assign({}, opts, { owner: 'photo:' + fprint(opts.src) });
    var prevFocus = document.activeElement;
    var engine = 'nano';
    try { var se = W.localStorage.getItem(ENGINE_LS); if (ENGINES[se]) engine = se; } catch (e) {}
    var ov = el('div', 'gf-ov');
    ov.innerHTML =
      '<div class="gf-in" role="dialog" aria-modal="true" aria-labelledby="gf-h" aria-describedby="gf-hp">' +
        '<div class="gf-hd"><div class="gf-tt"><h2 id="gf-h">Generative fill</h2>' +
        '<p id="gf-hp">Paints what the frame is missing around your photo. The photo itself is never changed.</p></div>' +
        '<button type="button" class="gf-x" data-k="close" aria-label="Close">' + ICON_X + '</button></div>' +
        '<div class="gf-st"><div class="gf-fr"><canvas></canvas><div class="gf-mg" hidden></div><div class="gf-ph"></div><div class="gf-fp" tabindex="0" role="slider" aria-label="Focal point"></div></div><div class="gf-cap" data-k="cap"></div></div>' +
        '<div class="gf-rl"><div class="gf-sc" data-k="scroll">' +
          '<div class="gf-sec" data-k="resSec" hidden><h3 class="gf-lb">Results<small data-k="resN"></small></h3><div class="gf-vs" data-k="res"></div></div>' +
          '<div class="gf-sec"><h3 class="gf-lb" id="gf-leng">Engine</h3><div class="gf-eng" role="radiogroup" aria-labelledby="gf-leng" data-k="eng">' +
            Object.keys(ENGINES).map(function (k) {
              var E = ENGINES[k];
              return '<button type="button" class="gf-eo" role="radio" data-eng="' + k + '" aria-checked="false"><span class="gf-dot"></span><b>' + E.name + '</b>' +
                (k === 'nano' ? '<span class="gf-pr" data-k="each">…</span>' : '<span></span>') +
                '<span class="gf-by">' + E.by + '</span><span class="gf-why" data-why hidden></span></button>';
            }).join('') + '</div></div>' +
          '<div class="gf-sec"><h3 class="gf-lb" id="gf-lsz">Size</h3><div class="gf-seg" role="group" aria-labelledby="gf-lsz" data-k="sizes"></div></div>' +
          '<div class="gf-sec"><h3 class="gf-lb">Framing</h3>' +
            '<div class="gf-rg"><label for="gf-scale">Photo size</label><input id="gf-scale" type="range" min="50" max="100" step="1" value="100" data-k="scale"><output for="gf-scale" data-k="scaleOut">Edge to edge</output></div>' +
            '<p class="gf-tx" data-k="scaleTx"></p>' +
            '<p class="gf-tx">Drag the <b>crosshair</b> onto what must stay in view. Drag the <b>photo</b> to choose where it sits.</p>' +
            '<div class="gf-row"><button type="button" class="gf-gh" data-k="centre">Centre the focus</button>' +
            '<button type="button" class="gf-gh" data-k="margins" aria-pressed="false">Copy margins</button></div></div>' +
          '<div class="gf-sec" data-k="guideSec"><h3 class="gf-lb"><label for="gf-guide">Describe the surroundings</label><small>Optional</small></h3>' +
            '<textarea id="gf-guide" class="gf-ta" data-k="guide" maxlength="400" placeholder="More sky, the lagoon running on to the horizon, no people"></textarea></div>' +
          '<div class="gf-sec"><h3 class="gf-lb" id="gf-lvr">Variations</h3><div class="gf-seg" role="group" aria-labelledby="gf-lvr" data-k="vars">' +
            '<button type="button" data-n="1" data-on="1" aria-label="1 variation">1</button><button type="button" data-n="2" aria-label="2 variations">2</button><button type="button" data-n="3" aria-label="3 variations">3</button></div>' +
            '<p class="gf-tx" data-k="varsTx"></p></div>' +
        '</div><div class="gf-ft">' +
          '<p class="gf-sum" data-k="sum"></p>' +
          '<div data-k="busy" hidden><div class="gf-bar"><i></i></div></div>' +
          '<p class="gf-msg" data-k="msg" role="status" aria-live="polite"></p>' +
          '<button type="button" class="gf-go" data-k="go">' + ICON_SPARK + '<span data-k="goTx">Generate</span></button>' +
          '<button type="button" class="gf-gh gf-bg" data-k="bg" hidden>Keep working in the background</button>' +
          '<div class="gf-two" data-k="useRow" hidden><button type="button" class="gf-gh" data-k="again">Try again</button><button type="button" class="gf-use" data-k="use">Use on 9:16</button></div>' +
        '</div></div>' +
      '</div>';
    document.body.appendChild(ov);
    var q = function (k) { return ov.querySelector('[data-k="' + k + '"]'); };
    var fr = ov.querySelector('.gf-fr'), cv = fr.querySelector('canvas'), ph = fr.querySelector('.gf-ph'), fp = fr.querySelector('.gf-fp'), mg = fr.querySelector('.gf-mg');
    var stage = ov.querySelector('.gf-st');

    var st = { img: null, pw: 1, ph: 1, size: null, scale: 1, fx: 0.5, fy: 0.5, ax: 0.5, ay: 0.5, vars: 1, margins: false,
      results: [], pick: 0, busy: false, run: null, said: {}, closed: false, per: {}, engine: engine, quote: null };
    // what this size's run (if any) says: running, ready with results, or failed
    function sync() {
      var r = st.size ? runFor(ctx.owner, st.size.key) : null;
      st.run = r; st.busy = !!(r && r.state === 'running');
      st.results = r && r.state === 'ready' ? r.results : []; st.pick = r ? (r.pick || 0) : 0;
    }

    // Per size, the framing and results are remembered while the editor is open.
    // A run keeps the framing it was started with, so reopening on it shows the same frame.
    function saveSize() { if (st.size) st.per[st.size.key] = { scale: st.scale, ax: st.ax, ay: st.ay }; }
    function useSize(key) {
      saveSize();
      st.size = sizes.find(function (z) { return z.key === key; }) || sizes[0];
      var r0 = runFor(ctx.owner, st.size.key), p = st.per[st.size.key] || (r0 && r0.frame);
      if (p) { st.scale = p.scale; st.ax = p.ax; st.ay = p.ay; if (!st.per[st.size.key] && p.fx != null) { st.fx = p.fx; st.fy = p.fy; } }
      else { st.scale = 1; st.ax = 0.5; st.ay = 0.5; }
      sync();
      // the focus is a property of the PHOTO, so it carries across sizes
      [].forEach.call(q('sizes').children, function (b) { if (b.dataset.key === st.size.key) { b.setAttribute('data-on', '1'); b.setAttribute('aria-pressed', 'true'); } else { b.removeAttribute('data-on'); b.setAttribute('aria-pressed', 'false'); } });
      q('use').textContent = 'Use on ' + st.size.label;
      q('scale').value = Math.round(st.scale * 100);
      fit(); draw(); panel();
    }

    sizes.forEach(function (z) {
      var b = el('button'); b.type = 'button'; b.dataset.key = z.key; b.textContent = z.label;
      b.title = z.W + ' × ' + Math.round(z.H) + ' (' + ratioLabel(z.W, z.H) + ')';
      b.onclick = function () { useSize(z.key); };   // another size can start while this one runs
      q('sizes').appendChild(b);
    });

    function setEngine(k) {
      st.engine = k;
      try { W.localStorage.setItem(ENGINE_LS, k); } catch (e) {}
      [].forEach.call(q('eng').children, function (b) { var on = b.dataset.eng === k; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
      draw(); panel(); refreshQuote();
    }
    [].forEach.call(q('eng').children, function (b) {
      b.onclick = function () { if (!st.busy) setEngine(b.dataset.eng); };
      b.onkeydown = function (e) {
        if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) < 0 || st.busy) return;
        e.preventDefault(); var ks = Object.keys(ENGINES), i = ks.indexOf(st.engine);
        setEngine(ks[(i + ks.length + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1)) % ks.length]);
        q('eng').querySelector('[aria-checked="true"]').focus();
      };
    });

    // The price comes from Higgsfield itself, never a number kept here.
    function refreshQuote() {
      if (!helper.ready('nano').ok) { st.quote = null; panel(); return; }   // priced even while Firefly is picked, so the choice is informed
      var n = st.vars;
      helper.quote(n).then(function (j) { if (n === st.vars) { st.quote = j; panel(); } }, function () { st.quote = { err: true }; panel(); });
    }

    // Fit the frame into the stage at its own aspect.
    function fit() {
      var F = st.size, r = stage.getBoundingClientRect(), pad = 64;
      var s = Math.min((r.width - pad) / F.W, (r.height - pad) / F.H);
      st.view = s;
      fr.style.width = Math.round(F.W * s) + 'px'; fr.style.height = Math.round(F.H * s) + 'px';
      cv.width = Math.round(F.W * s * (W.devicePixelRatio || 1)); cv.height = Math.round(F.H * s * (W.devicePixelRatio || 1));
    }

    // The bands roughed in: a blurred, dimmed stretch of the photo. Used by the preview and, for Nano
    // Banana, as the starting picture under the mask (it gives the model the colours to continue).
    function rough(c, w, h, px, py, fw, fh, L, blurPx) {
      var cover = Math.max(fw / st.pw, fh / st.ph) * 1.12;
      c.save(); c.filter = 'blur(' + blurPx + 'px) saturate(.85) brightness(.82)';
      c.drawImage(st.img, px + (fw - st.pw * cover) / 2, py + (fh - st.ph * cover) / 2, st.pw * cover, st.ph * cover);
      c.restore();
    }

    function draw() {
      if (!st.img || st.closed) return;
      sync();
      var F = st.size, L = layout(st), c = cv.getContext('2d'), s = cv.width / F.W;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      var res = st.results[st.pick];
      if (res && res.img) {
        c.drawImage(res.img, 0, 0, cv.width, cv.height);
      } else {
        rough(c, cv.width, cv.height, 0, 0, F.W * s, F.H * s, L, Math.round(56 * s));
        c.drawImage(st.img, L.ox * s, L.oy * s, L.dw * s, L.dh * s);
      }
      var v = st.view;
      ph.style.left = (L.ox * v) + 'px'; ph.style.top = (L.oy * v) + 'px'; ph.style.width = (L.dw * v) + 'px'; ph.style.height = (L.dh * v) + 'px';
      ph.style.display = res ? 'none' : '';
      var free = (L.dw < F.W - 0.5) || (L.dh < F.H - 0.5);
      if (free) ph.removeAttribute('data-fixed'); else ph.setAttribute('data-fixed', '1');
      fp.style.left = ((L.ox + st.fx * L.dw) * v) + 'px'; fp.style.top = ((L.oy + st.fy * L.dh) * v) + 'px';
      fp.setAttribute('aria-valuetext', Math.round(st.fx * 100) + '% across, ' + Math.round(st.fy * 100) + '% down');
      fp.style.display = res ? 'none' : '';
      fr.querySelectorAll('.gf-band').forEach(function (b) { b.remove(); });
      if (!res) {
        var bands = [];
        if (L.oy > 1) bands.push([0, 0, F.W, L.oy]);
        if (F.H - L.oy - L.dh > 1) bands.push([0, L.oy + L.dh, F.W, F.H - L.oy - L.dh]);
        if (L.ox > 1) bands.push([0, L.oy, L.ox, L.dh]);
        if (F.W - L.ox - L.dw > 1) bands.push([L.ox + L.dw, L.oy, F.W - L.ox - L.dw, L.dh]);
        bands.forEach(function (b) {
          if (b[2] * v < 150 || b[3] * v < 34) return;
          var d = el('div', 'gf-band', '<span>' + ICON_SPARK.replace('class="gf-i" ', '') + ENGINES[st.engine].short + ' fills this</span>');
          d.style.left = b[0] * v + 'px'; d.style.top = b[1] * v + 'px'; d.style.width = b[2] * v + 'px'; d.style.height = b[3] * v + 'px';
          fr.appendChild(d);
        });
      }
      if (st.margins && F.pad) {
        mg.hidden = false;
        mg.style.top = F.pad[0] * v + 'px'; mg.style.right = F.pad[1] * v + 'px'; mg.style.bottom = F.pad[2] * v + 'px'; mg.style.left = F.pad[3] * v + 'px';
      } else mg.hidden = true;
      q('cap').textContent = st.size.label + ' · ' + F.W + ' × ' + Math.round(F.H) + (res ? ' · variation ' + (st.pick + 1) : '');
    }

    function panel() {
      if (!st.img || st.closed) return;
      sync();
      var L = layout(st), pct = Math.round(st.scale * 100), F = st.size, E = ENGINES[st.engine], nano = st.engine === 'nano';
      var wide = st.pw / st.ph > F.W / F.H, same = Math.abs(st.pw / st.ph - F.W / F.H) < 0.01;
      q('scaleOut').textContent = pct === 100 ? 'Edge to edge' : pct + '%';
      q('scaleTx').textContent = pct === 100
        ? (same ? 'The photo already has this shape.' : 'The photo spans the full ' + (wide ? 'width' : 'height') + '. ' + E.short + ' fills ' + (wide ? 'above and below' : 'the left and right') + '.')
        : 'Smaller than the frame, so ' + E.short + ' fills every side.';
      var none = !(L.ex.left || L.ex.right || L.ex.top || L.ex.bottom);
      // engines: availability on each option
      [].forEach.call(q('eng').children, function (b) {
        var rd = helper.ready(b.dataset.eng), w = b.querySelector('[data-why]');
        if (rd.ok || rd.wait || rd.off) { w.hidden = true; b.removeAttribute('data-off'); } else { w.hidden = false; w.innerHTML = rd.why; b.setAttribute('data-off', '1'); }
        b.disabled = st.busy;
      });
      var qe = q('each');
      qe.textContent = st.quote && st.quote.each != null ? credits(st.quote.each) + ' each' : st.quote && st.quote.err ? 'Price unavailable' : helper.ready('nano').ok ? 'Pricing…' : 'Credits';
      q('guideSec').hidden = !nano;
      q('varsTx').textContent = nano ? 'Each variation is its own Nano Banana generation, priced on the button.' : 'Each variation is one Firefly generation on your Adobe account.';
      q('sum').innerHTML = none ? 'The photo already fills this frame.' :
        'Adds ' + sidesText(L.ex) + (nano ? '' : ' · <b>' + L.ow.toLocaleString() + ' × ' + L.oh.toLocaleString() + '</b> px' + (L.down < 1 ? ', reduced to Firefly’s 4096 px limit' : ''));
      var has = st.results.length > 0, rd = helper.ready(st.engine);
      q('resSec').hidden = !has;
      q('resN').textContent = has ? E.short + ' · ' + st.results.length + (st.results.length === 1 ? ' variation' : ' variations') : '';
      var full = !st.busy && running().length >= MAX_RUNNING;
      q('go').hidden = has || st.busy; q('useRow').hidden = !has; q('bg').hidden = !st.busy;
      var priced = !nano || (st.quote && st.quote.credits != null);
      q('goTx').innerHTML = nano ? (st.quote && st.quote.credits != null ? 'Generate <em>· ' + credits(st.quote.credits) + '</em>' : 'Generate') : 'Generate with Firefly';
      q('again').textContent = nano && st.quote && st.quote.credits != null ? 'Again · ' + credits(st.quote.credits) : 'Try again';
      q('go').disabled = st.busy || none || !rd.ok || !priced || full;
      q('again').disabled = st.busy || !rd.ok || !priced || full; q('use').disabled = st.busy || !has;
      q('busy').hidden = !st.busy;
      [].forEach.call(ov.querySelectorAll('.gf-rl input, [data-k="vars"] button, [data-k="centre"], .gf-ta'), function (b) { b.disabled = st.busy; });
      if (st.busy) msg((st.run.step || 'Working') + '… ' + Math.round((Date.now() - st.run.t0) / 1000) + 's. You can close this: it keeps going, and shows in the corner.');
      else if (st.run && st.run.state === 'failed') msg(plain(st.run.err), true, true);
      else if (has && !st.said[st.run.id]) { st.said[st.run.id] = 1; msg((st.run.took ? 'Done in ' + st.run.took + 's. ' : '') + 'Pick a variation, then use it.'); }
      else if (full) msg('Three runs are already going. Wait for one to finish.', false, false, 1);
      else if (!has) {
        // a message about the editor's own state is replaced as the state changes; a run's outcome stays
        if (rd.off || rd.wait) msg(rd.why, rd.off, true, 1);
        else if (!rd.ok) msg('Pick the other engine, or set this one up as its card says.', false, false, 1);
        else if (none) msg('Pick another size, or make the photo smaller.', false, false, 1);
        else if (st.msgState) msg('', false, false, 1);
      }
      var box = q('res'); box.innerHTML = '';
      st.results.forEach(function (r, i) {
        var b = el('button', 'gf-v'); b.type = 'button'; b.setAttribute('aria-label', 'Variation ' + (i + 1)); b.setAttribute('aria-pressed', String(i === st.pick));
        if (i === st.pick) b.setAttribute('data-on', '1');
        var im = el('img'); im.alt = ''; im.src = r.url; b.appendChild(im); b.appendChild(el('span', '', String(i + 1)));
        b.onclick = function () { if (st.run) st.run.pick = i; draw(); panel(); };
        box.appendChild(b);
      });
    }
    function msg(t, bad, html, state) { var m = q('msg'); if (html) m.innerHTML = t; else m.textContent = t; if (bad) m.setAttribute('data-bad', '1'); else m.removeAttribute('data-bad'); st.msgState = !!state; }

    // ── gestures (pointer events, never native DnD) ──
    function frameXY(e) { var r = fr.getBoundingClientRect(); return { x: (e.clientX - r.left) / st.view, y: (e.clientY - r.top) / st.view }; }
    function drag(target, onMove) {
      target.addEventListener('pointerdown', function (e) {
        if (st.busy || st.results[st.pick]) return;
        e.preventDefault(); e.stopPropagation();
        target.setPointerCapture(e.pointerId); target.setAttribute('data-drag', '1');
        var start = frameXY(e), L0 = layout(st), s0 = { fx: st.fx, fy: st.fy, ax: st.ax, ay: st.ay };
        function mv(ev) { onMove(frameXY(ev), start, L0, s0); draw(); panel(); }
        function up() { target.removeEventListener('pointermove', mv); target.removeEventListener('pointerup', up); target.removeEventListener('pointercancel', up); target.removeAttribute('data-drag'); }
        target.addEventListener('pointermove', mv); target.addEventListener('pointerup', up); target.addEventListener('pointercancel', up);
      });
    }
    // crosshair: moves the focus over the photo; the photo stays still
    drag(fp, function (p, s, L0) {
      st.fx = clamp((p.x - L0.ox) / L0.dw, 0, 1); st.fy = clamp((p.y - L0.oy) / L0.dh, 0, 1);
      var F = st.size; st.ax = (L0.ox + st.fx * L0.dw) / F.W; st.ay = (L0.oy + st.fy * L0.dh) / F.H;
    });
    // photo: moves the photo along its free axis (the anchor follows the focus)
    drag(ph, function (p, s, L0, s0) {
      var F = st.size;
      st.ax = clamp(s0.ax + (p.x - s.x) / F.W, 0, 1); st.ay = clamp(s0.ay + (p.y - s.y) / F.H, 0, 1);
      var L = layout(st); st.ax = (L.ox + st.fx * L.dw) / F.W; st.ay = (L.oy + st.fy * L.dh) / F.H;
    });
    fp.addEventListener('keydown', function (e) {
      var d = e.shiftKey ? 0.05 : 0.01, k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(k) < 0 || st.busy) return;
      e.preventDefault();
      if (k === 'ArrowLeft') st.fx = clamp(st.fx - d, 0, 1); if (k === 'ArrowRight') st.fx = clamp(st.fx + d, 0, 1);
      if (k === 'ArrowUp') st.fy = clamp(st.fy - d, 0, 1); if (k === 'ArrowDown') st.fy = clamp(st.fy + d, 0, 1);
      draw(); panel();
    });

    q('scale').addEventListener('input', function (e) { st.scale = e.target.value / 100; draw(); panel(); });
    q('centre').onclick = function () { st.ax = 0.5; st.ay = 0.5; draw(); panel(); };
    q('margins').onclick = function () { st.margins = !st.margins; q('margins').setAttribute('aria-pressed', String(st.margins)); draw(); };
    q('margins').title = 'Show where the ad’s copy sits on this size';
    [].forEach.call(q('vars').children, function (b) {
      b.onclick = function () {
        st.vars = +b.dataset.n;
        [].forEach.call(q('vars').children, function (x) { if (x === b) x.setAttribute('data-on', '1'); else x.removeAttribute('data-on'); x.setAttribute('aria-pressed', String(x === b)); });
        refreshQuote(); panel();
      };
      b.setAttribute('aria-pressed', String(b.dataset.n === '1'));
    });

    // ── generate ──
    function body(L) {
      if (st.engine !== 'nano') {
        var c = document.createElement('canvas'); c.width = L.sw; c.height = L.sh;
        c.getContext('2d').drawImage(st.img, 0, 0, L.sw, L.sh);
        return { req: { image: c.toDataURL('image/jpeg', 0.95), w: L.sw, h: L.sh, expand: L.ex, variations: st.vars },
          plan: { cw: L.ow, ch: L.oh, px: 0, py: 0 } };
      }
      // The whole frame at the model's nearest shape, the photo placed, and a mask of what to paint.
      // The bands are PREFILLED BY SMEARING THE PHOTO'S OUTER PIXELS outward: the model gets the colours
      // to continue and no scene to copy. (A blurred copy of the whole photo here came back as a second,
      // sharpened lagoon, 2026-11-20.) The mask reaches a little into the photo on each generated side
      // (OVERLAP) so the model blends across the edge; finish() fades the original over that strip.
      var P = nanoPlan(L), u = Math.min(1, NANO_UP / Math.max(P.cw, P.ch));
      var w = Math.round(P.cw * u), h = Math.round(P.ch * u);
      var x0 = (P.px + L.ex.left) * u, y0 = (P.py + L.ex.top) * u, pw = L.sw * u, phh = L.sh * u;
      var cnv = document.createElement('canvas'); cnv.width = w; cnv.height = h;
      var cx = cnv.getContext('2d'); cx.imageSmoothingQuality = 'high';
      smear(cx, w, h, x0, y0, pw, phh);
      var ov = overlap(L, u), msk = document.createElement('canvas'); msk.width = w; msk.height = h;
      var mx = msk.getContext('2d'); mx.fillStyle = '#fff'; mx.fillRect(0, 0, w, h);
      mx.fillStyle = '#000';
      mx.fillRect(Math.ceil(x0 + ov.l), Math.ceil(y0 + ov.t), Math.floor(pw - ov.l - ov.r) - 1, Math.floor(phh - ov.t - ov.b) - 1);
      return { req: { engine: 'nano', canvas: cnv.toDataURL('image/jpeg', 0.94), mask: msk.toDataURL('image/png'), aspect: P.aspect,
        resolution: NANO_RES, prompt: q('guide').value.trim(), variations: st.vars }, plan: P };
    }

    // The prefill: the photo, its outer rows and columns stretched to the canvas edges (softened), and the
    // photo's average colour under the corners.
    function smear(cx, w, h, x0, y0, pw, phh) {
      var a = document.createElement('canvas'); a.width = a.height = 1;
      var ac = a.getContext('2d'); ac.drawImage(st.img, 0, 0, 1, 1); var d = ac.getImageData(0, 0, 1, 1).data;
      cx.fillStyle = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; cx.fillRect(0, 0, w, h);
      var I = st.img, sx = I.naturalWidth / pw, sy = I.naturalHeight / phh, e = 2;   // the 2 outermost display px
      cx.save(); cx.filter = 'blur(' + Math.max(2, Math.round(Math.max(w, h) / 220)) + 'px)';
      if (y0 > 0) cx.drawImage(I, 0, 0, I.naturalWidth, e * sy, x0, 0, pw, y0 + 1);
      if (y0 + phh < h) cx.drawImage(I, 0, I.naturalHeight - e * sy, I.naturalWidth, e * sy, x0, y0 + phh - 1, pw, h - y0 - phh + 1);
      if (x0 > 0) cx.drawImage(I, 0, 0, e * sx, I.naturalHeight, 0, y0, x0 + 1, phh);
      if (x0 + pw < w) cx.drawImage(I, I.naturalWidth - e * sx, 0, e * sx, I.naturalHeight, x0 + pw - 1, y0, w - x0 - pw + 1, phh);
      cx.restore();
      cx.drawImage(I, x0, y0, pw, phh);
    }

    // Generate hands the run to the page's run list and the editor only shows it: it can be closed at once.
    function generate() {
      var L = layout(st), B = body(L), E = ENGINES[st.engine];
      if (running().length >= MAX_RUNNING) { msg('Three runs are already going. Wait for one to finish.', true); return; }
      saveSize();
      var frame = { scale: st.scale, ax: st.ax, ay: st.ay, fx: st.fx, fy: st.fy };
      startRun(ctx, st.size, st.engine, st.vars, B.req, { L: L, P: B.plan }, st.img).then(function (r) { r.frame = frame; }, function (e) { msg(e.message, true); });
      var r0 = runFor(ctx.owner, st.size.key); if (r0) r0.frame = frame;
      q('scroll').scrollTop = 0;
      try { q('bg').focus(); } catch (e) {}
    }

    q('go').onclick = generate;
    q('again').onclick = generate;
    q('use').onclick = function () {
      if (!st.run || !st.results[st.pick]) return;
      try { applyRun(st.run, st.pick); } catch (e) { msg(e.message || ('Could not place it: ' + e), true); return; }
      close();
    };
    // Closing never stops a run: it carries on in the page and shows in the tray.
    function close() {
      if (st.closed) return;
      st.closed = true; ov.remove(); W.removeEventListener('resize', onResize); document.removeEventListener('keydown', onKey, true);
      var i = SUBS.indexOf(onRuns); if (i >= 0) SUBS.splice(i, 1);
      clearInterval(tick);
      if (OPEN === handle) OPEN = null;
      tray();
      try { prevFocus && prevFocus.focus && prevFocus.focus(); } catch (e) {}
    }
    q('close').onclick = close;
    q('bg').onclick = close;
    ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
    function onRuns() { draw(); panel(); }
    SUBS.push(onRuns);
    var tick = setInterval(function () { if (st.busy) panel(); }, 1000);
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') {   // keep focus inside the dialog
        var f = [].filter.call(ov.querySelectorAll('button,input,textarea,[tabindex="0"]'), function (n) { return !n.disabled && n.offsetParent && n.tabIndex >= 0; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    }
    function onResize() { fit(); draw(); }
    document.addEventListener('keydown', onKey, true);
    W.addEventListener('resize', onResize);

    loadImg(opts.src).then(function (img) {
      st.img = img; st.pw = img.naturalWidth; st.ph = img.naturalHeight;
      // open on the requested size, else the first in PRIORITY whose shape is not the photo's (the 9:16 Story first)
      var start = opts.start;
      if (!start) {
        var pa = st.pw / st.ph;
        var pick = ['st', 'ls', 'pt', 'bn', 'sq'].map(function (k) { return sizes.find(function (z) { return z.key === k; }); })
          .filter(Boolean).find(function (z) { return Math.abs(Math.log((z.W / z.H) / pa)) > 0.02; });
        start = pick && pick.key;
      }
      useSize(start || sizes[0].key);
      setEngine(st.engine);
      helper.probe().then(function () { panel(); refreshQuote(); });
      try { fp.focus(); } catch (e) {}
    }, function (e) { msg(e.message, true); });

    var handle = { close: close };
    OPEN = handle; tray();
    return handle;
  }


  // ── ADD PEOPLE (2026-12-24, by request: "add the feature from CASV where theres a ready button to add
  // people in the photo") ────────────────────────────────────────────────────────────────────────────
  // CASV's Add people to this photo, on a CAS photo: the same prompt (tools/genfill/people.py), engine and
  // price. The run is an ordinary run of this file (background, tray, reload, only on the photo it started
  // from), under the pseudo-size 'people'. The WHOLE photo is sent, at the nearest shape the model makes
  // (nanoPlan, the extra rows smeared and cropped off again), so it comes back in the photo's own frame.
  var PEOPLE = { key: 'people', label: 'Add people' };
  function smearInto(cx, I, w, h, x0, y0, pw, phh) {
    var sx = I.naturalWidth / pw, sy = I.naturalHeight / phh, e = 2;   // the 2 outermost display px
    if (y0 > 0) cx.drawImage(I, 0, 0, I.naturalWidth, e * sy, x0, 0, pw, y0 + 1);
    if (y0 + phh < h) cx.drawImage(I, 0, I.naturalHeight - e * sy, I.naturalWidth, e * sy, x0, y0 + phh - 1, pw, h - y0 - phh + 1);
    if (x0 > 0) cx.drawImage(I, 0, 0, e * sx, I.naturalHeight, 0, y0, x0 + 1, phh);
    if (x0 + pw < w) cx.drawImage(I, I.naturalWidth - e * sx, 0, e * sx, I.naturalHeight, x0 + pw - 1, y0, w - x0 - pw + 1, phh);
    cx.drawImage(I, x0, y0, pw, phh);
  }
  function peopleBody(img, note) {
    var P = nanoPlan({ ow: img.naturalWidth, oh: img.naturalHeight }), u = Math.min(1, NANO_UP / Math.max(P.cw, P.ch));
    var c = document.createElement('canvas'); c.width = Math.round(P.cw * u); c.height = Math.round(P.ch * u);
    var x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    smearInto(x, img, c.width, c.height, P.px * u, P.py * u, img.naturalWidth * u, img.naturalHeight * u);
    return { req: { image: c.toDataURL('image/jpeg', 0.95), w: c.width, h: c.height, aspect: P.aspect, note: note }, plan: P };
  }

  // Where the model changed the photo: 0-255 per pixel at most 640 wide. A strong change (someone standing
  // there) is the seed, and grows a short way into the faint change around it (a contact shadow). An even
  // shift of tone over the whole picture is measured and ignored. null = it changed too much to tell.
  function changed(a, b, w, h) {
    var n = w * h, i, k, off = [0, 0, 0];
    for (k = 0; k < 3; k++) { var hist = new Uint32Array(511), sum = 0; for (i = 0; i < n; i++) hist[b[i * 4 + k] - a[i * 4 + k] + 255]++; for (i = 0; i < 511; i++) { sum += hist[i]; if (sum >= n / 2) { off[k] = i - 255; break; } } }
    var d = new Uint8Array(n);
    for (i = 0; i < n; i++) d[i] = Math.min(255, Math.max(Math.abs(b[i * 4] - a[i * 4] - off[0]), Math.abs(b[i * 4 + 1] - a[i * 4 + 1] - off[1]), Math.abs(b[i * 4 + 2] - a[i * 4 + 2] - off[2])));
    var keep = new Uint8Array(n), seen = new Uint8Array(n), min = Math.max(12, n * 0.00015), front = [];
    for (i = 0; i < n; i++) {
      if (seen[i] || d[i] < 34) continue;
      var blob = [i], q = 0; seen[i] = 1;
      while (q < blob.length) {
        var p = blob[q++], px = p % w;
        [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w].forEach(function (z) { if (z >= 0 && z < n && !seen[z] && d[z] >= 34) { seen[z] = 1; blob.push(z); } });
      }
      if (blob.length >= min) blob.forEach(function (z) { keep[z] = 1; front.push(z); });
    }
    for (var step = 0, reach = Math.round(w / 24); step < reach; step++) {
      var next = [];
      front.forEach(function (p) { var px = p % w; [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w].forEach(function (z) { if (z >= 0 && z < n && !keep[z] && d[z] >= 12) { keep[z] = 1; next.push(z); } }); });
      front = next; if (!front.length) break;
    }
    // numbered, area by area, each with its box
    var areas = [], lab = new Uint16Array(n), on = 0;
    for (i = 0; i < n; i++) {
      if (!keep[i] || lab[i]) continue;
      var id = areas.length + 1, st = [i], x0 = w, y0 = h, x1 = 0, y1 = 0; lab[i] = id;
      while (st.length) {
        var c = st.pop(), cx = c % w, cy = (c - cx) / w; on++;
        x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
        [cx > 0 ? c - 1 : -1, cx < w - 1 ? c + 1 : -1, c - w, c + w].forEach(function (z) { if (z >= 0 && z < n && keep[z] && !lab[z]) { lab[z] = id; st.push(z); } });
      }
      areas.push({ id: id, x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h, off: false, there: false });
    }
    return { lab: lab, areas: areas, share: on / n };
  }

  // The picture back in the photo's own frame, and the ORIGINAL PIXELS kept wherever nobody was added: the
  // model repaints the whole photo, so without this the building, and anyone already there, would be a
  // near copy. Only the changed areas, softened at the edge, are taken from it.
  // ANYONE ALREADY THERE STAYS. The prompt asks for it and is not enough (first real run, 2026-12-24: a man
  // on a path came back as a couple), so an area that touches someone the helper found (`who`) is dropped
  // (`there`), and the designer can put any other area back too (`off`).
  // A change with nobody in it (`added`: a window frame redrawn a pixel over) starts put back as well.
  function finishPeople(url, P, img, who, added) {
    return loadImg(url).then(function (gen) {
      var gw = gen.naturalWidth, gh = gen.naturalHeight, iw = img.naturalWidth, ih = img.naturalHeight;
      if (Math.abs(Math.log((gw / gh) / (P.cw / P.ch))) > 0.03) throw new Error('Nano Banana returned ' + gw + ' × ' + gh + ', not the shape it was asked for.');
      var fx = gw / P.cw, fy = gh / P.ch, crop = [P.px * fx, P.py * fy, iw * fx, ih * fy];
      var sc = Math.min(1, STORE_LONG / Math.max(iw, ih)), w = Math.round(iw * sc), h = Math.round(ih * sc);
      function plate(W0, H0, draw) { var c = document.createElement('canvas'); c.width = W0; c.height = H0; var x = c.getContext('2d', { willReadFrequently: W0 <= 640 }); x.imageSmoothingQuality = 'high'; draw(x); return c; }
      var ms = Math.min(1, 640 / Math.max(w, h)), mw = Math.max(1, Math.round(w * ms)), mh = Math.max(1, Math.round(h * ms));
      var small = function (draw) { return plate(mw, mh, function (x) { x.filter = 'blur(1.5px)'; draw(x); }).getContext('2d').getImageData(0, 0, mw, mh).data; };
      var ch = changed(small(function (x) { x.drawImage(img, 0, 0, mw, mh); }), small(function (x) { x.drawImage(gen, crop[0], crop[1], crop[2], crop[3], 0, 0, mw, mh); }), mw, mh);
      var grow = Math.max(3, Math.round(mw / 110));      // about 1% of the photo, so the join falls on unchanged ground
      function touch(boxes, grow, f) { (boxes || []).forEach(function (b) {   // helper boxes are in the picture that was sent
        var x0 = Math.floor((b[0] * P.cw - P.px) / iw * mw) - grow, x1 = Math.ceil(((b[0] + b[2]) * P.cw - P.px) / iw * mw) + grow;
        var y0 = Math.floor((b[1] * P.ch - P.py) / ih * mh) - grow, y1 = Math.ceil(((b[1] + b[3]) * P.ch - P.py) / ih * mh) + grow;
        for (var y = Math.max(0, y0); y < Math.min(mh, y1); y++) for (var x = Math.max(0, x0); x < Math.min(mw, x1); x++) { var l = ch.lab[y * mw + x]; if (l) f(ch.areas[l - 1]); }
      }); }
      touch(who, grow, function (a) { a.there = true; });
      if (added) { ch.areas.forEach(function (a) { a.off = true; }); touch(added, 0, function (a) { a.off = false; }); }
      var res = { w: w, h: h, areas: ch.areas, checked: !!who, whole: ch.share > 0.5 };
      res.compose = function () {
        var on = ch.areas.map(function (a) { return !a.off && !a.there; });
        var out = plate(w, h, function (x) {
          x.drawImage(img, 0, 0, w, h);
          if (on.indexOf(true) < 0) return;
          var hard = plate(mw, mh, function (m) { var id = m.createImageData(mw, mh); for (var i = 0; i < ch.lab.length; i++) id.data[i * 4 + 3] = ch.lab[i] && on[ch.lab[i] - 1] ? 255 : 0; m.putImageData(id, 0, 0); });
          var soft = plate(mw, mh, function (m) { m.filter = 'blur(2px)'; for (var a = 0; a < 16; a++) m.drawImage(hard, Math.cos(a * Math.PI / 8) * grow, Math.sin(a * Math.PI / 8) * grow); m.drawImage(hard, 0, 0); });
          x.drawImage(plate(w, h, function (m) { m.drawImage(soft, 0, 0, w, h); m.globalCompositeOperation = 'source-in'; m.drawImage(gen, crop[0], crop[1], crop[2], crop[3], 0, 0, w, h); }), 0, 0);
        });
        res.url = out.toDataURL('image/jpeg', 0.94); res.any = on.indexOf(true) >= 0;
        return loadImg(res.url).then(function (im) { res.img = im; return res; });
      };
      return res.compose();
    });
  }

  // opts: { owner, title, kind, src, current(), onApply('people', url), used } — `used` says which sizes show it
  function openPeople(ctx) {
    css();
    if (OPEN) OPEN.close();
    var prevFocus = document.activeElement, closed = false, img = null, quote = null, view = 'after', note = '';
    var ov = el('div', 'gf-ov');
    ov.innerHTML =
      '<div class="gf-in" role="dialog" aria-modal="true" aria-labelledby="gp-h" aria-describedby="gp-hp">' +
        '<div class="gf-hd"><div class="gf-tt"><h2 id="gp-h">Add people to this photo</h2>' +
        '<p id="gp-hp">Paints people in, already in the middle of what they are doing. Anyone already in the photo stays as they are.</p></div>' +
        '<button type="button" class="gf-x" data-k="close" aria-label="Close">' + ICON_X + '</button></div>' +
        '<div class="gf-st"><img class="gf-pp" alt="" data-k="pic"><div class="gf-ars" data-k="areas"></div><div class="gf-cap gf-cap-o" data-k="cap"></div></div>' +
        '<div class="gf-rl"><div class="gf-sc" data-k="scroll">' +
          '<div class="gf-sec" data-k="cmp" hidden><h3 class="gf-lb" id="gp-lc">Compare</h3><div class="gf-seg" role="group" aria-labelledby="gp-lc" data-k="views">' +
            '<button type="button" data-v="before">Before</button><button type="button" data-v="after">With people</button></div><p class="gf-tx" data-k="chk"></p></div>' +
          '<div class="gf-sec"><h3 class="gf-lb"><label for="gp-note">Who and what</label><small>Optional</small></h3>' +
            '<textarea id="gp-note" class="gf-ta" data-k="note" maxlength="300" placeholder="A couple having coffee on the terrace"></textarea>' +
            '<p class="gf-tx">Left empty: two to four people, chatting, sitting or enjoying the view. Always people who don’t exist, so don’t name anyone.</p></div>' +
          '<div class="gf-sec"><h3 class="gf-lb">Where it shows</h3><p class="gf-tx" data-k="used"></p></div>' +
        '</div><div class="gf-ft">' +
          '<p class="gf-sum" data-k="sum">Nano Banana 2.1 (Google), paid from the Higgsfield balance on this computer.</p>' +
          '<div data-k="busy" hidden><div class="gf-bar"><i></i></div></div>' +
          '<p class="gf-msg" data-k="msg" role="status" aria-live="polite"></p>' +
          '<button type="button" class="gf-go" data-k="go">' + ICON_SPARK + '<span data-k="goTx">Add people</span></button>' +
          '<button type="button" class="gf-gh gf-bg" data-k="bg" hidden>Keep working in the background</button>' +
          '<div class="gf-two" data-k="useRow" hidden><button type="button" class="gf-gh" data-k="again">Try again</button><button type="button" class="gf-use" data-k="use">Use this photo</button></div>' +
        '</div></div>' +
      '</div>';
    document.body.appendChild(ov);
    var q = function (k) { return ov.querySelector('[data-k="' + k + '"]'); };
    q('used').textContent = ctx.used || '';
    function run() { return runFor(ctx.owner, PEOPLE.key); }
    function msg(t, bad) { var m = q('msg'); if (m._t === t) return; m._t = t; m.innerHTML = t; if (bad) m.setAttribute('data-bad', '1'); else m.removeAttribute('data-bad'); }
    function panel() {
      if (closed || !img) return;
      var r = run(), busy = !!(r && r.state === 'running'), res = r && r.state === 'ready' ? r.results[0] : null;
      var rd = helper.ready('people'), full = !busy && running().length >= MAX_RUNNING, price = quote && quote.credits != null ? credits(quote.credits) : '';
      var src = res && view === 'after' ? res.url : ctx.src;
      if (q('pic').getAttribute('src') !== src) q('pic').src = src;
      q('pic').alt = res && view === 'after' ? 'The photo with people added' : 'The photo as it is now';
      q('cap').textContent = res ? (view === 'after' ? 'With people' : 'Before') : '';
      q('cmp').hidden = !res;
      [].forEach.call(q('views').children, function (b) { var on = b.dataset.v === view; if (on) b.setAttribute('data-on', '1'); else b.removeAttribute('data-on'); b.setAttribute('aria-pressed', String(on)); });
      if (res) {
        var left = res.areas.filter(function (a) { return a.there; }).length, mine = res.areas.filter(function (a) { return !a.there; });
        q('chk').textContent = !res.areas.length ? 'No change was found in this photo. Try again, and say where the people should be.'
          : !mine.length ? 'Nano Banana painted over someone who was already in the photo, so nothing was kept. Try again, and say where the new people should be.'
          : (left ? 'A change that touched someone already in the photo was left out. ' : '') + (res.whole ? 'Nano Banana redrew most of this photo. Check the building against Before. ' : '')
            + 'Each outline is a change; the rest is your original photo. Click one to put the original back there, or a dashed one to use it. '
            + (res.checked ? 'Check hands and faces, and that nobody already there was swapped.' : 'This computer could not look for people already in the photo, so compare them with Before yourself.');
      }
      place(res);
      q('go').hidden = busy || !!res; q('bg').hidden = !busy; q('useRow').hidden = !res; q('busy').hidden = !busy;
      q('goTx').innerHTML = 'Add people' + (price ? ' <em>· ' + price + '</em>' : ''); q('again').textContent = 'Try again' + (price ? ' · ' + price : '');
      q('go').disabled = q('again').disabled = !rd.ok || !price || full; q('use').disabled = !res || !res.any; q('note').disabled = busy;
      if (busy) msg(plain(r.step || 'Working') + '… ' + Math.round((Date.now() - r.t0) / 1000) + 's, usually about a minute. You can close this: it keeps going, and shows in the corner.');
      else if (q('msg')._keep) return;
      else if (r && r.state === 'failed') msg('The people could not be added. ' + plain(r.err), true);
      else if (!rd.ok) msg(rd.why, !rd.wait);
      else if (full) msg('Three runs are already going. Wait for one to finish.');
      else if (quote && quote.err) msg('No price came back from Higgsfield, so nothing can be started. Close this and try again. ' + plain(quote.err), true);
      else if (!price) msg('Asking Higgsfield for the price…');
      else msg(res ? 'Undo brings the original back after you use it, until you close or reload CAS.' : '');
    }
    // one button per change, over the picture, which is centred in the stage and scaled to fit
    function place(res) {
      var box = q('areas'), pic = q('pic'), on = !!res && view === 'after' ? res.areas.filter(function (a) { return !a.there; }) : [];
      if (box._res !== res || box.children.length !== on.length) {
        box._res = res; box.innerHTML = '';
        on.forEach(function (a, i) {
          var b = el('button', 'gf-ar'); b.type = 'button';
          b.onclick = function () { a.off = !a.off; res.compose().then(panel); panel(); };
          b._a = a; b._n = i + 1; box.appendChild(b);
        });
      }
      [].forEach.call(box.children, function (b) {
        var a = b._a, p = 0.012, W0 = pic.offsetWidth, H0 = pic.offsetHeight, x = Math.max(0, a.x - p), y = Math.max(0, a.y - p);
        b.style.left = pic.offsetLeft + x * W0 + 'px'; b.style.top = pic.offsetTop + y * H0 + 'px';
        b.style.width = (Math.min(1, a.x + a.w + p) - x) * W0 + 'px'; b.style.height = (Math.min(1, a.y + a.h + p) - y) * H0 + 'px';
        b.setAttribute('aria-pressed', String(!a.off)); b.title = a.off ? 'The original is back here. Click to use the change again' : 'Click to put the original back here';
        b.setAttribute('aria-label', 'Change ' + b._n + (a.off ? ', original put back' : ', used'));
      });
    }
    function ask() {
      helper.probe().then(function () {
        panel(); if (!helper.ready('people').ok) return;
        helper.quote(1).then(function (j) { quote = j; panel(); }, function (e) { quote = { err: e.message || String(e) }; panel(); });
      });
    }
    function go() {
      if (running().length >= MAX_RUNNING) return;
      note = q('note').value.trim(); view = 'after'; q('msg')._keep = false;
      var B = peopleBody(img, note);
      startRun(ctx, { key: PEOPLE.key, label: PEOPLE.label, W: img.naturalWidth, H: img.naturalHeight }, 'nano', 1, B.req, { P: B.plan, note: note }, img, '/people').then(panel, function (e) { msg(plain(e.message), true); });
      try { q('bg').focus(); } catch (e) {}
    }
    q('go').onclick = q('again').onclick = go;
    q('use').onclick = function () {
      var r = run(); if (!r || !r.results[0]) return;
      try { applyRun(r, 0); } catch (e) { q('msg')._keep = true; msg(plain(e.message || String(e)), true); return; }
      close();
    };
    [].forEach.call(q('views').children, function (b) { b.onclick = function () { view = b.dataset.v; panel(); }; });
    function close() {
      if (closed) return;
      closed = true; ov.remove(); document.removeEventListener('keydown', onKey, true); W.removeEventListener('resize', panel); clearInterval(tick);
      var i = SUBS.indexOf(panel); if (i >= 0) SUBS.splice(i, 1);
      if (OPEN === handle) OPEN = null;
      tray();
      try { prevFocus && prevFocus.focus && prevFocus.focus(); } catch (e) {}
    }
    q('close').onclick = q('bg').onclick = close;
    ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') {
        var f = [].filter.call(ov.querySelectorAll('button,textarea'), function (n) { return !n.disabled && n.offsetParent; });
        if (!f.length) return;
        var at = f.indexOf(document.activeElement);
        if (at < 0 || (e.shiftKey && !at) || (!e.shiftKey && at === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);
    q('pic').onload = panel; W.addEventListener('resize', panel);
    SUBS.push(panel);
    var tick = setInterval(function () { var r = run(); if (r && r.state === 'running') panel(); }, 1000);
    var handle = { close: close };
    OPEN = handle; tray();
    var r0 = run(); if (r0 && r0.geo && r0.geo.note) q('note').value = r0.geo.note;
    loadImg(ctx.src).then(function (im) { img = im; panel(); ask(); try { q('go').hidden ? q('close').focus() : q('note').focus(); } catch (e) {} }, function (e) { msg(plain(e.message), true); });
    return handle;
  }

  // A studio says how to rebuild a run's context after a reload: kind -> (owner -> ctx | null while loading).
  function provide(kind, fn) { PROVIDERS[kind] = fn; RUNS.forEach(function (r) { if (r.kind === kind && !r.ctx) ctxOf(r); }); }

  W.ProvidentGenfill = { open: open, people: openPeople, provide: provide, runs: function () { return RUNS.slice(); }, helper: helper, layout: layout, nanoPlan: nanoPlan };
})();
