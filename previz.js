/* PREVIZ: the 3D stage for one shot on CASV's Generate page (window.ProvidentPreviz).
   The stage itself is ShotRef (vendor/shotref, MIT, unmodified). This file is what stands between it
   and CASV: it starts ShotRef in a frame with this shot's scene, keeps it away from browser storage
   and the network, lays the photo over the camera's picture for lining up, hands back the clip, and
   turns what Claude saw in the photo into a room (roomScene). video-studio.js owns the data. */
(function () {
  'use strict';
  var SRC = 'vendor/shotref/ShotRef.html', DEG = 180 / Math.PI;
  var r3 = function (n) { return Math.round(n * 1000) / 1000; };
  var num = function (v, d) { v = +v; return isFinite(v) ? v : d; };
  var cl = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // ── the room ──────────────────────────────────────────────────────────────────────────────────
  // Claude names points ON the photo (percent of its width and height), never metres it would have to
  // guess: where a thing meets the floor, and where its top is. The photo's own perspective turns
  // those into metres: with the horizon and the camera's height known, a floor point has one place.
  function camOf(cam, sq) {
    var W = 1080, Ht = sq ? 1080 : 1920, H = cl(num(cam.height_m, 1.4), .2, 80), fov = cl(num(cam.view_width_deg, 65), 12, 115) / DEG;
    var fpx = (W / 2) / Math.tan(fov / 2), vx = cl(num(cam.vanishing_x, 50), -150, 250) / 100 * W, hy = cl(num(cam.horizon_y, 50), -40, 140) / 100 * Ht;
    var a = -(vx - W / 2) / fpx, b = (hy - Ht / 2) / fpx, n = Math.hypot(a, b, 1), F = [a / n, b / n, -1 / n], m = Math.hypot(1, a);
    var R = [1 / m, 0, a / m], U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    return { W: W, Ht: Ht, H: H, fpx: fpx, F: F, R: R, U: U, f: r3(18 * fpx / (Ht / 2)) };
  }
  function floorAt(c, pt) {              // a point on the photo that touches the floor -> [x, z] in metres
    var px = num(pt && pt[0], 50) / 100 * c.W - c.W / 2, py = num(pt && pt[1], 80) / 100 * c.Ht - c.Ht / 2;
    var d = [0, 1, 2].map(function (i) { return c.F[i] * c.fpx + c.R[i] * px - c.U[i] * py; });
    var dn = Math.max(-d[1], Math.hypot(d[0], d[2]) * c.H / 80);      // at or above the horizon: 80 m away, not behind the camera
    return [d[0] * c.H / dn, d[2] * c.H / dn];
  }
  function heightAt(c, g, yPct) {        // how high above floor point g the photo's height yPct is
    var k = (c.Ht / 2 - num(yPct, 50) / 100 * c.Ht) / c.fpx, F = c.F, U = c.U;
    return (k * (F[0] * g[0] + F[2] * g[1]) - U[0] * g[0] - U[2] * g[1]) / (U[1] - k * F[1]) + c.H;
  }
  var HEX = /^#[0-9a-f]{6}$/i;
  function soft(hex, d) {                // the thing's own colour, half way to grey: told apart, but clearly a stand-in
    hex = HEX.test(hex || '') ? hex : d; var v = [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); }), g = .3 * v[0] + .59 * v[1] + .11 * v[2];
    return '#' + v.map(function (x) { return Math.round(cl(x * .55 + g * .45, 0, 255)).toString(16).padStart(2, '0'); }).join('');
  }
  function blank(sq, dur) {
    return { settings: { duration: dur || 6, fps: 24, aspect: sq ? '1:1' : '9:16', size: 1280, interp: 'smooth', env: 'custom', sky: '#d9dbde', groundColor: '#b9b4aa', sunColor: '#ffffff', sunInt: 1.5, sunEl: 62, sunAz: 30, ambInt: 1.7,
        fog: false, clouds: { cover: 0, look: 'fluffy' }, groundOn: true, gridOn: true, style: 'shaded', exportGrid: false, motionBlur: false, guides: 'none' },
      camera: { base: { p: [0, 1.5, 0], tg: [0, 1.4, -10], f: 24, roll: 0, fd: 6 }, keys: [], shake: 0, natural: 0, lag: 0, lookAtId: null, follow: false, feel: 'gentle', dof: { on: false } },
      objects: [], groups: {}, plate: null, v: 2 };
  }
  var POSE = { stand: 1, walk: 1, run: 1, sit: 1, crouch: 1, wave: 1, point: 1, talk: 1, cheer: 1, phone: 1, arms: 1, pockets: 1, folded: 1, look: 1 };
  function roomScene(room, sq, dur) {
    var S = blank(sq, dur), c = camOf(room.camera || {}, sq), D = S.settings.duration, O = S.objects;
    S.settings.sky = soft(room.above_color, '#dcdcda'); S.settings.groundColor = soft(room.floor_color, '#b9b4aa');
    (room.things || []).slice(0, 40).forEach(function (t, i) {
      var A = floorAt(c, t.a), B = floorAt(c, t.b), dx = B[0] - A[0], dz = B[1] - A[1], len = Math.hypot(dx, dz); if (!(len > .03)) return;
      var yTop = num(t.top_y, null), side = t.top_at === 'b' ? B : A;
      var top = cl(yTop == null ? 2.7 : heightAt(c, side, yTop), .05, 120), bot = t.bottom_y == null ? 0 : cl(heightAt(c, side, t.bottom_y), 0, top - .04);
      var dep = cl(num(t.depth_m, .1), .05, 60), nx = -dz / len, nz = dx / len, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
      if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }            // its depth runs away from the camera
      O.push({ id: 'b' + i, type: 'box', name: String(t.name || 'Block').slice(0, 40), color: soft(t.color, '#cfcbc4'), opts: { free: true }, visible: true, keys: [],
        base: { p: [r3(mx + nx * dep / 2), r3(bot), r3(mz + nz * dep / 2)], r: [0, r3(Math.atan2(-dz, dx) * DEG), 0], s: [r3(len), r3(top - bot), r3(dep)] } });
    });
    (room.people || []).slice(0, 6).forEach(function (q, i) {
      var pts = (q.path || []).map(function (w) { var g = floorAt(c, [w.x, w.y]); return { t: cl(num(w.t, 0), 0, D), g: g, pose: POSE[w.pose] ? w.pose : 'stand' }; }).sort(function (a, b) { return a.t - b.t; });
      if (!pts.length) return;
      var FACE = { camera: 0, right: 90, away: 180, left: -90 }, yaw = FACE[q.facing] == null ? 0 : FACE[q.facing], keys = [], acts = [], p0 = '';
      pts.forEach(function (w, n) {
        var nx = pts[n + 1], go = nx && Math.hypot(nx.g[0] - w.g[0], nx.g[1] - w.g[1]) > .12;
        var pose = go ? (w.pose === 'run' ? 'run' : 'walk') : w.pose === 'walk' || w.pose === 'run' ? 'stand' : w.pose;
        if (go) yaw = Math.atan2(nx.g[0] - w.g[0], nx.g[1] - w.g[1]) * DEG;
        keys.push({ t: r3(w.t), p: [r3(w.g[0]), 0, r3(w.g[1])], r: [0, r3(yaw), 0], s: [1, 1, 1] });
        if (!n) p0 = pose; else if (pose !== (acts.length ? acts[acts.length - 1].pose : p0)) acts.push({ t: r3(w.t), pose: pose });
      });
      var body = q.body === 'woman' || q.body === 'child' ? q.body : 'man', moves = keys.some(function (k) { return Math.hypot(k.p[0] - keys[0].p[0], k.p[2] - keys[0].p[2]) > .12; });
      O.push({ id: 'p' + i, type: 'person', name: String(q.name || { man: 'Man', woman: 'Woman', child: 'Child' }[body]).slice(0, 30).replace(/^./, function (x) { return x.toUpperCase(); }), color: HEX.test(q.top_color || '') ? q.top_color : '#e9e4da', visible: true,
        opts: Object.assign({ pose: p0, body: body, height: { man: 1.78, woman: 1.68, child: 1.2 }[body], faceTravel: moves, speed: 1, free: true, hair: body === 'woman' ? '#3a2418' : '#2a1d14', skin: '#d2a07c' }, HEX.test(q.bottom_color || '') ? { pants: q.bottom_color } : {}),
        base: { p: keys[0].p, r: keys[0].r, s: [1, 1, 1] }, keys: moves ? keys : [], acts: acts });
    });
    // the camera: the photo's own view first, then its moves, all measured from that first view
    var pose = function (w) {
      var yaw = Math.atan2(c.F[0], -c.F[2]) + cl(num(w.turn_deg, 0), -90, 90) / DEG, pit = Math.asin(c.F[1]) + cl(num(w.tilt_deg, 0), -60, 60) / DEG;
      var y0 = Math.atan2(c.F[0], -c.F[2]), f = cl(num(w.forward_m, 0), -15, 40), r = cl(num(w.right_m, 0), -15, 15), u = num(w.up_m, 0);
      var p = [Math.sin(y0) * f + Math.cos(y0) * r, Math.max(.15, c.H + u), -Math.cos(y0) * f + Math.sin(y0) * r];
      return { p: p.map(r3), tg: [p[0] + 10 * Math.sin(yaw) * Math.cos(pit), p[1] + 10 * Math.sin(pit), p[2] - 10 * Math.cos(yaw) * Math.cos(pit)].map(r3), f: c.f, roll: 0, fd: 6 };
    };
    S.camera.base = pose({});
    var mv = (room.moves || []).filter(function (w) { return num(w.t, 0) > 0; }).slice(0, 8).sort(function (a, b) { return a.t - b.t; });
    if (mv.length) S.camera.keys = [Object.assign({ t: 0 }, pose({}))].concat(mv.map(function (w) { return Object.assign({ t: r3(cl(+w.t, .1, D)) }, pose(w)); }));
    return S;
  }

  // ── the stage ─────────────────────────────────────────────────────────────────────────────────
  // Runs inside the frame before ShotRef does. Storage is a plain object that dies with the frame
  // (the scene lives in the CASV project, never in the browser); "leave site?" is CASV's to ask.
  function shim(E) {
    var store = function () { var m = {}; return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; }, clear: function () { m = {}; }, key: function (i) { return Object.keys(m)[i] || null; }, get length() { return Object.keys(m).length; } }; };
    var L = store();
    Object.defineProperty(window, 'localStorage', { value: L }); Object.defineProperty(window, 'sessionStorage', { value: store() }); Object.defineProperty(window, 'indexedDB', { value: undefined });
    L.setItem('shotref.seenHelp', '1');
    L.setItem('shotref.prefs', JSON.stringify({ autosave: false, recentOn: false, showHints: false, launchCount: 99, tourBasicDone: true, tourHandsDone: true, newAspect: E.aspect, newFps: 24, newSize: 1280 }));
    window.addEventListener('beforeunload', function (e) { e.stopImmediatePropagation(); }, true);
    window.__SHOTREF_EMBED__ = { key: 'casv', project: E.project };
    var made = new Map(), mk = URL.createObjectURL; URL.createObjectURL = function (b) { var u = mk.call(URL, b); made.set(u, b); if (made.size > 12) made.delete(made.keys().next().value); return u; };
    var click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (this.download && window.__pvTake && made.has(this.href)) { window.__pvTake(made.get(this.href), this.download); return; } return click.call(this); };
  }
  var HIDE = '.brand,#projName,#bTake,#bFile,#modeSeg,#bExport,#cbPlate,#cbTake,#cbReplace,#cbCopy,#shotBar>*,html.pvr .modal,html.pvr #toast';
  // CASV's own dark palette (design-system/pds.css, dark): the stage stays dark in both themes, like the stage under a picture
  var INK = { '--bg': '#0E0E0F', '--panel': '#17171A', '--panel2': '#2A2A2F', '--card': '#1E1E22', '--field': '#0E0E0F', '--ctlh': '#35353B', '--line': '#2C2C31', '--line2': '#47474E', '--sel': '#303036', '--sel2': '#6C6C72',
    '--ink': '#F5F5F5', '--ink2': '#C9C9CD', '--mute': '#A0A0A6', '--dim': '#8C8C90', '--acc': '#F5F5F5', '--acc2': '#FFFFFF' };
  function css() {
    var v = INK; var line = Object.keys(v).map(function (k) { return k + ':' + v[k]; }).join(';');
    return ':root{' + line + '}html,body,button,select,input,textarea{font-family:"Google Sans Flex",system-ui,sans-serif!important}b,strong,h1,h2,h3{font-weight:500}' + HIDE + '{display:none!important}' +
      '#preGhost{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;opacity:0;transition:opacity .18s}' + PHONE;
  }
  // A phone (2026-12-24): the picture on top, one panel under it, the clock at the foot. The editor's own Build and Frame pick the panel:
  // people and props, or the camera. Every control is 44 high and every field 16px, so iOS does not zoom.
  var PHONE = '@media (max-width:760px){' +
    '#top .topL button:disabled{display:none}.ov .ib,#camTools .ib,#shotTools button,#camBar button{min-width:0;min-height:44px;justify-content:center;font-size:13px}.ov:has(> #bSnapGrid){left:8px!important;right:8px!important;display:flex}.ov:has(> #bSnapGrid) > .ib{flex:1 1 0;padding:0}.ov .ib svg{width:20px;height:20px}' +
    '#camBar#camBar,#camTools#camTools{top:1px}#camBar#camBar{left:8px!important;right:auto!important;max-width:none!important;flex-wrap:nowrap}#camBar#camBar button{padding:0 clamp(4px,calc(4vw - 8px),12px);white-space:nowrap}#camTools#camTools{right:8px!important;padding:0;gap:0}' +
    'html,body{overflow:hidden;overscroll-behavior:none}#c,.lane,#tlHead,input[type=range]{touch-action:none}' +
    '#app#app{height:100dvh;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) minmax(0,42dvh) auto;grid-template-areas:"top" "vp" "panel" "tl"}' +
    '#app#app > :is(#left,#right){grid-area:panel;min-width:0;border:0;border-top:1px solid var(--line);overscroll-behavior:contain}' +
    '#app:has(#stepSeg [data-step=build].on) > #right,#app:not(:has(#stepSeg [data-step=build].on)) > #left{display:none}' +
    '#app#app.lfold #left > #leftHead{display:flex!important}#app#app.lfold #left > #addArea:not([hidden]){display:block!important}#app#app #leftStrip,#bFold#bFold,#bSplit,#viewGrp .lbl,#shotSide,#tframe{display:none!important}' +
    '#top#top{height:auto;padding:4px 12px;gap:8px;justify-content:space-between}#top .topL,#top .topR{flex:none}#stepSeg{height:44px;box-sizing:border-box}#stepSeg button{height:100%;padding:0 14px 0 6px;font-size:16px;position:relative}#stepSeg button::after{content:"";position:absolute;inset:-4px 0}' +
    '#top .icon,#bPlay,.tp button,#bKey,#bLoop,#bTracks{min-width:44px;height:44px;padding:0 10px;font-size:16px}#top .icon svg,.tp svg{width:20px;height:20px}' +
    '.tabs button{height:44px;font-size:16px}#shotRow#shotRow{grid-template-columns:minmax(0,1fr);justify-items:center;padding:4px 12px}#shotBar{display:none}' +
    '#viewGrp,#viewSeg{width:100%;box-sizing:border-box}#viewSeg{display:flex;height:44px}#viewGrp .seg button{flex:1;height:100%;font-size:16px;padding:0}' +
    '#tlBar#tlBar{flex-wrap:nowrap;gap:12px;padding:4px 12px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}#tlBar::-webkit-scrollbar{display:none}#tlBar .tlc{flex:none}#tlBar .spacer{display:none}' +
    '#lenSet button{min-width:44px;height:44px;font-size:16px}#tcode{font-size:16px}' +
    '.addgrid{gap:8px;padding:8px}.tile{min-height:72px;font-size:13px}.addcat{font-size:13px}' +
    '#props button:not(.tile,.x,.icon){min-height:44px}input:not([type=checkbox],[type=radio],[type=range],[type=color]),select,textarea{font-size:16px!important;min-height:44px;box-sizing:border-box}input[type=range]{height:44px}}';
  var html = null;
  async function open(o) {               // o: { host, project, aspect, photo }
    html = html || fetch(SRC).then(function (r) { if (!r.ok) throw new Error('the 3D stage is missing (' + r.status + ')'); return r.text(); }).catch(function (e) { html = null; throw e; });
    var doc = await html;
    if (o.project.settings) o.project = Object.assign({}, o.project, { settings: Object.assign({}, o.project.settings, { aspect: o.aspect }) });   // opened after the video changed size
    var E = JSON.stringify({ aspect: o.aspect, project: { app: 'ShotRef', version: 2, state: o.project, assets: {} } }).replace(/</g, '\\u003c');
    var font = new URL('_ds/provident-estate-design-system-fefe9827-a837-4a34-8c55-259bc5c8a319/assets/fonts/GoogleSansFlex-Variable.woff2', document.baseURI).href;
    var head = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' blob:; worker-src blob: data:; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src \'self\' data:; connect-src data: blob:; form-action \'none\'">' +
      '<style>@font-face{font-family:"Google Sans Flex";src:url("' + font + '") format("woff2");font-weight:1 1000}</style><script>(' + shim.toString() + ')(' + E + ')<\/script>';
    var i = doc.search(/<head[^>]*>/i), j = i < 0 ? 0 : i + doc.slice(i).indexOf('>') + 1;
    var f = document.createElement('iframe'); f.title = 'The 3D stage'; f.className = 'vs-pre-f'; f.allow = '';
    if (matchMedia('(max-width:760px)').matches) doc = doc.replace('Click a person or prop on the left, then click the floor.', 'Tap a person or prop, then tap the floor.');
    f.srcdoc = doc.slice(0, j) + head + doc.slice(j);
    o.host.replaceChildren(f);
    var t0 = Date.now(), w;
    for (;;) {
      await new Promise(function (r) { setTimeout(r, 80); });
      if (!f.isConnected) throw new Error('closed');
      w = f.contentWindow; if (w && w.__shotref && w.__shotref.state) break;
      if (Date.now() - t0 > 20000) throw new Error('the 3D stage did not start');
    }
    var X = w.__shotref, d = w.document, st = d.createElement('style'); st.textContent = css(); d.head.appendChild(st);
    // the photo over the camera's picture. It only tells the truth from the first frame's view, so it goes as soon as the shot moves
    var g = d.createElement('img'); g.id = 'preGhost'; g.alt = ''; if (o.photo) g.src = o.photo; d.getElementById('camFrame').prepend(g);
    var ghost = 0, tick = setInterval(function () { if (!f.isConnected) return clearInterval(tick); var v = ghost && X.T < .02 ? String(ghost) : '0'; if (g.style.opacity !== v) g.style.opacity = v; }, 120);
    X.setView('camera'); try { f.focus(); w.focus(); } catch (e) {}
    var busy = false;
    return {
      frame: f,
      ghost: function (v) { ghost = v; },
      start: function () { X.setView('camera'); X.setT(0); },
      scene: function () { return JSON.parse(JSON.stringify(X.stateForSave())); },
      seconds: function () { return +X.state.settings.duration; },
      say: function () { return X.promptText(); },
      focus: function () { f.focus(); w.focus(); },
      render: async function (onStep) {  // -> { blob, dur } or null when it was stopped
        if (busy) return null; busy = true; var got = null;
        X.state.settings.style = 'shaded'; X.state.settings.size = 1280; X.state.settings.aspect = o.aspect;
        d.documentElement.classList.add('pvr'); w.__pvTake = function (b, n) { got = { blob: b, name: n }; };
        var see = setInterval(function () { var m = /(\d+) of (\d+)/.exec((d.getElementById('exTxt') || {}).textContent || ''); if (m && onStep) onStep(+m[1], +m[2]); }, 150);
        try {
          await X.exportVideo();
          var why = (d.getElementById('exFail') && !d.getElementById('exFail').hidden && d.getElementById('exErr').textContent) || '';
          ['exDoneBtn', 'exClose'].forEach(function (id) { var b = d.getElementById(id); if (b && b.offsetParent !== undefined && !b.closest('[hidden]')) b.click(); });
          if (!got && why) throw new Error(why);
          if (got && !/mp4/.test(got.blob.type)) throw new Error('This browser cannot make the MP4. Use Chrome.');
          return got && { blob: got.blob, dur: +X.state.settings.duration };
        } finally { clearInterval(see); delete w.__pvTake; d.documentElement.classList.remove('pvr'); busy = false; }
      },
      stop: function () { var b = d.getElementById('exCancel'); if (b && busy) b.click(); },
      close: function () { clearInterval(tick); f.remove(); }
    };
  }
  window.ProvidentPreviz = { open: open, roomScene: roomScene, blank: blank, camOf: camOf, floorAt: floorAt, heightAt: heightAt };
})();
