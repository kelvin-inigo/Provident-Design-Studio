/* ════════════════════════════════════════════════════════════════════════
   VIDEO BACKGROUNDS — one copy for both studios (2026-12-15).
   CAS has had this since 2026-11-16 (docs/notes/cas-animated.md); OPS asked for "exactly the
   same from CAS", so the engine moved out of CAS into this file and each studio says only what
   differs. Loaded after studio-base.js and share-link.js, in both studios' heads.

   A design's background photo can be a clip: uploaded, generated from the photo with Higgsfield,
   or edited in CASV. The clip plays behind the design on the canvas and is recorded as video by
   Export animated. The photo stays: it frames the clip and makes every still image.

   NOTHING IN THE ARTWORK PATH CHANGES. Each frame is the clip's current picture copied to a
   canvas that stands in for the photo (`naturalWidth` / `naturalHeight` set on it, which is all
   buildOps and the image op read), then the SAME built ops through renderOpsToCanvas.

   The clip lives in IndexedDB on this computer (key pid|k) and, once the project is on Drive, in
   its Assets folder; the holder keeps `bgVid` ('1' = Video chosen), `bgClip` {f,n,d} (the Drive
   file) and `bgVidV` {size: {s,x,y}} (the video's own framing). buildOps reads none of them.

   `vi` is a design by its place (CAS a variant, OPS a page); `k` is the name its clip is kept
   under (CAS the same number; OPS the page's id, since pages are reordered).

   WHAT A STUDIO GIVES (CAS and OPS each define these beside their own export code):
     anCfg()              { app, db, jobs, sizes, nm, proj, dlg, none }
     anPages(st)          the places that can play a clip        anCur()   the open one
     anK(vi, st)          its clip's key                         anRec(st, k)  the object that holds bgVid…
     anHosts(vi)          [{ sz, plate, slot, box }] where the canvas shows it
     anPlace(h, w, h2, own)  where a w × h2 clip sits in h.box, in % (l, t = its centre)
     anHold(f, v, dims)   a reframe kept covering the frame      anPlateAt(path)  { plate, vi, sz } under a click
     anAssets(st, vi, size, assets, fc)  the assets with `fc` in the photo's place
     anSlot(vi)           its photo's slot id                    anPhoto(vi)  that photo, decoded
     anGuide()            optional: a second place the open page plays (OPS's guided card)
     anSizesOf(st, vi) · anExpName() · anFile(name, vi, size, ext) · anName(vi) · anTitle()
   ════════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';
if (typeof StudioBase === 'undefined' || StudioBase.prototype.anExport) return;
const VideoBg = class {
  static anDb(name) {
    const D = StudioBase._anDbs || (StudioBase._anDbs = {});
    return D[name] || (D[name] = new Promise((res, rej) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('clips');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  }
  async anIo(mode, fn) {
    const db = await StudioBase.anDb(this.anCfg().db);
    return new Promise((res, rej) => { const tx = db.transaction('clips', mode), q = fn(tx.objectStore('clips')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); });
  }
  // this variant's clip, or null; the first call for a project reads its clips back
  anClip(vi) {
    const pid = this.state.pid || '';
    // local test server only: a handle for driving the export without the file picker
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__casAn = this;
    if (this._anPid !== pid) { this._anPid = pid; this._clips = {}; this.anLoad(pid); }
    if (!this._anTick) { this._anTick = setInterval(() => this.anPreview(), 250); this.anFrameInit(); }
    return this._clips[this.anK(vi == null ? this.anCur() : vi)] || null;
  }
  // the designs that play a clip: Video chosen (bgVid) and the clip on this computer
  anVis(state) { const st = state || this.state; return this.anPages(st).filter(vi => { const k = this.anK(vi, st), v = this.anRec(st, k); return v && v.bgVid && this._clips && this._clips[k]; }); }
  // THE CLIP ON THE CANVAS. A <video> inside the photo slot's own shadow frame (where React never
  // reaches), sized from the clip's own width and height with the slot's live view — the same
  // cover-fit × zoom, centred at 50% + x / y, that image-slot gives the photo and that the export
  // reads (anRecord) — so reframing the photo moves the video as it will be recorded. Only the 1:1
  // and 9:16 plates; the other sizes and every still export keep the photo.
  anPreview() {
    if (this.anGuide) try { this.anGuide(); } catch (e) {}   // OPS: the guided run's own card
    let want = [];
    try { this.anVis().forEach(vi => { const c = this._clips[this.anK(vi)]; this.anHosts(vi).forEach(h => { if (h.box) want.push(Object.assign({ vi, c }, h)); }); }); } catch (e) { return; }
    // (CAS's videos are in shadow roots, out of document.querySelectorAll's reach: kept in a set)
    const made = this._anPvs || (this._anPvs = new Set());
    made.forEach(x => {
      if (x.isConnected && want.some(h => h.box === x.parentNode && h.c.url === x.dataset.url)) return;
      try { x.pause(); x.removeAttribute('src'); x.load(); } catch (e) {} x.remove(); made.delete(x);
    });
    want.forEach(h => {
      let x = [...h.box.children].find(n => n.classList && n.classList.contains('an-pv'));
      if (!x) {
        x = document.createElement('video'); x.className = 'an-pv'; x.muted = true; x.loop = true; x.playsInline = true; x.autoplay = true;
        x.dataset.vi = h.vi; x.dataset.url = h.c.url; x.src = h.c.url;
        x.style.cssText = 'position:absolute;max-width:none;transform:translate(-50%,-50%);pointer-events:none;z-index:0;object-fit:fill';
        h.box.appendChild(x); made.add(x); x.play().catch(() => {});
      }
      if (!x.videoWidth || !x.videoHeight) return;
      const p = this.anPlace(h, x.videoWidth, x.videoHeight, this.anVidView(h.vi, h.sz)); if (!p) return;
      x.style.width = p.w + '%'; x.style.height = p.h + '%'; x.style.left = p.l + '%'; x.style.top = p.t + '%';
    });
  }
  // THE VIDEO'S OWN FRAMING ON THE 1:1 AND THE 9:16 (2026-11-23, by request: "on 1:1 size, user needs to be able
  // to double click and drag the video to reframe"). Until it is reframed, the video follows the
  // photo's crop as before. A 9:16 clip behind a square photo had no room to move that way (the
  // photo's crop is held to the PHOTO's overhang), so the 1:1 keeps `v.bgVidV.sq = {s, x, y}` (and,
  // the same day, "do the same for the 9:16": `v.bgVidV.st`, each size on its own) —
  // the same units as a photo slot's view (zoom over cover, centre offset in % of the frame) —
  // which the canvas (anPreview), the export (anRecord) and the live preview (anLive) all read.
  // The stills never do: buildOps is handed it only with the clip standing in for the photo.
  anVidView(vi, sz) {
    if (this.anCfg().sizes.indexOf(sz) < 0) return null;
    const f = this._anFr; if (f && f.vi === vi && f.sz === sz && f.v) return f.v;   // mid-drag, before it is saved
    const v = (this.anRec(this.state, this.anK(vi)) || {}).bgVidV; return v && v[sz] ? v[sz] : null;
  }
  // double-click the 1:1's or the 9:16's picture (not a component) while it plays a clip: drag moves the video,
  // the wheel zooms it; Esc, a click off the picture or another double-click finishes
  anFrameInit() {
    if (this._anDbl) return;
    const plateOf = e => { const h = this.anPlateAt(e.composedPath ? e.composedPath() : []); return h ? h.plate : null; };
    const clipDims = f => { const h = this.anHosts(f.vi).find(q => q.sz === f.sz), x = h && h.box && [...h.box.children].find(n => n.classList && n.classList.contains('an-pv')); return x && x.videoWidth ? [x.videoWidth, x.videoHeight] : null; };
    const hold = (f, v) => { const d = clipDims(f); return d ? this.anHold(f, v, d) : v; };   // keep the clip covering the frame, as buildOps does
    const end = () => {
      const f = this._anFr; if (!f) return;
      this._anFr = null; delete f.plate.dataset.anfr;
      document.removeEventListener('pointerdown', this._anDown, true); document.removeEventListener('keydown', this._anKey, true);
      document.removeEventListener('wheel', this._anWheel, { capture: true });
      const k = this.anK(f.vi), v0 = (this.anRec(this.state, k) || {}).bgVidV, was = v0 && v0[f.sz], nm = this.anCfg().nm[f.sz];
      const moved = f.v && JSON.stringify(f.v) !== JSON.stringify(was || null);
      if (moved) this.upd(x => { const vv = this.anRec(x, k); if (vv) vv.bgVidV = Object.assign({}, vv.bgVidV, { [f.sz]: f.v }); return x; });
      if (f.v) this.setState({ exportStatus: moved ? 'Video reframed on the ' + nm + '. Export animated records it this way.' : 'Video framing unchanged.' });
      this.anPreview();
    };
    this._anFrEnd = end;
    this._anDown = e => {
      const f = this._anFr; if (!f) return;
      if (plateOf(e) !== f.plate) { end(); return; }
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      const v0 = f.v, x0 = e.clientX, y0 = e.clientY, r = f.slot.getBoundingClientRect();
      const mv = m => { f.v = hold(f, { s: v0.s, x: v0.x + (m.clientX - x0) / r.width * 100, y: v0.y + (m.clientY - y0) / r.height * 100 }); this.anPreview(); };
      const up = () => { window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); delete f.plate.dataset.anfrDrag; };
      f.plate.dataset.anfrDrag = '1';
      window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    };
    this._anKey = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); end(); } };
    this._anWheel = e => {
      const f = this._anFr; if (!f || plateOf(e) !== f.plate) return;
      e.preventDefault(); e.stopPropagation();
      f.v = hold(f, Object.assign({}, f.v, { s: (f.v.s || 1) * Math.exp(-e.deltaY * .0015) })); this.anPreview();
    };
    this._anDbl = e => {
      const at = this.anPlateAt(e.composedPath ? e.composedPath() : []); if (!at) return;
      const pl = at.plate, vi = at.vi, sz = at.sz, f0 = this._anFr;
      if (this.anVis().indexOf(vi) < 0) return;          // no clip playing here: the photo's own reframe
      e.preventDefault(); e.stopPropagation();
      if (f0) { end(); return; }
      const slot = pl.querySelector('.canvasbg image-slot'); if (!slot || !(window.omelette && window.omelette.writeFile)) return;   // a review link stays still (image-slot's own gate)
      const f = this._anFr = { vi, sz, plate: pl, slot };
      const own = this.anVidView(vi, sz), pv = slot._view || {};
      f.v = hold(f, own || { s: pv.s || 1, x: pv.x || 0, y: pv.y || 0 });
      pl.dataset.anfr = '1';
      document.addEventListener('pointerdown', this._anDown, true); document.addEventListener('keydown', this._anKey, true);
      document.addEventListener('wheel', this._anWheel, { capture: true, passive: false });
      this.setState({ exportStatus: 'Reframing the video on the ' + this.anCfg().nm[sz] + ': drag it, scroll to zoom. Esc or a click off the picture finishes. The photo and the other size keep their own framing.' });
      this.anPreview();
    };
    document.addEventListener('dblclick', this._anDbl, true);
  }
  // local first; a clip that is only on Drive (saved from another computer) is fetched once and
  // kept here too
  async anLoad(pid) {
    try {
      const ks = this.anPages(this.state).map(vi => this.anK(vi)).filter((k, i, a) => a.indexOf(k) === i); let any = false;
      for (const k of ks) {
        const rec = await this.anIo('readonly', st => st.get(pid + '|' + k));
        if (rec && rec.blob && this._anPid === pid) { this._clips[k] = { name: rec.name || 'Clip', blob: rec.blob, url: URL.createObjectURL(rec.blob), dur: rec.dur || 0 }; any = true; }
      }
      if (any) this.forceUpdate();
      for (const k of ks) {
        const bc = (this.anRec(this.state, k) || {}).bgClip;
        if (this._clips[k] || !bc || !bc.f || !StudioBase.clipGet) continue;
        (this._anDl || (this._anDl = {}))[k] = 1; this.forceUpdate();
        try {
          const blob = await StudioBase.clipGet(bc.f);
          if (this._anPid !== pid) return;
          this._clips[k] = { name: bc.n || 'Clip', blob, url: URL.createObjectURL(blob), dur: bc.d || 0, drive: bc.f };
          try { await this.anIo('readwrite', st => st.put({ name: bc.n || 'Clip', blob, dur: bc.d || 0 }, pid + '|' + k)); } catch (e) {}
        } catch (e) {}
        delete this._anDl[k]; this.forceUpdate();
      }
    } catch (e) {}
  }
  anAdd(vi) {
    this.anClip(); const k = this.anK(vi == null ? this.anCur() : vi);
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'video/mp4,video/quicktime,video/webm';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      if (f.size > 300e6) { this.setState({ exportStatus: f.name + ' is over 300 MB. Use a shorter or smaller clip.' }); return; }
      const vid = document.createElement('video'), url = URL.createObjectURL(f); vid.muted = true; vid.preload = 'metadata'; vid.src = url;
      const ok = await new Promise(res => { vid.onloadedmetadata = () => res(true); vid.onerror = () => res(false); });
      URL.revokeObjectURL(url);
      if (!ok || !vid.videoWidth) { this.setState({ exportStatus: f.name + ' could not be read as a video. Use an MP4.' }); return; }
      await this.anSetClip(k, this._anPid, f, f.name);
    };
    inp.click();
  }
  async anRemove(vi) {
    if (vi == null) vi = this.anCur();
    const k = this.anK(vi), c = this.anClip(vi);
    if (c) { URL.revokeObjectURL(c.url); delete this._clips[k]; }
    this.anPreview();
    if (this._anFrEnd && this._anFr && this.anK(this._anFr.vi) === k) { this._anFr.v = null; this._anFrEnd(); }
    this.upd(x => { const vv = this.anRec(x, k); if (vv) { delete vv.bgClip; delete vv.bgVidV; } return x; });
    try { await this.anIo('readwrite', st => st.delete(this._anPid + '|' + k)); } catch (e) {}
    this.setState({ exportStatus: 'Video removed. The design shows its photo again.' });
  }
  // A clip (uploaded, generated or sent back from CASV) becomes this variant's clip: Video is
  // chosen, it is kept on this computer, and — when the project is on Drive — it goes into the
  // project's Assets folder and the variant keeps the file id (`bgClip`), which is what Status,
  // the PM view and the placement preview play, and how another computer gets it back.
  async anSetClip(k, pid, blob, name) {
    const url = URL.createObjectURL(blob), vid = document.createElement('video'); vid.muted = true; vid.preload = 'metadata'; vid.src = url;
    await new Promise(res => { vid.onloadedmetadata = res; vid.onerror = res; });
    const dur = isFinite(vid.duration) ? vid.duration : 0, here = this._anPid === pid;
    if (here) {
      const old = this._clips[k]; if (old) URL.revokeObjectURL(old.url);
      this._clips[k] = { name, blob, url, dur };
      this.upd(x => { const vv = this.anRec(x, k); if (vv) { vv.bgVid = '1'; delete vv.bgClip; delete vv.bgVidV; } return x; });
    } else URL.revokeObjectURL(url);
    try { await this.anIo('readwrite', st => st.put({ name, blob, dur }, pid + '|' + k)); } catch (e) {}
    if (!here || !this.clipUp) { this.setState({ exportStatus: 'Video added: ' + name + '. It is on this computer only (the ' + this.anCfg().proj + ' is not on Drive).' }); return; }
    await this.anDriveUp(k, pid, blob, name, dur);
  }
  // the clip up to the project's Drive Assets folder, and the variant told where it is
  async anDriveUp(k, pid, blob, name, dur) {
    (this._anTry || (this._anTry = {}))[k] = (this._clips[k] || {}).url;
    (this._anUp || (this._anUp = {}))[k] = 1; this.forceUpdate();
    let fid = null, err = '';
    try { fid = await this.clipUp(k, blob); } catch (e) { err = (e && e.message) || 'Drive did not take it'; }
    delete this._anUp[k];
    if (!fid && !err) delete this._anTry[k];   // not on Drive yet: anUpAll sends it once the project is
    if (fid && this._anPid === pid && this._clips[k] && this._clips[k].blob === blob) {
      this._clips[k].drive = fid;
      this.upd(x => { const vv = this.anRec(x, k); if (vv) vv.bgClip = { f: fid, n: String(name).slice(0, 80), d: Math.round(dur * 10) / 10 }; return x; });
      this.setState({ exportStatus: 'Video added and saved with the ' + this.anCfg().proj + ' on Drive.' });
    } else this.setState({ exportStatus: fid ? 'Video added.' : err ? 'Video added on this computer; saving it to Drive failed (' + err + '). Upload it again to retry.' : 'Video added. It is on this computer only (the ' + this.anCfg().proj + ' is not on Drive).' });
    this.forceUpdate();
  }
  // the editor's placement preview: the open variant's design over its clip, when it has Video
  async anMockInfo(sk) {
    const st = this.state, vi = this.anCur();
    this.anClip();
    if (this.anVis().indexOf(vi) < 0) return null;
    return { eng: this, st, vi, sk, assets: await this.loadAssets(st), url: this._clips[this.anK(vi)].url };
  }
  // THE DESIGN'S OWN FACE (2026-11-19): the renderers read the face from window globals, which
  // the open project — or the last review project loaded — published. A tile of an Arabic design
  // drew its words in another project's face (system Arabic fallback, measured too wide), so each
  // build and each frame runs under the design's face, and the globals are put back after.
  static anFace(st, fn) {
    const K = ['providentFont', 'providentFontHead', 'providentFontFam', 'providentArabic'], was = K.map(k => window[k]), C = this, has = '_look' in C, look = C._look;
    try { StudioBase.applyFont(st); return fn(); }
    finally { K.forEach((k, i) => { window[k] = was[i]; }); if (has) C._look = look; }
  }
  // a canvas never pulls a webfont: every weight the ad draws, in the design's face, before it draws
  static anFaceReady(st) {
    const fam = this.anFace(st, () => window.providentFontFam) || 'Google Sans Flex';
    const safe = f => { try { return document.fonts.load(f, 'Abg \u0627\u0628\u062c\u062f').catch(() => null); } catch (e) { return Promise.resolve(null); } };
    return Promise.all(['300 41px', '400 59px', '300 92px', '500 24px', '400 50px', '300 34px', '400 30px'].map(w => safe(w + ' "' + fam + '"'))
      .concat([this.anFace(st, () => StudioBase.ensureFont(StudioBase.fontKey(st))).catch(() => null)])).then(() => document.fonts.ready).catch(() => null);
  }
  // THE DESIGN PLAYING OVER ITS CLIP, live, for the placement preview and the Ad sets tiles: the
  // export's own method (anRecord) at a small scale — the clip's picture stands in for the photo,
  // the ops are built once and redrawn on every new video frame. `cvs()` returns the canvases to
  // paint (one render feeds a Reel and a Story); it stops when none is left on the page.
  anLive(cvs, info, scale) {
    const C = this.constructor, st = info.st, vi = info.vi, sk = info.sk;
    const vid = document.createElement('video'); vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'auto'; vid.src = info.url;
    let stop = false, T = 0;
    const end = () => { stop = true; clearTimeout(T); try { vid.pause(); vid.removeAttribute('src'); vid.load(); } catch (e) {} };
    vid.onloadeddata = async () => {
      if (stop) return;
      await C.anFaceReady(st);
      if (stop) return;
      const fc = document.createElement('canvas'); fc.width = vid.videoWidth; fc.height = vid.videoHeight; fc.naturalWidth = fc.width; fc.naturalHeight = fc.height;
      const fx = fc.getContext('2d'), A = this.anAssets(st, vi, sk, info.assets || {}, fc);
      let built; try { built = C.anFace(st, () => this.buildOps(st, vi, sk, A)); } catch (e) { return end(); }
      vid.play().catch(() => {});
      let last = -1;
      const tick = () => {
        if (stop) return;
        const list = cvs().filter(c => c.isConnected);
        if (!list.length) return end();
        // `info.next()` (optional) hands over the design again when it changed, so words typed while the
        // clip plays redraw without restarting it (OPS's guided preview)
        const nx = info.next && info.next();
        if (nx) try { built = C.anFace(nx.st, () => this.buildOps(nx.st, vi, sk, this.anAssets(nx.st, vi, sk, nx.assets || {}, fc))); last = -1; } catch (e) {}
        if (vid.readyState >= 2 && vid.currentTime !== last) {
          last = vid.currentTime; fx.drawImage(vid, 0, 0, fc.width, fc.height);
          const out = C.anFace(st, () => this.renderOpsToCanvas(built, scale));
          list.forEach(c => { if (c.width !== out.width || c.height !== out.height) { c.width = out.width; c.height = out.height; } c.getContext('2d').drawImage(out, 0, 0); c.dataset.live = '1'; });
        }
        T = setTimeout(tick, 40);
      };
      tick();
    };
    vid.onerror = end;
    return end;
  }

  // ---- GENERATE WITH HIGGSFIELD (2026-11-17) ----
  // Background › Video's simple controls: a camera move, the length, the model and Draft / Full.
  // CAS never talks to Higgsfield itself: it hands the job to CASV's local server (the same
  // `_animate/` queue, prompt and settings table as CASV's own photo clips; the server runs
  // Higgsfield's command-line tool with this computer's sign-in), prices it first, and only
  // generates on a yes. The start frame is the variant's photo, centre-cropped to 9:16 (the 1:1
  // plays the centre of it). The finished MP4 comes back as this variant's clip. Edit in CASV
  // opens a new CASV video with the same photo on its timeline, for a more detailed video.
  static AN_MOVES = [
    ['push_in', 'Push in', 'slow, steady dolly push-in toward the centre of the frame'],
    ['pull_back', 'Pull back', 'slow, steady dolly pull-back that reveals more of the space'],
    ['pan_left', 'Pan left', 'smooth, slow camera pan to the left'],
    ['pan_right', 'Pan right', 'smooth, slow camera pan to the right'],
    ['tilt_up', 'Tilt up', 'smooth, slow camera tilt upward'],
    ['crane_up', 'Crane up', 'crane shot rising smoothly straight up'],
    ['orbit', 'Orbit', 'slow orbit, the camera arcing gently to the right around the subject'],
    ['hold', 'Hold', 'locked-off camera with no camera movement']
  ];
  // the words CASV's MOVE_BASE uses, so a clip made here matches one made there
  static AN_PROMPT = 'Photorealistic real estate footage from this exact photograph. Camera: {move}. Keep the architecture, layout, furniture, materials and proportions exactly as in the image. Do not add people, objects, text or logos, and do not warp or morph anything. Only gentle natural motion: light, foliage, water, curtains. Stable, smooth, cinematic, no cuts. Add natural sound of the environment in each scene, every interaction with the environment, accurate sound details.';
  // [key, label, Higgsfield model, credits a second Draft, Full] — CASV's GEN_MODELS figures
  static AN_MODELS = [['kling', 'Kling', 'kling3_0', 1.75, 2], ['cinema', 'Cinema', 'cinematic_studio_video_v2', 1.5, 2], ['seedance', 'Seedance', 'seedance_2_5', 7, 16]];
  static anCasv() { let u = ''; try { u = localStorage.getItem('provident-casv-local') || ''; } catch (e) {} return (u || 'http://localhost:8794').replace(/\/+$/, ''); }
  anG() { return this._anG || (this._anG = { move: 'push_in', dur: 5, model: 'kling', mode: 'std', ext: true }); }
  anGSet(k, v) { this.anG()[k] = v; this.forceUpdate(); }
  anGCredits(vi) { const g = this.anG(), m = StudioBase.AN_MODELS.find(x => x[0] === g.model) || StudioBase.AN_MODELS[0]; return +(g.dur * m[g.mode === 'pro' ? 4 : 3] + (this.anExtOn(vi == null ? this.anCur() : vi) ? StudioBase.AN_EXT_CR : 0)).toFixed(2); }
  // EXTEND TO 9:16 (2026-11-20, CASV's feature, by request): a photo wider than 9:16 is not centre-cropped.
  // It goes to CASV's server whole, between flat grey bands (`ext` = the band), and the server has
  // Nano Banana 2.1 paint the bands with more of the scene, pastes the photo back over the middle and
  // makes the clip from that frame. The extension is priced in the same total. Per session, like the rest.
  static AN_EXT_CR = 2;
  // the variant's photo aspect (width / height), read once per photo; 0 while unknown
  anAsp(vi) {
    const A = this._anAsp || (this._anAsp = {}), now = Date.now(), k = this.anK(vi);
    if (!(A['t' + k] > now - 1500)) {
      A['t' + k] = now;
      StudioBase.sidecar().then(sc => { const v = sc && sc[this.anSlot(vi)], u = v && (typeof v === 'string' ? v : v.u); return u ? StudioBase.img(u) : null; })
        .then(im => { const a = im && im.naturalHeight ? im.naturalWidth / im.naturalHeight : 0; if (a !== (A[k] || 0)) { A[k] = a; this.forceUpdate(); } }).catch(() => {});
    }
    return A[k] || 0;
  }
  anWide(vi) { return this.anAsp(vi) > 1080 / 1920 * 1.03; }
  anExtOn(vi) { return this.anWide(vi) && this.anG().ext !== false; }
  // jobs by pid|variant, kept so a reload picks a running generation up again
  anJobs() {
    if (!this._anJobs) { try { this._anJobs = JSON.parse(localStorage.getItem(this.anCfg().jobs) || '{}') || {}; } catch (e) { this._anJobs = {}; } }
    return this._anJobs;
  }
  anJobSet(key, j) {
    const all = this.anJobs(); if (j) all[key] = j; else delete all[key];
    try { localStorage.setItem(this.anCfg().jobs, JSON.stringify(all)); } catch (e) {}
    this.forceUpdate();
  }
  async anApi(path, body) {
    const r = await fetch(StudioBase.anCasv() + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    return r.json();
  }
  // the variant's photo, centre-cropped to 9:16 at 1080 × 1920, as a JPEG data URL
  async anFrame(vi) {
    const im = await this.anPhoto(vi);
    const iw = im && (im.naturalWidth || im.width), ih = im && (im.naturalHeight || im.height);
    if (!iw || !ih) return '';
    const k = document.createElement('canvas'); k.width = 1080; k.height = 1920;
    const x = k.getContext('2d'), sc = Math.max(1080 / iw, 1920 / ih);
    x.drawImage(im, (1080 - iw * sc) / 2, (1920 - ih * sc) / 2, iw * sc, ih * sc);
    return k.toDataURL('image/jpeg', .92);
  }
  // a photo wider than 9:16: whole, at full width, centred between flat grey bands (what Nano Banana fills)
  async anFrameExt(vi) {
    const im = await this.anPhoto(vi);
    const iw = im && (im.naturalWidth || im.width), ih = im && (im.naturalHeight || im.height);
    if (!iw || !ih || iw / ih <= 1080 / 1920 * 1.03) return null;
    const h = Math.round(1080 * ih / iw), y = Math.round((1920 - h) / 2);
    const k = document.createElement('canvas'); k.width = 1080; k.height = 1920;
    const x = k.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 1080, 1920);
    x.drawImage(im, 0, y, 1080, h);
    return { photo: k.toDataURL('image/jpeg', .92), ext: { y, h } };
  }
  static anId() { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).slice(-12); }
  async anGen(vi) {
    if (vi == null) vi = this.anCur();
    const pid = this._anPid || this.state.pid || '', key = pid + '|' + this.anK(vi), g = this.anG();
    const mv = StudioBase.AN_MOVES.find(m => m[0] === g.move) || StudioBase.AN_MOVES[0];
    const md = StudioBase.AN_MODELS.find(m => m[0] === g.model) || StudioBase.AN_MODELS[0];
    this.anJobSet(key, { status: 'pricing' });
    const ex = g.ext !== false ? await this.anFrameExt(vi).catch(() => null) : null;
    const photo = ex ? ex.photo : await this.anFrame(vi).catch(() => '');
    if (!photo) { this.anJobSet(key, { status: 'failed', error: 'Add a background photo first: the clip is made from it.' }); return; }
    const id = StudioBase.anId();
    try {
      const r = await this.anApi('/api/animate/job', { id, name: this.anName(vi), move: mv[1], prompt: StudioBase.AN_PROMPT.replace('{move}', mv[2]), duration: g.dur, model: md[2], mode: g.mode, aspect: '9:16', photo, extend: ex ? true : undefined, ext: ex ? ex.ext : undefined });
      if (r.error) throw new Error(r.error);
      const q = await this.anApi('/api/animate/cost', { id });
      if (q.error) { this.anApi('/api/animate/cancel', { id }).catch(() => {}); this.anJobSet(key, { status: 'failed', error: q.error }); return; }
      this.anJobSet(key, { id, status: 'confirm', credits: q.credits, move: mv[1], dur: g.dur, ext: ex ? 1 : undefined });
    } catch (e) {
      this.anJobSet(key, { status: 'failed', error: 'CASV is not running on this computer (' + StudioBase.anCasv() + '). Start it, then try again.' });
    }
  }
  async anGenRun(vi) {
    const key = (this._anPid || '') + '|' + this.anK(vi == null ? this.anCur() : vi), j = this.anJobs()[key];
    if (!j || j.status !== 'confirm') return;
    try {
      const r = await this.anApi('/api/animate/run', { id: j.id });
      if (r.error) throw new Error(r.error);
      this.anJobSet(key, Object.assign({}, j, { status: 'working', at: Date.now(), step: j.ext ? 'extending' : '' })); this.anWatch();
    } catch (e) { this.anJobSet(key, { status: 'failed', error: 'Could not start it: ' + e.message }); }
  }
  // Cancel (asking the price, or the yes) withdraws the job; Stop waiting (generating, or waiting
  // on CASV) only stops this page watching — credits already spent are not refunded
  async anGenCancel(vi) {
    const key = (this._anPid || '') + '|' + this.anK(vi == null ? this.anCur() : vi), j = this.anJobs()[key];
    if (j && j.id && j.status === 'confirm') this.anApi('/api/animate/cancel', { id: j.id }).catch(() => {});
    this.anJobSet(key, null);
  }
  anWatch() {
    clearTimeout(this._anWT); this._anWT = 0;
    if (!Object.values(this.anJobs()).some(j => j.status === 'working' || j.status === 'casv')) return;
    this._anWT = setTimeout(() => this.anPoll(), 4000);
  }
  async anPoll() {
    this._anWT = 0;
    const all = this.anJobs(), keys = Object.keys(all);
    let jobs = null;
    if (keys.some(k => all[k].status === 'working')) { try { jobs = (await this.anApi('/api/animate/jobs')).jobs || []; } catch (e) { jobs = null; } }
    const land = async (key, blob, name) => {
      const i = key.lastIndexOf('|');
      this.anJobSet(key, null);
      await this.anSetClip(key.slice(i + 1), key.slice(0, i), blob, name);
    };
    for (const key of keys) {
      const j = all[key];
      if (j.status === 'working' && jobs) {
        const s = jobs.find(x => x.id === j.id);
        if (!s) { this.anJobSet(key, { status: 'failed', error: 'CASV no longer has this job.' }); continue; }
        if (s.status === 'failed') { this.anJobSet(key, { status: 'failed', error: s.error || 'Higgsfield could not make it.' }); continue; }
        if (s.status !== 'done') { if ((s.step || '') !== (j.step || '')) this.anJobSet(key, Object.assign({}, j, { step: s.step || '' })); continue; }
        try {
          const res = await fetch(StudioBase.anCasv() + '/api/animate/file?id=' + j.id);
          if (!res.ok) throw new Error(res.status);
          const blob = await res.blob();
          this.anApi('/api/animate/placed', { id: j.id }).catch(() => {});
          await land(key, blob, 'Higgsfield · ' + (j.move || 'clip') + '.mp4');
        } catch (e) { this.anJobSet(key, { status: 'failed', error: 'The clip is made but could not be fetched from CASV (' + e.message + ').' }); }
      } else if (j.status === 'casv') {
        // CASV's Send back to CAS parks the recorded 9:16 as the outbox part `bg` of this id
        try {
          const res = await fetch(StudioBase.anCasv() + '/api/outbox/file?id=' + j.id + '&part=bg');
          if (!res.ok) continue;
          await land(key, await res.blob(), 'CASV · ' + (this.anTitle() || 'video').slice(0, 40) + '.mp4');
        } catch (e) {}
      }
    }
    this.anWatch();
  }
  // EDIT IN CASV (2026-11-17), like Edit in Photoshop: a new CASV video — a fresh canvas with only
  // this photo, no wordmark — and its "Send back to CAS" records the 9:16 and parks it with the local
  // server; this page watches for it and places it as this variant's video (and on Drive).
  async anToCasv(vi) {
    // CASV on demand (2026-11-26): not on this Mac yet → offer to install it first (share-link.js)
    if (window.CasvGet && !(await CasvGet.ensure({ why: 'Edit in CASV opens this photo in the Video Studio.' }))) return;
    // the window opens on the click itself (after the upload below the browser calls it a pop-up)
    // …in the one CASV tab (2026-12-24): open already, the new video starts there and the open one is kept as its last
    const w = window.open('', 'casv'); let own = true; try { own = w.location.href === 'about:blank'; } catch (e) { own = false; }
    if (!w) { this.setState({ exportStatus: 'The browser blocked the CASV window. Allow pop-ups for this site.' }); return; }
    if (vi == null) vi = this.anCur();
    const key = (this._anPid || '') + '|' + this.anK(vi), photo = await this.anFrame(vi).catch(() => '');
    const name = this.anTitle().slice(0, 60), id = StudioBase.anId();
    let ok = false;
    if (photo) { try { ok = !(await this.anApi('/api/inbox/photo', { id, photo })).error; } catch (e) {} }
    if (!ok) {
      if (own) w.close();
      this.anJobSet(key, { status: 'failed', error: photo ? 'CASV is not running on this computer (' + StudioBase.anCasv() + '), or it is an older copy. Start it, then try again.' : 'Add a background photo first: CASV starts from it.' });
      return;
    }
    w.location.href = StudioBase.anCasv() + '/Provident%20Video%20Studio.html' + (this.anCfg().app === 'OPS' ? '?ops=1' : '') + '#new=' + encodeURIComponent(name) + '&photo=' + id + '&back=1'; w.focus();
    this.anJobSet(key, { id, status: 'casv', at: Date.now() }); this.anWatch();
  }
  // A CLIP THAT IS ONLY ON THIS COMPUTER (added before the project was on Drive) goes up by itself,
  // once per page, as soon as the project follows Drive: without it Status, the PM and the next
  // computer have nothing to play. EVERY design's, not only the open one's (2026-12-15: a post's
  // other pages were left behind).
  anUpAll() {
    const S = this._sh; if (!this.clipUp || !S || !/^D/.test(S.id || '') || S.role === 'pm') return;
    this.anVis().forEach(vi => {
      const k = this.anK(vi), v = this.anRec(this.state, k) || {}, c = this._clips[k], T = this._anTry || (this._anTry = {});
      if ((v.bgClip && v.bgClip.f) || (this._anUp && this._anUp[k]) || T[k] === c.url) return;
      T[k] = c.url; setTimeout(() => this.anDriveUp(k, this._anPid, c.blob, c.name, c.dur), 0);
    });
  }
  anGenVals(vi) {
    const k = this.anK(vi), F = this.anCfg(), g = this.anG(), j = this.anJobs()[(this._anPid || '') + '|' + k] || null, st = j ? j.status : '';
    if ((st === 'working' || st === 'casv') && !this._anWT) this.anWatch();
    const v = this.anRec(this.state, k) || {}, c = this._clips && this._clips[k], bc = v.bgClip && v.bgClip.f ? v.bgClip : null;
    const dl = this._anDl && this._anDl[k], up = this._anUp && this._anUp[k], has = !!(c || bc);
    this.anUpAll();
    const md = StudioBase.AN_MODELS.find(m => m[0] === g.model) || StudioBase.AN_MODELS[0];
    const mv = StudioBase.AN_MOVES.find(m => m[0] === g.move) || StudioBase.AN_MOVES[0];
    const open = !!(this._anOpen && this._anOpen[k]);
    const dur = c ? c.dur : bc ? bc.d : 0;
    return {
      anHas: has ? '1' : undefined, anNone: has ? undefined : '1',
      anClipName: c ? c.name : bc ? (bc.n || 'Video') : '',
      anClipSub: (dur ? Math.round(dur) + ' s \u00b7 ' : '') + (dl ? 'Loading from Drive\u2026' : up ? 'Saving to Drive\u2026' : bc ? 'Saved with the ' + F.proj + ' on Drive' : 'On this computer only'),
      anBusyOn: st === 'pricing' || st === 'working' || st === 'casv' ? '1' : undefined,
      anConfirmOn: st === 'confirm' ? '1' : undefined,
      anErrOn: st === 'failed' ? '1' : undefined, anErr: st === 'failed' ? j.error : '',
      anIdleOn: st === 'pricing' || st === 'working' || st === 'casv' || st === 'confirm' ? undefined : '1',
      anJobHead: st === 'pricing' ? 'Asking Higgsfield for the price' : st === 'working' ? 'Generating with Higgsfield' : st === 'casv' ? 'Waiting for CASV' : '',
      anJobSub: st === 'pricing' ? 'Nothing is spent yet.'
        : st === 'working' ? (j.step === 'extending' ? 'Nano Banana is extending the photo to 9:16 first. ' : '') + (j.move || '') + ', ' + (j.dur || '') + ' s \u00b7 usually a few minutes. It lands here by itself; keep working.'
        : st === 'casv' ? 'Edit the video there, then press Send back to ' + F.app + '. It lands here by itself.'
        : st === 'confirm' ? (j.move || '') + ', ' + (j.dur || '') + ' s' + (j.ext ? ', extended to 9:16 first' : '') + ' \u00b7 ' + j.credits + ' credits from your Higgsfield plan.' : '',
      anBusyX: st === 'pricing' ? 'Cancel' : 'Stop waiting',
      anYesLabel: st === 'confirm' ? 'Generate \u00b7 ' + j.credits + ' credits' : 'Generate',
      anWaysHead: has ? 'Replace it' : 'Add a video',
      anGenOpenOn: open ? '1' : undefined, anGenAria: open ? 'true' : 'false',
      anOpenGen: () => { (this._anOpen || (this._anOpen = {}))[k] = !open; if (st === 'failed') this.anJobSet((this._anPid || '') + '|' + k, null); else this.forceUpdate(); },
      anMoves: StudioBase.AN_MOVES.map(m => ({ label: m[1], on: g.move === m[0] ? '1' : undefined, aria: g.move === m[0] ? 'true' : 'false', pick: () => this.anGSet('move', m[0]) })),
      anModels: StudioBase.AN_MODELS.map(m => ({ label: m[1], on: g.model === m[0] ? '1' : undefined, tip: m[1] + ' \u00b7 about ' + m[3] + ' credits a second on Draft, ' + m[4] + ' on Full', pick: () => this.anGSet('model', m[0]) })),
      anD5: g.dur === 5 ? '1' : undefined, anD10: g.dur === 10 ? '1' : undefined,
      anSetD5: () => this.anGSet('dur', 5), anSetD10: () => this.anGSet('dur', 10),
      anDraft: g.mode !== 'pro' ? '1' : undefined, anFull: g.mode === 'pro' ? '1' : undefined,
      anSetDraft: () => this.anGSet('mode', 'std'), anSetFull: () => this.anGSet('mode', 'pro'),
      anPriceLabel: 'See the price \u00b7 ~' + this.anGCredits(vi) + ' credits',
      anWideOn: open && this.anWide(vi) ? '1' : undefined,
      anExtY: g.ext !== false ? '1' : undefined, anExtN: g.ext === false ? '1' : undefined,
      anSetExtY: () => this.anGSet('ext', true), anSetExtN: () => this.anGSet('ext', false),
      anExtNote: g.ext !== false ? 'The photo is wider than the video, so it is not cropped: Nano Banana 2.1 adds more of the scene above and below it first, then the clip is made. The photo itself stays as it is. ' + StudioBase.AN_EXT_CR + ' credits.'
        : 'The photo is centre-cropped to 9:16.',
      anGenGo: () => this.anGen(vi), anGenYes: () => this.anGenRun(vi), anGenNo: () => this.anGenCancel(vi),
      anAdd: () => this.anAdd(vi), anRemove: () => this.anRemove(vi),
      anToCasv: () => this.anToCasv(vi)
    };
  }
  anDlg() {
    const el = document.createElement('div'); el.className = 'an-dlg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', this.anCfg().dlg);
    el.innerHTML = '<div class="an-dlg-c"><h2>' + this.anCfg().dlg + '</h2><p class="an-dlg-s" role="status"></p><canvas class="an-dlg-cv"></canvas><div class="an-dlg-b"><i></i></div><button type="button" class="p-ghost">Cancel</button></div>';
    document.body.appendChild(el);
    const ui = { el, canvas: el.querySelector('canvas'), cancelled: false,
      say: t => { el.querySelector('.an-dlg-s').textContent = t; },
      progress: p => { el.querySelector('.an-dlg-b i').style.width = Math.max(0, Math.min(100, p * 100)).toFixed(1) + '%'; },
      close: () => el.remove() };
    el.querySelector('button').onclick = () => { ui.cancelled = true; ui.say('Stopping…'); };
    return ui;
  }
  static anMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    return ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
  }
  // one size of one variant, recorded as the clip plays through once; null when cancelled
  async anRecord(state, vi, sizeKey, assets, clip, mime, ui) { const r = await this.anRecordSet(state, vi, [sizeKey], assets, clip, mime, ui); return r ? r[sizeKey] : null; }
  // SEVERAL SIZES IN ONE PASS (2026-11-26, by request: "speeding up the time to save the animated"):
  // the recording is real time, so the 1:1 and the 9:16 recorded one after the other cost the clip
  // twice. Both read the same clip, so it plays ONCE and every tick paints each size's design over
  // that frame into its own canvas and recorder. Returns { sizeKey: bytes }, or null when cancelled.
  async anRecordSet(state, vi, sizeKeys, assets, clip, mime, ui) {
    const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; vid.preload = 'auto'; vid.src = clip.url;
    await new Promise((res, rej) => { vid.onloadeddata = res; vid.onerror = () => rej(new Error('The clip could not be read.')); });
    // wait until the browser says it can play straight through, so the first seconds do not stall
    if (vid.readyState < 4) await new Promise(res => { vid.oncanplaythrough = res; setTimeout(res, 3000); });
    // the picture the design reads as its background photo
    const fc = document.createElement('canvas'); fc.width = vid.videoWidth; fc.height = vid.videoHeight;
    fc.naturalWidth = fc.width; fc.naturalHeight = fc.height;
    const fx = fc.getContext('2d');
    let frames = 0, lost = 0;
    // every painted frame is pushed to the recorder by hand (captureStream(0) + requestFrame), so
    // the file holds exactly what was drawn. The first size is drawn in the dialog's own canvas.
    const jobs = sizeKeys.map((sizeKey, i) => {
      const T = this.constructor.PXT[sizeKey], A = this.anAssets(state, vi, sizeKey, assets, fc);
      const built = this.buildOps(state, vi, sizeKey, A);
      const rc = i ? document.createElement('canvas') : ui.canvas; rc.width = T.W; rc.height = T.H;
      const stream = rc.captureStream(0), track = stream.getVideoTracks()[0];
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12e6 }), chunks = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      return { sizeKey, built, rx: rc.getContext('2d'), stream, track, rec, chunks, stopped: new Promise(res => { rec.onstop = res; }) };
    });
    const paint = () => {
      fx.drawImage(vid, 0, 0, fc.width, fc.height);
      jobs.forEach(j => { j.rx.drawImage(this.renderOpsToCanvas(j.built, 1), 0, 0); if (j.track && j.track.requestFrame) j.track.requestFrame(); });
      frames++;
    };
    jobs.forEach(j => j.rec.start());
    paint();
    const t0 = performance.now();
    await vid.play();
    // A TIMER, not requestAnimationFrame or requestVideoFrameCallback: both are throttled to a
    // couple of frames a second wherever the page is not being composited (measured in the
    // Browser pane: 2 rAF a second against 31 timers), and the file then stutters. 30 a second,
    // skipping a tick whose picture has not moved on.
    await new Promise(res => {
      let done = false, last = -1, lastW = 0; const end = () => { if (!done) { done = true; res(); } };
      const tick = () => {
        if (done) return; if (ui.cancelled || vid.ended) return end();
        const t = performance.now();
        if (vid.currentTime !== last) {
          // A HITCH IS MEASURED (2026-11-18): the recording is real time, so a tick that arrives late
          // (the clip ran on without being painted) or a clip that stood still leaves a freeze or a
          // skip in the file. Anything past 0.12 s between two painted frames is counted as time lost;
          // anExport records the size again when it adds up.
          if (last >= 0) { const gm = vid.currentTime - last, gw = (t - lastW) / 1000, g = Math.max(gm, gw); if (g > .12) lost += g - .04; }
          last = vid.currentTime; lastW = t; paint(); ui.progress(vid.duration ? vid.currentTime / vid.duration : 0);
        }
        setTimeout(tick, Math.max(0, 33 - (performance.now() - t)));
      };
      vid.onended = end; vid.onerror = end;
      setTimeout(tick, 33);
    });
    vid.pause(); jobs.forEach(j => j.rec.stop()); await Promise.all(jobs.map(j => j.stopped)); jobs.forEach(j => j.stream.getTracks().forEach(t => t.stop()));
    this._anLast = { size: sizeKeys.join('+'), frames, secs: (performance.now() - t0) / 1000, mime, lost };
    if (ui.cancelled) return null;
    const out = {};
    for (const j of jobs) out[j.sizeKey] = new Uint8Array(await new Blob(j.chunks, { type: mime }).arrayBuffer());
    return out;
  }
  async anExport() {
    if (this._anBusy) return;
    const state = this.state, name = this.anExpName(); if (!name) return;
    this.anClip();
    const vis = this.anVis(state);
    if (!vis.length) { this.setState({ exportStatus: this.anCfg().none }); return; }
    const mime = StudioBase.anMime();
    if (!mime) { this.setState({ exportStatus: 'This browser cannot record video. Use Chrome.' }); return; }
    const ext = /mp4/.test(mime) ? 'mp4' : 'webm';
    this._anBusy = true;
    const ui = this.anDlg();
    try {
      const safeLoad = f => { try { return document.fonts.load(f).catch(() => null); } catch (e) { return Promise.resolve(null); } };
      await Promise.all(['100 103px "Google Sans Flex"', '300 41px "Google Sans Flex"', '500 28px "Google Sans Flex"'].map(safeLoad));
      const assets = await this.loadAssets(state);
      const jobs = [];
      // one job per variant: its 1:1 and 9:16 are recorded together, in one play of the clip (anRecordSet)
      vis.forEach(vi => { const ks = this.anSizesOf(state, vi); if (ks.length) jobs.push([vi, ks]); });
      const files = [];
      for (let i = 0; i < jobs.length; i++) {
        const [vi, ks] = jobs[i], what = ks.map(k => this.anCfg().nm[k]).join(' and ') + (ks.length > 1 ? ' together' : '');
        ui.progress(0); ui.say('Recording ' + (i + 1) + ' of ' + jobs.length + ' \u00b7 ' + what + '. It takes as long as the clip; keep this tab in front.');
        let data = await this.anRecordSet(state, vi, ks, assets, this._clips[this.anK(vi)], mime, ui);
        // one that stuttered is recorded once more and the smoother of the two is kept
        if (data && this._anLast && this._anLast.lost > .25) {
          const first = this._anLast.lost;
          ui.progress(0); ui.say('Recording ' + (i + 1) + ' of ' + jobs.length + ' \u00b7 ' + what + ' again: the first pass stuttered. Keep this tab in front.');
          const again = await this.anRecordSet(state, vi, ks, assets, this._clips[this.anK(vi)], mime, ui);
          if (!again) data = null; else if (this._anLast.lost < first) data = again; else this._anLast.lost = first;
        }
        if (!data) { this.setState({ exportStatus: 'Animated export cancelled — nothing was saved.' }); return; }
        ks.forEach(k => files.push({ name: this.anFile(name, vi, k, ext), data: data[k] }));
      }
      ui.say('Saving…');
      await this.deliver(files, name, { overwrite: true });
    } catch (err) {
      console.warn(err);
      this.setState({ exportStatus: 'Animated export failed: ' + (err && err.message || err) });
    } finally { this._anBusy = false; ui.close(); }
  }
};
// onto the base, so both studios' engines have them (a studio's own method of the same name wins)
const put = (to, from, skip) => Object.getOwnPropertyNames(from).forEach(n => { if (skip.indexOf(n) < 0) Object.defineProperty(to, n, Object.assign({}, Object.getOwnPropertyDescriptor(from, n), { configurable: true, writable: true })); });
put(StudioBase.prototype, VideoBg.prototype, ['constructor']);
put(StudioBase, VideoBg, ['length', 'name', 'prototype']);

const st = document.createElement('style'); st.id = 'video-bg-css';
st.textContent = `
[data-anfr]{cursor:grab;outline:2px solid var(--pds-ink);outline-offset:2px}
[data-anfr] *{cursor:inherit}
[data-anfr][data-anfr-drag]{cursor:grabbing}
.sx-an-n{margin:0;font:400 13px/1.4 var(--pds-font);color:var(--pds-ink-2)}
.sx-an-r{display:flex;gap:8px;flex-wrap:wrap}
.an-clip{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.an-clip-n{margin:0;display:flex;flex-direction:column;gap:2px;min-width:0}
.an-clip-n b{font:500 13px/1.3 var(--pds-font);color:var(--pds-ink);overflow-wrap:anywhere}
.an-clip-n s{text-decoration:none;font:400 12px/1.4 var(--pds-font);color:var(--pds-ink-2)}
.an-clip-r{display:flex;gap:8px;flex-wrap:wrap}
.an-box{display:flex;flex-direction:column;gap:10px;margin-top:10px;grid-column:1 / -1;min-width:0}
.an-cur{display:flex;align-items:center;gap:10px;padding:10px 8px 10px 12px;border-radius:12px;background:var(--pds-fill)}
.an-cur-i{flex:none;width:20px;height:20px;fill:currentColor;color:var(--pds-ink)}
.an-cur .an-clip-n{flex:1}
.an-x{flex:none;display:grid;place-items:center;width:32px;height:32px;border:none;border-radius:50%;background:transparent;color:var(--pds-ink-2);cursor:pointer}
.an-x:hover{background:var(--pds-fill-hover);color:var(--pds-ink)}
.an-x svg{width:18px;height:18px;fill:currentColor}
.an-x:focus-visible,.an-way:focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}
.an-job{display:flex;align-items:center;gap:10px;padding:12px;border-radius:12px;background:var(--pds-fill)}
.an-job{flex-wrap:wrap}
.an-job .an-clip-n{flex:1 1 calc(100% - 30px);min-width:0}
.an-job>.p-ghost{flex:none;width:auto;margin-left:26px}
.an-job-q>.an-clip-r{margin:0}
.an-job-q{flex-direction:column;align-items:stretch}
.an-job-q .an-clip-n{flex:none}
.an-spin{flex:none;width:16px;height:16px;border-radius:50%;border:2px solid var(--pds-line);border-top-color:var(--pds-ink);animation:anSpin 1s linear infinite}
@keyframes anSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.an-spin{animation-duration:3s}}
.an-ways{display:flex;flex-direction:column;gap:6px}
.an-way{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;border:none;border-radius:12px;background:var(--pds-fill);color:var(--pds-ink);text-align:left;cursor:pointer;font:inherit;transition:background-color var(--pds-dur-fast) var(--pds-ease)}
.an-way:hover{background:var(--pds-fill-hover)}
.an-way[data-on]{border-bottom-left-radius:4px;border-bottom-right-radius:4px}
.an-way svg{flex:none;width:20px;height:20px;fill:currentColor;color:var(--pds-ink-2)}
.an-way span{display:flex;flex-direction:column;gap:2px;min-width:0}
.an-way b{font:500 13px/1.3 var(--pds-font)}
.an-way s{text-decoration:none;font:400 12px/1.4 var(--pds-font);color:var(--pds-ink-2)}
.an-gen{display:flex;flex-direction:column;gap:8px;margin:-4px 0 4px;padding:12px;border-radius:4px 4px 12px 12px;background:var(--pds-fill)}
.an-gen-2{display:grid;grid-template-columns:1fr;gap:8px}
.an-gen-2>div{display:flex;flex-direction:column;gap:8px;min-width:0}
.an-box .an-wide{width:100%;height:auto;min-height:40px;margin-top:4px;padding:10px 13px;line-height:1.3;white-space:normal}
.an-gen .an-mv,.an-gen .p-tabs{background:var(--pds-panel)}
.an-gen-h{font:500 13px/1.3 var(--pds-font);color:var(--pds-ink)}
.an-gen-l{font:400 12px/1.3 var(--pds-font);color:var(--pds-ink-2)}
.an-mvs{display:flex;flex-wrap:wrap;gap:6px}
.an-mv{border:none;border-radius:var(--pds-r-full);padding:7px 12px;background:var(--pds-fill);color:var(--pds-ink);font:400 12.5px/1 var(--pds-font);cursor:pointer;transition:background-color var(--pds-dur-fast) var(--pds-ease)}
.an-mv:hover{background:var(--pds-fill-hover)}
.an-mv[data-on],.an-mv[data-on]:hover{background:var(--pds-selected);color:var(--pds-ink);font-weight:500;box-shadow:inset 0 0 0 1px var(--pds-ink)}
.an-mv:focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}
.an-gen-n{margin:0;font:400 12px/1.4 var(--pds-font);color:var(--pds-ink-2)}
.an-gen-n[data-warn]{color:var(--pds-bad)}
.an-box .p-ghost.an-go,.an-box .p-ghost.an-go:hover{background:var(--pds-solid);color:var(--pds-on-solid);border-color:transparent}
.an-dlg{position:fixed;inset:0;z-index:4000;display:grid;place-items:center;padding:16px;background:color-mix(in srgb,var(--pds-bg) 55%,transparent)}
.an-dlg-c{width:min(420px,100%);box-sizing:border-box;padding:24px;border-radius:16px;background:var(--pds-panel);color:var(--pds-ink);box-shadow:0 0 0 1px var(--pds-line);font-family:var(--pds-font);display:grid;gap:12px;justify-items:start}
.an-dlg-c h2{margin:0;font:400 20px/1.2 var(--pds-font)}
.an-dlg-s{margin:0;font:400 14px/1.4 var(--pds-font);color:var(--pds-ink-2)}
.an-dlg-cv{max-width:100%;max-height:46vh;border-radius:8px;background:var(--pds-line);justify-self:center}
.an-dlg-b{width:100%;height:4px;border-radius:2px;background:var(--pds-line);overflow:hidden}
.an-dlg-b i{display:block;height:100%;width:0;background:var(--pds-ink)}
`;
document.head.appendChild(st);
})();
