// SHARED EDIT LINKS — one copy for both studios, loaded after studio-base.js.
//
// Share › "Copy edit link" puts the open project on the site's share store (api/share.py)
// and hands back a link. Whoever opens it is asked their name, gets the project with its
// photos, and can change it; every change goes back to the store and reaches everyone else
// on the link within a few seconds. The Changes panel on the right says who changed what.
//
// THE PROJECT IS STILL THE STATE. A save sends the state with the per-tab keys left out
// (which slide is selected, which screen is open), and the photos one at a time, split
// into parts. Two people editing at once are merged field by field against the last state
// both saw (merge3); only an edit to the very same field is decided by whoever saved last.
// Undo stays local and is cleared when someone else's change lands.
//
// WHICH PROJECT A TAB IS SHARING lives in sessionStorage (per tab, survives the reloads the
// studios do on purpose) with the project's pid. A tab that opens another project — a new
// one, a recent, a template — has a different pid, so the link simply stops there. That is
// what makes it impossible for a new project to be saved over a shared one.
(function () {
  'use strict';
  // THE LIVE SITE IS THE OFFICE SERVER (2026-11-26, standing instruction: everything on ngrok, nothing
  // to the old Vercel app). Its own /api/share and /api/gauth answer there (tools/office-server).
  const PUBLIC = 'https://design-studio.ngrok-free.dev';
  const PART = 900000;              // characters per photo part — well under a request's 4.5 MB
  const POLL = 12000, DEBOUNCE = 2500, BURST = 90000;
  const NAME_KEY = 'provident-share-name';
  // Per-tab keys: never sent, never overwritten by someone else's save.
  const LOCAL = ['sel', 'focusSz', 'screen', 'exportStatus', 'activeVi', 'activeSi', 'exportMenuOpen', 'exportKind',
    'storyOn', 'rcvGuide', 'gdStep', 'gdAsk', 'hubPost', 'mockMode', 'shB'];
  // A HIDDEN CANVAS IS NOT EXPORTED, ON A LINK EITHER (2026-11-26, by request: "there were hidden
  // design that was included in the package download"). In the Campaign studio `storyOn` is not a
  // view setting: it is the carousel's Story 9:16 eye, and the export leaves a hidden Story out
  // (sizesFor). Kept per tab, it never reached a link, so performance marketing's window drew every
  // page's hidden 9:16 and zipped it. There it travels with the project; Organic's stays per tab.
  const localKeys = eng => eng && eng.constructor && typeof eng.constructor.storyShown === 'function' ? LOCAL.filter(k => k !== 'storyOn') : LOCAL;
  const SP = StudioBase.prototype;

  const SITES = /(^|\.)vercel\.app$|^design-studio\.ngrok-free\.dev$/;
  // ---------- small helpers ----------
  // Key order is not a change: the studios' load and normalise steps rebuild objects, so the
  // same project can come back with its keys in another order. Every comparison is canonical.
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(x => x === undefined ? 'null' : canon(x)).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return v === undefined ? 'null' : JSON.stringify(v);
  }
  const jsonEq = (a, b) => a === b || canon(a) === canon(b);
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const idArr = a => Array.isArray(a) && a.length > 0 && a.every(x => isObj(x) && x.id != null) && new Set(a.map(x => String(x.id))).size === a.length;
  // THREE-WAY MERGE: what I changed since `b` wins where I changed it, what they changed wins
  // everywhere else. Lists of things with ids (slides, components, variants' mods) merge by
  // id, so one person adding a page while another retypes a headline keeps both.
  function merge3(b, m, t) {
    if (jsonEq(m, b)) return t;
    if (jsonEq(t, b) || jsonEq(m, t)) return m;
    if (isObj(b) && isObj(m) && isObj(t)) {
      const out = {};
      new Set(Object.keys(m).concat(Object.keys(t))).forEach(k => {
        const r = merge3(b[k], m[k], t[k]);
        if (r !== undefined) out[k] = r;
      });
      return out;
    }
    if ((Array.isArray(b) || b === undefined) && idArr(m) && idArr(t) && (b === undefined || b.length === 0 || idArr(b))) {
      const B = {}, M = {}, T = {};
      (b || []).forEach(x => { B[x.id] = x; }); m.forEach(x => { M[x.id] = x; }); t.forEach(x => { T[x.id] = x; });
      const bo = (b || []).map(x => String(x.id)), mo = m.map(x => String(x.id)), to = t.map(x => String(x.id));
      const order = !jsonEq(mo, bo) ? mo.slice() : to.slice();
      mo.concat(to).forEach(id => { if (order.indexOf(id) < 0) order.push(id); });
      const out = [];
      order.forEach(id => {
        const inB = id in B, inM = id in M, inT = id in T;
        if (inB && (!inM || !inT)) return;              // deleted on one side
        const r = merge3(B[id], M[id], T[id]);
        if (r !== undefined) out.push(r);
      });
      return out;
    }
    if (Array.isArray(b) && Array.isArray(m) && Array.isArray(t) && b.length === m.length && m.length === t.length) {
      return m.map((x, i) => merge3(b[i], x, t[i]));
    }
    return m;
  }
  StudioBase.merge3 = merge3;
  function fnv(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36) + s.length.toString(36);
  }
  const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const clip = (t, n) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  function ago(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    const d = new Date(ms), t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (s < 86400 && new Date().getDate() === d.getDate()) return 'today ' + t;
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + t;
  }
  const IS = () => customElements.get('image-slot');
  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    try {
      const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok;
    } catch (e) { return false; }
  }

  // Where the share store answers: the page's own origin on the office server (and on the old
  // Vercel copy while it exists, which keeps to itself); a studio opened anywhere else (a local
  // file, localhost) talks to the office server. localStorage['provident-share-base'] overrides
  // both, which is how tools/share-dev/serve.py is tested.
  StudioBase.shareBase = function () {
    const o = lsGet('provident-share-base');
    if (/^https?:\/\/[^/]+$/.test(o)) return o;
    if (SITES.test(location.hostname)) return location.origin;
    return PUBLIC;
  };
  // WHERE A LINK OPENS (2026-11-24, by request): the site the studio is running on, so a link made
  // on the office server (design-studio.ngrok-free.dev) opens there. Anywhere else (a local file,
  // localhost) a link opens on the office server.
  StudioBase.linkBase = function () {
    const o = lsGet('provident-share-base');
    if (/^https?:\/\/[^/]+$/.test(o)) return o;
    return SITES.test(location.hostname) ? location.origin : PUBLIC;
  };
  // a name typed once wins; otherwise the Google account this computer signed in with
  // WHO IS EDITING: the Google account signed in on this computer when there is one (every
  // review link stored on Drive needs that sign-in anyway), so nobody is asked their name; a
  // typed name only where no account is known. The account's full display name, so two people
  // with one first name stay apart in the logs.
  StudioBase.shareWho = () => {
    const D = window.providentDrive, w = D && D.who ? D.who() : null;
    if (!w) return null;
    return { name: String(w.name || '').replace(/\s+/g, ' ').trim() || (D.alias ? D.alias(w) : '') || w.email, email: w.email };
  };
  StudioBase.shareName = () => { const w = StudioBase.shareWho(); return (w && w.name) || lsGet(NAME_KEY) || lsGet('adstudio-author') || ''; };

  SP.shApp = function () { return this.sessionApp(); };
  SP.shKey = function (s) { return 'provident-share' + (s || '') + ':' + this.shApp(); };
  SP.shSpec = function () { return StudioBase.SESSIONS[this.shApp()]; };
  SP.shLink = function (id) {
    const sp = this.shSpec();
    return StudioBase.linkBase() + '/' + encodeURIComponent(sp ? sp.file : '') + '#share=' + id;
  };
  async function api(op, q, body, raw) {
    if (q && isDs(q.id)) return dsApi(op, q, body);
    // an ad set from the old share store: the same refusal for a view-only role (posts are Drive-only)
    if (/^rs(step|set|del|launch|video|grant|dl)$/.test(op) && viewOnly()) throw dsFail(403, RO_ERR);
    if (op === 'rsinfo' && q && q.ids && String(q.ids).split(',').some(isDs)) {
      // an archive holding both kinds: Drive ad sets from Drive, the rest from the share store
      const all = String(q.ids).split(','), dsIds = all.filter(isDs), up = all.filter(x => !isDs(x));
      // not signed in to Google: the share store's ad sets still list, and the archive asks for a sign-in
      const [a, b] = await Promise.all([dsInfo(dsIds, q.full === '1').catch(e => { if (e.gdAuth) return { items: [], sign: dsIds.length }; throw e; }), up.length ? api('rsinfo', Object.assign({}, q, { ids: up.join(',') })) : { items: [] }]);
      const by = {}; a.items.concat(b.items || []).forEach(x => { by[x.id] = x; });
      return { items: all.map(x => by[x]).filter(Boolean), sign: a.sign || 0 };
    }
    let u = StudioBase.shareBase() + '/api/share?op=' + op;
    Object.keys(q || {}).forEach(k => { if (q[k] != null && q[k] !== '') u += '&' + k + '=' + encodeURIComponent(q[k]); });
    const opt = { cache: 'no-store' };
    if (body !== undefined) { opt.method = 'POST'; opt.headers = { 'Content-Type': raw ? 'text/plain' : 'application/json' }; opt.body = raw ? body : JSON.stringify(body); }
    let r;
    try { r = await fetch(u, opt); }
    catch (e) { const er = new Error('The share store could not be reached — check the connection and try again.'); er.net = true; throw er; }
    if ((op === 'chunk' || op === 'pv') && r.ok) return r.text();
    let d = null; try { d = await r.json(); } catch (e) {}
    if (r.status === 409) { const er = new Error('stale'); er.stale = true; er.rev = d && d.rev; throw er; }
    if (!r.ok) throw new Error((d && d.error) || ('The share store answered HTTP ' + r.status + '.'));
    return d;
  }

  // ══ REVIEW LINKS ON GOOGLE DRIVE (2026-10-27) ══════════════════════════════════════════════
  // An ad set made from now on lives in the Drive folder the designer names when starting it,
  // not in the share store:
  //   <Main folder>/
  //     Ad set review/Ad set.json          the ad set: labels, steps, the three links, its log
  //     <Market>/<Audience>/<English|Arabic>/
  //       <name>.adstudio.json             the project, with its review data (revision, photo
  //                                        map, changelog) under `review`; a session file too
  //       Assets/background-variant-a.webp  …its pictures, one file per picture
  //       <name>_Variant A_feed.jpg …      the exports, flat, when the designer exports there
  // A project's id is 'D' + its .adstudio.json's Drive file id; an ad set link is
  // 'R' + a random token + '.' + Ad set.json's file id. dsApi answers the share store's own
  // requests (get, sync, rev, save, rsget, rsstep, rsset, rsdel, rsinfo) in the same shapes, so
  // every screen of the review links works unchanged. Drive's sharing is the access control:
  // whoever opens a link signs in with their Google account and needs access to the folder; the
  // role in the link (designer, content team, performance marketing) is a workflow, as before.
  // the ad set's record is one file in the Main folder, named after the ad set; ad sets started
  // before it moved there keep theirs in 'Ad set review/Ad set.json' (links reach it by file id)
  const DS_SET = 'Ad set review', DS_FILE = 'Ad set.json', DS_ASSETS = 'Assets', DS_TAIL = '_Adset.json';
  const dsSetName = name => dsSafe(name || 'Ad set') + DS_TAIL;
  const DS_LANG = { ENG: 'English', ARB: 'Arabic' }, DS_FOLDER = 'application/vnd.google-apps.folder';
  // A DESIGN MADE OUTSIDE CAS (op rsext): its four Meta shapes, named as CAS exports name them
  // (CampaignStudio.EXPORT_NAME), so the Ad sets window's scan files them as Feed, Portrait, Story, Horizontal
  const EXT_APP = 'provident-outside-design', EXT_SK = ['sq', 'pt', 'st', 'ls'];
  const EXT_NAME = { sq: 'feed', pt: 'Portrait_3x4', st: 'Story', ls: 'Landscape_1.91x1' };
  const EXT_LABEL = { sq: 'Feed 1:1', pt: 'Portrait 3:4', st: 'Story 9:16', ls: 'Horizontal 1.91:1' };
  const EXT_RATIO = { sq: 1, pt: 3 / 4, st: 9 / 16, ls: 1.91 };
  // THE UNBRANDED VERSION OF AN AUDIENCE (2026-11-05). In a Mixed ad set every audience can also
  // run unbranded, with its own words: that version is an audience of its own, "Family ·
  // Unbranded", so it has its own steps, Arabic, copy check and Drive folder with no new keys
  // anywhere. Its first project is a copy of the branded English design on the unbranded look.
  const UB = ' · Unbranded';
  const isUb = a => typeof a === 'string' && a.length > UB.length && a.slice(-UB.length) === UB;
  const ubBase = a => isUb(a) ? a.slice(0, -UB.length) : a;
  // MORE THAN ONE DESIGN PER AUDIENCE (2026-11-10, by request): an audience's next design is an
  // audience of its own named "<aud> · Design 2" (3, 4…), as the unbranded version is "· Unbranded":
  // its own projects, Drive folder, steps and Arabic, drawn inside its audience's card on Status.
  // "Investor · Design 2 · Unbranded" is that design's unbranded version.
  const DSG = ' · Design ';
  const dsgOf = a => { const m = typeof a === 'string' && / · Design (\d+)(?: · Unbranded)?$/.exec(a); return m ? +m[1] : 1; };
  const audRoot = a => ubBase(a).replace(/ · Design \d+$/, '');
  const isDs = id => /^[DR][\w.-]{20,}$/.test(String(id || ''));
  const isRsId = id => { id = String(id || ''); return /^[A-Za-z0-9]{16}$/.test(id) || /^R[\w-]+\.[\w-]{20,}$/.test(id); };
  const SHARE_ID = /^(?:[A-Za-z0-9]{8,16}|[DR][\w.-]{20,})$/;
  const dsOn = () => !!(window.providentDrive && window.providentDrive.clientId && window.providentDrive.clientId());
  // a person's Google photo in an avatar circle, where access.js knows it (2026-11-11); else ini
  const avIn = (n, ini, em) => { const A = window.providentAccess; return A && A.avIn ? A.avIn(n, em, ini) : esc(ini); };
  // the three ad set links, as people say them, and the account roles each one opens for
  const LINK_WHO = { dd: 'designer', ct: 'content team', pm: 'performance marketing' };
  const LINK_FOR = { dd: ['designer'], ct: ['designer', 'ct', 'cten', 'ctar'], pm: ['designer', 'pm', 'dmt'] };
  // LIKENESS: the photo's fingerprint is only known in the designer's own tab; a summary sent from
  // the ad set link or the Tracker carries none, so the one already stored is kept
  function simKeepPh(nw, old) {
    const o = old && old.sim, n = nw && nw.sim;
    if (n && !n.ph && o && o.ph) nw.sim = Object.assign({}, n, { ph: o.ph });
    return nw;
  }
  function dsFail(code, msg) { const e = new Error(msg); e.code = code; return e; }
  function dsAuth() { const e = new Error('Sign in with Google to open this review — it is stored in the ad set’s Drive folder.'); e.gdAuth = true; return e; }
  async function dsFetch(path, opt) {
    const D = window.providentDrive;
    if (!D || !(await D.ensure())) { dsSignBar(); throw dsAuth(); }
    try { return await D.fetch(D.base() + path, opt); }
    catch (e) { if (e && e.gdAuth) dsSignBar(); throw e; }
  }
  const DS_F = 'id,name,mimeType,version,modifiedTime,size,parents';
  async function dsList(parent, name) {
    let q = "'" + parent + "' in parents and trashed=false";
    if (name != null) q += " and name='" + String(name).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    const out = []; let tok = '';
    do {
      const r = await dsFetch('/drive/v3/files?q=' + encodeURIComponent(q) + '&fields=nextPageToken,files(' + DS_F + ')&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true' + (tok ? '&pageToken=' + tok : ''));
      const d = await r.json(); out.push(...(d.files || [])); tok = d.nextPageToken || '';
    } while (tok);
    return out;
  }
  // THE CAMPAIGNS FOLDER: the one Drive folder every campaign lives under. Status reads every
  // ad set in it (a few folders deep), so anyone who can see the folder sees every campaign —
  // performance marketing's browser has no list of its own. A campaign set up with no folder
  // of its own gets one inside it. Per computer, localStorage['provident-status-root'] can
  // point somewhere else (a folder link or id).
  const DS_HOME = '1Xj6QMTlEAuOkcafWWFW4rECpe8Ja6s69';
  const dsHome = () => { const v = lsGet('provident-status-root'); return (window.providentDrive && window.providentDrive.id(v)) || DS_HOME; };
  const dsQ = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  async function dsQuery(q) {
    const out = []; let tok = '';
    do {
      const r = await dsFetch('/drive/v3/files?q=' + encodeURIComponent(q) + '&fields=nextPageToken,files(' + DS_F + ')&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&corpora=allDrives' + (tok ? '&pageToken=' + tok : ''));
      const d = await r.json(); out.push(...(d.files || [])); tok = d.nextPageToken || '';
    } while (tok);
    return out;
  }
  // every ad set record under the campaigns folder. It sits in its campaign's own folder, one
  // level down (an older one in that folder's 'Ad set review'), so the scan reads the campaigns
  // folder, then every campaign folder, then every folder directly inside a campaign folder, in a
  // few batched queries — never deeper into the work.
  // ONE LEVEL DEEPER (2026-11-21, by request): The Vault by Imtiaz's record had been moved into its
  // campaign's "Broad 1" folder, so a browser building its list fresh never found it and it left
  // Tracker there. Every subfolder of a campaign is now read too ('Ad set review' among them);
  // deleted records found there (old drafts) are skipped by dsDiscover as before.
  async function dsFindSets(root) {
    const found = []; let level = [root];
    for (let depth = 0; depth < 3 && level.length; depth++) {
      const next = [], last = depth === 2;
      for (let i = 0; i < level.length; i += 30) {
        const par = level.slice(i, i + 30).map(id => dsQ(id) + ' in parents').join(' or ');
        const files = await dsQuery('(' + par + ') and trashed=false and (' + (last ? '' : 'mimeType=' + dsQ(DS_FOLDER) + ' or ') + "name contains '" + DS_TAIL + "' or name=" + dsQ(DS_FILE) + ')');
        files.forEach(f => {
          if (f.mimeType === DS_FOLDER) { if (!last) next.push(f.id); }
          else if (f.name.endsWith(DS_TAIL) || f.name === DS_FILE) found.push(f);
        });
      }
      level = next;
    }
    return found;
  }
  // Puts every ad set in the campaigns folder on this computer's Status list (an ad set removed
  // from the list stays removed). Never asks to sign in; at most once a minute.
  let dsFindAt = 0, dsFindRun = null;
  function dsDiscover(force) {
    const D = window.providentDrive;
    if (!dsOn() || !D) return Promise.resolve(false);
    if (dsFindRun) return dsFindRun;
    if (!force && Date.now() - dsFindAt < 60000) return Promise.resolve(false);
    dsFindRun = (async () => {
      try {
        // an hour-old token is renewed first, silently, as every other Drive read does (2026-11-04)
        if (!(D.ensure ? await D.ensure() : D.valid && D.valid())) return false;
        const sets = await dsFindSets(dsHome());
        // an ad set already on the list (or removed from it) is not read again: its link
        // carries its file id, and Status reads its contents anyway
        const fidOf = x => { x = String(x || ''); return x[0] === 'R' ? x.slice(x.indexOf('.') + 1) : ''; };
        const known = new Set(Arch.list().map(x => fidOf(x.id)).concat(hidden().map(fidOf)).filter(Boolean));
        await pool(sets.filter(f => !known.has(f.id)), 6, async f => {
          try { const rs = await dsRead(f.id, false, true); if (rs && !rs.deleted && rs.tok && rs.tok.dd) Arch.add(rs.tok.dd, rs.name, rs.product); } catch (e) {}
        });
        dsFindAt = Date.now();
        return true;
      } catch (e) { return false; }
      finally { dsFindRun = null; }
    })();
    return dsFindRun;
  }
  // the folder a new campaign is made in: the one pasted, or a new one named after it in the
  // campaigns folder
  async function dsCampaignFolder(link, name) {
    const D = window.providentDrive;
    if (D.id(link || '')) return D.folderOf(link);
    const home = await D.folderOf(dsHome()), base = dsSafe(name || 'Campaign');
    const kids = (await dsList(home.id)).filter(x => x.mimeType === DS_FOLDER).map(x => x.name);
    let nm = base, n = 2; while (kids.indexOf(nm) >= 0) nm = base + ' (' + (n++) + ')';
    const r = await dsFetch('/drive/v3/files?supportsAllDrives=true&fields=' + DS_F, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nm, mimeType: DS_FOLDER, parents: [home.id] }) });
    const f = await r.json();
    return { id: f.id, name: f.name };
  }
  const dsMeta = async id => (await dsFetch('/drive/v3/files/' + id + '?fields=' + DS_F + '&supportsAllDrives=true')).json();
  async function dsFolder(parent, name) {
    const f = (await dsList(parent, name)).find(x => x.mimeType === DS_FOLDER);
    if (f) return f.id;
    const r = await dsFetch('/drive/v3/files?supportsAllDrives=true&fields=' + DS_F, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: DS_FOLDER, parents: [parent] }) });
    return (await r.json()).id;
  }
  async function dsCreate(parent, name, blob) {
    const b = 'pds' + Math.random().toString(36).slice(2), type = blob.type || 'application/octet-stream';
    const body = new Blob(['--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name, parents: [parent] }) +
      '\r\n--' + b + '\r\nContent-Type: ' + type + '\r\n\r\n', blob, '\r\n--' + b + '--'], { type: 'multipart/related; boundary=' + b });
    return (await dsFetch('/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=' + DS_F, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json();
  }
  const dsPut = async (id, blob) => (await dsFetch('/upload/drive/v3/files/' + id + '?uploadType=media&supportsAllDrives=true&fields=' + DS_F, { method: 'PATCH', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob })).json();
  async function dsUpsert(parent, name, blob) { const f = (await dsList(parent, name)).find(x => x.mimeType !== DS_FOLDER); return f ? dsPut(f.id, blob) : dsCreate(parent, name, blob); }
  const dsJson = o => new Blob([JSON.stringify(o)], { type: 'application/json' });
  // A file's JSON, held by its Drive `version`: a poll costs one metadata request, and the
  // content is fetched again only when someone changed it.
  const DSC = {}, DSP = {};
  // Forget every Drive read this page has cached, so the next read goes back to Drive.
  function dsFlush() { Object.keys(DSC).forEach(k => delete DSC[k]); Object.keys(DSP).forEach(k => delete DSP[k]); }
  // A READ OLDER THAN WHAT THIS PAGE ALREADY SAW IS NEVER BELIEVED (2026-10-29). Right after an
  // upload Google Drive can still hand out the file as it was, and the preview writer reads the
  // project 1.5s after every save: it got the pre-save file, wrote it back, and the next poll
  // took the new photo for one somebody had removed — the photo vanished from the canvas.
  // Every write stamps `_w` one past the newest this page has seen; DSW keeps that number per
  // file (never flushed), and a read carrying a smaller one is stale: the newer copy this page
  // holds answers, or the read is tried again.
  const DSW = {}, dsW = d => (d && +d._w) || 0;
  // `fast` (Status's read-only listing) asks for the metadata and the content at once when the
  // file is not cached — one round trip instead of two. A write between the two answers could
  // pair new metadata with old content, so an entry read that way is never trusted by a
  // non-fast read (a save, a step, the preview writer): those read it again the careful way.
  // `fresh` 'warm': a link opening reads what the ad set's own read fetched a moment ago (15s)
  // A read that may use the cache also shares one already on its way: Status's list and an ad
  // set's page read the same project files at the same moment, and each was downloaded twice.
  // A fast read can share a careful one, never the other way round.
  const DSI = {};
  function dsRead(id, fresh, fast) {
    if (fresh === true) return dsRead1(id, fresh, fast);
    const run = DSI[id + '|c'] || (fast && DSI[id + '|f']);
    if (run) return run;
    const k = id + (fast ? '|f' : '|c'), p = DSI[k] = dsRead1(id, fresh, fast);
    p.then(() => { if (DSI[k] === p) delete DSI[k]; }, () => { if (DSI[k] === p) delete DSI[k]; });
    return p;
  }
  async function dsRead1(id, fresh, fast) {
    const c0 = DSC[id], c = c0 && (fast || !c0.fast) ? c0 : null;
    if (c && Date.now() - c.at < (fresh === 'warm' ? 15000 : fresh ? 0 : 1500)) return c.d;
    for (let tries = 0; ; tries++) {
      const media = () => dsFetch('/drive/v3/files/' + id + '?alt=media&supportsAllDrives=true').then(r => r.json());
      let m, d;
      if (fast && !c) [m, d] = await Promise.all([dsMeta(id), media()]);
      else {
        m = await dsMeta(id);
        if (c && c.v === m.version) { c.at = Date.now(); c.meta = m; return c.d; }
        d = await media();
      }
      if (dsW(d) < (DSW[id] || 0)) {
        // keep c.v as it was, so the next read asks Drive again
        if (c && dsW(c.d) >= DSW[id]) { c.at = Date.now(); return c.d; }
        if (tries < 4) { await new Promise(r => setTimeout(r, 500 + 500 * tries)); continue; }
        throw dsFail(503, 'Google Drive is still catching up with the last save — it will try again.');
      }
      // a project file written over by a plain session save (dsKeepReview): keep the review it had
      if (c && c.d && c.d.review && d && d.state && !d.review) d.review = c.d.review;
      DSW[id] = Math.max(DSW[id] || 0, dsW(d));
      DSC[id] = { v: m.version, d, at: Date.now(), meta: m, fast: !!(fast && !c) };
      return d;
    }
  }
  // AN OLDER COPY WRITTEN BACK BY ANOTHER PAGE (2026-12-18, reported: "i save a different design, but
  // the design saved was different"). A save and a preview write each read the whole project file
  // and write it back. One page queues its own (dsQueue), but another page on the same project (a
  // second tab, the home's preview healer) read it, CAS saved, and the other page's write put the
  // older revision back seconds later. Right before writing, the file must still be the version
  // this write was built from; otherwise it is read again. Drive has no compare-and-set on content,
  // so this narrows the gap to one request, and shRegress repairs what still slips through.
  async function dsStill(id, v) {
    if (v == null) return true;
    try { const m = await dsMeta(id); return !m || m.version == null || String(m.version) === String(v); } catch (e) { if (e.gdAuth) throw e; return true; }
  }
  async function dsWrite(id, d) {
    d._w = Math.max(dsW(d), DSW[id] || 0) + 1;
    const m = await dsPut(id, dsJson(d));
    DSW[id] = d._w;
    DSC[id] = { v: m.version, d, at: Date.now(), meta: m };
    return m;
  }
  const dsNow = () => Date.now();
  const dsWho = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Someone';
  function dsEntry(by, changes, burst) {
    if (!Array.isArray(changes) || !changes.length) return null;
    const out = [];
    changes.slice(0, 60).forEach(c => {
      if (!c || typeof c !== 'object') return;
      const e = {}; ['kind', 'page', 'label', 'was', 'now', 'text'].forEach(f => { if (c[f] != null && c[f] !== '') e[f] = String(c[f]).slice(0, 400); });
      if (Object.keys(e).length) out.push(e);
    });
    return out.length ? { by: dsWho(by), at: dsNow(), burst: String(burst || '').slice(0, 24), changes: out } : null;
  }
  // the review links a step's Roam note names (2026-11-23): the step's answer carries them, since
  // the content team's own view of the ad set (dsPub) holds no tokens
  const dsLinks = (rs, rid) => { const t = (rs && rs.tok) || {}; try { return { pm: t.pm ? rsLink(t.pm) : '', ct: t.ct ? rsLink(t.ct) : '', key: String(rs.rid || rid || '') }; } catch (e) { return { key: String(rid || '') }; } };
  const dsItemLabel = (it, rs) => (rs ? phPre(rs, it) : '') + ([it.market, it.aud, it.lang].filter(Boolean).join(' · ') || 'Project');
  function dsPub(rs, role) {
    if (!rs) return null;
    const o = {}; ['rid', 'kind', 'folder', 'name', 'product', 'created', 'by', 'drive', 'eng_only', 'items', 'plan', 'ticket', 'picked', 'reply', 'tpl', 'phases', 'phase0', 'brand', 'live', 'posted', 'pending', 'video', 'broad', 'dl', 'grant', 'areq', 'qr'].forEach(k => { o[k] = rs[k]; });
    o.hist = (rs.hist || []).slice(-60);
    if (role === 'dd') o.tok = rs.tok;
    return o;
  }
  // A PROJECT FILE CAN BE OVERWRITTEN FROM OUTSIDE (2026-10-29). Its file is a plain
  // <name>.adstudio.json in the ad set's Drive folder, and a Source folder that is that same
  // folder, synced to the Mac by Google Drive, gets Save session's <name>.adstudio.json written
  // over it: same name, same Drive file, and the review block (its rid, the link to its ad set)
  // gone. The next save used to start review afresh and the project never found its ad set
  // again. Now a save puts back what this page last read, or at least the rid it follows.
  function dsKeepReview(d, was, rid) {
    if (!d.review && was) d.review = JSON.parse(JSON.stringify(was));
    const rv = d.review || (d.review = {});
    if (!rv.rid && was && was.rid) rv.rid = was.rid;
    if (!rv.rid && rid) rv.rid = String(rid);
    if (!rv.meta && was && was.meta) rv.meta = was.meta;
    return d;
  }
  function dsLog(rs, by, changes) { const e = dsEntry(by, changes, ''); if (e) { e.rev = 0; rs.log = (rs.log || []).concat(e).slice(-500); } }
  async function dsResolve(id, p, fresh, fast, again) {
    if (id[0] === 'R') {
      const fid = id.slice(id.indexOf('.') + 1), rs = await dsRead(fid, fresh, fast);
      const role = Object.keys(rs.tok || {}).find(r => rs.tok[r] === id);
      if (!role || rs.deleted) throw dsFail(404, 'This review link is not valid.');
      if (p && !(rs.items || []).some(x => x.sid === p)) throw dsFail(404, 'That project is not in this ad set.');
      return { sid: p || null, role, rs, rid: fid };
    }
    // A WRITE READS THE AD SET, NOT THE PROJECT AGAIN (2026-11-30, performance). The project file is
    // read here only for the id of its ad set, which does not change: what this page read of it
    // already says it, so a save or a setting no longer waits a Drive round trip for it. The ad set
    // itself is read fresh, and if it no longer lists the project the file is read again below.
    const c0 = DSC[id.slice(1)], hit = fresh === true && !again && c0 && c0.d && c0.d.review && c0.d.review.rid ? c0.d : null;
    const d = hit || await dsRead(id.slice(1), fresh, fast), rv = d.review || {};
    let rs = null;
    if (rv.rid) { try { rs = await dsRead(rv.rid, fresh, fast); if (rs.deleted || !(rs.items || []).some(x => x.sid === id)) rs = null; } catch (e) { if (e.gdAuth) throw e; rs = null; } }
    if (hit && !rs) return dsResolve(id, p, fresh, fast, true);
    return { sid: id, role: rs ? 'dd' : null, rs, rid: rs ? rv.rid : null };
  }
  const DS_STEP = { 'design-done': [['dd'], 'design', true], 'design-open': [['dd'], 'design', false], 'copy-done': [['ct'], 'copy', true], 'copy-open': [['ct', 'dd'], 'copy', false],
    // the designer's bypass: an ad already signed off outside the review goes straight to approved
    approved: [['dd'], 'copy', true],
    // an OPS POST (post-flow.js): the social media manager's draft goes to the designer
    'draft-done': [['dd'], 'draft', true], 'draft-open': [['dd'], 'draft', false] };
  // An OPS post's record carries kind 'post'. Everyone on it opens the project's own link (role
  // 'dd'), so who may press which step is the signed-in role's (post-flow.js), not the link's.
  const isPost = rs => !!(rs && rs.kind === 'post');
  const POST_TEXT = { 'draft-done': 'Sent the draft to the designer', 'draft-open': 'Took it back to draft',
    'design-done': 'Sent it to the copy check', 'design-open': 'Sent it back to design',
    'copy-done': 'Approved the copy — ready to publish', 'copy-open': 'Reopened the copy check', approved: 'Marked it done — ready to publish' };
  // This page's Drive writes run one at a time: each is a read, a change and a write of a whole
  // file, and two overlapping on one file (a save and the preview writer) let the later one put
  // back what the earlier one replaced.
  let dsQueue = Promise.resolve();
  const field0 = act => (DS_STEP[act] || [])[1];
  // what a step can put back (it.undo.was), how long Undo stays offered, and a note's length
  const UNDO_MS = 30 * 60 * 1000, NOTE_MAX = 300;
  const undoWas = it => ({ design: it.design || null, copy: it.copy || null, task: it.task || null, to: it.to || null, note: it.note || null });
  const DS_WRITES = { save: 1, rsstep: 1, rsset: 1, rsdel: 1, thumb: 1, relink: 1, rslaunch: 1, rsposted: 1, rsdl: 1, rsvideo: 1, rsreq: 1, rsgrant: 1, rsdup: 1, rsext: 1 };
  function dsApi(op, q, body) {
    if (!DS_WRITES[op]) return dsApi1(op, q, body);
    const run = dsQueue.then(() => dsApi1(op, q, body));
    dsQueue = run.catch(() => {});
    return run;
  }
  async function dsApi1(op, q, body) {
    q = q || {}; body = body || {};
    if (op === 'rsinfo') return dsInfo(String(q.ids || '').split(',').filter(Boolean), q.full === '1');
    const writes = DS_WRITES;
    // OPENING A PROJECT (op 'get') asks for each file's metadata and content at once: one Drive
    // round trip per file instead of two (dsRead1's `fast`). The page reloads into the project
    // straight after, so nothing later trusts these entries; a save reads the careful way.
    const R = await dsResolve(q.id, q.p, writes[op] ? true : q.warm ? 'warm' : false, op === 'get');
    // VIEW ONLY (2026-11-18): such a role writes nothing to a CAMPAIGN ad set or a project in one.
    // An OPS post is the same kind of record (isPost) and stays writable — social media drafts and
    // closes posts through here — and so does a project that is in no ad set. rsreq, asking the
    // designer for a view, is its own door.
    if (writes[op] && op !== 'rsreq' && R.rs && !isPost(R.rs) && viewOnly()) throw dsFail(403, RO_ERR);
    const pub = () => dsPub(R.rs, R.role);
    if (op === 'rsget') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      const proj = {};
      await Promise.all((R.rs.items || []).map(async it => {
        try {
          const d = await dsRead(it.sid.slice(1)), rv = d.review || {};
          proj[it.sid] = { rev: rv.rev || 0, n: (rv.log || []).length };
          if (q.full === '1') { proj[it.sid].sum = rv.sum || {}; proj[it.sid].thumb = rv.thumb || ''; }
        } catch (e) { if (e.gdAuth) throw e; proj[it.sid] = { rev: null, n: 0 }; }
      }));
      const out = { role: R.role, rs: pub(), proj, ln: (R.rs.log || []).length };
      if (q.full === '1') out.log = (R.rs.log || []).slice(-300);
      return out;
    }
    if (op === 'rsstep') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      // PICK THE NEXT TASK (2026-11-16, by request): the designer sends a project to any task, in any
      // order. Arabic, Animated, Video and Done land here; Copy check and Design are the steps below.
      // It records where the work is (it.task) and who has it (it.to); no sign-off moves.
      // UNDO A SEND (2026-11-21, by request): each step keeps what the project was before it
      // (it.undo); the person who sent it can put it back within UNDO_MS, as long as nobody has moved
      // it on since. The send leaves the history (hist) so receipts and counts read as before; the
      // log keeps both lines.
      if (body.act === 'undo') {
        if (isPost(R.rs)) throw dsFail(400, 'Unknown step.');
        const usid = body.p || R.sid, ui = (R.rs.items || []).find(x => x.sid === usid);
        if (!ui) throw dsFail(404, 'That project is not in this ad set.');
        const u = ui.undo, by = dsWho(body.by), now = dsNow();
        if (!u || now - u.at > UNDO_MS) throw dsFail(409, 'It can no longer be undone. Use Send to… to move it instead.');
        if (u.role !== R.role || u.by !== by || (u.em && body.em && u.em !== String(body.em).toLowerCase()) || (body.at && Number(body.at) !== u.at)) throw dsFail(409, 'It has moved on since it was sent, so it can’t be undone.');
        ['design', 'copy'].forEach(f => { ui[f] = u.was[f] || null; });
        ['task', 'to', 'note'].forEach(f => { if (u.was[f]) ui[f] = u.was[f]; else delete ui[f]; });
        delete ui.undo;
        const hs = R.rs.hist || [];
        for (let i = hs.length - 1; i >= 0; i--) if (hs[i].sid === usid && hs[i].at === u.at && hs[i].act === u.act) { hs.splice(i, 1); break; }
        dsLog(R.rs, by, [{ kind: 'step', page: dsItemLabel(ui, R.rs), text: 'Undid “' + u.text + '”' }]);
        await dsWrite(R.rid, R.rs);
        return { rs: pub() };
      }
      // A NOTE WITH THE HAND-OFF (2026-11-21, by request): what the next person should know, typed
      // in the picker (or in Send to…'s Back to design row). It sits on the project (it.note) until
      // the next step moves it, and rides in the history entry so the Chrome alert can say it.
      const note = String(body.note || '').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
      if (body.act === 'task') {
        if (isPost(R.rs) || R.role !== 'dd') throw dsFail(403, 'Your link cannot change that step.');
        const k = String(body.k || ''), tsid = body.p || R.sid, ti = (R.rs.items || []).find(x => x.sid === tsid);
        if (!TASK_L[k] || k === 'design' || k === 'copy') throw dsFail(400, 'Unknown task.');
        if (!ti) throw dsFail(404, 'That project is not in this ad set.');
        const by = dsWho(body.by), now = dsNow(), to = body.to && typeof body.to === 'object' && body.to.email ? body.to : null, was = undoWas(ti);
        ti.task = { k, by, at: now };
        ti.to = to ? { email: String(to.email).toLowerCase().slice(0, 120), name: String(to.name || '').slice(0, 80), by, at: now } : null;
        if (note && k !== 'done') ti.note = { t: note, by, at: now }; else delete ti.note;
        R.rs.hist = (R.rs.hist || []).concat(Object.assign({ act: 'task-' + k, by, at: now, sid: tsid }, ti.note ? { note } : {})).slice(-400);
        const text = (k === 'done' ? 'Marked it done' : 'Sent it to ' + TASK_L[k]) + (ti.to ? ' → ' + (ti.to.name || ti.to.email) : '');
        ti.undo = { act: 'task-' + k, by, em: String(body.em || '').toLowerCase().slice(0, 120), at: now, role: R.role, text, was };
        dsLog(R.rs, by, [{ kind: 'step', page: dsItemLabel(ti, R.rs), text: text + (ti.note ? ' — “' + note + '”' : '') }]);
        await dsWrite(R.rid, R.rs);
        return { rs: pub(), links: dsLinks(R.rs, R.rid) };
      }
      const st = DS_STEP[body.act]; if (!st) throw dsFail(400, 'Unknown step.');
      const sid = body.p || R.sid, it = (R.rs.items || []).find(x => x.sid === sid);
      if (!it) throw dsFail(404, 'That project is not in this ad set.');
      if (!isPost(R.rs) && st[0].indexOf(R.role) < 0) throw dsFail(403, 'Your link cannot change that step.');
      if (!isPost(R.rs) && field0(body.act) === 'draft') throw dsFail(400, 'Unknown step.');
      const by = dsWho(body.by), now = dsNow(), field = st[1], done = st[2], arb = it.lang === 'ARB';
      // WHO IT GOES TO (2026-10-30): a step sent on names the person who picks it up next
      // (body.to, chosen in the hand-off picker); a step sent back goes to whoever did it last
      const em = String(body.em || '').trim().toLowerCase().slice(0, 120), prev = it[field], was = undoWas(it);
      it[field] = done ? Object.assign({ by, at: now }, em ? { em } : {}) : null;
      delete it.task;   // a step moves the work: the task picked before no longer says where it is
      const to = body.to && typeof body.to === 'object' && body.to.email ? body.to : null;
      // a copy check a designer reopens (2026-11-23) names its checker in the picker too (body.to);
      // with nobody picked it still goes back to whoever approved it
      it.to = to ? { email: String(to.email).toLowerCase().slice(0, 120), name: String(to.name || '').slice(0, 80), by, at: now }
        : done ? null : (prev && prev.em ? { email: prev.em, name: prev.by || '', by, at: now } : null);
      const toLine = it.to && it.to.name ? ' → ' + it.to.name : it.to ? ' → ' + it.to.email : '';
      if (body.act === 'approved' && !it.design) it.design = { by, at: now };
      if (isPost(R.rs)) {
        // a post's steps run in order: sending one on marks the ones before it; reopening one
        // reopens the ones after it
        const ord = ['draft', 'design', 'copy'], k = ord.indexOf(field);
        if (done) ord.slice(0, k).forEach(f => { if (!it[f]) it[f] = { by, at: now }; });
        else ord.slice(k + 1).forEach(f => { it[f] = null; });
        if (body.act === 'approved') it.draft = it.draft || { by, at: now };
        R.rs.hist = (R.rs.hist || []).concat({ act: body.act, by, at: now, sid }).slice(-400);
        delete R.rs.pending;   // a step is a save: the post is on Status from now on
        dsLog(R.rs, by, [{ kind: 'step', page: 'Post', text: (POST_TEXT[body.act] || 'Changed a step') + toLine }]);
        if (typeof body.thumb === 'string' && body.thumb.indexOf('data:image/') === 0 && body.thumb.length < 120000) R.rs.thumb = body.thumb;
        await dsWrite(R.rid, R.rs);
        return { rs: pub() };
      }
      if (note) it.note = { t: note, by, at: now }; else delete it.note;
      R.rs.hist = (R.rs.hist || []).concat(Object.assign({ act: body.act, by, at: now, sid }, note ? { note } : {})).slice(-400);
      const text = body.act === 'approved' ? (arb ? 'Marked the Arabic approved — signed off before the review' : 'Marked it approved — signed off before the review') : field === 'design' ? (done ? (arb ? 'Arabic laid out, ready for the translation check' : 'Marked the design done') : (arb ? 'Sent the Arabic back to design' : 'Sent it back to design'))
        : (done ? (arb ? 'Approved the translation' : 'Approved the English copy') : (arb ? 'Reopened the translation check' : 'Reopened the copy check'));
      it.undo = { act: body.act, by, em, at: now, role: R.role, text: text + toLine, was };
      dsLog(R.rs, by, [{ kind: 'step', page: dsItemLabel(it, R.rs), text: text + toLine + (note ? ' — “' + note + '”' : '') }]);
      if (typeof body.thumb === 'string' && body.thumb.indexOf('data:image/') === 0 && body.thumb.length < 120000) R.rs.thumb = body.thumb;
      await dsWrite(R.rid, R.rs);
      return { rs: pub(), links: dsLinks(R.rs, R.rid) };
    }
    if (op === 'rsset') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      if (R.role !== 'dd' && !isPost(R.rs)) throw dsFail(403, 'Only the designer changes the ad set.');
      const rs = R.rs, by = dsWho(body.by), chg = [];
      const cellsWas = planCells(planOf(rs)).map(c => ({ market: c.market, aud: c.aud, arb: !!c.arb, arbOff: c.arb ? arbOffOf(c) : [], brand: c.brand === 'unbranded' ? 'unbranded' : 'provident' }));
      if ('name' in body && String(body.name || '').trim()) {
        const nm = String(body.name).trim().slice(0, 120);
        if (rs.name && nm !== rs.name) chg.push('Renamed the campaign to “' + nm + '”');
        rs.name = nm;
        // the file in the Main folder follows the ad set's name (an older one in its subfolder keeps 'Ad set.json')
        // the metadata the fresh read of the ad set just fetched names the file: no second trip
        try { const m0 = DSC[R.rid] && DSC[R.rid].meta, m = m0 && m0.name ? m0 : await dsMeta(R.rid); if (m.name.endsWith(DS_TAIL) && m.name !== dsSetName(rs.name)) await dsFetch('/drive/v3/files/' + R.rid + '?supportsAllDrives=true&fields=' + DS_F, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: dsSetName(rs.name) }) }); } catch (e) {}
      }
      if (body.eng_only && typeof body.eng_only === 'object') { rs.eng_only = rs.eng_only || {}; Object.keys(body.eng_only).slice(0, 40).forEach(k => { if (body.eng_only[k]) rs.eng_only[k] = true; else delete rs.eng_only[k]; }); }
      // the designer's settings, from the Ad set tab: the planned audiences and their Arabic
      if (Array.isArray(body.plan)) {
        rs.plan = planCells(body.plan).slice(0, 40).map(c => { const o = { market: String(c.market), aud: String(c.aud), arb: !!c.arb }, off = c.arb ? arbOffOf(c) : []; if (off.length) o.arbOff = off; if (c.brand === 'unbranded') o.brand = 'unbranded'; return o; });
        rs.eng_only = rs.eng_only || {};
        rs.plan.forEach(c => { const k = c.market + '|' + c.aud; if (c.arb) delete rs.eng_only[k]; else rs.eng_only[k] = true; });
        // the settings say what moved, in the ad set's own log
        const key = c => c.market + ' · ' + c.aud, old = {}; cellsWas.forEach(c => { old[key(c)] = c; });
        rs.plan.forEach(c => { const o = old[key(c)]; if (!o) chg.push('Added ' + key(c) + (c.arb ? ', with Arabic' : '')); else if (o.arb !== c.arb) chg.push(c.arb ? 'Planned an Arabic version of ' + key(c) : key(c) + ' is English only');
          if (c.arb) { const off = arbOffOf(c), was = o && o.arb ? o.arbOff : [], nm = l => l.map(k => phN(k)).join(', ');
            const dr = off.filter(k => was.indexOf(k) < 0), ad = o && o.arb ? was.filter(k => off.indexOf(k) < 0) : [];
            if (dr.length) chg.push(key(c) + ': no Arabic in ' + nm(dr)); if (ad.length) chg.push(key(c) + ': Arabic again in ' + nm(ad)); }
          delete old[key(c)]; });
        Object.keys(old).forEach(k => chg.push('Dropped ' + k));
      }
      // the ticket's brief and deadline, from the settings
      if (body.ticket && typeof body.ticket === 'object') {
        const bt = body.ticket, t = rs.ticket || {};
        const dl = 'deadline' in bt ? String(bt.deadline || '').slice(0, 10) : t.deadline || '', br = 'brief' in bt ? String(bt.brief || '').slice(0, 20000) : t.brief || '';
        if (dl !== (t.deadline || '') || br !== (t.brief || '')) {
          if (dl !== (t.deadline || '')) chg.push(dl ? 'Set the deadline to ' + new Date(dl + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Cleared the deadline');
          if (br !== (t.brief || '')) chg.push(t.brief ? 'Edited the brief' : 'Added a brief');
          rs.ticket = Object.assign({ by, at: dsNow(), files: [] }, t, { deadline: dl, brief: br });
        }
      }
      // THE PHASES: added any time; one with projects in it cannot be dropped. Every project with
      // no phase of its own is stamped with the first one first, so it never changes package.
      if (Array.isArray(body.phases)) {
        const was = phList(rs), base = phBase(rs);
        (rs.items || []).forEach(x => { if (!phN(x.phase)) x.phase = base; });
        rs.phase0 = base;
        let want = phSort(body.phases).filter((k, i, all) => phFind(all, phN(k)) === k);
        (rs.items || []).forEach(x => { if (want.indexOf(x.phase) < 0) want.push(x.phase); });
        want = phSort(want);
        if (!want.length) want = [base];
        // the first phase changes only while it holds nothing (a ticket set up as the wrong phase)
        if (want.indexOf(base) < 0) rs.phase0 = want[0];
        rs.phases = want;
        want.filter(k => was.indexOf(k) < 0).forEach(k => chg.push('Added the ' + phN(k) + ' phase'));
        was.filter(k => want.indexOf(k) < 0).forEach(k => chg.push('Dropped the ' + phN(k) + ' phase'));
        // a phase added after a broad one starts broad too (the first waves of a campaign run broad)
        const bw = Array.isArray(rs.broad) ? rs.broad.slice() : [];
        if (was.length && bw.indexOf(was[was.length - 1]) >= 0) want.filter(k => was.indexOf(k) < 0).forEach(k => bw.push(k));
        if (bw.length || rs.broad) rs.broad = bw.filter(k => want.indexOf(k) >= 0);
      }
      // REACH, PER PHASE (2026-11-16, by request): a broad phase runs one Broad audience per market,
      // in English and Arabic, and plans no audience-based designs; the others run the plan's audiences
      if (Array.isArray(body.broad)) {
        const have = phList(rs), was = (rs.broad || []).filter(k => have.indexOf(k) >= 0), set = [...new Set(body.broad.filter(k => have.indexOf(k) >= 0))];
        set.filter(k => was.indexOf(k) < 0).forEach(k => chg.push(phN(k) + ' runs broad — no audience-based designs'));
        was.filter(k => set.indexOf(k) < 0).forEach(k => chg.push(phN(k) + ' runs audience-based'));
        rs.broad = set;
      }
      // THE DELIVERABLES' TICKS (2026-11-16): { key: 'phase|market|aud', id: 'anim-ENG'…, on }
      if (body.dl && typeof body.dl === 'object' && DL_IDS.indexOf(body.dl.id) >= 0 && typeof body.dl.key === 'string') {
        const k = body.dl.key.slice(0, 200), all = rs.dl = rs.dl || {}, row = all[k] = all[k] || {};
        if (body.dl.on) row[body.dl.id] = { by, at: dsNow() }; else delete row[body.dl.id];
        if (!Object.keys(row).length) delete all[k];
        const dp = body.dl.id.split('-');
        chg.push((body.dl.on ? 'Ticked ' : 'Unticked ') + DL_L[dp[0]] + ' · ' + (dp[1] === 'ARB' ? 'Arabic' : 'English') + ' for ' + k.split('|').slice(1).join(' · '));
      }
      // RENAMING A PHASE (2026-11-06, by request): [[key, new name]…]. The phase takes the new
      // name's key in its list, its projects, the plan's Arabic and its launch; a phase after the
      // first renames its Drive folder too, so its projects stay where they are.
      if (Array.isArray(body.rename)) {
        for (const r of body.rename.slice(0, 20)) {
          const from = Array.isArray(r) ? r[0] : '', to = phKey(Array.isArray(r) ? r[1] : ''), have = phList(rs), base = phBase(rs);
          if (!phN(from) || have.indexOf(from) < 0 || !to || to === from) continue;
          if (have.indexOf(to) >= 0 || (phFind(have, phN(to)) || from) !== from) throw dsFail(409, 'This ad set already has a phase called ' + phN(to) + '.');
          if (from !== base && rs.folder) try {
            const f = (await dsList(rs.folder, phN(from))).find(x => x.mimeType === DS_FOLDER);
            if (f) await dsFetch('/drive/v3/files/' + f.id + '?supportsAllDrives=true&fields=' + DS_F, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: phN(to) }) });
          } catch (e) { if (e.gdAuth) throw e; }
          const sw = k => k === from ? to : k;
          (rs.items || []).forEach(x => { if (phOf(rs, x) === from) x.phase = to; });
          rs.phases = have.map(sw);
          if (Array.isArray(rs.broad)) rs.broad = rs.broad.map(sw);
          if (rs.dl) Object.keys(rs.dl).forEach(k => { if (k.split('|')[0] === from) { rs.dl[to + k.slice(from.length)] = rs.dl[k]; delete rs.dl[k]; } });
          if (base === from) rs.phase0 = to;
          if (Array.isArray(rs.plan)) rs.plan.forEach(c => { if (Array.isArray(c.arbOff)) c.arbOff = c.arbOff.map(sw); });
          if (rs.live && rs.live[from]) { rs.live[to] = rs.live[from]; delete rs.live[from]; }
          chg.push('Renamed the ' + phN(from) + ' phase to ' + phN(to));
        }
      }
      if (body.brand === 'provident' || body.brand === 'unbranded' || body.brand === 'mixed') {
        if ((rs.brand || 'provident') !== body.brand) chg.push(body.brand === 'unbranded' ? 'Made the ad set unbranded — new projects open without the Provident brand' : body.brand === 'mixed' ? 'Mixed the ad set’s brand — every audience can also run unbranded' : 'Made the ad set branded — new projects open with the Provident brand');
        rs.brand = body.brand;
      }
      // THE AD SET'S QR CODE (2026-11-20, by request): uploaded once in Ad set settings; every CAS
      // design in the ad set fills its QR from it when opened (rsQrApply) and a new CASV video
      // starts with it. `rs.qr = { u (PNG data URL, at most 600 px), name, id, by, at }`; null clears
      // it (the designs keep the copy they took). `id` is the version each design remembers.
      if ('qr' in body) {
        const q = body.qr;
        if (q === null) { if (rs.qr) chg.push('Removed the ad set’s QR code'); delete rs.qr; }
        else if (q && typeof q.u === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(q.u) && q.u.length < 400000) {
          chg.push(rs.qr ? 'Replaced the ad set’s QR code — every design takes the new one when opened' : 'Added the ad set’s QR code — every design takes it when opened');
          rs.qr = { u: q.u, name: String(q.name || 'QR code').replace(/\s+/g, ' ').trim().slice(0, 80), id: dsRand(8), by, at: dsNow() };
        } else throw dsFail(400, 'The QR code must be a PNG or JPEG picture under 300 KB.');
      }
      // Claude's reply, kept on the ad set so every audience (and every designer) fills from it
      if (typeof body.reply === 'string') rs.reply = body.reply.slice(0, 200000);
      if ('product' in body && AUDS[body.product] && body.product !== rs.product) { if (rs.product) chg.push('Set the product to ' + PRODUCT_NAME[body.product]); rs.product = body.product; }
      // AN OPS POST NOT SAVED YET (2026-11-11, by request): made when its template was picked, kept
      // off Status until the person saves it (Save, or any step); pending:false puts it on
      if (body.pending === false && isPost(rs) && rs.pending) { delete rs.pending; chg.push('Saved the post — it is on Status now'); }
      if (body.relabel) {
        const r = body.relabel, it = (rs.items || []).find(x => x.sid === r.sid);
        if (!it) throw dsFail(404, 'That project is not in this ad set.');
        const rph = phN(r.phase) ? r.phase : phOf(rs, it);
        if ((rs.items || []).some(x => x.sid !== r.sid && phOf(rs, x) === rph && x.market === r.market && x.aud === r.aud && x.lang === r.lang)) throw dsFail(409, 'Another project in this ad set is already ' + dsItemLabel(Object.assign({}, r, { phase: rph }), rs) + '.');
        const was = dsItemLabel(it, rs);
        await dsMove(rs, it.sid, Object.assign({}, r, { phase: rph }));
        it.market = r.market; it.aud = r.aud; it.lang = r.lang; it.phase = rph;
        dsLog(rs, by, [{ kind: 'step', text: 'Changed ' + was + ' to ' + dsItemLabel(it, rs) }]);
      }
      // MOVING A DESIGN TO ANOTHER AD SET (2026-11-11, by request): the project leaves this ad set
      // and joins the other one as the market, audience, language and phase picked. On Drive its
      // folder (the language folder, with its file and Assets) moves into the other ad set's tree
      // at the same place, its file follows the other ad set (review.rid), and both Activity logs
      // say so. Its steps go with it. Only the designer, holding both ad sets' designer links.
      if (body.move) {
        const mv = body.move, it = (rs.items || []).find(x => x.sid === mv.sid);
        if (!it) throw dsFail(404, 'That project is not in this ad set.');
        if (!isDs(String(mv.dd || '')) || String(mv.dd)[0] !== 'R') throw dsFail(400, 'Pick the ad set to move it to.');
        const T = await dsResolve(String(mv.dd), null, true);
        if (!T.rs || T.role !== 'dd' || isPost(T.rs)) throw dsFail(403, 'Only the designer moves a project into an ad set.');
        if (T.rid === R.rid) throw dsFail(400, 'The project is already in this ad set.');
        if (!T.rs.folder) throw dsFail(409, (T.rs.name || 'That ad set') + ' has no Drive folder to move the project into.');
        const tph = phList(T.rs), to = { market: MARKETS.indexOf(mv.market) >= 0 ? mv.market : it.market, aud: String(mv.aud || it.aud || '').slice(0, 80), lang: mv.lang === 'ARB' ? 'ARB' : 'ENG' };
        to.phase = tph.indexOf(mv.phase) >= 0 ? mv.phase : tph[tph.length - 1] || phBase(T.rs);
        if (!to.market || !to.aud) throw dsFail(400, 'Pick its market and audience.');
        const held = a => (T.rs.items || []).some(x => phOf(T.rs, x) === to.phase && x.market === to.market && x.aud === a && x.lang === to.lang);
        // an English design whose audience the other ad set already has joins as its next design
        // (“Investor · Design 2”), an unbranded one keeping its look
        if (held(to.aud) && to.lang === 'ENG') { const ub = isUb(to.aud) ? UB : ''; let n = 2; while (held(audRoot(to.aud) + DSG + n + ub) && n < 50) n++; to.aud = audRoot(to.aud) + DSG + n + ub; }
        if (held(to.aud)) throw dsFail(409, (T.rs.name || 'That ad set') + ' already has ' + dsItemLabel(to, T.rs) + '. Pick another audience — a further design is “' + audRoot(to.aud) + DSG + '2”.');
        const was = dsItemLabel(it, rs), now = dsNow();
        await dsMove(T.rs, it.sid, to);
        const d = await dsRead(it.sid.slice(1), true); d.review = d.review || {}; d.review.rid = T.rid; await dsWrite(it.sid.slice(1), d);
        rs.items = (rs.items || []).filter(x => x.sid !== it.sid);
        const ni = Object.assign({}, it, to, { to: null });
        if (!(T.rs.items || []).length && T.rs.ticket && !T.rs.picked) { T.rs.picked = { by, at: now }; dsLog(T.rs, by, [{ kind: 'step', text: 'Picked up the ticket' }]); }
        T.rs.items = (T.rs.items || []).concat(ni);
        T.rs.hist = (T.rs.hist || []).concat({ act: 'add', by, at: now, sid: it.sid }).slice(-400);
        dsLog(T.rs, by, [{ kind: 'step', text: 'Moved in ' + dsItemLabel(ni, T.rs) + ' from ' + (rs.name || 'another ad set') }]);
        dsLog(rs, by, [{ kind: 'step', text: 'Moved ' + was + ' to ' + (T.rs.name || 'another ad set') + (dsItemLabel(ni, T.rs) !== was ? ' as ' + dsItemLabel(ni, T.rs) : '') }]);
        await dsWrite(T.rid, T.rs);
      }
      if (body.remove) {
        const gone = (rs.items || []).find(x => x.sid === body.remove);
        rs.items = (rs.items || []).filter(x => x.sid !== body.remove);
        try { const d = await dsRead(body.remove.slice(1), true); if (d.review) { delete d.review.rid; await dsWrite(body.remove.slice(1), d); } } catch (e) { if (e.gdAuth) throw e; }
        // its folder goes to Drive's trash with it (see dsTrash)
        if (gone) await dsTrashProject(rs, gone.sid);
        if (gone) dsLog(rs, by, [{ kind: 'step', text: 'Removed ' + dsItemLabel(gone, rs) + ' from the ad set — its Drive folder is in the trash' }]);
        // the last project of a further design takes the design out of the plan, every market (rsCells)
        if (gone && dsgOf(gone.aud) > 1 && Array.isArray(rs.plan) && !(rs.items || []).some(x => x.aud === gone.aud)) rs.plan = rs.plan.filter(c => c.aud !== gone.aud);
      }
      if (chg.length) dsLog(rs, by, chg.map(text => ({ kind: 'step', text })));
      await dsWrite(R.rid, rs);
      return { rs: pub() };
    }
    // A NEW MARKET STARTS FROM THE DESIGNS ALREADY MADE (2026-11-23, by request: "when these are
    // activated … this should duplicate the designs from here, as well as animated"). Every project
    // of market `from` in phase `phase` is copied into each market of `to` that plans the same
    // audience there: its file (state with a new pid), its pictures and its video backgrounds,
    // each copied on Drive into the new project's own Assets folder, so the copy owns its files and
    // removing the source later takes nothing from it. Arabic only where the target cell has Arabic
    // in that phase; a cell that already holds a project is left alone. The copies start in design
    // (their words, prices and currency are the new market's to check). `onProg(text, 0..1)`.
    if (op === 'rsdup') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      if (R.role !== 'dd') throw dsFail(403, 'Only the designer copies designs into a market.');
      const rs = R.rs, by = dsWho(body.by), ph = phList(rs).indexOf(body.phase) >= 0 ? body.phase : phBase(rs);
      const from = String(body.from || ''), tos = (Array.isArray(body.to) ? body.to : [body.to]).map(String).filter(m => m && m !== from);
      const prog = typeof body.onProg === 'function' ? body.onProg : () => {};
      const jobs = dupJobs(rs, ph, from, tos, body.root ? String(body.root) : '');
      const copyTo = async (fid, parent) => {
        const m = await dsMeta(fid);
        return (await (await dsFetch('/drive/v3/files/' + fid + '/copy?supportsAllDrives=true&fields=' + DS_F, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: m.name, parents: [parent] }) })).json()).id;
      };
      const made = [];
      for (let j = 0; j < jobs.length; j++) {
        const { it, to } = jobs[j], lab = dsItemLabel(to, rs);
        prog('Copying ' + dsItemLabel(it, rs) + ' to ' + to.market + ' · ' + (j + 1) + ' of ' + jobs.length + '…', j / jobs.length);
        const d = await dsRead(it.sid.slice(1), true), rv = d.review || {};
        const lang = await dsPath(rs.folder, to, rs), name = (rv.meta && rv.meta.name) || dsSafe(lab);
        const fname = dsSafe(name) + '.adstudio.json';
        // A COPY AN INTERRUPTED RUN LEFT (2026-11-23, live case): its file is complete (it is written
        // after its pictures and clips), only the ad set never recorded it — adopt it, never skip it
        const left = (await dsList(lang, fname)).find(x => x.mimeType !== DS_FOLDER);
        if (left) {
          if ((rs.items || []).some(x => x.sid === 'D' + left.id)) continue;
          let mine = false; try { mine = ((await dsRead(left.id, true)).review || {}).rid === R.rid; } catch (er) { if (er.gdAuth) throw er; }
          if (!mine) continue;
          const now = dsNow(), item = Object.assign({ sid: 'D' + left.id, added: now, by, design: null, copy: null, from: it.sid }, to);
          rs.items = (rs.items || []).concat(item);
          rs.hist = (rs.hist || []).concat({ act: 'add', by, at: now, sid: item.sid }).slice(-400);
          made.push(item); await dsWrite(R.rid, rs);
          continue;
        }
        const assets = await dsFolder(lang, DS_ASSETS), st = JSON.parse(JSON.stringify(d.state || {})), imgs = {}, now = dsNow();
        st.pid = StudioBase.newPid();
        for (const sl of Object.keys(rv.imgs || {})) {
          const e = rv.imgs[sl]; if (!e) continue;
          imgs[sl] = Object.assign({}, e);
          if (e.f) try { imgs[sl].f = await copyTo(e.f, assets); } catch (er) { if (er.gdAuth) throw er; }
        }
        // the animated version: each variant's video background, copied beside the pictures
        for (const v of st.variants || []) {
          if (v && v.bgClip && v.bgClip.f) try { v.bgClip = Object.assign({}, v.bgClip, { f: await copyTo(v.bgClip.f, assets) }); } catch (er) { if (er.gdAuth) throw er; delete v.bgClip; }
        }
        const doc = { app: d.app, state: st, images: d.images || {}, review: { meta: { app: d.app, name, by, created: now }, rev: 1, imgs, rid: R.rid,
          sum: Object.assign({}, rv.sum || {}, { pid: st.pid, updated: Date.now() }), thumb: rv.thumb || '', thumbAt: rv.thumb ? now : 0,
          log: [{ by, at: now, burst: '', changes: [{ kind: 'note', text: 'Copied from ' + dsItemLabel(it, rs) }], rev: 1 }] } };
        const f = await dsCreate(lang, fname, dsJson(doc));
        DSC[f.id] = { v: f.version, d: doc, at: now, meta: f };
        const item = Object.assign({ sid: 'D' + f.id, added: now, by, design: null, copy: null, from: it.sid }, to);
        rs.items = (rs.items || []).concat(item);
        rs.hist = (rs.hist || []).concat({ act: 'add', by, at: now, sid: item.sid }).slice(-400);
        // recorded at once: a run cut short (a reload, a closed tab) keeps every copy it made
        made.push(item); await dsWrite(R.rid, rs);
      }
      if (made.length) {
        const ms = [...new Set(made.map(x => x.market))];
        dsLog(rs, by, [{ kind: 'step', text: 'Copied ' + made.length + ' design' + (made.length === 1 ? '' : 's') + ' from ' + phPre(rs, { phase: ph }) + from + ' to ' + ms.join(' and ') }]);
        await dsWrite(R.rid, rs);
      }
      prog('Done', 1);
      return { rs: pub(), n: made.length };
    }
    // A DOWNLOAD, IN THE LOG (2026-11-09, by request): performance marketing zipped the package or
    // one audience (the bar's Download, or the Ad sets window's); the ad set's Activity says so
    // A DESIGN MADE OUTSIDE CAS (2026-12-04, by request: "on CAS, give option to upload on an adset a
    // design created from outisde CAS"). It is an ad set ITEM like a CAS project — same cell
    // (phase, market, audience, language), same steps, copy check and approval — whose file is a
    // stand-in: `<name>.outside.json` in the cell's own folder (<Market>/<Audience>/<Language>, as
    // a project's), holding `ext: { name, files: { sq|pt|st|ls: { f, name, w, h, bytes, type, mp4?,
    // mp4Bytes? } } }` and a review block (rid, sum, thumb, log) so every read of a project file works
    // on it. The images sit beside it, named the way CAS exports are (<name>_Variant A_feed.jpg …), so
    // the Ad sets window, performance marketing's package and a synced folder all read them as
    // exports. The item carries `ext: 1`. A replace (body.sid) overwrites by name and keeps the steps.
    // body: { by, name, cell: { market, aud, lang, phase } | sid, files: { sk: { img: Blob, w, h,
    // mp4?: Blob } }, drop: [sk…], thumb, onProg(text, 0..1) }
    if (op === 'rsext') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      if (R.role !== 'dd') throw dsFail(403, 'Only the designer adds designs to the ad set.');
      const rs = R.rs, by = dsWho(body.by), now = dsNow(), prog = typeof body.onProg === 'function' ? body.onProg : () => {};
      const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Outside design', base = dsSafe(name);
      const got = body.files && typeof body.files === 'object' ? body.files : {}, sks = EXT_SK.filter(k => got[k] && got[k].img);
      let it = null, folder = '', d = null, fid = '';
      if (body.sid) {
        it = (rs.items || []).find(x => x.sid === body.sid);
        if (!it || !it.ext) throw dsFail(404, 'That design is no longer in this ad set.');
        fid = it.sid.slice(1); d = await dsRead(fid, true);
        folder = ((await dsMeta(fid)).parents || [])[0];
        if (!folder) throw dsFail(404, 'Its Drive folder is gone.');
      } else {
        const c = body.cell || {};
        it = { market: String(c.market || ''), aud: String(c.aud || ''), lang: c.lang === 'ARB' ? 'ARB' : 'ENG', phase: phList(rs).indexOf(c.phase) >= 0 ? c.phase : phBase(rs) };
        if (!it.market || !it.aud) throw dsFail(400, 'Pick the audience first.');
        if ((rs.items || []).some(x => phOf(rs, x) === it.phase && x.market === it.market && x.aud === it.aud && (x.lang || 'ENG') === it.lang)) throw dsFail(409, dsItemLabel(it, rs) + ' already has a design.');
        if (!sks.length) throw dsFail(400, 'Add at least one image.');
        prog('Opening the audience’s Drive folder…', .02);
        folder = await dsPath(rs.folder, it, rs);
      }
      const was = (d && d.ext && d.ext.files) || {}, files = Object.assign({}, was), all = sks.length + sks.filter(k => got[k].mp4).length;
      let n = 0;
      (Array.isArray(body.drop) ? body.drop : []).forEach(k => { delete files[k]; });
      for (const k of sks) {
        const g = got[k], ext = /png/.test(g.img.type || '') ? 'png' : 'jpg', fn = base + '_Variant A_' + EXT_NAME[k];
        prog(EXT_LABEL[k] + ' · uploading', n / Math.max(1, all));
        const f = await dsUpsert(folder, fn + '.' + ext, g.img);
        const o = { f: f.id, name: fn + '.' + ext, w: +g.w || 0, h: +g.h || 0, bytes: g.img.size || 0, type: g.img.type || 'image/jpeg' };
        // the other format's file a replace leaves behind (a .png for a new .jpg) goes to the trash
        if (was[k] && was[k].f && was[k].f !== f.id) await dsTrash(was[k].f);
        n++;
        if (g.mp4) {
          prog(EXT_LABEL[k] + ' animated · uploading', n / Math.max(1, all));
          o.mp4 = (await dsUpsert(folder, fn + '_animated.mp4', new Blob([g.mp4], { type: 'video/mp4' }))).id; o.mp4Bytes = g.mp4.size || 0; n++;
        } else if (was[k] && was[k].mp4 && !g.dropMp4) { o.mp4 = was[k].mp4; o.mp4Bytes = was[k].mp4Bytes || 0; }
        else if (was[k] && was[k].mp4) await dsTrash(was[k].mp4);
        files[k] = o;
      }
      // an animated file added on its own, to a shape already on Drive
      for (const k of EXT_SK) if (!got[k] || !got[k].img) {
        const g = got[k]; if (!g || !files[k]) continue;
        if (g.mp4) { prog(EXT_LABEL[k] + ' animated · uploading', n / Math.max(1, all)); files[k] = Object.assign({}, files[k], { mp4: (await dsUpsert(folder, base + '_Variant A_' + EXT_NAME[k] + '_animated.mp4', new Blob([g.mp4], { type: 'video/mp4' }))).id, mp4Bytes: g.mp4.size || 0 }); }
        else if (g.dropMp4 && files[k].mp4) { await dsTrash(files[k].mp4); files[k] = Object.assign({}, files[k]); delete files[k].mp4; delete files[k].mp4Bytes; }
      }
      (Array.isArray(body.drop) ? body.drop : []).forEach(k => { const w = was[k]; if (w && !got[k]) { dsTrash(w.f); if (w.mp4) dsTrash(w.mp4); } });
      if (!Object.keys(files).length) throw dsFail(400, 'Keep at least one image.');
      prog('Saving…', .96);
      const thumb = typeof body.thumb === 'string' && body.thumb.indexOf('data:image/') === 0 && body.thumb.length < 120000 ? body.thumb : '';
      const sum = { campaign: name, ext: 1, anim: EXT_SK.some(k => files[k] && files[k].mp4), sizes: EXT_SK.filter(k => files[k]), updated: now };
      const line = d ? 'Replaced the files of the outside design “' + name + '”' : 'Uploaded “' + name + '”, a design made outside CAS';
      if (d) {
        d.ext = { name, files }; d.state = Object.assign({}, d.state || {}, { campaign: name });
        const rv = d.review = d.review || {};
        rv.rev = (rv.rev || 0) + 1; rv.sum = sum; if (thumb) { rv.thumb = thumb; rv.thumbAt = now; }
        rv.log = (rv.log || []).concat({ by, at: now, burst: '', changes: [{ kind: 'note', text: line }], rev: rv.rev }).slice(-500);
        if (rv.meta) rv.meta.name = name;
        await dsWrite(fid, d);
        // a new name moves the stand-in file with it
        try { const m = await dsMeta(fid), want = base + '.outside.json'; if (m.name !== want) await dsFetch('/drive/v3/files/' + fid + '?supportsAllDrives=true&fields=' + DS_F, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: want }) }); } catch (e) { if (e.gdAuth) throw e; }
      } else {
        const doc = { app: EXT_APP, state: { campaign: name, outside: 1 }, images: {}, ext: { name, files },
          review: { meta: { app: EXT_APP, name, by, created: now }, rev: 1, imgs: {}, rid: R.rid, sum, thumb, thumbAt: thumb ? now : 0,
            log: [{ by, at: now, burst: '', changes: [{ kind: 'note', text: line }], rev: 1 }] } };
        const f = await dsCreate(folder, base + '.outside.json', dsJson(doc));
        DSC[f.id] = { v: f.version, d: doc, at: now, meta: f };
        const item = Object.assign({ sid: 'D' + f.id, added: now, by, design: null, copy: null, ext: 1 }, it);
        if (!(rs.items || []).length && rs.ticket && !rs.picked) { rs.picked = { by, at: now }; dsLog(rs, by, [{ kind: 'step', text: 'Picked up the ticket' }]); }
        rs.items = (rs.items || []).concat(item);
        rs.hist = (rs.hist || []).concat({ act: 'add', by, at: now, sid: item.sid }).slice(-400);
        it = item;
      }
      dsLog(rs, by, [{ kind: 'step', page: dsItemLabel(it, rs), text: line }]);
      if (thumb && !rs.thumb) rs.thumb = thumb;
      await dsWrite(R.rid, rs);
      return { rs: pub(), sid: it.sid };
    }
    // VIDEO (2026-11-13, CASV): an ad set can carry videos made in the Video Studio, which runs on
    // the designer's own computer. They are NOT items: nothing in rsAuds, the steps or the image
    // scan knows them. `rs.video = { on, list: [{ id, title, aud, dur, by, at, f: { '9x16', '1x1' }
    // (Drive file ids in <Main>/Video/), bytes, thumb (small data URL), casv (the outbox id on the
    // designer's computer), notes: [{ id, t, text, by, em, at, done }] }] }`. Who may do what is the
    // signed-in role's, in the page (vidPanel); every Status row opens with the designer's link.
    if (op === 'rsvideo') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      const V = R.rs.video = R.rs.video || { on: false, list: [] }; V.list = V.list || [];
      const by = dsWho(body.by), txt = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
      const one = () => { const v = V.list.find(x => x.id === body.vid); if (!v) throw dsFail(404, 'That video is no longer on this ad set.'); return v; };
      if (body.act === 'on') { V.on = !!body.on; dsLog(R.rs, by, [{ kind: 'step', text: V.on ? 'Added a video to this ad set’s deliverables' : 'Removed the video from this ad set’s deliverables' }]); }
      else if (body.act === 'add') {
        const n = body.v || {}, was = V.list.find(x => x.id === n.id);
        const rec = { id: txt(n.id, 24) || dsRand(8), title: txt(n.title, 80) || 'Video', aud: txt(n.aud, 120), dur: +n.dur || 0, by, at: dsNow(),
          f: { '9x16': txt((n.f || {})['9x16'], 80), '1x1': txt((n.f || {})['1x1'], 80) }, bytes: n.bytes || {}, casv: txt(n.casv, 24),
          // the Video Studio's project file (<name>.casv, beside the two videos): kept when a
          // replacement brings none, so "Open in Video Studio" always has the last one saved
          proj: txt(n.proj, 80) || (was && was.proj) || '', projBytes: n.proj ? +n.projBytes || 0 : (was && was.projBytes) || 0, projAt: n.proj ? dsNow() : (was && was.projAt) || '',
          thumb: /^data:image\//.test(n.thumb || '') && n.thumb.length < 120000 ? n.thumb : '', notes: was ? was.notes || [] : [], n: was ? (was.n || 1) + 1 : 1 };
        if (was) V.list[V.list.indexOf(was)] = rec; else V.list.push(rec);
        V.on = true;
        dsLog(R.rs, by, [{ kind: 'step', text: (was ? 'Replaced the video “' : 'Added the video “') + rec.title + '”' + (was ? ' (version ' + rec.n + ')' : '') }]);
      } else if (body.act === 'rm') {
        // the two sizes and the CASV project go to Drive's trash, then the Video folder if empty
        const v = one(); V.list = V.list.filter(x => x !== v);
        const ids = [v.f && v.f['9x16'], v.f && v.f['1x1'], v.proj].filter(Boolean), held = new Set();
        V.list.forEach(x => [x.f && x.f['9x16'], x.f && x.f['1x1'], x.proj].forEach(k => k && held.add(k)));
        let dir = '';
        for (const k of ids) { if (held.has(k)) continue; if (!dir) try { dir = ((await dsMeta(k)).parents || [])[0] || ''; } catch (e) { if (e.gdAuth) throw e; } await dsTrash(k); }
        if (dir) try { await dsPrune(dir, R.rs.folder); } catch (e) { if (e.gdAuth) throw e; }
        dsLog(R.rs, by, [{ kind: 'step', text: 'Removed the video “' + v.title + '” — its files are in Drive’s trash' }]);
      }
      else if (body.act === 'note') {
        const v = one(), text = String(body.text || '').trim().slice(0, 600); if (!text) throw dsFail(400, 'Write the comment first.');
        v.notes = (v.notes || []).concat({ id: dsRand(6), t: Math.max(0, Math.round((+body.t || 0) * 100) / 100), text, by, em: txt(body.em, 120), at: dsNow(), done: false }).sort((a, b) => a.t - b.t).slice(0, 200);
        dsLog(R.rs, by, [{ kind: 'step', text: 'Commented on the video “' + v.title + '” at ' + Math.floor((+body.t || 0) / 60) + ':' + ('0' + Math.floor((+body.t || 0) % 60)).slice(-2) }]);
      } else if (body.act === 'notedone' || body.act === 'noterm') {
        const v = one(), k = (v.notes || []).find(x => x.id === body.nid); if (!k) throw dsFail(404, 'That comment is gone.');
        if (body.act === 'noterm') v.notes = v.notes.filter(x => x !== k); else { k.done = !!body.done; k.doneBy = k.done ? by : ''; }
      } else if (body.act === 'dl') { const v = one(); dsLog(R.rs, by, [{ kind: 'step', text: 'Downloaded the video “' + v.title + '” · ' + (body.size === 'both' ? 'Reel 9:16 and Square 1:1' : body.size === '1x1' ? 'Square 1:1' : 'Reel 9:16') }]); }
      else throw dsFail(400, 'Unknown video action.');
      await dsWrite(R.rid, R.rs);
      return { rs: pub() };
    }
    // ACCESS PER AD SET (2026-11-16, by request): an ad set link opens for the account role it was
    // made for (linkGate, in the page). Anyone else may ask for that view of THIS ad set:
    // `rs.areq = [{ em, name, have (their account role), role (the link's: ct | pm | dd), at }]`;
    // the designer (Status) allows it into `rs.grant = { ct: [em…], pm: [em…], dd: [em…] }`,
    // declines it, or takes an allowed person off again. Nothing carries to another ad set.
    if (op === 'rsreq') {
      if (!R.rs) throw dsFail(404, 'This ad set is no longer there.');
      const em = String(body.em || '').trim().toLowerCase().slice(0, 120), role = R.role;
      if (!em || !/^(dd|ct|pm)$/.test(role)) throw dsFail(400, 'Sign in with Google to ask for access.');
      const nm = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 80) || em;
      R.rs.areq = (R.rs.areq || []).filter(x => !(x.em === em && x.role === role)).concat({ em, name: nm, have: String(body.have || '').slice(0, 20), role, at: dsNow() }).slice(-50);
      dsLog(R.rs, nm, [{ kind: 'step', text: 'Asked to open the ' + LINK_WHO[role] + ' view' }]);
      await dsWrite(R.rid, R.rs);
      return { rs: pub() };
    }
    if (op === 'rsgrant') {
      if (!R.rs || R.role !== 'dd') throw dsFail(403, 'Only the designer lets people into an ad set’s views.');
      const em = String(body.em || '').trim().toLowerCase(), role = String(body.role || ''), by = dsWho(body.by);
      if (!em || !LINK_WHO[role]) throw dsFail(400, 'Unknown request.');
      const q0 = (R.rs.areq || []).find(x => x.em === em && x.role === role), nm = (q0 && q0.name) || em;
      R.rs.areq = (R.rs.areq || []).filter(x => x !== q0);
      const G = R.rs.grant = R.rs.grant || {}, l = G[role] = (G[role] || []).filter(x => x !== em);
      if (body.act === 'allow') l.push(em);
      if (!l.length) delete G[role];
      dsLog(R.rs, by, [{ kind: 'step', text: (body.act === 'allow' ? 'Let ' + nm + ' open the ' : body.act === 'revoke' ? 'Took ' + nm + ' off the ' : 'Declined ' + nm + '’s request for the ') + LINK_WHO[role] + ' view' }]);
      await dsWrite(R.rid, R.rs);
      return { rs: pub() };
    }
    if (op === 'rsdl') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      if (R.role !== 'pm') throw dsFail(403, 'Only performance marketing’s downloads are logged.');
      const what = String(body.what || '').replace(/\s+/g, ' ').trim().slice(0, 160);
      dsLog(R.rs, dsWho(body.by), [{ kind: 'step', text: 'Downloaded ' + (what || 'the images') }]);
      await dsWrite(R.rid, R.rs);
      return { rs: pub() };
    }
    // LAUNCH (2026-11-04, by request): performance marketing says the finished package is running.
    // Every phase whose audiences are all done is marked live; a phase added later is not.
    if (op === 'rslaunch') {
      if (!R.rs) throw dsFail(404, 'This project is not in an ad set review.');
      if (R.role !== 'pm' && R.role !== 'dd') throw dsFail(403, 'Only performance marketing launches a campaign.');
      const rs = R.rs, by = dsWho(body.by), now = dsNow(), em = String(body.em || '').trim().toLowerCase().slice(0, 120);
      const auds = rsAuds(rs), lv = rs.live = rs.live || {};
      const add = [...new Set(auds.map(a => a.phase))].filter(k => !lv[k] && auds.filter(a => a.phase === k).every(a => a.done));
      if (!add.length) throw dsFail(409, 'Nothing in this ad set is ready to launch.');
      add.forEach(k => { lv[k] = Object.assign({ by, at: now }, em ? { em } : {}); });
      rs.hist = (rs.hist || []).concat({ act: 'launch', by, at: now }).slice(-400);
      dsLog(rs, by, [{ kind: 'step', text: 'Launched the campaign' + (phMulti(rs) ? ' — ' + add.map(k => phN(k)).join(', ') : '') }]);
      await dsWrite(R.rid, rs);
      return { rs: pub() };
    }
    // POSTED (2026-11-04, by request): the social media manager has published a ready post; it is
    // closed, and leaves the queue and the board
    if (op === 'rsposted') {
      if (!R.rs || !isPost(R.rs)) throw dsFail(404, 'This is not a post.');
      const rs = R.rs, it = (rs.items || [])[0];
      if (!it || !it.copy) throw dsFail(409, 'This post is not ready to publish yet.');
      const by = dsWho(body.by), now = dsNow(), em = String(body.em || '').trim().toLowerCase().slice(0, 120);
      rs.posted = Object.assign({ by, at: now }, em ? { em } : {});
      rs.hist = (rs.hist || []).concat({ act: 'posted', by, at: now }).slice(-400);
      dsLog(rs, by, [{ kind: 'step', page: 'Post', text: 'Marked it posted — the post is closed' }]);
      await dsWrite(R.rid, rs);
      return { rs: pub() };
    }
    if (op === 'rsdel') {
      if (!R.rs || R.role !== 'dd') throw dsFail(403, 'Only the designer deletes an ad set.');
      // DELETE FOR EVERYONE (2026-11-16, by request) empties the ad set on Drive too: every
      // project's folder, the Video folder and the Ad set.json go to Drive's trash, then the
      // campaign folder if nothing else is left in it. The record is marked deleted first, so a
      // computer still holding its link reads it as deleted rather than as missing.
      const rs = R.rs, items = rs.items || [];
      rs.deleted = dsNow(); rs.items = []; rs.tok = {};
      await dsWrite(R.rid, rs);
      await dsTrash(R.rid);
      for (const it of items) await dsTrashProject(rs, it.sid);
      if (rs.folder) {
        try {
          for (const f of await dsList(rs.folder)) {
            if (f.mimeType !== DS_FOLDER) continue;
            if (f.name === 'Video') { await dsTrash(f.id); continue; }
            // a phase folder (or a market folder) nothing else uses any more
            await dsPrune(f.id, rs.folder);
          }
        } catch (e) { if (e.gdAuth) throw e; }
      }
      if (rs.folder) try { await dsPrune(rs.folder, ''); } catch (e) { if (e.gdAuth) throw e; }
      return { deleted: true };
    }
    // Put a project that lost its link back in its ad set (see dsKeepReview): the designer's
    // ad set link names it, the project's file gets its rid back and leaves Drive's trash.
    if (op === 'relink') {
      if (!R.rs || R.role !== 'dd' || !q.p) throw dsFail(403, 'Only the designer reconnects a project.');
      const pf = q.p.slice(1), d = await dsRead(pf, true), rv = d.review || (d.review = { rev: 1, imgs: {}, log: [] });
      if (rv.rid !== R.rid) {
        rv.rid = R.rid;
        if (!rv.meta) rv.meta = { app: d.app || 'provident-ad-studio', name: (d.state || {}).campaign || R.rs.name || '', by: dsWho(body.by), created: dsNow() };
        await dsWrite(pf, d);
      }
      try {
        const m = await (await dsFetch('/drive/v3/files/' + pf + '?fields=trashed&supportsAllDrives=true')).json();
        if (m.trashed) await dsFetch('/drive/v3/files/' + pf + '?supportsAllDrives=true&fields=' + DS_F, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: false }) });
      } catch (e) { if (e.gdAuth) throw e; }
      return { rs: pub() };
    }
    // ---- one project ----
    if (!R.sid) throw dsFail(400, 'Name the project (p=) — this is an ad set link.');
    const fid = R.sid.slice(1);
    if (op === 'get' || op === 'sync' || op === 'rev') {
      // 'get' takes the read dsResolve has just made (a link naming another project reads it here)
      const d = await (op === 'get' ? dsRead(fid, q.warm ? 'warm' : false, true) : dsRead(fid, op !== 'rev')), rv = d.review || {}, log = rv.log || [], n = log.length;
      if (op === 'rev') return { rev: rv.rev || 0, n, role: R.role, rs: pub() };
      const from = op === 'get' ? Math.max(0, n - 200) : Math.min(n, Math.max(0, Number(q.from) || 0));
      const out = { state: d.state, rev: rv.rev || 0, imgs: rv.imgs || {}, log: log.slice(from), from, n, role: R.role, rs: pub() };
      if (op === 'get') out.meta = rv.meta || { app: d.app, name: '' };
      if (d.ext) out.ext = d.ext;
      return out;
    }
    // performance marketing changes the words too (2026-11-06, by request): Edit text saves here
    if (op === 'save') {
      for (let tries = 0; ; tries++) {
      const was = DSC[fid] && DSC[fid].d && DSC[fid].d.review;
      const d = dsKeepReview(JSON.parse(JSON.stringify(await dsRead(fid, true))), was, body.rid), rv = d.review, v = DSC[fid] && DSC[fid].v;
      if ((rv.rev || 0) !== Number(body.base || 0)) { const e = new Error('stale'); e.stale = true; e.rev = rv.rev || 0; throw e; }
      if (body.state != null) d.state = body.state;
      rv.rev = (rv.rev || 0) + 1;
      rv.imgs = rv.imgs || {};
      Object.keys(body.imgs || {}).forEach(sl => { if (body.imgs[sl]) rv.imgs[sl] = body.imgs[sl]; else delete rv.imgs[sl]; });
      const e = dsEntry(body.by, body.changes, body.burst);
      if (e) {
        e.rev = rv.rev;
        const log = rv.log || (rv.log = []), last = log[log.length - 1];
        if (e.burst && last && last.burst === e.burst) log[log.length - 1] = e; else log.push(e);
        rv.log = log.slice(-500);
      }
      if (R.rs && body.sum && typeof body.sum === 'object') rv.sum = simKeepPh(body.sum, rv.sum);
      if (!(await dsStill(fid, v)) && tries < 3) continue;
      await dsWrite(fid, d);
      return { rev: rv.rev };
      }
    }
    if (op === 'thumb') {
      if (!(typeof body.thumb === 'string' && body.thumb.indexOf('data:image/') === 0 && body.thumb.length < 120000)) throw dsFail(400, 'No preview.');
      for (let tries = 0; ; tries++) {
      const was = DSC[fid] && DSC[fid].d && DSC[fid].d.review;
      const d = dsKeepReview(JSON.parse(JSON.stringify(await dsRead(fid, true))), was, body.rid), rv = d.review, v = DSC[fid] && DSC[fid].v;
      // drawn from another revision than the file holds now: not this preview's to write
      if (body.rev != null && (rv.rev || 0) !== Number(body.rev)) return { ok: true, skipped: true };
      rv.thumb = body.thumb; rv.thumbAt = dsNow(); rv.thumbV = Number(body.v) || 0;
      if (body.sum && typeof body.sum === 'object') rv.sum = simKeepPh(body.sum, rv.sum);
      // saved meanwhile from another page: read it again, never write the older copy back
      if (!(await dsStill(fid, v))) { if (tries < 3) continue; return { ok: true, skipped: true }; }
      await dsWrite(fid, d);
      return { ok: true };
      }
    }
    throw dsFail(404, 'Unknown request.');
  }
  // the designer's archive: one summary per ad set, by its designer link
  // Six ad sets at a time (and every project of each at once): Status used to read them one
  // after another, two Drive requests per file, before it could draw anything.
  async function dsInfo(ids, full) {
    const list = ids.slice(0, 60), res = new Array(list.length);
    await pool(list.map((id, i) => [id, i]), 6, async ([id, i]) => { res[i] = await dsInfo1(id, full); });
    return { items: res.filter(Boolean) };
  }
  async function dsInfo1(id, full) {
    {
      try {
        const R = await dsResolve(id, null, false, true);
        if (R.role !== 'dd' || !R.rs) return { id, gone: true };
        const e = { id, dd: R.rs.tok.dd, rs: dsPub(R.rs, 'dd'), thumb: R.rs.thumb || '', live: {} };
        vidTell(R.rs);
        let thAt = 0;
        const plog = [], proj = {};
        await Promise.all((R.rs.items || []).map(async it => {
          try {
            const d = await dsRead(it.sid.slice(1), false, true), rv = d.review || {};
            e.live[it.sid] = true;
            proj[it.sid] = { sum: rv.sum || {}, thumb: rv.thumb || '' };
            // LIKENESS for a design saved before it: the layout and headline from its own state, no write
            if (!proj[it.sid].sum.sim && d.state) { const sl = simLite(d.state); if (sl) proj[it.sid].sum = Object.assign({}, proj[it.sid].sum, { sim: sl }); }
            // the design's Animated badge (a video behind it), for the Tracker's Animated column (2026-11-21)
            if (rv.sum && rv.sum.anim) (e.anim = e.anim || {})[it.sid] = true;
            // which project is which (by pid): a project opened elsewhere finds its ad set by it
            (e.pids = e.pids || {})[it.sid] = (d.state && d.state.pid) || (rv.sum || {}).pid || '';
            const br = d.state && d.state.look && d.state.look.on ? 'unbranded' : 'provident';
            (e.brands = e.brands || {})[br] = (e.brands[br] || 0) + 1;
            if (rv.thumb && (rv.thumbAt || 0) > thAt) { thAt = rv.thumbAt; e.thumb = rv.thumb; }
            const lg = rv.log || [];
            const pm = Math.max((rv.sum && rv.sum.updated) || 0, lg.length ? lg[lg.length - 1].at || 0 : 0);
            e.mod = Math.max(e.mod || 0, pm);
            (e.pmod = e.pmod || {})[it.sid] = pm;
            // a preview older than the project's last change is redrawn by Review links itself
            // (AV.heal) — the designer's tab may never have sent one
            // (never a design made outside CAS: its preview is its own uploaded image, there is nothing to draw)
            if (!d.ext && (!rv.thumb || (rv.thumbAt || 0) < pm - 2000 || (rv.sum && rv.sum.anim && (rv.thumbV || 0) < THUMB_V))) (e.stale = e.stale || []).push({ sid: it.sid, rev: rv.rev || 0, mod: pm });
            if (pm >= (e.leadMod || 0)) { e.leadMod = pm; e.lead = it.sid; }
            if (full) (rv.log || []).slice(-100).forEach(x => plog.push(Object.assign({}, x, { page: dsItemLabel(it, R.rs) })));
          } catch (er) { if (er.gdAuth) throw er; e.live[it.sid] = false; }
        }));
        if (full) { e.log = (R.rs.log || []).slice(-300); e.rs.hist = R.rs.hist || []; e.plog = plog; }
        // every read keeps the designs' previews (2026-11-24, "make the Tracker previews load faster"):
        // the list has already read each project file, so an ad set's page draws its previews from
        // the list's copy at once instead of waiting for its own full read. In memory only (listKeep drops it).
        e.proj = proj;
        // the card shows the project changed last, so its preview is the one that must be current
        if (e.lead && proj[e.lead] && proj[e.lead].thumb) e.thumb = proj[e.lead].thumb;
        return e;
      } catch (er) { if (er.gdAuth) throw er; return { id, gone: true }; }
    }
  }
  const dsRand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join('');
  const dsSafe = t => String(t || 'Project').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Project';
  // where a project lives: <Main>/<Market>/<Audience>/<English|Arabic>
  // (a phase added after the first gets its own folder above the markets: Main/<Phase>/…)
  async function dsPhRoot(main, rs, it) { const ph = phOf(rs, it); return rs && ph !== phBase(rs) ? dsFolder(main, phN(ph)) : main; }
  async function dsPath(main, it, rs) {
    const m = await dsFolder(await dsPhRoot(main, rs, it), it.market || 'Market');
    const a = await dsFolder(m, it.aud || 'Audience');
    return dsFolder(a, DS_LANG[it.lang] || it.lang || 'English');
  }
  // relabelling moves the project's folder to its new place
  async function dsMove(rs, sid, to) {
    const m = await dsMeta(sid.slice(1)), lang = (m.parents || [])[0];
    if (!lang || !rs.folder) return;
    const lm = await dsMeta(lang), m2 = await dsFolder(await dsPhRoot(rs.folder, rs, to), to.market), a2 = await dsFolder(m2, to.aud);
    await dsFetch('/drive/v3/files/' + lang + '?addParents=' + a2 + '&removeParents=' + ((lm.parents || [])[0] || '') + '&supportsAllDrives=true&fields=' + DS_F,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: DS_LANG[to.lang] || to.lang }) });
    delete DSP[sid];
  }
  // DRIVE FOLLOWS STATUS (2026-11-16, by request): what leaves an ad set on Status leaves its Drive
  // folder too — to Drive's trash, never a hard delete, so it can be restored for 30 days.
  // `dsTrash` moves one file or folder there (a file already gone is fine); `dsPrune` then trashes
  // the folders above it that are left empty, stopping at `stop` (the ad set's own folder).
  async function dsTrash(id) {
    if (!id) return;
    try { await dsFetch('/drive/v3/files/' + id + '?supportsAllDrives=true&fields=' + DS_F, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }); }
    catch (e) { if (e.gdAuth) throw e; }
  }
  async function dsPrune(folder, stop) {
    for (let i = 0; i < 4 && folder && folder !== stop && folder !== dsHome(); i++) {
      if ((await dsList(folder)).length) return;
      const up = ((await dsMeta(folder)).parents || [])[0];
      await dsTrash(folder); folder = up;
    }
  }
  // a project's own folder (<Market>/<Audience>/<Language>: its file, Assets, its exports), then
  // the audience, market and phase folders it leaves empty
  async function dsTrashProject(rs, sid) {
    try {
      const lang = ((await dsMeta(sid.slice(1))).parents || [])[0];
      if (!lang || lang === (rs && rs.folder)) return dsTrash(sid.slice(1));
      const up = ((await dsMeta(lang)).parents || [])[0];
      await dsTrash(lang); delete DSP[sid];
      await dsPrune(up, rs && rs.folder);
    } catch (e) { if (e.gdAuth) throw e; }
  }
  // A picture's file name in Assets/: what it is, then which variant.
  function dsAssetName(sl) {
    let m;
    const L = i => 'variant-' + String.fromCharCode(97 + (Number(i) || 0));
    if ((m = /^adstudio-bg-(\d+)(?:-(\w+))?$/.exec(sl))) return 'background-' + L(m[1]) + (m[2] ? '-' + ({ st: 'story', ls: 'landscape', pt: 'portrait', bn: 'banner' }[m[2]] || m[2]) : '');
    if ((m = /^adstudio-fg-(\d+)$/.exec(sl))) return 'cutout-' + L(m[1]);
    if (sl === 'adstudio-qr') return 'qr';
    if (sl === 'adstudio-colog') return 'logo-partner';
    if ((m = /^adstudio-mod-(.+)$/.exec(sl))) return 'graphic-' + m[1];
    if ((m = /^adstudio-ic-(.+)-(\d+)$/.exec(sl))) return 'icon-' + m[1] + '-' + (Number(m[2]) + 1);
    return sl.replace(/[^\w-]+/g, '-');
  }
  async function dsAssets(sid) {
    const P = DSP[sid] || (DSP[sid] = {});
    if (!P.assets) { const m = await dsMeta(sid.slice(1)); P.assets = await dsFolder((m.parents || [])[0], DS_ASSETS); }
    return P.assets;
  }
  // A picture goes up as its own file (at the sharing size, see slimFull); the link's photo map
  // names the file (f) and keeps the crop (m) — the bytes are never in a JSON.
  // A DRIVE PICTURE TRANSFER IS TRIED AGAIN (2026-12-10, reported). Google Drive's uploads and
  // downloads of a picture's bytes failed now and then with a bare "Failed to fetch" (a network
  // error, no HTTP answer) while the JSON reads of the same moment went through. One such error
  // stopped a whole project open, a save, or Make the Arabic half way. Three more tries, 0.8s,
  // 2s and 4s apart, on a network error or a 429/5xx; anything else (no access, not found) fails
  // at once. Both callers are idempotent: dsUpsert finds the file it may already have written.
  async function dsRetry(fn) {
    for (let i = 0; ; i++) {
      try { return await fn(); }
      catch (e) {
        const net = e instanceof TypeError || /failed to fetch|network|load failed|answered (429|5\d\d)|rate limit|backend error/i.test((e && e.message) || '');
        if (!net || (e && e.gdAuth) || i >= 3) throw e;
        await new Promise(r => setTimeout(r, [800, 2000, 4000][i]));
      }
    }
  }
  async function dsPutRec(id, slot, rec) { return dsRetry(() => dsPutRec1(id, slot, rec)); }
  async function dsPutRec1(id, slot, rec) {
    const txt = JSON.stringify(rec), h = fnv(txt), sl = await slimFull(rec);
    const blob = await (await fetch(sl.u)).blob();
    const ext = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/gif': 'gif' }[blob.type] || 'bin';
    const f = await dsUpsert(await dsAssets(id), dsAssetName(slot) + '.' + ext, blob);
    const m = Object.assign({}, rec); delete m.u;
    return { h, n: 1, f: f.id, m };
  }
  // VIDEO BACKGROUNDS ON DRIVE (2026-11-17). A variant's background clip goes into the project's
  // own Assets folder beside its pictures (video-background-variant-a.mp4) and the variant keeps
  // the file id (`v.bgClip.f`), so Status, the PM view and the placement preview — which all
  // draw the design from the project on Drive — can play it, and another computer gets it back.
  // Created empty, then its bytes as a media upload (a clip is bigger than a multipart body).
  async function dsClipPut(sid, vi, blob) {
    const parent = await dsAssets(sid), name = 'video-background-' + (/^\d+$/.test(String(vi)) ? 'variant-' + String.fromCharCode(97 + Number(vi)) : 'page-' + dsSafe(String(vi))) + (/webm/.test(blob.type || '') ? '.webm' : '.mp4');
    let f = (await dsList(parent, name)).find(x => x.mimeType !== DS_FOLDER);
    if (!f) f = await (await dsFetch('/drive/v3/files?supportsAllDrives=true&fields=' + DS_F, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, parents: [parent], mimeType: blob.type || 'video/mp4' }) })).json();
    return dsPut(f.id, blob);
  }
  // A BIG FILE TO DRIVE, BY NAME (2026-12-04): created empty, then its bytes as a media upload, as
  // dsClipPut does (a multipart body that size is not something to rely on); an existing file of the
  // same name is overwritten. `body`: a File, Blob or Uint8Array.
  async function dsPutBig(parent, name, body, type) {
    let f = (await dsList(parent, name)).find(x => x.mimeType !== DS_FOLDER);
    if (!f) f = await (await dsFetch('/drive/v3/files?supportsAllDrives=true&fields=' + DS_F, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, parents: [parent], mimeType: type }) })).json();
    return (await dsFetch('/upload/drive/v3/files/' + f.id + '?uploadType=media&supportsAllDrives=true&fields=' + DS_F, { method: 'PATCH', headers: { 'Content-Type': type }, body })).json();
  }
  const DS_CLIPS = {};
  function dsClipGet(fid) {
    return DS_CLIPS[fid] || (DS_CLIPS[fid] = dsFetch('/drive/v3/files/' + fid + '?alt=media&supportsAllDrives=true')
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
      .catch(e => { delete DS_CLIPS[fid]; throw e; }));
  }
  StudioBase.clipGet = fid => dsClipGet(fid);
  // the open project's clip for variant `vi`, up to Drive; null when this project is not on Drive
  SP.clipUp = async function (vi, blob) {
    const S = this._sh; if (!S || !isDs(S.id) || S.role === 'pm') return null;
    const f = await dsClipPut(S.id, vi, blob);
    return f && f.id ? f.id : null;
  };
  async function dsFetchRec(e) {
    const b = await dsRetry(async () => (await dsFetch('/drive/v3/files/' + e.f + '?alt=media&supportsAllDrives=true')).blob());
    const u = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
    return Object.assign({}, e.m || {}, { u });
  }
  // A new project in an ad set's folder: the folders on its path, its file, its pictures.
  async function dsProject(main, rid, it, st, by, name, app, rs) {
    const lang = await dsPath(main, it, rs);
    const fname = dsSafe(name) + '.adstudio.json';
    const now = dsNow();
    const doc = { app, state: st, images: {}, review: { meta: { app, name, by, created: now }, rev: 1, imgs: {}, rid,
      log: [{ by, at: now, burst: '', changes: [{ kind: 'note', text: 'Shared the project' }], rev: 1 }] } };
    const had = (await dsList(lang, fname)).filter(x => x.mimeType !== DS_FOLDER);
    if (had.length) {
      // A RUN THAT STOPPED HALF WAY LEFT ITS FILE (2026-12-10, reported): the project file is
      // written before its pictures and the ad set's item, so a picture that failed to upload left
      // a file the ad set never listed, and every retry was refused here. A file of THIS ad set
      // that none of its items names is that leftover: it is taken over, never a second file.
      const own = had.length === 1 && !(rs.items || []).some(x => x.sid === 'D' + had[0].id) ? await dsRead(had[0].id, true).catch(() => null) : null;
      if (!own || !own.review || own.review.rid !== rid) throw dsFail(409, 'This folder already holds ' + fname + ' for ' + dsItemLabel(it, rs) + '.');
      await dsWrite(had[0].id, doc);
      return 'D' + had[0].id;
    }
    const f = await dsCreate(lang, fname, dsJson(doc));
    DSC[f.id] = { v: f.version, d: doc, at: now, meta: f };
    return 'D' + f.id;
  }
  // Start an ad set in a folder, or add a project to one: the setup dialog's two paths.
  SP.dsReview = async function (dlg, ans) {
    const D = window.providentDrive, by = dsWho(ans.by);
    const st = this.shPub(), name = this.shName(st), app = this.shApp();
    let rs, rid;
    if (ans.mode === 'new') {
      const folder = await dsCampaignFolder(ans.folder, ans.name || name);
      dlg.busy('Setting up the ad set in “' + folder.name + '”…', .04);
      const files = (await dsList(folder.id)).filter(x => x.mimeType !== DS_FOLDER && x.name.endsWith(DS_TAIL));
      const oldDir = (await dsList(folder.id, DS_SET)).find(x => x.mimeType === DS_FOLDER);
      if (oldDir) files.push(...(await dsList(oldDir.id, DS_FILE)));
      let had = null;
      for (const x of files) { const old = await dsRead(x.id, true); if (!old.deleted) { had = x; break; } }
      if (had) {
        // the folder's ad set IS the campaign's: add this project to it rather than refuse
        const old = await dsRead(had.id, true);
        rs = old; rid = had.id; ans.mode = 'add';
      }
      const tokOf = () => dsRand(10);
      if (!rs) rs = { app: 'provident-ad-set', name: ans.name, product: ans.product, created: dsNow(), by, drive: 'https://drive.google.com/drive/folders/' + folder.id,
        folder: folder.id, eng_only: {}, items: [], hist: [], log: [] };
      // set up from the home page's widget: the plan says which audiences and languages the
      // ad set will hold, and an audience planned without Arabic has nothing to translate
      if (ans.mode === 'new') {
        if (ans.plan) { rs.plan = planCells(ans.plan); rs.plan.forEach(c => { if (!c.arb) rs.eng_only[c.market + '|' + c.aud] = true; }); }
        if (ans.plan && phN(ans.plan.phase) && !(rs.items || []).length) { rs.phase0 = ans.plan.phase; rs.phases = [ans.plan.phase]; }
        if (ans.plan && ans.plan.reach === 'broad' && !(rs.items || []).length) rs.broad = [phBase(rs)];
        if (ans.plan && ans.plan.brand && !(rs.items || []).length) rs.brand = ans.plan.brand === 'unbranded' ? 'unbranded' : 'provident';
        const same = files.find(x => x.name === dsSetName(ans.name));
        const f = same ? { id: same.id } : await dsCreate(folder.id, dsSetName(ans.name), dsJson(rs));
        rid = f.id; rs.rid = rid;
        rs.tok = { dd: 'R' + tokOf() + '.' + rid, ct: 'R' + tokOf() + '.' + rid, pm: 'R' + tokOf() + '.' + rid };
      }
    } else {
      const R = await dsResolve(ans.dd, null, true);
      if (R.role !== 'dd') throw dsFail(403, 'Only the designer adds projects to an ad set.');
      rs = R.rs; rid = R.rid;
    }
    const it = { market: ans.market, aud: ans.aud, lang: ans.lang, phase: phList(rs).indexOf(ans.phase) >= 0 ? ans.phase : phBase(rs) };
    const taken = (rs.items || []).find(x => phOf(rs, x) === it.phase && x.market === it.market && x.aud === it.aud && x.lang === it.lang);
    if (taken) {
      // the same project, opened apart from its link: reconnect it, nothing to add
      let pid = '';
      try { pid = ((await dsRead(taken.sid.slice(1), true)).state || {}).pid || ''; } catch (e) {}
      if (pid && pid === this.state.pid) return Object.assign(dsPub(rs, 'dd'), { rejoin: taken.sid });
      throw dsFail(409, dsItemLabel(it, rs) + ' is already in the ad set as another project. Pick another audience or language, or open that project from Review links.');
    }
    dlg.busy('Saving the project into ' + [phMulti(Object.assign({}, rs, { items: (rs.items || []).concat(it) })) ? phN(it.phase) : '', it.market, it.aud, DS_LANG[it.lang]].filter(Boolean).join(' / ') + '…', .1);
    const sid = await dsProject(rs.folder, rid, it, st, by, name, app, rs);
    // the pictures, one file each, then the project's photo map
    const C = IS(), map = {}, imgs = {}, pics = this.shSlots().filter(sl => { const r = C.getRec(sl); return r && r.u; });
    let k = 0;
    for (const sl of pics) {
      dlg.busy('Saving pictures · ' + (k + 1) + ' of ' + pics.length + '…', .12 + .78 * k / pics.length);
      const e = await dsPutRec(sid, sl, C.getRec(sl)); map[sl] = e; imgs[sl] = e.h; k++;
    }
    dlg.busy('Finishing the ad set…', .94);
    let rev = 1;
    if (Object.keys(map).length) rev = (await dsApi('save', { id: sid }, { base: 1, by, imgs: map })).rev;
    const now = dsNow(), item = Object.assign({ sid, added: now, by, design: null, copy: null }, it);
    // the first project of a ticket is the designer picking it up
    if (!(rs.items || []).length && rs.ticket && !rs.picked) { rs.picked = { by, at: now }; dsLog(rs, by, [{ kind: 'step', text: 'Picked up the ticket' }]); }
    rs.items = (rs.items || []).concat(item);
    rs.hist = (rs.hist || []).concat({ act: ans.mode === 'new' ? 'start' : 'add', by, at: now, sid }).slice(-400);
    dsLog(rs, by, [{ kind: 'step', text: (ans.mode === 'new' ? 'Started the ad set with ' : 'Added ') + dsItemLabel(item, rs) }]);
    try { const th = await this.rvThumb(); if (th && th.length < 120000) rs.thumb = th; } catch (e) {}
    await dsWrite(rid, rs);
    // the project's summary and picture for the archive
    try { const d = await dsRead(sid.slice(1), true); d.review.sum = this.rvSum(st); if (rs.thumb) { d.review.thumb = rs.thumb; d.review.thumbAt = dsNow(); } await dsWrite(sid.slice(1), d); } catch (e) {}
    ssSet(this.shKey(), { id: sid, rev: (DSC[sid.slice(1)] && DSC[sid.slice(1)].d.review.rev) || rev, n: 0, pid: this.state.pid, imgs, name, role: 'dd', rs: dsPub(rs, 'dd') });
    ssSet(this.shKey('-base'), st);
    ssSet(this.shKey('-log'), null);
    return dsPub(rs, 'dd');
  };
  // ══ TICKETS (2026-10-28) ══════════════════════════════════════════════════════════════════
  // A campaign starts as a TICKET: an ad set with no project yet, filed by performance marketing
  // (or by the designer, who then picks it up at once) in the Drive folder they choose. It holds
  // the raw material — the brief text, the files (renders, logos, brochures, saved into the
  // folder's Brief/), the deadline — and the suggested markets and audiences. It is OPEN until a
  // designer picks it up: the first project added to it (dsReview) marks it picked.
  const DS_BRIEF = 'Brief';
  async function dsMakeSet(plan, by, ticket, files, busy) {
    const D = window.providentDrive, folder = await dsCampaignFolder(plan.folder, plan.name);
    busy('Opening “' + folder.name + '”…', .05);
    const had = (await dsList(folder.id)).filter(x => x.mimeType !== DS_FOLDER && x.name.endsWith(DS_TAIL));
    for (const x of had) { const old = await dsRead(x.id, true); if (!old.deleted) throw dsFail(409, '“' + folder.name + '” already holds the campaign ' + (old.name || '') + '. Pick an empty folder for a new one.'); }
    const now = dsNow(), cells = planCells(plan), name = String(plan.name || 'Campaign').trim().slice(0, 120);
    const rs = { app: 'provident-ad-set', name, product: plan.product, created: now, by, drive: 'https://drive.google.com/drive/folders/' + folder.id,
      folder: folder.id, eng_only: {}, items: [], hist: [{ act: 'ticket', by, at: now }], log: [], plan: cells,
      ticket: { brief: String((ticket && ticket.brief) || '').slice(0, 60000), deadline: (ticket && ticket.deadline) || '', by, at: now, files: [],
        to: ticket && ticket.to && ticket.to.email ? { email: String(ticket.to.email).toLowerCase(), name: String(ticket.to.name || '') } : null } };
    cells.forEach(c => { if (!c.arb) rs.eng_only[c.market + '|' + c.aud] = true; });
    // the package the ad set starts with; more phases are added later
    rs.phase0 = phN(plan.phase) ? plan.phase : 'launch'; rs.phases = [rs.phase0];
    if (plan.reach === 'broad') rs.broad = [rs.phase0];
    // BRANDED OR UNBRANDED: every project made in the ad set opens with the Provident look or the unbranded one
    rs.brand = plan.brand === 'unbranded' ? 'unbranded' : 'provident';
    busy('Filing the ticket…', .12);
    const f = await dsCreate(folder.id, dsSetName(name), dsJson(rs)), rid = f.id, tok = () => 'R' + dsRand(10) + '.' + rid;
    rs.rid = rid; rs.tok = { dd: tok(), ct: tok(), pm: tok() };
    const list = Array.from(files || []);
    if (list.length) {
      const bf = await dsFolder(folder.id, DS_BRIEF);
      for (let i = 0; i < list.length; i++) {
        busy('Saving files · ' + (i + 1) + ' of ' + list.length + '…', .15 + .78 * i / list.length);
        const x = await dsCreate(bf, list[i].name, list[i]);
        rs.ticket.files.push({ id: x.id, name: list[i].name, type: list[i].type || '', size: list[i].size || 0 });
      }
    }
    dsLog(rs, by, [{ kind: 'step', text: 'Filed the ticket' + (rs.ticket.to ? ' for ' + (rs.ticket.to.name || rs.ticket.to.email) : '') }]);
    await dsWrite(rid, rs);
    return dsPub(rs, 'dd');
  }
  // PICK UP: a new project opens and joins the ticket as its first planned audience, in English.
  // The tab reloads into the new project, so the request waits in localStorage (rsPickCheck).
  const PICK_KEY = 'provident-rspick';
  function pickUp(eng, dd) {
    if (eng.confirmDiscard && !eng.confirmDiscard()) return false;
    if (eng.markSaved) eng.markSaved();
    lsSet(PICK_KEY, JSON.stringify({ dd, at: Date.now() }));
    if (eng.newProject) eng.newProject();
    return true;
  }
  // START ONE PLANNED CELL IN A NEW WINDOW (the Status page's placeholders). The window is a
  // new workspace, so the request travels in the address (#pick=…), not in localStorage.
  // START THE UNBRANDED (and, the same way, START THE ARABIC once the English exists): the English
  // project opens in a new window (its own link), and
  // once its ad set is loaded there `rsUbCheck` runs the copy — `rsNext` on the "· Unbranded"
  // audience, which copies the design like Make the Arabic and turns the unbranded look on.
  const UB_KEY = 'provident-rsub';
  function ubStart(sid, key) {
    if (!sid || !key) return;
    lsSet(UB_KEY, JSON.stringify({ sid, key, at: Date.now() }));
    window.open(rsLink(sid), '_blank', 'noopener');
  }
  SP.rsUbCheck = function (t) {
    let g = null; try { g = JSON.parse(localStorage.getItem(UB_KEY) || 'null'); } catch (e) {}
    if (!g || !g.sid || Date.now() - (g.at || 0) > 120000) return;
    const S = this._sh;
    if (!(S && S.rs && S.rs.tok && S.id === g.sid)) { if ((t || 0) < 60) setTimeout(() => this.rsUbCheck((t || 0) + 1), 500); return; }
    if (this._rsNextBusy) return;
    try { localStorage.removeItem(UB_KEY); } catch (e) {}
    this.rsNext(g.key, { auto: true });
  };
  function startCell(dd, cell) {
    const ws = 'p' + Math.random().toString(36).slice(2, 12);
    const q = btoa(unescape(encodeURIComponent(JSON.stringify({ dd, cell }))));
    window.open(encodeURIComponent(StudioBase.SESSIONS['provident-ad-studio'].file) + '?ws=' + ws + '#pick=' + encodeURIComponent(q), '_blank', 'noopener');
  }
  SP.rsPickHash = function () {
    const m = /^#pick=(.+)$/.exec(location.hash || ''); if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    let g = null; try { g = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1]))))); } catch (e) {}
    if (!g || !g.dd) return false;
    if (this.markSaved) this.markSaved();
    lsSet(PICK_KEY, JSON.stringify({ dd: g.dd, cell: g.cell || null, at: Date.now() }));
    if (this.newProject) this.newProject();
    return true;
  };
  // A new project of an unbranded audience opens on the unbranded look (CAS's look strip, closed)
  SP.rsBrandApply = function (rs, cell) {
    if (!rs || brandOf(rs, cell) !== 'unbranded' || !this.lookToggle || (this.state.look && this.state.look.on)) return;
    this.lookToggle(true);
    const S = this._lookStrip; if (S) { S.open = false; S.sync(); }
  };
  SP.rsPickCheck = async function () {
    let g = null; try { g = JSON.parse(localStorage.getItem(PICK_KEY) || 'null'); } catch (e) {}
    if (!g || !g.dd || Date.now() - (g.at || 0) > 300000) return;
    if (this.state.screen === 'splash' || this.state.screen === 'pick') { setTimeout(() => this.rsPickCheck(), 400); return; }
    try { localStorage.removeItem(PICK_KEY); } catch (e) {}
    if (this._sh) return;
    const D = window.providentDrive;
    if (!(D && (await D.ensure())) && !(await dsGate('Pick up the ticket'))) return;
    let rs;
    try { rs = (await api('rsget', { id: g.dd })).rs; }
    catch (e) { const d = busyDlg('Pick up the ticket', ''); d.fail(e.message || String(e)); return; }
    const want = g.cell, todo = planTodo(rs, want && want.phase);
    // Add a design names a design nothing holds yet: it is new, unless it was made meanwhile
    const wph = want && phN(want.phase) ? want.phase : phBase(rs);
    const fresh = want && dsgOf(want.aud) > 1 && !(rs.items || []).some(x => phOf(rs, x) === wph && x.market === want.market && x.aud === want.aud && (x.lang || 'ENG') === want.lang);
    // a placeholder on the Status page names its cell; one taken since is not made twice
    if (want && !fresh && !todo.some(t => t.market === want.market && t.aud === want.aud && t.lang === want.lang)) {
      const d = busyDlg('Already made', ''); d.fail(phPre(rs, want) + want.market + ' · ' + want.aud + ' · ' + (want.lang === 'ARB' ? 'Arabic' : 'English') + ' already has a project in ' + (rs.name || 'this ad set') + '. Open it from Status.'); return;
    }
    const next = want || todo.find(t => t.lang === 'ENG') || todo[0] || { market: 'Local', aud: (AUDS[rs.product] || AUDS.residential)[0], lang: 'ENG' };
    const arb = next.lang === 'ARB', label = phPre(rs, next) + next.market + ' · ' + next.aud + (arb ? ' · Arabic' : '');
    const dlg = busyDlg('Setting up ' + label, 'This project becomes ' + label + ' in ' + (rs.name || 'the campaign') + '.');
    try {
      this.upd(x => { x.campaign = rs.name || x.campaign; x.screen = 'copy'; if (arb) x.font = 'arabic'; return x; });
      this.rsBrandApply(rs, next);
      await new Promise(r => setTimeout(r, 60));
      const out = await this.dsReview(dlg, { mode: 'add', by: StudioBase.shareName() || 'Someone', dd: g.dd, market: next.market, aud: next.aud, lang: next.lang || 'ENG', phase: next.phase });
      Arch.add(out.tok.dd, out.name, out.product, true);
      // the Claude reply filed on the ticket, if any, is ready in the Ad set tab
      if (out.reply && this.brRead && !this.brRead().reply) this.brSet('reply', out.reply);
      this.shareStart(false);
      dlg.close();
    } catch (e) { dlg.fail(e.message || String(e)); }
  };
  // Signing in needs a click (Google opens a popup). One small bar asks for it whenever a review
  // stored on Drive needs it; the polls carry on by themselves once it is done.
  function dsSignBar() {
    injectCss();
    if (document.querySelector('.ds-sign')) return;
    const el = document.createElement('div');
    el.className = 'ds-sign'; el.setAttribute('role', 'status');
    const w = window.providentDrive.who && window.providentDrive.who();
    el.innerHTML = w ? '<span>Your Google session has expired — continue as ' + esc(w.email) + ' to keep the review in step.</span><button class="p-btn" type="button">Continue</button>'
      : '<span>This review is saved in Google Drive. Sign in once to keep it in step.</span><button class="p-btn" type="button">Sign in with Google</button>';
    el.querySelector('button').onclick = async () => {
      try { await window.providentDrive.signIn(); el.remove(); window.dispatchEvent(new Event('provident-drive-signed')); }
      catch (e) { el.querySelector('span').textContent = e.message || String(e); }
    };
    document.body.appendChild(el);
  }
  // Before a Drive review opens: a click to sign in, unless this tab already has.
  async function dsGate(title) {
    const D = window.providentDrive;
    if (D && (await D.ensure())) return true;   // signed in, or renewed by the server with no click
    injectCss();
    return new Promise(res => {
      const el = document.createElement('div');
      el.className = 'shl-dlg';
      // a computer that signed in before says WHO and continues as them in one click; the
      // first time, it explains why Google is asking
      const w = D.who && D.who();
      el.innerHTML = '<div class="shl-dlg-c" role="dialog" aria-modal="true"><h2>' + esc(title) + '</h2>' +
        (w ? '<p class="shl-lead">Your Google session has expired. Continue as <b>' + esc(w.email) + '</b> to open it.</p>'
          : '<p class="shl-lead">This review is saved in Google Drive. Sign in once with your Provident Google account — this computer remembers it.</p>') +
        '<p class="shl-st" aria-live="polite"></p><div class="shl-acts">' +
        (w ? '<button class="shl-other" type="button">Use another account</button>' : '') +
        '<button class="p-ghost shl-x">Cancel</button><button class="p-btn shl-go">' + (w ? 'Continue' : 'Sign in with Google') + '</button></div></div>';
      document.body.appendChild(el);
      el.querySelector('.shl-x').onclick = () => { el.remove(); res(false); };
      const oth = el.querySelector('.shl-other');
      if (oth) oth.onclick = async () => {
        D.signOut();
        try { await D.signIn(); el.remove(); res(true); }
        catch (e) { const s = el.querySelector('.shl-st'); s.textContent = e.message || String(e); s.classList.add('bad'); }
      };
      el.querySelector('.shl-go').onclick = async () => {
        try { await D.signIn(); el.remove(); res(true); }
        catch (e) { const s = el.querySelector('.shl-st'); s.textContent = e.message || String(e); s.classList.add('bad'); }
      };
    });
  }

  // ---------- what is shared ----------
  SP.shPub = function (st) {
    const o = Object.assign({}, st || this.state);
    localKeys(this).forEach(k => { delete o[k]; });
    delete o.share;
    return JSON.parse(JSON.stringify(o));
  };
  // What a project looks like once this studio has loaded it: its migration (normState) and its
  // defaults for any missing key. The state a link hands over is compared in THIS shape, or
  // merely opening a link reads as an edit ("Sara changed the design") because loading filled
  // in a default nobody chose.
  SP.shNorm = function (st) {
    const C = this.constructor;
    try {
      const p = JSON.parse(JSON.stringify(st || {}));
      if (C.normState) C.normState(p);
      return this.shPub(Object.assign(C.defaults ? C.defaults() : {}, p));
    } catch (e) { return JSON.parse(JSON.stringify(st || {})); }
  };
  SP.shLocal = function () {
    const st = this.state, out = {};
    localKeys(this).forEach(k => { if (k in st) out[k] = st[k]; });
    return out;
  };
  SP.shSlots = function () {
    const sp = this.shSpec(), C = IS();
    if (!sp || !C || !C.slotIds) return [];
    return C.slotIds().filter(id => sp.prefix.test(id));
  };

  // A project's WORDS (field by field, named the way the studio names them) and its other
  // PARTS (each page's design, the project's settings), so a save can say what it changed.
  SP.shShape = function (s) {
    const C = this.constructor, words = {}, parts = {};
    s = s || {};
    if (this.shApp() === 'provident-ad-studio') {
      try {
        const flat = C.copyFlat(C.copySnap(s, 'draft'));
        Object.keys(flat).forEach(k => { words[k] = flat[k]; });
      } catch (e) {}
      words['name'] = { page: '', label: 'Campaign name', value: String(s.campaign || '') };
      const blank = list => (list || []).map(m => { const c = Object.assign({}, m); delete c.text; delete c.sub; delete c.chips; delete c.cols; return c; });
      const car = s.adMode === 'carousel';
      (s.variants || []).forEach((v, i) => {
        const c = Object.assign({}, v); if (c.mods) c.mods = blank(c.mods);
        parts['v' + i] = { label: car ? 'Page ' + (i + 1) : (i ? 'Variant ' + (i + 1) : 'Master'), j: canon(c) };
      });
      parts['mods'] = { label: 'Components', j: canon(blank(s.modules)) };
      const rest = Object.assign({}, s); ['variants', 'modules', 'campaign', 'copyLog', 'pid'].forEach(k => { delete rest[k]; });
      parts['proj'] = { label: 'Project settings', j: canon(rest) };
    } else {
      const lab = this.shSlideLabels();
      (s.slides || []).forEach((sl, si) => {
        const page = lab[sl.id] || ('Page ' + (si + 1)), f = sl.f || {}, rowDef = (C.FIELDS && C.FIELDS[sl.kind]) || [];
        const keys = [];
        rowDef.forEach(r => {
          const k = r[0], v = f[k]; keys.push(k);
          words[sl.id + ':' + k] = { page, label: r[2], value: Array.isArray(v) ? v.join(' · ') : (v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v))) };
        });
        if (Array.isArray(f.rows)) {
          keys.push('rows');
          words[sl.id + ':rows'] = { page, label: 'Rows', value: f.rows.map(r => Object.keys(r || {}).map(x => r[x]).filter(Boolean).join(' ')).filter(Boolean).join(' / ') };
        }
        const ff = Object.assign({}, f); keys.forEach(k => { delete ff[k]; });
        parts['s' + sl.id] = { label: page, j: canon(Object.assign({}, sl, { f: ff })), kind: sl.kind };
      });
      const rest = Object.assign({}, s); ['slides', 'pid'].forEach(k => { delete rest[k]; });
      parts['proj'] = { label: 'Post settings', j: canon(rest) };
    }
    return { words, parts };
  };
  SP.shSlideLabels = function () {
    const out = {};
    (this.state.slides || []).forEach((sl, si) => { try { out[sl.id] = this.sLabel(si); } catch (e) { out[sl.id] = 'Page ' + (si + 1); } });
    return out;
  };
  SP.shSlotLabel = function (id) {
    let m;
    if (this.shApp() === 'provident-ad-studio') {
      const car = this.state.adMode === 'carousel', vl = i => car ? 'Page ' + (i + 1) : (i ? 'Variant ' + (i + 1) : 'Master');
      const SZ = { st: ' (9:16)', ls: ' (1.91:1)', bn: ' (banner)', pt: ' (3:4)' };
      if ((m = /^adstudio-bg-(\d+)(?:-(\w+))?$/.exec(id))) return { page: vl(+m[1]), label: 'Photo' + (SZ[m[2]] || '') };
      if ((m = /^adstudio-fg-(\d+)/.exec(id))) return { page: vl(+m[1]), label: 'Cut-out' };
      if (id === 'adstudio-colog') return { page: '', label: 'Partner logo' };
      if (/^adstudio-qr/.test(id)) return { page: '', label: 'QR code' };
      if (/^adstudio-ic-/.test(id)) return { page: '', label: 'Icon' };
      return { page: '', label: 'Graphic' };
    }
    const lab = this.shSlideLabels();
    if ((m = /^smp-bg-(.+)$/.exec(id))) return { page: lab[m[1]] || '', label: 'Photo' };
    if ((m = /^smp-gx-(.+)$/.exec(id))) return { page: lab[m[1]] || '', label: 'Photo before Generate' };
    if ((m = /^smp-fg-(.+)$/.exec(id))) return { page: lab[m[1]] || '', label: 'Cut-out' };
    if ((m = /^smp-qr-?(.*)$/.exec(id))) return { page: lab[m[1]] || '', label: 'QR code' };
    if (/^smp-agent/.test(id)) return { page: '', label: 'Agent photo' };
    if (/^smp-ic-/.test(id)) return { page: '', label: 'Icon' };
    return { page: '', label: 'Picture' };
  };
  SP.shDiff = function (a, b) {
    const A = this.shShape(a), B = this.shShape(b), out = [];
    // a word on a page that was itself added or removed is said by that page's own line
    const pageOf = k => { const i = k.indexOf(':'); return i > 0 ? 's' + k.slice(0, i) : ''; };
    const gone = (P, k) => { const p = pageOf(k); return p && /^s/.test(p) && !P[p] && (A.parts[p] || B.parts[p]); };
    Object.keys(B.words).forEach(k => {
      const x = A.words[k], y = B.words[k];
      if (!x) { if (y.value && !gone(A.parts, k)) out.push({ kind: 'added', page: y.page, label: y.label, was: '', now: y.value }); }
      else if (x.value !== y.value) out.push({ kind: x.value ? (y.value ? 'changed' : 'removed') : 'added', page: y.page, label: y.label, was: x.value, now: y.value });
    });
    Object.keys(A.words).forEach(k => {
      const x = A.words[k];
      if (!B.words[k] && x.value && !gone(B.parts, k)) out.push({ kind: 'removed', page: x.page, label: x.label, was: x.value, now: '' });
    });
    Object.keys(B.parts).forEach(k => {
      const x = A.parts[k], y = B.parts[k];
      if (!x) out.push({ kind: 'note', page: '', text: 'Added ' + y.label });
      else if (x.j !== y.j) out.push({ kind: 'design', page: y.label,
        text: x.kind && y.kind && x.kind !== y.kind ? 'Changed the layout' : (k === 'proj' ? 'Changed a setting' : (k === 'mods' ? 'Changed the components' : 'Changed the design')) });
    });
    Object.keys(A.parts).forEach(k => { if (!B.parts[k]) out.push({ kind: 'note', page: '', text: 'Removed ' + A.parts[k].label }); });
    return out;
  };

  // ---------- opening a link ----------
  // Called from both shells' componentDidMount.
  SP.shareInit = function () {
    injectCss();
    if (this.shApp() !== 'provident-ad-studio' && this.postInit) this.postInit();   // OPS: posts on Drive (post-flow.js)
    // a link may name the project to open on (&p=<sid>, 2026-11-25): the check a Roam note sent,
    // or the audience whose English is ready — the content team and performance marketing land on it
    const m = /^#share=([\w.-]{8,140})(?:&p=([\w.-]{8,140}))?$/.exec(location.hash || '');
    if (m && SHARE_ID.test(m[1])) {
      history.replaceState(null, '', location.pathname + location.search);
      this._shP = m[2] || '';
      if (isRsId(m[1])) { this.shareOpenLink(m[1]); return true; }
      const b = ssGet(this.shKey());
      if (b && b.id === m[1] && b.pid && b.pid === this.state.pid && this.shSameBase(b)) { this.shareStart(); return true; }
      this.shareOpenLink(m[1]);
      return true;
    }
    const b = ssGet(this.shKey());
    if (b && b.id && b.pid && b.pid === this.state.pid && this.shSameBase(b)) this.shareStart();
    else if (b && b.id && b.pid && b.pid === this.state.pid) {
      // the same project, but another copy of it than the one this tab was following (an older
      // Recent card opened over it): it reconnects like any other copy, newest wins
      setTimeout(() => {
        if (!this._sh) this.shRejoin(b.id).then(ok => {
          if (ok || this._sh || !this.shBind()) return;
          // the link could not be read now: follow it from this copy as it stands, so the first
          // read brings the newer version in and only what is changed from here on counts as new
          ssSet(this.shKey(), Object.assign({}, b, { rev: 0, n: 0, imgs: {}, pv: {} }));
          ssSet(this.shKey('-base'), this.shPub()); ssSet(this.shKey('-log'), null);
          this.shareStart();
        });
      }, 0);
    }
    else {
      // not followed in this tab, but this project has a link on this computer: reconnect
      const k = pidGet(this.state.pid);
      if (k && k.id && k.app === this.shApp()) setTimeout(() => { if (!this._sh) this.shRejoin(k.id); }, 900);
    }
    // An ad set link resumes only on a REFRESH: the binding records the project the tab had open
    // when the link was opened, and any other project (one opened from Recent, a template, a
    // session file) means the tab moved on, so the binding is dropped instead of reopening the
    // review window over the designer's project. A binding written before it carried a pid is
    // dropped too — that is the stale case this exists for.
    const here = b2 => b2 && b2.id && ('pid' in b2) && (b2.pid || '') === (this.state.pid || '');
    const ab = ssGet(AS_KEY);
    if (ab && !here(ab)) ssSet(AS_KEY, null);
    else if (ab && this.shApp() === 'provident-ad-studio') setTimeout(() => AdSets.resume(this.host, ab.id), 0);
    const rb = ssGet(RS_KEY);
    if (rb && !here(rb)) ssSet(RS_KEY, null);
    else if (rb && this.shApp() === 'provident-ad-studio') setTimeout(() => RS.resume(this.host, rb.id), 0);
    if (this.shApp() === 'provident-ad-studio') { if (this.rsPickHash() || this.rsJoinFileHash()) return; this.rsJoinCheck(); this.rsPickCheck(); this.rsUbCheck(); setTimeout(() => this.rsFind(), 1500); }
    return false;
  };
  // A PROJECT FINDS ITS OWN AD SET (2026-10-29). A tab can be following an older link of the
  // project (the edit link from before the ad set), or none, while the project itself sits in
  // an ad set on Drive — and the studio then read as a fresh ad with "Not in a campaign". Look
  // it up by pid (the record above, else every ad set this computer knows) and follow the ad
  // set's copy instead. The old link keeps whatever this tab sent it.
  SP.rsFind = async function (force) {
    if (this.shApp() !== 'provident-ad-studio' || (this._rsFindDone && !force) || this._rsFinding === true) return;
    const pid = this.state.pid, done = () => { this._rsFindDone = true; this._rsFinding = false; this.forceUpdate(); this.adtRender(); };
    if (!pid) return done();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    this._rsFinding = true; this.forceUpdate(); this.adtRender();
    // let a reconnect or the link's first poll settle first
    for (let i = 0; i < 24 && (this._shRejoin || (this._sh && !this._sh.rs && !this._sh.rsChecked)); i++) { if (this._sh && i > 8) this._sh.rsChecked = true; await wait(250); }
    if ((this._sh && this._sh.rs) || this.state.pid !== pid) return done();
    try {
      let hit = rsPidGet(pid);
      if (!hit && dsOn()) {
        const D = window.providentDrive;
        let ok = false; try { ok = !!(D && (await D.ensure())); } catch (e) {}
        if (ok) {
          await dsDiscover();   // the campaigns folder's ad sets, on a computer that has never listed them
          const ids = Arch.list().map(x => x.id).filter(isDs);
          for (let i = 0; i < ids.length && !hit; i += 20) {
            let r = null; try { r = await api('rsinfo', { ids: ids.slice(i, i + 20).join(',') }); } catch (e) { break; }
            (r.items || []).forEach(e => {
              if (hit || !e.pids || !e.rs) return;
              const sid = Object.keys(e.pids).find(k => e.pids[k] === pid);
              if (sid) hit = { dd: e.dd || e.id, sid, name: e.rs.name || '', mod: (e.pmod || {})[sid] || 0 };
            });
          }
          if (hit) rsPidSet(pid, hit);
        }
      }
      this._rsFindDone = true;
      if (!hit || this.state.pid !== pid) return;
      const S = this._sh;
      if (S && S.id === hit.sid) {
        // the link itself, but its file lost the way back to the ad set (dsKeepReview): put it back
        if (!S.rs && isDs(hit.sid) && isDs(hit.dd)) {
          try {
            const r = await api('relink', { id: hit.dd, p: hit.sid }, { by: StudioBase.shareName() });
            if (r && r.rs && this._sh === S) {
              this.rsSet(r.rs, 'dd');
              const it = (r.rs.items || []).find(x => x.sid === hit.sid);
              setTimeout(() => this.shFlash('Reconnected to the ad set ' + (r.rs.name || '') + (it ? ' as ' + itemLabel(it) : '') + '.'), 300);
            }
          } catch (e) {}
        }
        return;
      }
      // this tab's own changes go to the link it follows first; the ad set's copy then wins
      // where the two differ, unless nothing was following and this computer changed it later
      let theirs = true;
      if (S) { try { await this.shSave(); } catch (e) {} this.shareStop(false); }
      else { const r = (this.savedRecents ? this.savedRecents() : []).find(x => x && x.pid === pid); if (r && (r.ts || 0) > (hit.mod || 0) + 60000) theirs = false; }
      if (isDs(hit.sid)) { const D = window.providentDrive; if (!(D && (await D.ensure()))) return; }
      const ok = await this.shRejoin(hit.sid, true, theirs);
      if (ok) {
        const it = ((this._sh && this._sh.rs) || {}).items ? this._sh.rs.items.find(x => x.sid === hit.sid) : null;
        setTimeout(() => this.shFlash('This project is ' + (it ? itemLabel(it) + ' in ' : 'in ') + 'the ad set ' + (hit.name || '') + ' — it follows the ad set now.'), 300);
      } else lsSet(RSPID_KEY + pid, '');
    } finally { done(); }
  };
  // The ad set page's "Add to this ad set" opens this studio in a new tab with the project and
  // the ad set in JOIN_KEY: open that project (from Recent), then ask for its labels.
  const JOIN_KEY = 'provident-rsjoin';
  SP.rsJoinCheck = async function () {
    let j = null; try { j = JSON.parse(localStorage.getItem(JOIN_KEY) || 'null'); } catch (e) {}
    if (!j || !j.dd || !j.pid || Date.now() - (j.at || 0) > 180000) return;
    // a project folder chosen in this tab (rsJoinFileHash): once it has loaded — the reload brings
    // another project — it joins; before that (the picker still open, or dismissed) nothing does
    if (j.pid === '*file') {
      if ((this.state.pid || '') === (j.was || '')) return;
      try { localStorage.removeItem(JOIN_KEY); } catch (e) {}
      setTimeout(() => this.reviewCreate({ dd: j.dd, phase: j.ph || '' }), 700);
      return;
    }
    if (this.state.pid === j.pid) {
      try { localStorage.removeItem(JOIN_KEY); } catch (e) {}
      setTimeout(() => this.reviewCreate({ dd: j.dd, phase: j.ph || '' }), 700);
      return;
    }
    // the recents list loads after mount
    for (let i = 0; i < 40 && !(this.savedRecents() || []).length; i++) await new Promise(r => setTimeout(r, 150));
    const k = (this.savedRecents() || []).findIndex(r => r && r.pid === j.pid);
    if (k < 0) { try { localStorage.removeItem(JOIN_KEY); } catch (e) {} return; }
    StudioBase.reloading = true;
    this.markSaved && this.markSaved();
    this.openRecent(k);
  };
  // USE AN EXISTING DESIGN › A PROJECT FOLDER (2026-11-06, by request): the ticket page opens CAS
  // in a new workspace with #joinfile=<dd>. The folder picker needs a click, so one small dialog
  // asks for it; the folder opens as Open a project file does (it reloads into the project), and
  // rsJoinCheck then asks for its market, audience and language — the ticket is picked up.
  function joinFile(dd, ph) {
    const ws = 'p' + Math.random().toString(36).slice(2, 12);
    window.open(encodeURIComponent(StudioBase.SESSIONS['provident-ad-studio'].file) + '?ws=' + ws + '#joinfile=' + encodeURIComponent(dd) + (phN(ph) ? '|' + encodeURIComponent(ph) : ''), '_blank', 'noopener');
  }
  SP.rsJoinFileHash = function () {
    const m = /^#joinfile=(.+)$/.exec(location.hash || ''); if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    const parts = m[1].split('|'), dd = decodeURIComponent(parts[0]), ph = parts[1] ? decodeURIComponent(parts[1]) : ''; if (!isRsId(dd)) return false;
    injectCss();
    const el = document.createElement('div');
    el.className = 'shl-dlg';
    el.innerHTML = '<div class="shl-dlg-c" role="dialog" aria-modal="true" aria-labelledby="rsjf-t"><h2 id="rsjf-t">Open the existing design</h2>' +
      '<p class="shl-lead">Choose the folder the project was saved in (it holds its .adstudio.json). It opens here, then you say which market, audience and language it is, and the ticket is picked up.</p>' +
      '<div class="shl-acts"><button type="button" class="p-ghost" data-x="1">Cancel</button><button type="button" class="p-btn" data-go="1">Choose the folder</button></div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      el.remove();
      if (!b.dataset.go) return;
      lsSet(JOIN_KEY, JSON.stringify({ dd, pid: '*file', ph, was: this.state.pid || '', at: Date.now() }));
      if (this.markSaved) this.markSaved();
      this.openSessionFolder();
    });
    const go = el.querySelector('[data-go]'); if (go) go.focus();
    return true;
  };
  // Status, on one ad set's page: where the designer's link lands
  SP.rsShowStatus = function (id, rs) {
    Arch.add(id, (rs || {}).name, (rs || {}).product, true);
    Arch.want = id;
    // ONE HOME (2026-11-02): Status is the home page's now, so the ad set page opens there
    const go = () => StudioBase.goHome('item/cas/' + encodeURIComponent(id));
    if (this.state.screen !== 'splash') {
      if (this.confirmDiscard && !this.confirmDiscard()) { Arch.want = null; return; }
      this.upd(x => { x.screen = 'splash'; return x; }); this.markSaved && this.markSaved();
    }
    go();
  };
  // NOT YOUR VIEW (2026-11-16, by request): an ad set link opens only for the account role it was
  // made for — the content team's for the content team, performance marketing's for performance
  // marketing (and the Digital Marketing Team), the designer's for designers; designers and the
  // admin open all three (Status's Team links open each view "as that team sees it"). Anyone else
  // gets a page saying so, with Request access: asked of THIS ad set only (rsreq), allowed by its
  // designer on Status (rsgrant). Open when the access check is off or unreachable, as before,
  // and for OPS posts. It is a door sign, not a lock: Drive's own sharing is the lock.
  async function linkGate(id, d) {
    const A = window.providentAccess;
    if (!d || !d.rs || isPost(d.rs) || !LINK_FOR[d.role] || !A || !A.who) return true;
    let w; try { w = await A.who(); } catch (e) { return true; }
    if (!w || w.on !== true) return true;
    if (w.admin) return true;
    const mine = w.email && w.status === 'active' && w.role;
    if (mine && LINK_FOR[d.role].indexOf(w.role) >= 0) return true;
    if (w.email && ((d.rs.grant || {})[d.role] || []).indexOf(w.email) >= 0) return true;
    notYourView(id, d, w);
    return false;
  }
  function notYourView(id, d, w) {
    injectCss();
    const A = window.providentAccess, rs = d.rs, view = LINK_WHO[d.role];
    const asked = w.email && (rs.areq || []).find(x => x.em === w.email && x.role === d.role);
    const why = w.out ? 'Sign in with your Google account to see whether this view is yours.'
      : w.err ? w.err
      : w.status && w.status !== 'active' ? 'Your account is waiting for the admin to let you in.'
      : 'You’re signed in as ' + (w.name || w.email) + (w.role ? ' (' + A.roleName(w.role) + ')' : '') + ', so it doesn’t open for you.';
    const el = document.createElement('div'); el.className = 'nyv';
    el.innerHTML = '<main class="nyv-c" role="main" aria-labelledby="nyv-t"><p class="nyv-k">404 · Not your view</p>' +
      '<h1 id="nyv-t">This isn’t your view</h1>' +
      '<p class="nyv-l">This link opens the <b>' + esc(view) + '</b> view of <b>' + esc(rs.name || 'this ad set') + '</b>. ' + esc(why) + '</p>' +
      '<div class="nyv-a">' + (w.email && w.status === 'active' && isDs(id)
        ? '<button type="button" class="p-btn" data-req="1"' + (asked ? ' disabled' : '') + '>' + (asked ? 'Access requested' : 'Request access') + '</button>' : '') +
        '<a class="p-ghost" href="index.html#status">Go to Status</a></div>' +
      '<p class="nyv-s" aria-live="polite">' + (asked ? 'You asked on ' + esc(day(asked.at)) + '. The designer lets you in from the ad set’s page in Status; open this link again then.' : w.email && w.status === 'active' && isDs(id) ? 'Access is asked for this ad set only. Its designer allows or declines it.' : '') + '</p></main>';
    document.body.appendChild(el);
    document.documentElement.classList.remove('lnk-wait');
    const b = el.querySelector('[data-req]');
    if (b) b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = 'Asking…';
      try {
        await api('rsreq', { id }, { em: w.email, name: w.name, have: w.role || '' });
        b.textContent = 'Access requested';
        el.querySelector('.nyv-s').textContent = 'Asked. The designer lets you in from the ad set’s page in Status; open this link again then.';
      } catch (e) { b.disabled = false; b.textContent = 'Request access'; el.querySelector('.nyv-s').textContent = e.message || String(e); }
    });
    const h = el.querySelector('h1'); h.tabIndex = -1; h.focus();
  }
  SP.shareOpenLink = async function (id) {
    if (isDs(id) && !(await dsGate(isRsId(id) ? 'Open the ad set' : 'Open a shared project'))) return;
    // an ad set link: the content team, performance marketing or the designer's overview
    if (isRsId(id)) {
      if (this.shApp() !== 'provident-ad-studio') { goCas(id, this._shP); return; }
      const dl = nameDialog({ title: 'Open the ad set', lead: 'Loading the ad set…', btn: 'Open', busy: true });
      try {
        const d = await api('rsget', { id, full: '1' });
        if (!(await linkGate(id, d))) { dl.close(); return; }
        dl.close();
        // THE DESIGNER'S LINK OPENS THE AD SET'S STATUS PAGE (2026-10-29). It used to open the old
        // "Designer overview" window, which the Status page and each project's Ad set tab replaced.
        if (d.role === 'dd') { ssSet(RS_KEY, null); this.rsShowStatus(id, d.rs); return; }
        RS.open(this.host, id, d);
      }
      catch (e) { document.documentElement.classList.remove('lnk-wait'); dl.fail(e.message, 'Close'); }
      return;
    }
    const appOf = a => a === 'provident-smp-studio' ? 'ops' : 'cas';
    const dlg = nameDialog({ title: 'Opening the link…', kicker: 'Shared project', app: appOf(this.shApp()), lead: '', btn: 'Open', busy: true, auto: true,
      steps: ['Read the project', 'Load the pictures', 'Open it here'] });
    dlg.step(0, '');
    let d;
    try { d = await api('get', { id }); }
    catch (e) { dlg.fail(e.message, 'Close'); return; }
    const meta = d.meta || {};
    if (meta.app === ADSETS) {
      if (this.shApp() !== 'provident-ad-studio') { dlg.close(); goCas(id); return; }
      dlg.close(); AdSets.join(this.host, id, d); return;
    }
    const T = StudioBase.SESSIONS, spec = T[meta.app];
    if (meta.app === EXT_APP || d.ext) { dlg.fail('This is a design made outside CAS: it has no project to open here. Open its ad set on Tracker to see or replace its files.', 'Close'); return; }
    if (!spec || !d.state) { dlg.fail('This link does not hold a studio project.', 'Close'); return; }
    const role = d.role || 'edit', rs = d.rs || null;
    const nPics = Object.keys(d.imgs || {}).length;
    dlg.step(1, nPics ? nPics + (nPics === 1 ? ' picture' : ' pictures') : '', undefined, true);
    dlg.ready({
      title: meta.name || 'Untitled project',
      kicker: rs ? (rs.name || 'Ad set') + ' · ' + itemLabel((rs.items || []).find(x => x.sid === id) || {}) : 'Shared project · ' + spec.label,
      lead: rs ? 'A project in this ad set. You have the full studio; mark each step done from the Ad set tab.'
        : 'Shared by <b>' + esc(meta.by || 'someone') + '</b>. Anyone with the link can edit it, and Changes shows who did what.'
    });
    const name = await dlg.name();
    if (!name || dlg.gone()) return;
    if (!StudioBase.shareWho()) lsSet(NAME_KEY, name);
    const slots = Object.keys(d.imgs || {});
    const images = {};
    let done = 0;
    dlg.busy('');
    dlg.step(1, slots.length ? '0 of ' + slots.length : 'None', slots.length ? 0 : undefined);
    try {
      // all of a project's pictures at once (were 3 at a time: two or three waves of Drive trips)
      await pool(slots, 8, async sl => {
        if (dlg.gone()) return;   // Cancel stops the open, not just the dialog
        const rec = await fetchRec(id, d.imgs[sl]);
        if (rec) images[sl] = rec;
        done++; dlg.step(1, done + ' of ' + slots.length, done / slots.length);
      });
    } catch (e) { if (!dlg.gone()) dlg.fail(e.message, 'Close'); return; }
    if (dlg.gone()) return;
    dlg.step(2, '');
    // An expired photo this computer still holds in full — its photo store, or the project's
    // Recent card — opens as itself rather than as the preview (and shHeal then puts it back on
    // the link), so opening a link never swaps a good local photo for a 640px one.
    {
      const C = IS(); let recent = null;
      for (const sl of slots) {
        if (images[sl] && !PV_RECS.has(images[sl])) continue;
        const cands = [C && C.getRec ? C.getRec(sl) : null];
        if (recent === null) {
          recent = {};
          try { const r = (this.readRecents() || []).find(x => x && x.pid && x.pid === d.state.pid); if (r && this.recentImages) recent = (await this.recentImages(r)) || {}; } catch (e) {}
        }
        cands.push(recent[sl]);
        const hit = cands.find(r => r && r.u && fnv(JSON.stringify(r)) === d.imgs[sl].h);
        if (hit) images[sl] = hit;
      }
    }
    const st = d.state;
    delete st.shB;
    if (!st.pid) st.pid = StudioBase.newPid();
    if (meta.app === 'provident-smp-studio' && st.screen == null) st.screen = 'editor';
    if (rs && rs.tok && !isPost(rs)) Arch.add(rs.tok.dd, rs.name, rs.product);
    const imgs = {}, pv = {}; slots.forEach(s => { if (images[s]) { imgs[s] = d.imgs[s].h; if (PV_RECS.has(images[s])) pv[s] = fnv(JSON.stringify(images[s])); } });
    const key = 'provident-share:' + meta.app;
    ssSet(key, { id, rev: d.rev, n: d.n, pid: st.pid, imgs, pv, name: meta.name || '', role, rs });
    ssSet('provident-share-base:' + meta.app, meta.app === this.shApp() ? this.shNorm(d.state) : d.state);
    ssSet('provident-share-log:' + meta.app, { from: d.from, log: d.log || [] });
    if (meta.app === this.shApp()) st.shB = markOf(canon(this.shNorm(st)), imgs);
    dlg.close();
    const fname = String(meta.name || 'Shared project').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80) + '.json';
    this.loadSessionFile(new File([JSON.stringify({ app: meta.app, state: st, images })], fname, { type: 'application/json' }), { clean: true });
  };
  async function pool(items, n, fn) {
    let i = 0;
    const run = async () => { while (i < items.length) { const x = items[i++]; await fn(x); } };
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
  }
  // FULL-SIZE PHOTOS EXPIRE, PREVIEWS DO NOT (2026-10-27). A link keeps its project and its
  // changelog for good; each photo's full record lasts 60 days after the link was last opened,
  // and a ~640px preview of it is kept with no expiry. fetchRec falls back to the preview, and
  // a record that came back as one is in PV_RECS so the studio knows not to send it up again
  // as if it were the photo. Putting the full photo back is putRec again: the store keys parts
  // by the record's hash, so the same photo lands exactly where it was.
  const PV_RECS = new WeakSet(), PV_PX = 640, PV_SMALL = 250000, PV_MAX = 390000;
  async function fetchRec(id, e, p) {
    if (e && e.f) return dsFetchRec(e);   // a picture stored as its own file on Drive
    if (!e || !e.h || !e.n) return null;
    if (!e.gone) {
      try {
        const parts = new Array(e.n);
        await pool(Array.from({ length: e.n }, (_, i) => i), 4, async i => { parts[i] = await api('chunk', e.c ? { id, p, c: e.c, i } : { id, p, h: e.h, i }); });
        return JSON.parse(parts.join(''));
      } catch (er) { if (er && er.net) throw er; }
    }
    try {
      const rec = JSON.parse(await api('pv', { id, p, h: e.h }));
      if (rec && rec.u) { PV_RECS.add(rec); return rec; }
    } catch (er) { if (er && er.net) throw er; }
    return null;
  }
  // A small copy of a photo record: the same crop fields, the picture at PV_PX on its long side.
  // A record already small enough (an SVG, a QR) is its own preview.
  async function pvText(rec, txt) {
    if (txt.length <= PV_SMALL) return txt;
    try {
      const blob = await (await fetch(rec.u)).blob();
      const bmp = await createImageBitmap(blob);
      const k = Math.min(1, PV_PX / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      if (bmp.close) bmp.close();
      let u = c.toDataURL('image/webp', 0.72);
      if (!/^data:image\/webp/.test(u)) u = c.toDataURL('image/png');
      const t = JSON.stringify(Object.assign({}, rec, { u }));
      return t.length <= PV_MAX ? t : null;
    } catch (e) { return null; }
  }
  async function putPv(id, h, rec, txt) {
    if (isDs(id)) return true;            // Drive keeps the picture itself, for good
    const t = await pvText(rec, txt || JSON.stringify(rec));
    if (!t) return false;
    try { await api('pvput', { id, h }, t, true); return true; } catch (e) { return false; }
  }
  // ONE PHOTO, STORED ONCE, AT A SHARING SIZE (2026-10-27). A link stores a photo at FULL_PX on
  // its long side (WebP, alpha kept), not at the studio's export grade (up to 3840px, 3-5 MB),
  // and the parts are keyed by the hash of that stored text (c), so the same photo in an English
  // and an Arabic project, or in two links, is stored once. Its identity on the link (h) is still
  // the hash of the photo as this computer holds it: that is what tells an edit apart from a
  // pull, and how the designer's computer recognises its own photo to put it back.
  const FULL_PX = 2560, FULL_SMALL = 1200000;
  async function slimFull(rec) {
    if (!rec || !rec.u || !/^data:image\/(png|jpe?g|webp)/i.test(rec.u)) return rec;
    let bmp;
    try { bmp = await createImageBitmap(await (await fetch(rec.u)).blob()); } catch (e) { return rec; }
    const k = Math.min(1, FULL_PX / Math.max(bmp.width, bmp.height));
    if (k === 1 && rec.u.length < FULL_SMALL) { bmp.close && bmp.close(); return rec; }
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    const u = c.toDataURL('image/webp', 0.86);
    return /^data:image\/webp/.test(u) && u.length < rec.u.length ? Object.assign({}, rec, { u }) : rec;
  }
  async function putRec(id, slot, rec, onPart) {
    if (isDs(id)) return dsPutRec(id, slot, rec);
    const txt = JSON.stringify(rec), h = fnv(txt);
    const stx = JSON.stringify(await slimFull(rec)), c = fnv(stx), n = Math.max(1, Math.ceil(stx.length / PART));
    let have = false;
    try { have = (await api('have', { id, c, n })).have; } catch (e) { if (e && e.net) throw e; }
    if (!have) {
      for (let i = 0; i < n; i++) {
        await api('part', { id, c, i, n }, stx.slice(i * PART, (i + 1) * PART), true);
        if (onPart) onPart(i + 1, n);
      }
    }
    await putPv(id, h, rec, txt);
    return { h, n, c };
  }

  // ---------- making a link ----------
  SP.shareCreate = async function () {
    const b = this.shBind();
    if (b) { this.shareCopy(); return; }
    const dlg = nameDialog({ title: 'Share an edit link', btn: 'Make the link',
      lead: 'Anyone with the link can open this project, change it and see who changed what. Anyone who has it can edit — share it only with people who should.',
      note: 'Your name is shown beside every change you make.' });
    const name = await dlg.name();
    if (!name) return;
    if (!StudioBase.shareWho()) lsSet(NAME_KEY, name);
    try {
      const id = await this.shCreateRaw(dlg, name);
      const link = this.shLink(id), copied = await copyText(link);
      dlg.done(link, copied);
      this.shareStart(true);
    } catch (e) { dlg.fail(e.message, 'Close'); }
  };
  // Puts the open project on the store and binds this tab to it; returns the new id.
  SP.shCreateRaw = async function (dlg, name) {
    dlg.busy('Uploading the project…', .04);
    await this.ensurePid();
    const st = this.shPub();
    const r = await api('create', {}, { app: this.shApp(), name: this.shName(st), by: name, state: st });
    const slots = this.shSlots(), C = IS(), imgs = {}, map = {};
    let k = 0;
    for (const sl of slots) {
      const rec = C.getRec(sl);
      if (!rec || !rec.u) continue;
      k++;
      dlg.busy('Uploading pictures · ' + k + ' of ' + slots.length + '…', .1 + .85 * (k - 1) / slots.length);
      const e = await putRec(r.id, sl, rec);
      imgs[sl] = e.h; map[sl] = e;
    }
    let rev = r.rev;
    if (Object.keys(map).length) rev = (await api('save', { id: r.id }, { base: rev, state: st, by: name, imgs: map })).rev;
    ssSet(this.shKey(), { id: r.id, rev, n: 0, pid: this.state.pid, imgs, name: this.shName(st) });
    ssSet(this.shKey('-base'), st);
    ssSet(this.shKey('-log'), null);
    return r.id;
  };
  SP.shName = function (st) {
    st = st || this.state;
    let n = '';
    try { n = this.projName(); } catch (e) {}
    if (!n || n === 'session') n = st.campaign || st.customName || '';
    return String(n || 'Untitled project').slice(0, 120);
  };
  SP.shBind = function () {
    const b = ssGet(this.shKey());
    return b && b.id && b.pid && b.pid === this.state.pid ? b : null;
  };
  SP.shareCopy = async function () {
    const b = this.shBind(); if (!b) return;
    const ok = await copyText(this.shLink(b.id));
    this.shFlash(ok ? 'Link copied' : 'Copy failed — the link is in the panel');
    this.shPanel(true);
  };
  SP.shareStop = function (keepBinding) {
    const S = this._sh; if (!S) return;
    clearInterval(S.tick); clearInterval(S.poll); clearInterval(S.clock);
    window.removeEventListener('image-slots-change', S.onSlot);
    document.removeEventListener('visibilitychange', S.onVis);
    if (S.ui) S.ui.root.remove();
    document.documentElement.classList.remove('shl-on', 'shl-open');
    this.shGuard(false);
    this._sh = null;
    if (!keepBinding) { ssSet(this.shKey(), null); ssSet(this.shKey('-base'), null); ssSet(this.shKey('-log'), null); if (this._shLeave) pidForget(this.state.pid); }
    this._shLeave = false;
    this.forceUpdate();
  };

  // ---------- following the link ----------
  SP.shareStart = function (open) {
    if (this._sh) return;
    const b = ssGet(this.shKey()); if (!b) return;
    const lg = ssGet(this.shKey('-log')) || { from: 0, log: [] };
    const S = this._sh = {
      id: b.id, rev: b.rev || 0, n: b.n || 0, imgs: b.imgs || {}, pv: b.pv || {}, name: b.name || '',
      base: ssGet(this.shKey('-base')) || this.shPub(), dirty: new Set(), applying: false,
      busy: false, lastS: '', lastT: 0, burst: null, from: lg.from || 0, log: lg.log || [],
      seen: +lsGet('provident-share-seen:' + b.id) || Date.now(), err: '',
      role: b.role || 'edit', rs: b.rs || null
    };
    S.baseS = canon(S.base);
    this.shMark();
    S.onSlot = e => {
      const id = e && e.detail && e.detail.id; if (!id) return;
      // a new picture, here or pulled from someone else, is what a preview most needs to show
      if (S.rs) S.thumbDue = true;
      if (!S.applying) { S.dirty.add(id); S.lastT = Date.now(); }
    };
    window.addEventListener('image-slots-change', S.onSlot);
    S.onVis = () => { if (!document.hidden) this.shPoll(); };
    document.addEventListener('visibilitychange', S.onVis);
    S.tick = setInterval(() => this.shTick(), 1000);
    S.poll = setInterval(() => this.shPoll(), POLL);
    S.clock = setInterval(() => this.shRender(), 30000);
    S.ui = buildUi(this);
    pidRemember(this.state.pid, { id: S.id, app: this.shApp(), rev: S.rev, base: S.base, imgs: S.imgs });
    document.documentElement.classList.add('shl-on');
    if (S.rs && S.rs.tok && !isPost(S.rs)) Arch.add(S.rs.tok.dd, S.rs.name, S.rs.product);
    if (S.rs && isPost(S.rs) && window.providentPosts) window.providentPosts.add(S.rs);
    if (open || (lsGet('provident-share-open') === '1' && !(S.rs && this.shApp() === 'provident-ad-studio'))) this.shPanel(true);
    this.shGuard(true);
    this.shRender();
    this.shPoll(true);
    S.healT = Date.now(); setTimeout(() => this.shHeal(), 1500);
    // an animated design's preview is drawn again once it opens, with its video in it (THUMB_V): one
    // drawn before that showed the words on black, and the home page cannot draw a design itself
    if (this.shApp() === 'provident-ad-studio' && S.role === 'dd' && S.rs && ((this.state.variants || [])[0] || {}).bgVid) setTimeout(() => { if (this._sh === S) this.shThumb(true); }, 6000);
    if (Object.keys(S.pv).length) setTimeout(() => this.shFlash(Object.keys(S.pv).length + ' full-size photo' + (Object.keys(S.pv).length > 1 ? 's have' : ' has') + ' expired — showing previews. Restore them from the Changes panel.'), 800);
    this.forceUpdate();
  };
  // THE PREVIEW REVIEW LINKS SHOWS. It was drawn once, when the project joined the ad set, so the
  // cards never showed the work. Now it is redrawn after EVERY save — 1.5s after it lands, at
  // most every 5s — and sent on its own (op 'thumb'), so it is no new revision
  // and nobody pulls for it. The ad set's card shows its most recently changed project.
  SP.shThumb = async function (force) {
    const S = this._sh;
    if (!S || !S.rs || S.thumbBusy || S.busy || (this.shApp() !== 'provident-ad-studio' && !isPost(S.rs))) return;
    if (!force && (!S.thumbDue || Date.now() - (S.savedAt || 0) < 1500 || Date.now() - (S.thumbAt || 0) < 5000)) return;
    S.thumbBusy = true; S.thumbDue = false; S.thumbAt = Date.now();
    try {
      const th = await this.rvThumb();
      if (th && this._sh === S) await api('thumb', { id: S.id }, { thumb: th, v: THUMB_V, sum: this.rvSum(this.shPub()) });
    } catch (e) { S.thumbDue = true; }
    S.thumbBusy = false;
  };
  SP.shTick = function () {
    const S = this._sh; if (!S || S.busy || StudioBase.loadingSession) return;
    if (!this.shBind()) { this.shareStop(true); return; }   // this tab has opened another project
    this.shMark();   // an edit under way when the mark was set copied the state without it
    // the project browser and the template picker are not the project: no panel over them
    const away = /^(splash|pick)$/.test(this.state.screen || '');
    if (S.ui && S.ui.root.hidden !== away) {
      S.ui.root.hidden = away;
      document.documentElement.classList.toggle('shl-open', !away && S.ui.root.classList.contains('open'));
      document.documentElement.classList.toggle('shl-on', !away);
    }
    const cur = canon(this.shPub());
    if (cur !== S.lastS) { S.lastS = cur; S.lastT = Date.now(); }
    const pend = cur !== S.baseS || S.dirty.size > 0;
    S.pending = pend;
    if (!pend) this.shThumb();
    if (S.ui) S.ui.status(pend ? 'saving' : (S.err ? 'error' : 'ok'));
    if (pend && Date.now() - S.lastT > DEBOUNCE) this.shSave();
    // while a photo is still a preview, look again now and then: someone may have restored it
    if (!pend && Object.keys(S.pv).length && Date.now() - (S.healT || 0) > 60000) { S.healT = Date.now(); this.shHeal(); }
  };
  SP.shSave = async function () {
    const S = this._sh; if (!S || S.busy) return;
    S.busy = true;
    let ids = [];
    try {
      const by = StudioBase.shareName() || 'Someone';
      // photos first, so the state never names a picture the store does not hold yet
      const C = IS(), map = {}, photoCh = [];
      ids = Array.from(S.dirty); S.dirty.clear();
      const sp = this.shSpec();
      for (const sl of ids) {
        if (!sp || !sp.prefix.test(sl)) continue;
        const rec = C && C.getRec ? C.getRec(sl) : null;
        if (rec && rec.u) {
          const txt = JSON.stringify(rec);
          if (fnv(txt) === S.imgs[sl]) continue;
          if (S.pv[sl] && fnv(txt) === S.pv[sl]) continue;      // still the preview of an expired photo
          if (S.ui) S.ui.status('saving', 'Uploading a picture…');
          map[sl] = await putRec(S.id, sl, rec);
          const l = this.shSlotLabel(sl);
          photoCh.push({ kind: 'photo', page: l.page, label: l.label, text: S.imgs[sl] ? 'Replaced' : 'Added' });
        } else if (S.imgs[sl]) {
          map[sl] = null;
          const l = this.shSlotLabel(sl);
          photoCh.push({ kind: 'photo', page: l.page, label: l.label, text: 'Removed' });
        }
      }
      let cur = this.shPub();
      const ch = this.shDiff(S.base, cur).concat(photoCh);
      if (!ch.length && !Object.keys(map).length && canon(cur) === S.baseS) return;
      const burst = this.shBurst(ch);
      for (let tries = 0; tries < 4; tries++) {
        try {
          const r = await api('save', { id: S.id }, { base: S.rev, state: cur, by, burst: burst.id, changes: burst.list, imgs: map, sum: S.rs ? this.rvSum(cur) : undefined, rid: S.rs && S.rs.rid });
          S.rev = r.rev; S.base = cur; S.baseS = canon(cur); S.regressed = false;
          if (S.rs) { S.thumbDue = true; S.savedAt = Date.now(); }
          Object.keys(map).forEach(k => { delete S.pv[k]; if (map[k]) S.imgs[k] = map[k].h; else delete S.imgs[k]; });
          S.err = '';
          this.shPersist();
          this.shPoll(true);
          return;
        } catch (e) {
          if (!e.stale) throw e;
          // Someone saved in between: take their state, put my changes on top, try again.
          await this.shPull();
          // the file went BACK to an older revision (shRegress): the next pass puts this version up
          if (S.regressed) { S.regressed = false; ids.forEach(sl => S.dirty.add(sl)); S.lastT = 0; return; }
          cur = this.shPub();
        }
      }
      throw new Error('Could not save — others kept saving at the same moment. It will try again.');
    } catch (e) {
      // A PICTURE THAT DID NOT GO UP STAYS TO BE SAVED (2026-12-10, reported). The slots were taken
      // off S.dirty before uploading, so an upload that failed was never tried again: the next
      // save wrote the state without that picture, and reopening the project lost it (or brought
      // the old one back). Every slot of this attempt goes back on the list; the retry skips the
      // ones Drive already holds (same file name, overwritten).
      if (this._sh === S) ids.forEach(sl => S.dirty.add(sl));
      S.err = e.message || String(e);
      if (S.ui) S.ui.status('error', S.err);
      S.lastT = Date.now() + 8000;      // back off before the next try
    } finally { S.busy = false; }
  };
  // Edits made within BURST of each other are one entry in the log, so typing a headline is
  // one line ("Headline: was → now"), not twenty.
  SP.shBurst = function (ch) {
    const S = this._sh, now = Date.now();
    if (!S.burst || now - S.burst.t > BURST) S.burst = { id: Math.random().toString(36).slice(2, 12), t: now, map: {}, order: [] };
    const B = S.burst; B.t = now;
    ch.forEach(c => {
      const k = [c.kind === 'design' || c.kind === 'note' ? 'd' : c.kind === 'photo' ? 'p' : 'w', c.page || '', c.label || '', c.kind === 'design' ? '' : (c.text || '')].join('|');
      const o = B.map[k];
      if (!o) { B.map[k] = Object.assign({}, c); B.order.push(k); }
      else if ('now' in c) { o.now = c.now; o.kind = o.was ? (c.now ? 'changed' : 'removed') : 'added'; }
      else Object.assign(o, c);
    });
    const list = B.order.map(k => B.map[k]).filter(c => !(('was' in c) && c.was === c.now));
    return { id: B.id, list };
  };
  SP.shPersist = function () {
    const S = this._sh; if (!S) return;
    this.shMark();
    ssSet(this.shKey(), { id: S.id, rev: S.rev, n: S.n, pid: this.state.pid, imgs: S.imgs, pv: S.pv, name: S.name, role: S.role, rs: S.rs });
    if (!ssSet(this.shKey('-base'), S.base)) ssSet(this.shKey('-base'), null);
    ssSet(this.shKey('-log'), { from: S.from, log: S.log.slice(-200) });
    // a tab still following an OLDER link (one not in an ad set) must not take the project's
    // entry from the link that is: every other window would then reconnect to the old one
    const had = pidGet(this.state.pid);
    if (!S.rs && had && had.inRs && had.id !== S.id) return;
    pidRemember(this.state.pid, { id: S.id, app: this.shApp(), rev: S.rev, base: S.base, imgs: S.imgs, inRs: !!S.rs });
    if (S.rs && S.rs.tok && S.rs.tok.dd) rsPidSet(this.state.pid, { dd: S.rs.tok.dd, sid: S.id, name: S.rs.name || '' });
  };
  // WHICH AD SET HOLDS THIS PROJECT, by its pid: learnt whenever a tab follows it there, or by
  // looking through the ad sets this computer knows (rsFind). One small record per project.
  const RSPID_KEY = 'provident-rs-pid:';
  function rsPidGet(pid) { try { return pid ? JSON.parse(localStorage.getItem(RSPID_KEY + pid) || 'null') : null; } catch (e) { return null; } }
  function rsPidSet(pid, v) { if (pid && v && v.sid) lsSet(RSPID_KEY + pid, JSON.stringify(Object.assign({ at: Date.now() }, v))); }
  // A PROJECT KNOWS ITS LINK, NOT ONLY THE TAB. The binding above is per tab (sessionStorage),
  // so the same project opened in another window, from Recent, or from its saved file used to
  // read as a new, unshared project — and putting it in its ad set again then hit "already
  // there". `provident-share-pid:<pid>` (localStorage, every tab and workspace on this
  // computer) keeps the link id and the last state synced with it, so any window that opens
  // the project reconnects by itself, merging what was done while it was apart.
  const PID_KEY = 'provident-share-pid:', PID_IDX = 'provident-share-pids', PID_MAX = 12;
  function pidGet(pid) { try { return pid ? JSON.parse(localStorage.getItem(PID_KEY + pid) || 'null') : null; } catch (e) { return null; } }
  function pidRemember(pid, v) {
    if (!pid || !v || !v.id) return;
    let idx = []; try { idx = JSON.parse(localStorage.getItem(PID_IDX) || '[]') || []; } catch (e) {}
    idx = idx.filter(p => p !== pid); idx.unshift(pid);
    idx.slice(PID_MAX).forEach(p => { try { localStorage.removeItem(PID_KEY + p); } catch (e) {} });
    idx = idx.slice(0, PID_MAX);
    const rec = Object.assign({ at: Date.now() }, v);
    try { localStorage.setItem(PID_KEY + pid, JSON.stringify(rec)); }
    catch (e) { try { delete rec.base; localStorage.setItem(PID_KEY + pid, JSON.stringify(rec)); } catch (e2) {} }   // too big: keep the id
    try { localStorage.setItem(PID_IDX, JSON.stringify(idx)); } catch (e) {}
  }
  function pidForget(pid) { if (pid) try { localStorage.removeItem(PID_KEY + pid); } catch (e) {} }
  // Reconnect THIS tab's project to its link `id` (its own link — a 12-char store id or a
  // Drive 'D' id), with no dialog. The link must hold this same project (same pid). Words: a
  // three-way merge over the last state this computer synced with it, so edits made here while
  // apart and edits made by others both survive (with no known base, this computer's edits win
  // where the two differ). Pictures: a photo that changed only here goes up, one that changed
  // only there comes down.
  SP.shRejoin = async function (id, quiet, theirsWin) {
    if (this._sh || this._shRejoin || !id) return false;
    this._shRejoin = true;
    try {
      if (isDs(id)) {
        const D = window.providentDrive;
        if (!(D && (await D.ensure())) && !(await dsGate('Reconnect to the ad set review'))) return false;
      }
      const d = await api('get', { id });
      if (!d || !d.state || (d.state.pid || '') !== (this.state.pid || '')) return false;
      if (this._sh) return false;
      const was = pidGet(this.state.pid) || {}, known = was.id === id;
      const theirs = this.shNorm(d.state), mine = this.shPub();
      // theirsWin: the link's copy is the project (an ad set found for a tab that followed an
      // older link) — merging over `mine` as the base takes theirs wherever the two differ
      // an edit made here is one made on top of a version the copy names (shMark); otherwise the
      // copy is an older one, and the link's version stands (Undo brings the older copy back)
      const wantH = {}; Object.keys(d.imgs || {}).forEach(k => { wantH[k] = d.imgs[k].h; });
      const at = this.state.shB || '', of = (v, im) => !!v && !!at && markOf(canon(v), im) === at;
      const from = theirsWin ? mine : known && of(was.base, was.imgs) ? was.base : of(theirs, wantH) || (!at && jsonEq(mine, theirs)) ? theirs : null;
      const older = !from, merged = merge3(from || mine, mine, theirs), before = JSON.parse(JSON.stringify(this.state));
      const C = IS(), want = d.imgs || {}, baseImgs = known ? (was.imgs || {}) : {}, imgs = {}, up = [];
      for (const sl of Object.keys(want)) {
        const loc = C && C.getRec ? C.getRec(sl) : null, lh = loc && loc.u ? fnv(JSON.stringify(loc)) : '';
        if (lh === want[sl].h) { imgs[sl] = lh; continue; }
        if (!older && lh && baseImgs[sl] === want[sl].h) { imgs[sl] = want[sl].h; up.push(sl); continue; }   // changed here only
        const rec = await fetchRec(id, want[sl]);
        if (rec && C && C.putRec) { C.putRec(sl, rec); imgs[sl] = want[sl].h; }
      }
      // a photo here the link has never had goes up too
      if (!theirsWin && !older) (this.shSlots ? this.shSlots() : []).forEach(sl => { if (!want[sl] && C && C.getRec) { const r = C.getRec(sl); if (r && r.u) up.push(sl); } });
      // …and a picture only the older copy has goes with it (its Recent card keeps it)
      else if (older) (this.shSlots ? this.shSlots() : []).forEach(sl => { if (!want[sl] && C && C.getRec && C.putRec) { const r = C.getRec(sl); if (r && r.u) C.putRec(sl, null); } });
      const swapped = older && !jsonEq(merged, mine);
      if (!jsonEq(merged, mine)) this.shApply(merged);
      if (swapped) this._undoStack = [before];
      const meta = d.meta || {};
      ssSet(this.shKey(), { id, rev: d.rev || 0, n: d.n || 0, pid: this.state.pid, imgs, pv: {}, name: meta.name || this.shName(), role: d.role || 'edit', rs: d.rs || null });
      ssSet(this.shKey('-base'), theirs);
      ssSet(this.shKey('-log'), null);
      this.shareStart(false);
      const S = this._sh;
      if (S) { up.forEach(sl => S.dirty.add(sl)); if (up.length) S.lastT = Date.now(); if (S.rs) { S.thumbDue = true; S.savedAt = 0; } }
      if (swapped) setTimeout(() => this.shFlash('Opened the newer version saved ' + (d.rs ? 'in the ad set' : 'on the link') + '. The copy on this computer was older; Undo brings it back.'), 600);
      else if (!quiet) setTimeout(() => this.shFlash(d.rs ? 'Reconnected to the ad set ' + (d.rs.name || '') + ' — your changes reach the review link again.' : 'Reconnected to its shared link.'), 400);
      return true;
    } catch (e) { return false; }
    finally { this._shRejoin = false; }
  };
  SP.shPoll = async function (force) {
    const S = this._sh; if (!S || S.polling) return;
    if (!force && S.busy) return;
    // a tab in the background still looks, every 45s, so a step someone takes can notify here
    if (!force && document.hidden) { if (!S.rs || Date.now() - (S.hidPoll || 0) < 45000) return; S.hidPoll = Date.now(); }
    S.polling = true;
    try {
      const r = await api('rev', { id: S.id });
      this.rsSet(r.rs, r.role);
      // a revision is never older than one this tab already has: a smaller one is a read of
      // the file from before the last save, and pulling it would undo that save here
      if (r.rev > S.rev) await this.shPull();
      else if (r.rev === S.rev && r.n !== S.n) await this.shPull(true);
      // on Drive a read is never older than this page's own last write (dsRead's _w guard), so a
      // smaller revision there is an older copy written over this tab's save: shPull repairs it
      else if (r.rev < S.rev && isDs(S.id) && !S.busy) await this.shPull();
      this.rsQrApply();
    } catch (e) {
      if (/expired|never made/.test(e.message || '')) { S.err = e.message; if (S.ui) S.ui.status('error', e.message); }
    } finally { if (this._sh) this._sh.polling = false; }
  };
  // A PROJECT ON DRIVE WENT BACK TO AN OLDER REVISION (2026-12-18, reported). Another page wrote an
  // older copy of the file over this tab's save (see dsStill). Revisions only ever go up, so a
  // lower one on Drive means this tab holds the newer version. It used to refuse the lower one
  // (shPull), so every save after that was stale, forever: nothing more reached the project file,
  // while each try uploaded its pictures again over the same Drive files, which then no longer
  // matched the file's own record. Now the tab takes Drive's revision as its base and saves its
  // own state and pictures on top, with what the older copy had undone in the log.
  SP.shRegress = function (d) {
    const S = this._sh; if (!S || !d) return;
    const want = d.imgs || {};
    Object.keys(S.imgs).forEach(sl => { if (!want[sl] || want[sl].h !== S.imgs[sl]) { delete S.imgs[sl]; delete S.pv[sl]; S.dirty.add(sl); } });
    Object.keys(want).forEach(sl => { if (S.imgs[sl] == null) { S.imgs[sl] = want[sl].h; S.dirty.add(sl); } });
    const theirs = this.shNorm(d.state);
    S.base = theirs; S.baseS = canon(theirs); S.rev = d.rev || 0;
    S.regressed = true; S.lastT = 0;
    if (S.ui) S.ui.status('saving', 'An older copy replaced this design on Drive. Putting your version back…');
    this.shPersist();
  };
  SP.shPull = async function (logOnly) {
    const S = this._sh; if (!S) return;
    const d = await api('sync', { id: S.id, from: Math.max(0, S.n - 1) });
    if ((d.rev || 0) < (S.rev || 0)) { if (isDs(S.id) && !logOnly) this.shRegress(d); return; }   // an older copy than this tab has (see shPoll)
    // the log: the tail from `from`, the last entry possibly rewritten by its burst
    const keep = S.log.slice(0, Math.max(0, d.from - S.from));
    S.log = keep.concat(d.log || []); S.n = d.n;
    if (S.log.length > 300) { S.from += S.log.length - 300; S.log = S.log.slice(-300); }
    this.rsSet(d.rs, d.role);
    if (!logOnly && d.rev !== S.rev) {
      const theirs = this.shNorm(d.state), mine = this.shPub(), merged = merge3(S.base, mine, theirs);
      S.applying = true;
      try {
        if (!jsonEq(merged, mine)) this.shApply(merged);
        // pictures that moved on the store
        const C = IS();
        const want = d.imgs || {};
        for (const sl of Object.keys(want)) {
          if (S.imgs[sl] === want[sl].h) continue;
          const rec = await fetchRec(S.id, want[sl]);
          if (rec && C && C.putRec) {
            S.applying = true; C.putRec(sl, rec); S.imgs[sl] = want[sl].h;
            if (PV_RECS.has(rec)) S.pv[sl] = fnv(JSON.stringify(rec)); else delete S.pv[sl];
          }
        }
        Object.keys(S.imgs).forEach(sl => { if (!want[sl]) { if (C && C.putRec) C.putRec(sl, null); delete S.imgs[sl]; delete S.pv[sl]; } });
      } finally { S.applying = false; }
      S.base = theirs; S.baseS = canon(theirs); S.rev = d.rev;
      S.lastS = canon(this.shPub());
      if (S.rs) { S.thumbDue = true; S.savedAt = Date.now(); }
    }
    this.shPersist();
    this.shRender();
  };
  // WHICH SYNCED VERSION A COPY IS OF (2026-12-16, reported: "this was supposed to be branded, but
  // when downloaded as a package it turned to unbranded"). A project lives on this computer more
  // than once: each workspace's own copy, its Recent card, a saved file. Reconnecting merged
  // whichever copy was opened over the last state the COMPUTER had synced (or over Drive's own,
  // when it had none), so a morning's copy read as edits just made and went up over the finished
  // design. `state.shB` (a per-copy key, never sent) names the version the copy was last in step
  // with, its words, design and pictures (markOf); shRejoin and shareInit only treat a copy's
  // differences as edits made here when they were made on top of a version the link still knows.
  function markOf(baseS, imgs) { return fnv(baseS + canon(imgs || {})); }
  SP.shMark = function () {
    const S = this._sh, st = this.state; if (!S || !st || StudioBase.loadingSession) return;
    if (st === this._shWas) return;          // shApply's version is not on screen yet: the next tick marks it
    const h = markOf(S.baseS, S.imgs);
    if (st.shB === h) return;
    st.shB = h;
    const sp = this.shSpec();
    try { if (this.persist) this.persist(); else if (sp) localStorage.setItem(sp.key, JSON.stringify(st)); } catch (e) {}
  };
  // Is this tab's copy a copy of the version its own link record holds? One with no mark (from
  // before marks) counts only when the two are the same.
  SP.shSameBase = function (b) {
    const base = ssGet(this.shKey('-base'));
    if (!base) return true;                  // nothing stored to compare with
    const c = canon(base);
    return this.state.shB ? this.state.shB === markOf(c, b.imgs) : canon(this.shPub()) === c;
  };
  SP.shApply = function (st) {
    const n = Object.assign({}, st, this.shLocal());
    this._shWas = this.state;
    this.host.setState({ [this.key]: n });
    this._undoStack = []; this._redoStack = [];
    const sp = this.shSpec();
    if (sp && !StudioBase.loadingSession) { try { localStorage.setItem(sp.key, JSON.stringify(n)); } catch (e) {} }
  };

  // ---------- putting expired photos back ----------
  // A photo on the link has three states: here in full, expired with its preview showing
  // (S.pv[slot] = the preview's hash), or expired with no copy here. shHeal runs once a tab
  // starts following a link: any photo whose exact full record this computer still holds — in
  // its photo store, or in the project's Recent card — goes back up, and a photo uploaded before
  // previews existed gets one. Nothing here ever replaces a photo with a different one.
  SP.shHeal = async function (extra) {
    const S = this._sh; if (!S || S.healing || S.role === 'pm' || isDs(S.id)) return 0;  // nothing on Drive expires
    S.healing = true;
    let back = 0;
    const restored = new Set(), moved = {};
    try {
      const d = await api('sync', { id: S.id, from: S.n });
      const want = d.imgs || {}, C = IS();
      let recent = null;
      const findRec = async (sl, h) => {
        const cands = [];
        if (extra && extra[sl]) cands.push(extra[sl]);
        const own = C && C.getRec ? C.getRec(sl) : null; if (own) cands.push(own);
        if (recent === null) {
          recent = {};
          try { const r = (this.readRecents() || []).find(x => x && x.pid && x.pid === this.state.pid); if (r && this.recentImages) recent = (await this.recentImages(r)) || {}; } catch (e) {}
        }
        if (recent[sl]) cands.push(recent[sl]);
        if (extra) Object.keys(extra).forEach(k => { if (k !== sl) cands.push(extra[k]); });
        return cands.find(r => r && r.u && fnv(JSON.stringify(r)) === h) || null;
      };
      // An expired photo whose copy here is not the photo is the preview (unless it is a
      // replacement still waiting to be saved) — worked out from the store, not remembered, so
      // a tab that lost its binding still never sends a preview up as the photo.
      for (const sl of Object.keys(want)) {
        const e = want[sl], own = C && C.getRec ? C.getRec(sl) : null;
        if (e && e.gone && own && own.u && !S.dirty.has(sl) && !S.pv[sl] && JSON.stringify(own).length <= PV_MAX) {
          const f = fnv(JSON.stringify(own));
          if (f !== e.h && S.imgs[sl] === e.h) S.pv[sl] = f;
        }
      }
      for (const sl of Object.keys(want)) {
        const e = want[sl];
        // someone else put this photo back: swap the preview here for the real one
        if (e && e.h && !e.gone && S.pv[sl] && S.imgs[sl] === e.h) {
          const full = await fetchRec(S.id, e);
          if (full && !PV_RECS.has(full) && C && C.putRec) { S.applying = true; try { C.putRec(sl, full); } finally { S.applying = false; } delete S.pv[sl]; }
          continue;
        }
        // a photo stored before the shared, sharing-size store (no c) moves there too, which is
        // what frees the old full-size copy
        if (!e || !e.h || (!e.gone && !e.nopv && e.c)) continue;
        const rec = await findRec(sl, e.h);
        if (!rec) continue;
        if (e.gone || !e.c) {
          if (e.gone && S.ui) S.ui.status('saving', 'Restoring a full-size photo…');
          moved[sl] = await putRec(S.id, sl, rec);
          if (e.gone) {
            back++; restored.add(sl);
            if (S.pv[sl] && C && C.putRec) { S.applying = true; try { C.putRec(sl, rec); } finally { S.applying = false; } }
            delete S.pv[sl];
          }
        } else await putPv(S.id, e.h, rec);
      }
      // the photo map now names where each moved photo lives (same photo, same h)
      if (Object.keys(moved).length) {
        try { const r = await api('save', { id: S.id }, { base: S.rev, by: StudioBase.shareName() || 'Someone', imgs: moved }); if (r && r.rev) S.rev = r.rev; }
        catch (er) { if (!er.stale) throw er; }  // someone saved meanwhile: the next pass tries again
      }
      // photos still missing on the link, for the panel's notice
      S.gone = Object.keys(want).filter(sl => want[sl] && want[sl].gone && !restored.has(sl)).length;
      if (back) this.shFlash(back === 1 ? 'Restored 1 full-size photo' : 'Restored ' + back + ' full-size photos');
      this.shPersist();
    } catch (e) {
      if (S.ui) S.ui.status('error', e.message || 'Could not restore the photos.');
    } finally { if (this._sh) this._sh.healing = false; this.shRender(); }
    return back;
  };
  // Restore from a saved session file (.adstudio.json / .smpstudio.json — it carries every
  // photo). An exact match goes back as itself; a photo the file holds for an expired slot but
  // in another version (reframed since, say) is put into the project here and saves as a
  // replacement, which the changelog shows.
  SP.shRestoreFile = function () {
    const S = this._sh; if (!S) return;
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      let doc;
      try { doc = JSON.parse(await f.text()); } catch (e) { this.shFlash('That file is not a saved project.'); return; }
      const imgs = (doc && doc.images) || {};
      if (!Object.keys(imgs).length) { this.shFlash('That file holds no photos.'); return; }
      const before = Object.keys(S.pv).length;
      const back = await this.shHeal(imgs);
      // what is still a preview: take the file's own photo for that slot, as a replacement
      const C = IS(); let swapped = 0;
      Object.keys(S.pv).forEach(sl => {
        const r = imgs[sl];
        if (r && r.u && C && C.putRec) { C.putRec(sl, r); delete S.pv[sl]; swapped++; }
      });
      this.shPersist(); this.shRender();
      if (!back && !swapped) this.shFlash(before ? 'None of the expired photos are in that file.' : 'Nothing to restore — every photo is here.');
      else if (swapped) this.shFlash('Restored ' + (back + swapped) + ' photo' + (back + swapped > 1 ? 's' : '') + ' from ' + f.name);
    };
    inp.click();
  };
  // Saving or exporting while a photo is only its preview would ship (or write over a good
  // session file with) a 640px picture, so both ask first.
  SP.shGuard = function (on) {
    const self = this;
    ['doExport', 'saveSessionFile'].forEach(fn => {
      const mark = '_shGuard_' + fn;
      if (!on) { if (self[mark]) { delete self[fn]; delete self[mark]; } return; }
      if (self[mark] || typeof self[fn] !== 'function') return;
      const orig = self[fn];
      self[mark] = true;
      self[fn] = function () {
        const S = self._sh, n = S ? Object.keys(S.pv || {}).length : 0;
        if (n && !window.confirm(n + ' full-size photo' + (n > 1 ? 's have' : ' has') + ' expired on this shared link, so ' + (n > 1 ? 'they show' : 'it shows') + ' as a low-resolution preview. '
          + (fn === 'doExport' ? 'Exporting now puts the preview in the files.' : 'Saving now writes the preview into the project file.')
          + '\n\nRestore the photos first from the Changes panel (Restore from a saved file). Press OK to ' + (fn === 'doExport' ? 'export' : 'save') + ' anyway.')) return;
        return orig.apply(self, arguments);
      };
    });
  };

  // ---------- the panel ----------
  SP.shPanel = function (open) {
    const S = this._sh; if (!S || !S.ui) return;
    if (open !== false && this.shApp() === 'provident-ad-studio' && S.rs && S.role === 'dd') {
      // the Ad set tab is where a campaign project's activity and links live
      this.adtPill();
      if (this.state.screen !== 'copy') this.upd(x => { x.screen = 'copy'; x.sel = null; return x; });
      return;
    }
    open = open == null ? !S.ui.root.classList.contains('open') : !!open;
    S.ui.root.classList.toggle('open', open);
    document.documentElement.classList.toggle('shl-open', open && !S.ui.root.hidden);
    lsSet('provident-share-open', open ? '1' : '0');
    if (open) { S.seen = Date.now(); lsSet('provident-share-seen:' + S.id, String(S.seen)); }
    this.shRender();
    this.forceUpdate();
  };
  SP.shFlash = function (t) { const S = this._sh; if (S && S.ui) S.ui.flash(t); };
  SP.shRender = function () {
    const S = this._sh; if (!S || !S.ui) return;
    const me = StudioBase.shareName(), open = S.ui.root.classList.contains('open');
    const people = new Set(S.log.map(e => e.by).filter(Boolean));
    const unseen = S.log.filter(e => e.at > S.seen && e.by !== me).length;
    S.ui.set({
      link: S.rs && S.rs.tok && S.rs.tok.dd && !isPost(S.rs) ? rsLink(S.rs.tok.dd) : this.shLink(S.id), linkKind: S.rs && S.rs.tok && S.rs.tok.dd && !isPost(S.rs) ? 'dd' : 'edit', me, people: people.size, unseen: open ? 0 : unseen,
      log: S.log.slice().reverse(), pv: Object.keys(S.pv || {}).length, gone: S.gone || 0
    });
    this.rvRender();
  };
  // render keys for the Share panel's button, merged by both shells
  SP.shareVals = function () {
    const b = this.shBind(), S = this._sh, cas = this.shApp() === 'provident-ad-studio', role = S ? S.role : (b && b.role) || '';
    // the designer's Review links archive mounts into its empty host once React has drawn it
    if (cas) setTimeout(() => { Arch.mount(this); Plan.mount(this); this.adtMount(); this.adtPill(); }, 0);
    else if (this.postMount) this.postMount();
    const rs = S && S.rs;
    return {
      rvShareOn: cas ? '1' : undefined,
      rvGo: () => this.reviewCreate(),
      rvLabel: rs ? 'Ad set review' : 'Ad set review',
      rvTip: rs ? 'This project is in the ad set ' + (rs.name || '') + '. Opens the review panel with its status and links.'
        : 'Puts this project in an ad set review: start a new ad set, or add it to one as another audience or the Arabic version. One link for the content team and one for performance marketing cover every project — Design · ENG copy check · Translation · Done.',
      rvOn: rs ? '1' : undefined,
      shLinkGo: () => this.shareCreate(),
      shLinkLabel: b ? 'Copy edit link' : 'Share an edit link',
      shLinkTip: b ? 'This project is shared. Copies the link and opens the Changes panel.'
        : 'Makes a link anyone can open to view and edit this project, with a panel of who changed what.',
      shLinkOn: b ? '1' : undefined,
      ...(cas ? this.rsCopyVals() : this.postVals ? this.postVals() : {}),
    };
  };
  // THE REVIEW FLOW IN THE DESIGNER'S STUDIO (2026-10-26): the Copy view's head and foot bar and
  // the canvas bar's chip read this project's place in its ad set — its audience's four steps
  // and the designer's own buttons — where they used to read Draft › With design › Final.
  SP.rsCopyVals = function () {
    const S = this._sh, rs = S && S.rs, it = rs ? this.rsItem() : null, busy = this._rvBusy;
    if (!it && !this._rsFindDone && this.state.pid) this._rsFinding = this._rsFinding || 'soon';
    if (!it) {
      return {
        rsInOn: undefined, rsOutOn: '1', rsBriefOn: true,
        rsCwSteps: [], rsCwWhere: 'Not in an ad set yet',
        rsCwNote: 'Write the words below, or start from a brief and let Claude draft them. When the design is ready, put it in an ad set review: the content team checks the copy from their own link.',
        rsCwStatus: 'Not in an ad set review yet',
        cvAdLabel: 'Ad sets', cvAdState: 'none', cvAdGo: () => this.host && this.host.asOpen(),
        cvAdTip: 'Not in an ad set review yet. Opens the Ad sets viewer, to look through an exported campaign folder.',
        // THE MAIN SCREEN'S ONE ACTION: what this project needs next (here: a campaign)
        rsFlowOn: !this._rsFinding, rsFlowLabel: 'Add to an ad set', rsFlowTip: 'This project is not in a campaign yet. Puts it in one as a market, audience and language.',
        rsFlow: () => this.reviewCreate(),
        // THE TOP BAR'S FLOW: where this project stands, and its one action
        rsBarOn: '1', rsBarState: this._rsFinding ? 'find' : 'none', rsBarSegs: [],
        rsBarStep: this._rsFinding ? 'Finding its ad set…' : 'Not in an ad set', rsBarWhere: '',
        rsBarTip: 'Opens the Ad set tab', rsBarGo: () => this.upd(x => { x.screen = 'copy'; x.sel = null; return x; }),
      };
    }
    const auds = rsAuds(rs), mine = auds.find(a => a.items.indexOf(it) >= 0), arb = it.lang === 'ARB';
    const steps = (mine ? mine.steps : []).map((x, i) => ({ label: x.label, n: i + 1, sub: x.sub, state: x.s === 'pend' ? 'todo' : x.s }));
    const now = mine && mine.now, lang = arb ? 'Arabic' : 'English';
    const where = itemLabel({ market: it.market, aud: it.aud }) + ' · ' + lang;
    // the designer's two buttons on this project: the forward one and the one that takes it back
    let fwd = null, back = null;
    if (!it.design) fwd = { act: 'design-done', label: arb ? 'Send for translation check' : 'Send to copy check',
      tip: arb ? 'Hands the Arabic version to the content team to check the translation.' : 'Hands the design to the content team to check the English copy.' };
    else if (!it.copy) back = { act: 'design-open', label: arb ? 'Arabic back to design' : 'Back to design', tip: 'Takes the project back from the content team while you change it.' };
    else back = { act: 'copy-open', label: arb ? 'Reopen translation check' : 'Reopen copy check', tip: 'Sends the words back to the content team to check again.' };
    const tkS = taskOf(it);
    const st = tkS && tkS !== 'done' ? TASK_L[tkS] + ' · ' + withWho(it, 'designers') : !it.design ? (arb ? 'Arabic being laid out' : 'Design in progress')
      : !it.copy ? (arb ? 'Translation ' : 'English copy ') + withWho(it, 'content team').replace(/^With/, 'with')
        : mine && mine.done ? 'Done — ready to run' : (now ? now.label + ' · ' + now.sub : 'Approved');
    const note = !it.design ? (arb ? 'Lay out the Arabic words, then mark it laid out — the content team checks the translation from their link.'
      : 'Design the ad, then mark the design done — the content team checks the English copy from their link.')
      : !it.copy ? 'With the content team. Their changes to the words arrive here as they make them.'
        : 'Approved by the content team. Any change from here shows in the ad set’s activity.';
    const go = a => () => this.rvStep(a + ':' + it.sid);
    const lab = a => busy === a.act + ':' + it.sid ? 'Saving…' : a.label;
    return {
      rsInOn: '1', rsOutOn: undefined, rsBriefOn: !it.design,
      rsCwSteps: steps, rsCwWhere: (rs.name ? rs.name + ' · ' : '') + where, rsCwNote: note, rsCwStatus: st,
      rsFwdOn: !!fwd, rsFwd: fwd ? go(fwd.act) : () => {}, rsFwdLabel: fwd ? lab(fwd) : '', rsFwdTip: fwd ? fwd.tip : '',
      rsBackOn: !!back, rsBack: back ? go(back.act) : () => {}, rsBackLabel: back ? lab(back) : '', rsBackTip: back ? back.tip : '',
      rsBusy: busy ? '1' : undefined,
      rsView: () => this.rsOverview(),
      cvAdLabel: (it.aud || 'Ad set') + (arb ? ' · ARB' : '') + ' · ' + (mine && mine.done ? 'Done' : now ? now.label : 'Design'),
      cvAdState: mine && mine.done ? 'final' : it.design ? 'design' : 'draft', cvAdGo: () => this.rsOverview(),
      // THE MAIN SCREEN'S ONE ACTION: Design done, then Create next audience — the Ad set tab's own
      ...(() => { const nx = this.adtNext(), b = this._rvBusy || this._rsNextBusy;
        return { rsFlowOn: !!nx, rsFlowLabel: nx ? (b && (b === nx.act || b === nx.next) ? 'Saving…' : nx.label) : '', rsFlowTip: nx ? nx.tip : '',
          rsFlow: nx ? () => (nx.send ? this.sendTo(nx.send) : nx.open ? window.open(rsLink(nx.open), '_blank', 'noopener') : nx.act ? this.rvStep(nx.act) : this.rsNext(nx.next)) : () => {} }; })(),
      cvAdTip: 'In the ad set ' + (rs.name || '') + ' as ' + where + '. Opens the ad set overview: every audience and language, rendered from the latest work.',
      // THE TOP BAR'S FLOW: this audience's four steps as segments, the step it is on, and (beside
      // it, rsFlow) the designer's one action — always in view, on both workspaces
      rsBarOn: '1',
      rsBarState: mine && mine.done ? 'done' : tkS || !it.design ? 'design' : !it.copy ? 'ct' : 'next',
      rsBarSegs: stepsOf(mine).map(x => ({ s: x.s === 'pend' ? 'todo' : x.s, t: x.label + (x.sub ? ' · ' + x.sub : '') })),
      rsBarStep: mine && mine.done ? 'Done' : tkS ? TASK_L[tkS] : !it.design ? (arb ? 'Arabic layout' : 'Design') : !it.copy ? (arb ? 'Translation check' : 'Copy check') : now ? now.label : 'Approved',
      rsBarWhere: [it.market, it.aud].filter(Boolean).join(' · ') + ' · ' + (arb ? 'AR' : 'EN') + (((it.design && !it.copy) || (tkS && tkS !== 'done')) && it.to ? ' · ' + withWho(it, '') : ''),
      rsBarTip: (rs.name || 'Ad set') + ' · ' + where + ' — ' + st + '. Opens the Ad set tab.',
      rsBarGo: () => this.upd(x => { x.screen = 'copy'; x.sel = null; return x; }),
    };
  };

  // ---------- AD SET REVIEWS (CAS, 2026-10-26) ----------
  // A review is an AD SET: every project of one campaign — each market x audience x language,
  // ENG and ARB — under one record and three links (api/share.py, `rs:<rid>`):
  //   dd  the designer — the ad set's overview, each project one click from the full studio
  //   ct  the content team — Ad sets › Edit text over every project: the words beside every image
  //   pm  performance marketing — Ad sets › Images over every project, downloads per audience
  // Each AUDIENCE (market + audience) goes Design › ENG copy check › Translation › Done: the
  // designer marks the ENG design done, the content team approves the ENG copy, the designer adds
  // the ARB project and marks it laid out, the content team approves the translation. An audience
  // marked "no Arabic" skips Translation. The ad set is Package ready when every audience is Done.
  // The designer starts an ad set from a shared project (Share › Ad set review) and adds the
  // others the same way. A project's own link stays the designer's edit link for that project.
  const ROLE_NAME = { dd: 'Designer', ct: 'Content team', pm: 'Performance marketing', edit: 'Editor' };
  const RV_SIZES = ['sq', 'pt', 'st', 'ls'];   // what Meta takes — the banners are Eventbrite's
  const SIZE_LAB = { sq: 'Feed 1:1', pt: 'Portrait 3:4', st: 'Story 9:16', ls: 'Horizontal 1.91:1', bn: 'Eventbrite 1880', bs: 'Eventbrite 758' };
  const MARKETS = ['Local', 'International', 'International EUR'];
  const AUDS = { residential: ['Family', 'Investor'], commercial: ['Investor', 'Hybrid'] };
  const PRODUCT_NAME = { residential: 'Residential', commercial: 'Commercial' };
  // BROAD REACH (2026-11-16, by request): a campaign's first waves tell the key facts to everyone,
  // so a phase can run BROAD (rs.broad lists those phases): one audience called Broad per market,
  // in English and Arabic, and none of the plan's audience-based designs. Broad is an audience like
  // any other everywhere else (its own projects, folder, steps, Design 2, unbranded twin).
  const BROAD = 'Broad';
  const isBroad = a => audRoot(String(a || '')) === BROAD;
  const broadIn = (rs, ph) => ((rs && rs.broad) || []).indexOf(phN(ph) ? ph : phBase(rs)) >= 0;
  // ---- PHASES (2026-10-30): an ad set runs in phases, each its own package of audiences ----
  // An ad set starts with ONE phase (rs.phases, default Launch) and the designer can add more at
  // any time (Ad set settings, or the + tab on its Status page). Each phase holds its own project
  // per planned market × audience × language — the plan itself is shared by every phase. A
  // project carries its phase (it.phase); one with none belongs to the ad set's first phase
  // (rs.phase0), so every ad set made before phases reads as one Launch package. The first phase's
  // projects live where they always did (Main/Market/Audience/Language); every phase added after
  // it gets its own folder (Main/<Phase>/Market/…), so nothing already on Drive moves.
  const PHASES = [['teaser', 'Teaser'], ['launch', 'Launch'], ['fat1', 'Ad Fatigue 01'], ['fat2', 'Ad Fatigue 02'], ['sold', 'Sold out']];
  const PH_NAME = {}; PHASES.forEach(([k, n]) => { PH_NAME[k] = n; });
  // A PHASE THE DESIGNER NAMES (2026-11-06, by request): every phase is typed — the five above are
  // only the keys older ad sets carry (a typed "Sold out" still lands on 'sold'). A new name's key
  // is 'x:' + the name, so the name travels with it (folders, tabs, labels) with no table to keep.
  // Phases keep the ad set's own order (rs.phases), the order they were added; a rename (rsset
  // rename) rekeys the phase everywhere it is held and renames its Drive folder.
  const PH_X = 'x:';
  const phClean = v => String(v || '').replace(/[|/\\:]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  const phN = k => PH_NAME[k] || (typeof k === 'string' && k.indexOf(PH_X) === 0 && k.length > PH_X.length && phClean(k.slice(PH_X.length)) === k.slice(PH_X.length) ? k.slice(PH_X.length) : undefined);
  const phKey = v => { const n = phClean(v), p = n && PHASES.find(x => x[1].toLowerCase() === n.toLowerCase()); return !n ? '' : p ? p[0] : PH_X + n; };
  // the phase in a list already called this name, whatever its case ("go live" is Go live)
  const phFind = (keys, v) => { const n = phClean(v).toLowerCase(); return n ? (keys || []).find(k => (phN(k) || '').toLowerCase() === n) : undefined; };
  const phSort = keys => (keys || []).filter((k, i, all) => phN(k) && all.indexOf(k) === i);
  const phBase = rs => (rs && phN(rs.phase0)) ? rs.phase0 : 'launch';
  function phList(rs) {
    const own = ((rs && rs.phases) || []).filter(k => phN(k)), b = phBase(rs);
    const have = new Set(own.indexOf(b) >= 0 ? own : [b].concat(own));
    ((rs && rs.items) || []).forEach(it => { if (phN(it.phase)) have.add(it.phase); });
    return phSort([...have]);
  }
  const phOf = (rs, it) => (it && phN(it.phase)) ? it.phase : phBase(rs);
  const phMulti = rs => phList(rs).length > 1;
  // "Launch · " before a label, only when the ad set has more than one phase
  const phPre = (rs, it) => phMulti(rs) ? phN(phOf(rs, it)) + ' · ' : '';

  // ---- THE CAMPAIGN PLAN: the ad set, set up on the home page before any design ----
  // A plan is { name, product, folder, by, markets[], auds[], arb: {"<market>|<aud>": true} }.
  // Its CELLS are every chosen market × audience, in the review's own order, each saying
  // whether it gets an Arabic version. Stored on the ad set (Drive) or, on the share store
  // that keeps no plan, on this computer under PLAN_LOCAL + the designer's token.
  const PLAN_KEY = 'provident-rsplan', PLAN_GO = 'provident-rsplan-go', PLAN_LOCAL = 'provident-rsplan:';
  function planCells(plan) {
    if (Array.isArray(plan)) return plan.filter(c => c && c.market && c.aud);
    if (!plan) return [];
    if (Array.isArray(plan.cells)) return planCells(plan.cells);
    const auds = AUDS[plan.product] || AUDS.residential;
    const ms = MARKETS.filter(m => (plan.markets || []).indexOf(m) >= 0), as = auds.filter(a => (plan.auds || []).indexOf(a) >= 0);
    const out = [];
    ms.forEach(m => as.forEach(a => out.push({ market: m, aud: a, arb: !!(plan.arb || {})[m + '|' + a] })));
    return out;
  }
  function planOf(rs) {
    if (rs && Array.isArray(rs.plan)) return rs.plan;
    try { return JSON.parse(lsGet(PLAN_LOCAL + ((rs && rs.tok) || {}).dd) || 'null') || []; } catch (e) { return []; }
  }
  // THE AD SET'S AUDIENCES, for every phase: the plan's cells, plus any audience a project already
  // holds in some phase (an ad set made from a project, before plans, keeps no plan — a phase
  // added to it still needs its audiences). Arabic as the settings show it: `arb` for the
  // audience, and `arbOff` the phases that skip it (2026-11-04: a fatigue round may need no Arabic).
  function rsCells(rs) {
    const items = ((rs && rs.items) || []).filter(x => x.market && x.aud), eo = (rs && rs.eng_only) || {};
    // A FURTHER DESIGN LIVES ONLY WHILE A PROJECT HOLDS IT (2026-11-23, by request: "if it doesn't have
    // anything, remove these whole placeholders … they can just press Add a design"). Design 2+ cells
    // reach the plan when the settings are saved with a project in them; once no market holds a
    // project of that design, its Start placeholders go (Add a design makes it again).
    const cells = planCells(planOf(rs)).filter(c => dsgOf(c.aud) < 2 || items.some(x => x.aud === c.aud))
      .map(c => ({ market: c.market, aud: c.aud, arb: !!c.arb, arbOff: c.arb ? arbOffOf(c) : [], brand: c.brand === 'unbranded' ? 'unbranded' : 'provident' }));
    items.forEach(x => { if (!cells.some(c => c.market === x.market && c.aud === x.aud)) {
      // an unbranded version gets the Arabic its branded audience gets; a further design, its audience's
      const bc = x.aud !== audRoot(x.aud) && (cells.find(c => c.market === x.market && c.aud === ubBase(x.aud) && c.aud !== x.aud) || cells.find(c => c.market === x.market && c.aud === audRoot(x.aud)));
      cells.push(bc ? { market: x.market, aud: x.aud, arb: bc.arb, arbOff: bc.arbOff.slice() } : { market: x.market, aud: x.aud, arb: !eo[x.market + '|' + x.aud], arbOff: [] });
    } });
    items.forEach(x => { if (x.lang === 'ARB') { const c = cells.find(y => y.market === x.market && y.aud === x.aud), p = phOf(rs, x); if (c) { c.arb = true; c.arbOff = c.arbOff.filter(k => k !== p); } } });
    const as = [BROAD].concat(AUDS[rs && rs.product] || AUDS.residential, ['Family', 'Investor', 'Hybrid']), at = m => { const i = MARKETS.indexOf(m); return i < 0 ? 99 : i; };
    return cells.sort((x, y) => (at(x.market) - at(y.market)) || (audOrd(as, x.aud) - audOrd(as, y.aud)));
  }
  // ONE PHASE'S AUDIENCES: a broad phase takes the Broad cells, any other the audience-based ones;
  // a cell that already holds a project in the phase always stays. A broad phase with no Broad
  // cell planned (reach switched on an older ad set) gets one per planned market, with Arabic.
  function rsCellsIn(rs, ph) {
    ph = phN(ph) ? ph : phBase(rs);
    const b = broadIn(rs, ph), all = rsCells(rs), held = c => ((rs && rs.items) || []).some(x => phOf(rs, x) === ph && x.market === c.market && x.aud === c.aud);
    const out = all.filter(c => isBroad(c.aud) === b || held(c));
    if (b && !out.some(c => c.aud === BROAD)) {
      const ms = MARKETS.filter(m => all.some(c => c.market === m)), mi = m => { const i = MARKETS.indexOf(m); return i < 0 ? 99 : i; };
      if (!ms.length) ms.push(MARKETS[0]);
      ms.forEach(m => out.push({ market: m, aud: BROAD, arb: true, arbOff: [], brand: 'provident' }));
      out.sort((x, y) => (mi(x.market) - mi(y.market)) || ((isBroad(y.aud) ? 1 : 0) - (isBroad(x.aud) ? 1 : 0)));
    }
    return out;
  }
  // an audience's place in the list: its product order, its unbranded version straight after it,
  // then its further designs (each with its own unbranded version)
  const audOrd = (as, a) => { const i = as.indexOf(audRoot(a)); return (i < 0 ? 99 : i) + Math.min(dsgOf(a) - 1, 49) * .02 + (isUb(a) ? .01 : 0); };
  const arbOffOf = c => [...new Set((Array.isArray(c && c.arbOff) ? c.arbOff : []).filter(k => phN(k)))];
  // does this cell get an Arabic version in phase ph
  const arbIn = (c, ph) => !!(c && c.arb) && arbOffOf(c).indexOf(ph) < 0;
  // HOW A NEW PROJECT OF THIS AUDIENCE OPENS: rs.brand is provident | unbranded | mixed. Mixed
  // (2026-11-05, second version): every audience is branded and can ALSO run unbranded, as its
  // own "· Unbranded" audience — the per-audience switch of the first version is gone.
  const brandOf = (rs, c) => {
    if (c && isUb(c.aud)) return 'unbranded';
    const b = rs && rs.brand;
    return b === 'unbranded' ? 'unbranded' : 'provident';
  };
  // what the plan still wants: an English project per cell, an Arabic one where planned
  // (per PHASE: every phase is its own package of the same plan; no phase given = the first)
  function planTodo(rs, ph) {
    ph = phN(ph) ? ph : phBase(rs);
    const items = ((rs && rs.items) || []).filter(x => phOf(rs, x) === ph), has = (c, l) => items.some(x => x.market === c.market && x.aud === c.aud && (x.lang || 'ENG') === l);
    // every English version first, then the Arabic ones — the order the review runs in
    const cells = rsCellsIn(rs, ph);
    return cells.filter(c => !has(c, 'ENG')).map(c => ({ market: c.market, aud: c.aud, lang: 'ENG', phase: ph }))
      .concat(cells.filter(c => arbIn(c, ph) && !has(c, 'ARB')).map(c => ({ market: c.market, aud: c.aud, lang: 'ARB', phase: ph })));
  }
  function planTodoHtml(rs, busy, ph) {
    const todo = planTodo(rs, ph); if (!todo.length) return '';
    return '<div class="rv-todo"><span class="rv-k">Still to make' + (phMulti(rs) ? ' in ' + esc(phN(todo[0].phase)) : '') + ' · ' + todo.length + '</span><p>Each one starts as a copy of this design, saved into its own folder. The English versions first, then the Arabic.</p><ul>' +
      todo.map(t => { const k = [t.market, t.aud, t.lang, t.phase].join('|');
        return '<li><span><b>' + esc(t.market + ' · ' + t.aud) + '</b><s>' + (t.lang === 'ARB' ? 'Arabic' : 'English') + '</s></span><button type="button" class="p-ghost" data-next="' + esc(k) + '"' + (busy ? ' disabled' : '') + '>' + (busy === k ? 'Making…' : 'Make from this design') + '</button></li>'; }).join('') + '</ul></div>';
  }
  // A busy dialog for work that needs no answer (dsReview reports into it).
  function busyDlg(title, lead) {
    injectCss();
    const el = document.createElement('div');
    el.className = 'shl-dlg';
    el.innerHTML = '<div class="shl-dlg-c" role="dialog" aria-modal="true"><h2>' + esc(title) + '</h2><p class="shl-lead">' + esc(lead) + '</p><p class="shl-st" aria-live="polite"></p><div class="shl-acts"><button class="p-btn shl-go" disabled>Working…</button></div></div>';
    document.body.appendChild(el);
    const $ = q => el.querySelector(q);
    return {
      busy: (t, pr) => { $('.shl-st').textContent = t; stBar(el, pr); },
      done: t => { stBar(el, null); $('.shl-st').textContent = t; const g = $('.shl-go'); g.disabled = false; g.textContent = 'Done'; g.onclick = () => el.remove(); g.focus(); },
      // `again`: a Try again button beside Close (the work goes on in the same dialog)
      fail: (t, again) => {
        stBar(el, null); $('.shl-st').textContent = t; $('.shl-st').classList.add('bad');
        const g = $('.shl-go'); g.disabled = false; g.textContent = again ? 'Try again' : 'Close';
        let x = el.querySelector('.shl-x'); if (x) x.remove();
        if (again) {
          x = document.createElement('button'); x.className = 'p-ghost shl-x'; x.textContent = 'Close'; x.onclick = () => el.remove();
          g.parentNode.insertBefore(x, g);
          g.onclick = () => { x.remove(); $('.shl-st').classList.remove('bad'); g.disabled = true; g.textContent = 'Working…'; again(); };
        } else g.onclick = () => el.remove();
      },
      close: () => el.remove()
    };
  }
  // ---- AD SET SETTINGS (2026-10-29): the setup form again, for a campaign that already exists ----
  // Name, product, deadline, brief, the markets and audiences and which get an Arabic version —
  // saved on the ad set for everyone's links. It never orphans work: an audience that already
  // has a project stays (move the project with Change audience, or remove it, first), and its
  // Arabic stays on while it has an Arabic project. Opened from Status (an ad set's page and an
  // open ticket) and from the Ad set tab. Resolves to the saved ad set, or null on Cancel.
  // a QR picture as a PNG data URL, at most 600 px on its long side, drawn on white (no smoothing)
  function qrPng(f) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(f), im = new Image();
      im.onload = () => { try {
        const w = im.naturalWidth || 600, h = im.naturalHeight || 600, k = Math.min(1, 600 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = k < 1; x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/png'));
      } catch (e) { URL.revokeObjectURL(url); no(e); } };
      im.onerror = () => { URL.revokeObjectURL(url); no(new Error('unreadable')); };
      im.src = url;
    });
  }
  // the ad set's QR as a JPEG data URL on white — what CASV's local inbox takes
  function qrJpeg(u) {
    return new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => { try { const c = document.createElement('canvas'); c.width = im.naturalWidth || 600; c.height = im.naturalHeight || 600;
        const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0); ok(c.toDataURL('image/jpeg', 0.95)); } catch (e) { no(e); } };
      im.onerror = () => no(new Error('unreadable'));
      im.src = u;
    });
  }
  function rsSettings(rs, save, o) {
    injectCss();
    o = o || {};
    const items = (rs.items || []).filter(x => x.market && x.aud), tk = rs.ticket || {}, ticket = o.ticket !== false;
    const has = (m, a, l, ph) => items.some(x => x.market === m && x.aud === a && (!l || (x.lang || 'ENG') === l) && (!ph || phOf(rs, x) === ph));
    let cells = rsCells(rs);
    const mWas = new Set(cells.map(c => c.market));
    const d = { name: rs.name || '', product: AUDS[rs.product] ? rs.product : 'residential', deadline: tk.deadline || '', brief: tk.brief || '', phases: phList(rs), brand: rs.brand === 'unbranded' || rs.brand === 'mixed' ? rs.brand : 'provident', video: true, broad: (rs.broad || []).slice(), dup: true, qr: rs.qr && rs.qr.u ? { u: rs.qr.u, name: rs.qr.name || 'QR code' } : null, qrv: 0 };
    // phases live on Drive ad sets (the old share store keeps none); a phase with projects stays
    const phOk = isDs((rs.tok || {}).dd), phBusy = k => (rs.items || []).some(x => phOf(rs, x) === k);
    // each phase is a field holding its name; what is typed there renames it on Save (d.phn)
    d.phn = {}; const phL = k => k in d.phn ? phClean(d.phn[k]) : phN(k);
    const sig = () => JSON.stringify([d.name.trim(), d.product, d.deadline, d.brief, cells.map(c => [c.market, c.aud, c.arb, c.arb ? arbOffOf(c).filter(k => d.phases.indexOf(k) >= 0).sort() : []]), d.phases, d.phases.map(phL), d.brand, d.video, d.broad.slice().sort(), d.qrv]);
    const ord = () => { const as = [BROAD].concat(AUDS[d.product], ['Family', 'Investor', 'Hybrid']); cells.sort((x, y) => (MARKETS.indexOf(x.market) - MARKETS.indexOf(y.market)) || (audOrd(as, x.aud) - audOrd(as, y.aud))); };
    ord();
    const was = sig();
    const el = document.createElement('div');
    el.className = 'shl-dlg';
    el.innerHTML = '<div class="shl-dlg-c rss" role="dialog" aria-modal="true" aria-labelledby="rss-t">' +
      '<h2 id="rss-t">Ad set settings</h2><p class="shl-lead">For the whole campaign, and everyone working on it.</p>' +
      // TWO PARTS (2026-11-21, /impeccable critique): what the campaign is, and what it plans to make
      '<div class="p-tabs rss-tabs" role="tablist" aria-label="Settings"><button type="button" role="tab" id="rss-tc" aria-controls="rss-pc" data-pane="c" aria-selected="true" data-on="1">Campaign</button>' +
      '<button type="button" role="tab" id="rss-tp" aria-controls="rss-pp" data-pane="p" aria-selected="false" tabindex="-1">Plan</button></div>' +
      '<div class="rss-pane" id="rss-pc" role="tabpanel" aria-labelledby="rss-tc" data-pane-c>' +
      '<div class="rss-q"><label class="rsp-f"><span>Name</span><input class="p-in" data-f="name" maxlength="120" autocomplete="off"></label>' +
      '<div class="rsp-f"><span id="rss-prod-l">Product</span><div class="p-tabs rsp-prod" role="radiogroup" aria-labelledby="rss-prod-l"></div></div>' +
      (phOk ? '<div class="rsp-f"><span id="rss-br-l" title="New projects open with the Provident brand, or on the unbranded look (no wordmark, no QR, their own colours and fonts). Mixed: every audience is branded and can also run unbranded, with its own words — Start the unbranded on Status copies its branded design. Projects already made keep their own.">Brand</span><div class="p-tabs rsp-brand" role="radiogroup" aria-labelledby="rss-br-l"></div><p class="rss-help" data-brhelp></p></div>' : '') +
      (ticket ? '<label class="rsp-f"><span>Deadline</span><input class="p-in" type="date" data-f="deadline"></label>' : '') + '</div>' +
      (ticket ? '<label class="rsp-f"><span>Brief</span><textarea class="p-in" data-f="brief" rows="3" placeholder="The script, fact sheet or brief"></textarea></label>' : '') +
      // VIDEO: no switch any more (2026-11-27). The MVP video is in every campaign's minimum, so the
      // ad set always carries its Video section; d.video is true and a save writes it.
      // QR CODE (2026-11-20): one for the whole ad set — every design and a new CASV video take it
      (phOk ? '<div class="rsp-f rss-qrf"><span id="rss-qr-l" title="One QR code for the whole ad set. Every design in it takes this QR when it is opened, and a new video made in CASV starts with it. A design keeps the last one it took if this is removed.">QR code</span><div class="rss-qr" role="group" aria-labelledby="rss-qr-l"></div>' +
        '<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-qrin hidden></div>' : '') +
      '</div>' +
      '<div class="rss-pane" id="rss-pp" role="tabpanel" aria-labelledby="rss-tp" data-pane-p hidden>' +
      (phOk ? '<div class="rsp-g rss-phs"><span title="Each phase is its own package of every planned audience, with its own projects and its own tab on the ad set page">Phases</span><div class="rsp-tg" data-g="ph"></div>' +
        '<div class="rss-phx"><input class="p-in" data-phx-in maxlength="40" placeholder="Name a phase, e.g. Ad Fatigue 03" aria-label="A phase of your own" autocomplete="off" spellcheck="false"><button type="button" class="p-ghost" data-phx="">Add phase</button></div>' +
        '<p class="rss-help"><b>Broad</b> on a phase: one design per market for everyone, no audience designs.</p></div>' : '') +
      '<div class="rss-plan"><div class="rss-ph"><b>Audiences</b><span class="rsp-n"></span></div>' +
      '<div class="rsp-more"><div class="rsp-g"><span>Markets</span><div class="rsp-tg" data-g="m"></div></div><div class="rsp-g"><span>Audiences</span><div class="rsp-tg" data-g="a"></div></div></div>' +
      // A NEW MARKET: COPY OR BLANK (2026-11-23, by request) — shown only when a market switched on here could be copied into
      '<div class="rsp-f rss-dup" hidden><span id="rss-dup-l">New market</span><div class="p-tabs rsp-dupt" role="radiogroup" aria-labelledby="rss-dup-l"></div><p class="rss-help" data-duphelp></p></div>' +
      '<div class="rsp-tiles" role="list"></div></div></div>' +
      '<div class="rss-foot"><p class="shl-st" aria-live="polite"></p>' +
      '<div class="shl-acts"><button type="button" class="p-ghost" data-x="1">Cancel</button><button type="button" class="p-btn" data-go="1">Save changes</button></div></div></div>';
    document.body.appendChild(el);
    const $ = q => el.querySelector(q), st = (t, bad) => { const p = $('.shl-st'); p.textContent = t || ''; p.classList.toggle('bad', !!t && bad !== false); };
    ['name', 'deadline', 'brief'].forEach(f => { const i = $('[data-f="' + f + '"]'); if (i) { i.value = d[f] || ''; i.addEventListener('input', () => { d[f] = i.value; st(''); }); } });
    // which audiences have their Arabic-by-phase open, kept across the dialog's redraws
    const arOpen = {};
    el.addEventListener('toggle', e => { const t = e.target; if (t && t.dataset && t.dataset.arpd) arOpen[t.dataset.arpd] = t.open; }, true);
    const draw = () => {
      const tab = (k, l) => '<button type="button" role="radio" aria-checked="' + (d.product === k) + '" data-prod="' + k + '"' + (d.product === k ? ' data-on="1"' : '') + '>' + l + '</button>';
      $('.rsp-prod').innerHTML = tab('residential', 'Residential') + tab('commercial', 'Commercial');
      const bt = (k, l) => '<button type="button" role="radio" aria-checked="' + (d.brand === k) + '" data-brand="' + k + '"' + (d.brand === k ? ' data-on="1"' : '') + '>' + l + '</button>';
      if ($('.rsp-brand')) $('.rsp-brand').innerHTML = bt('provident', 'Branded') + bt('unbranded', 'Unbranded') + bt('mixed', 'Mixed');
      // what the chosen brand means, in view (it lived only in a tooltip)
      if ($('[data-brhelp]')) $('[data-brhelp]').textContent = ({ provident: 'New designs carry the Provident brand.', unbranded: 'New designs have no wordmark and no QR code.',
        mixed: 'Each audience gets a branded design and can also get an unbranded one.' })[d.brand];
      const vt = (k, l) => '<button type="button" role="radio" aria-checked="' + (d.video === k) + '" data-vidon="' + (k ? '1' : '0') + '"' + (d.video === k ? ' data-on="1"' : '') + '>' + l + '</button>';
      if ($('.rsp-vid')) $('.rsp-vid').innerHTML = vt(false, 'No video') + vt(true, 'Includes a video');
      if ($('.rss-qr')) $('.rss-qr').innerHTML = d.qr
        ? '<img class="rss-qri" alt="" src="' + esc(d.qr.u) + '"><span class="rss-qrt"><b>' + esc(d.qr.name) + '</b><s>Every design takes it</s></span>' +
          '<button type="button" class="p-ghost" data-qr="up">Replace</button><button type="button" class="p-ghost" data-qr="rm">Remove</button>'
        : '<span class="rss-qrt rss-qr0"><s>One for the whole campaign. Every design takes it.</s></span><button type="button" class="p-ghost" data-qr="up">Upload a QR code</button>';
      const ms = new Set(cells.map(c => c.market)), as = new Set(cells.map(c => c.aud).filter(a => a === audRoot(a)));
      const tg = (g, v, on, tip) => '<button type="button" class="rsp-t" aria-pressed="' + on + '" data-tg="' + g + '" data-v="' + esc(v) + '" title="' + esc(tip || '') + '">' + (on ? PICO.tick : '') + esc(v) + '</button>';
      $('[data-g="m"]').innerHTML = MARKETS.map(m => tg('m', m, ms.has(m), MKT_TIP[m])).join('');
      // the markets switched on in this dialog, and the market their designs would be copied from
      const mNew = [...ms].filter(m => !mWas.has(m)), dsrc = mNew.length && isDs((rs.tok || {}).dd) ? dupFrom(rs, phBase(rs), mNew) || d.phases.map(k => dupFrom(rs, k, mNew)).find(Boolean) || '' : '';
      const dupBox = $('.rss-dup');
      if (dupBox) {
        dupBox.hidden = !dsrc;
        if (dsrc) {
          const dt = (k, l) => '<button type="button" role="radio" aria-checked="' + (d.dup === k) + '" data-dup="' + (k ? '1' : '0') + '"' + (d.dup === k ? ' data-on="1"' : '') + '>' + l + '</button>';
          $('.rsp-dupt').innerHTML = dt(true, 'Copy the ' + esc(dsrc) + ' designs') + dt(false, 'Start from scratch');
          const sv = mNew.length > 1 ? ' start' : ' starts';
          $('[data-duphelp]').textContent = d.dup ? mNew.join(' and ') + sv + ' with a copy of every ' + dsrc + ' design, in the same languages, its pictures and video background too. Check the words, prices and currency.'
            : mNew.join(' and ') + sv + ' empty: each design is started on the ad set page and made from scratch.';
        }
      }
      $('[data-g="a"]').innerHTML = [BROAD].concat(AUDS[d.product], [...as].filter(a => a !== BROAD && AUDS[d.product].indexOf(a) < 0)).map(a => tg('a', a, as.has(a), AUD_TIP[a])).join('');
      if (phOk) $('[data-g="ph"]').innerHTML = d.phases.map(k => { const l = phL(k), lock = phBusy(k);
        return '<span class="rss-pc"><input class="rss-pn" data-phn="' + esc(k) + '" maxlength="40" value="' + esc(k in d.phn ? d.phn[k] : l) + '" size="' + Math.max(6, (l || '').length + 1) + '" aria-label="Phase name — type to rename it" title="Type to rename the phase" autocomplete="off" spellcheck="false">' +
          '<button type="button" data-reach="' + esc(k) + '" aria-pressed="' + (d.broad.indexOf(k) >= 0) + '" title="' + esc(d.broad.indexOf(k) >= 0 ? l + ' runs broad: one Broad audience per market, in English and Arabic, and no audience-based designs. Click for audience-based.' : l + ' is audience-based. Click to run it broad, with no audience-based designs.') + '">Broad</button>' +
          '<button type="button" data-ph="' + esc(k) + '" aria-label="' + esc('Drop the ' + l + ' phase') + '" title="' + esc(lock ? l + ' has projects — remove them first to drop it' : 'Drop the ' + l + ' phase') + '"' + (lock || d.phases.length === 1 ? ' data-lock="1"' : '') + '>' + PICO.x + '</button></span>'; }).join('');
      const phs = phOk ? d.phases : [null], multi = phOk && d.phases.length > 1;
      // a broad phase makes only the Broad audience; any other, only the audience-based ones
      const inPh = (c, k) => !k || isBroad(c.aud) === (d.broad.indexOf(k) >= 0) || has(c.market, c.aud, null, k);
      const n = phs.reduce((t, k) => { const cs = cells.filter(c => inPh(c, k)); return t + cs.length + cs.filter(c => k ? arbIn(c, k) : c.arb).length; }, 0);
      $('.rsp-n').textContent = n + (n === 1 ? ' design to make' : ' designs to make') + (phOk && d.phases.length > 1 ? ' across ' + d.phases.length + ' phases' : '') + ', each with its Animated version and MVP video';
      $('.rsp-tiles').innerHTML = cells.map(c => {
        const k = c.market + '|' + c.aud, busy = has(c.market, c.aud), arLock = has(c.market, c.aud, 'ARB');
        return '<div class="rsp-tile" role="listitem"' + (c.arb ? ' data-ar="1"' : '') + '><div class="rsp-tt"><s>' + esc(c.market) + '</s><b>' + esc(c.aud) + '</b>' + (busy ? '<i class="rss-has">Has a project</i>' : '') + '</div>' +
          '<div class="rsp-lg"><span class="rsp-l" title="English — always made">EN</span>' +
          '<button type="button" class="rsp-l rsp-ar" aria-pressed="' + c.arb + '" data-arb="' + esc(k) + '" title="' + (arLock ? 'Has an Arabic project — remove it first to make this English only' : c.arb ? 'Arabic version on — click for English only' : 'English only — click to add an Arabic version') + '" aria-label="Arabic version for ' + esc(c.market + ' ' + c.aud) + '">AR</button></div>' +
          // more than one phase: which of them get the Arabic (a fatigue round may not)
          (multi && c.arb ? (() => { const nOn = d.phases.filter(pk => arbIn(c, pk)).length; return '<details class="rss-arpd" data-arpd="' + esc(k) + '"' + (arOpen[k] ? ' open' : '') + '><summary>' + (nOn === d.phases.length ? 'Arabic in every phase' : 'Arabic in ' + nOn + ' of ' + d.phases.length + ' phases') + '</summary>'; })() + '<div class="rss-arp" role="group" aria-label="' + esc('Arabic for ' + c.market + ' ' + c.aud + ', by phase') + '">' + phSort(d.phases).map(pk => {
            const pl = phL(pk), on = arbIn(c, pk), lock = on && has(c.market, c.aud, 'ARB', pk);
            return '<button type="button" class="rsp-t" aria-pressed="' + on + '" data-arbph="' + esc(k + '|' + pk) + '" title="' + esc(lock ? pl + ' has an Arabic project — remove it first' : on ? 'Click: no Arabic in ' + pl : 'Click: make the Arabic in ' + pl) + '">' + (on ? PICO.tick : '') + esc(pl) + '</button>'; }).join('') + '</div></details>' : '') +
          '</div>';
      }).join('');
    };
    const busyMsg = c => c.market + ' · ' + c.aud + ' already has a project. Move it with Change audience, or remove it, first.';
    // a phase of the designer's own name (Add phase, or Enter in its field): a chip like the others
    const phAdd = () => {
      const inp = $('[data-phx-in]'); if (!inp) return;
      const k = phKey(inp.value), same = k && d.phases.find(x => phL(x).toLowerCase() === phN(k).toLowerCase());
      if (!k) { inp.focus(); return st('Type the phase’s name first.'); }
      if (same) { inp.focus(); return st('There is already a phase called ' + phL(same) + '.'); }
      if (d.phases.indexOf(k) >= 0) { inp.focus(); return st('Save first — a phase you renamed still holds ' + phN(k) + ' until then.'); }
      // a phase added after a broad one starts broad too
      if (d.phases.length && d.broad.indexOf(d.phases[d.phases.length - 1]) >= 0) d.broad = d.broad.concat(k);
      d.phases = d.phases.concat(k);
      inp.value = ''; st(''); draw(); inp.focus();
    };
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-phx-in]')) { e.preventDefault(); phAdd(); } });
    el.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.phn; if (k) { d.phn[k] = e.target.value; e.target.size = Math.max(6, e.target.value.length + 1); st(''); } });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.phn) { e.preventDefault(); e.target.blur(); } });
    // the QR picture, kept as a PNG of at most 600 px on the ad set itself (like CASV's own QR)
    el.addEventListener('change', async e => {
      const f = e.target.matches && e.target.matches('[data-qrin]') && e.target.files && e.target.files[0]; if (!f) return;
      try { d.qr = { u: await qrPng(f), name: f.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'QR code' }; d.qrv++; st(''); draw(); }
      catch (er) { st('That picture could not be read. Upload a PNG, JPEG or SVG of the QR code.'); }
    });
    const toggle = (g, v) => {
      const ms = [...new Set(cells.map(c => c.market))], as = [...new Set(cells.map(c => c.aud))], list = g === 'm' ? ms : as, on = list.indexOf(v) >= 0;
      if (on) {
        if (list.length === 1) return st(g === 'm' ? 'Keep at least one market.' : 'Keep at least one audience.');
        const drop = cells.filter(c => (g === 'm' ? c.market : c.aud) === v), busy = drop.find(c => has(c.market, c.aud));
        if (busy) return st(busyMsg(busy));
        cells = cells.filter(c => drop.indexOf(c) < 0);
      } else {
        const nm = g === 'm' ? [v] : ms, na = g === 'a' ? [v] : as;
        // A MARKET SWITCHED ON TAKES EACH AUDIENCE'S ARABIC FROM A MARKET ALREADY PLANNED (2026-11-23,
        // live case): it was on for Broad and off for Design 2–4, so a copy of Local left out their Arabic
        nm.forEach(m => na.forEach(a => { if (cells.some(c => c.market === m && c.aud === a)) return;
          const tw = g === 'm' && cells.find(c => c.aud === a && c.market !== m);
          cells.push(tw ? { market: m, aud: a, arb: !!tw.arb, arbOff: tw.arb ? arbOffOf(tw).slice() : [] } : { market: m, aud: a, arb: a === BROAD }); }));
      }
      st(''); ord(); draw();
    };
    const setProd = p => {
      if (p === d.product) return;
      const na = AUDS[p], ok = c => isBroad(c.aud) || na.indexOf(audRoot(c.aud)) >= 0, busy = cells.find(c => !ok(c) && has(c.market, c.aud));
      if (busy) return st(busyMsg(busy) + ' ' + (PRODUCT_NAME[p] || p) + ' has no ' + busy.aud + ' audience.');
      const ms = [...new Set(cells.map(c => c.market))];
      cells = cells.filter(ok);
      if (!cells.length) ms.forEach(m => na.forEach(a => cells.push({ market: m, aud: a, arb: false })));
      d.product = p; st(''); ord(); draw();
    };
    const pane = (k, foc) => {
      el.querySelectorAll('.rss-tabs [role=tab]').forEach(t => { const on = t.dataset.pane === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) t.dataset.on = '1'; else delete t.dataset.on; });
      $('[data-pane-c]').hidden = k !== 'c'; $('[data-pane-p]').hidden = k !== 'p';
      if (foc) { const t = el.querySelector('.rss-tabs [data-pane="' + k + '"]'); if (t) t.focus(); }
    };
    // CLOSING WITH CHANGES ASKS FIRST (2026-11-21, /impeccable critique): Escape, a click outside and
    // Cancel used to drop every edit without a word; now the footer asks, Keep editing first
    let asking = false;
    const acts = () => {
      const f = $('.shl-acts');
      f.innerHTML = asking ? '<span class="rss-ask">Discard your changes?</span><button type="button" class="p-ghost rss-dis" data-discard="1">Discard</button><button type="button" class="p-btn" data-keep="1">Keep editing</button>'
        : '<button type="button" class="p-ghost" data-x="1">Cancel</button><button type="button" class="p-btn" data-go="1">Save changes</button>';
      const b = f.querySelector(asking ? '[data-keep]' : '[data-go]'); if (b && asking) b.focus();
    };
    const from = document.activeElement;
    return new Promise(res => {
      const unfit = vvFit(el);
      const close = v => { unfit(); document.removeEventListener('keydown', key, true); el.remove(); try { if (from && from.isConnected) from.focus(); } catch (x) {} res(v); };
      const leave = () => { if (sig() === was || asking) return close(null); asking = true; acts(); };
      const key = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (asking) { asking = false; acts(); const g = $('[data-go]'); if (g) g.focus(); } else leave(); return; }
        if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest && e.target.closest('.rss-tabs')) { e.preventDefault(); pane(e.target.dataset.pane === 'c' ? 'p' : 'c', true); return; }
        dlgTrap(el, e);
      };
      document.addEventListener('keydown', key, true);
      el.addEventListener('click', async e => {
        if (e.target === el) return leave();
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.pane) return pane(b.dataset.pane);
        if (b.dataset.keep) { asking = false; acts(); const g = $('[data-go]'); if (g) g.focus(); return; }
        if (b.dataset.discard) return close(null);
        if (b.dataset.x) return leave();
        if (b.dataset.prod) return setProd(b.dataset.prod);
        if (b.dataset.brand) { d.brand = b.dataset.brand; st(''); draw(); return; }
        if (b.dataset.reach) {
          const k = b.dataset.reach, on = d.broad.indexOf(k) < 0;
          d.broad = on ? d.broad.concat(k) : d.broad.filter(x => x !== k);
          // a broad phase needs its Broad audience: one per market, with Arabic, unless planned already
          if (on && !cells.some(c => c.aud === BROAD)) { [...new Set(cells.map(c => c.market))].forEach(m => cells.push({ market: m, aud: BROAD, arb: true })); ord(); }
          st(''); draw(); return;
        }
        if (b.dataset.vidon) { d.video = b.dataset.vidon === '1'; st(''); draw(); return; }
        if (b.dataset.dup) { d.dup = b.dataset.dup === '1'; st(''); draw(); return; }
        if (b.dataset.qr === 'up') { $('[data-qrin]').value = ''; $('[data-qrin]').click(); return; }
        if (b.dataset.qr === 'rm') { d.qr = null; d.qrv++; st(''); draw(); return; }
        if (b.dataset.ph) {
          const k = b.dataset.ph;
          if (d.phases.length === 1) return st('Keep at least one phase.');
          if (phBusy(k)) return st(phL(k) + ' has projects. Remove them first to drop the phase.');
          d.phases = d.phases.filter(x => x !== k); delete d.phn[k]; d.broad = d.broad.filter(x => x !== k);
          st(''); draw(); return;
        }
        if (b.dataset.phx !== undefined) return phAdd();
        if (b.dataset.tg) return toggle(b.dataset.tg, b.dataset.v);
        if (b.dataset.arb) {
          const c = cells.find(x => x.market + '|' + x.aud === b.dataset.arb); if (!c) return;
          if (c.arb && has(c.market, c.aud, 'ARB')) return st(c.market + ' · ' + c.aud + ' has an Arabic project. Remove it first to make this audience English only' + (phOk && d.phases.length > 1 ? ', or untick just the phases that need no Arabic under it.' : '.'));
          c.arb = !c.arb; c.arbOff = []; st(''); draw(); return;
        }
        if (b.dataset.arbph) {
          const [m, a, pk] = b.dataset.arbph.split('|'), c = cells.find(x => x.market === m && x.aud === a); if (!c) return;
          const off = arbOffOf(c).filter(k => d.phases.indexOf(k) >= 0), on = off.indexOf(pk) < 0;
          if (on && has(m, a, 'ARB', pk)) return st(phN(pk) + ' · ' + m + ' · ' + a + ' has an Arabic project. Remove it first to drop the Arabic there.');
          c.arbOff = on ? off.concat([pk]) : off.filter(k => k !== pk);
          // no phase left with Arabic: the audience is English only
          if (d.phases.every(k => c.arbOff.indexOf(k) >= 0)) { c.arb = false; c.arbOff = []; }
          st(''); draw(); return;
        }
        if (b.dataset.go) {
          d.name = d.name.replace(/\s+/g, ' ').trim();
          if (!d.name) { pane('c'); st('Name the campaign.'); $('[data-f="name"]').focus(); return; }
          if (sig() === was) return close(null);
          if (phOk) {
            const bad = d.phases.find(k => !phL(k)), fin = d.phases.map(k => phL(k).toLowerCase()), dup = d.phases.find((k, i) => fin.indexOf(fin[i]) !== i);
            if (bad) { pane('p'); st('Name every phase.'); const i = el.querySelector('[data-phn="' + CSS.escape(bad) + '"]'); if (i) i.focus(); return; }
            if (dup) { pane('p'); return st('Two phases are called ' + phL(dup) + '. Give each its own name.'); }
          }
          const btns = el.querySelectorAll('.shl-acts button'); btns.forEach(x => { x.disabled = true; }); b.textContent = 'Saving…'; st('');
          try {
            const p = { name: d.name, product: d.product, plan: cells.map(c => { const o = { market: c.market, aud: c.aud, arb: c.arb }, off = c.arb && phOk ? arbOffOf(c).filter(k => d.phases.indexOf(k) >= 0) : [];
              if (off.length) o.arbOff = off; return o; }) };
            if (ticket) p.ticket = { deadline: d.deadline || '', brief: d.brief || '' };
            if (!d.dup) p.dup = false;
            if (phOk) { p.phases = d.phases.slice(); p.brand = d.brand; p.broad = d.broad.filter(k => d.phases.indexOf(k) >= 0); const rn = d.phases.filter(k => phKey(phL(k)) !== k).map(k => [k, phL(k)]); if (rn.length) p.rename = rn; if (d.video !== !!(rs.video && rs.video.on)) p.video = d.video; if (d.qrv) p.qr = d.qr ? { u: d.qr.u, name: d.qr.name } : null; }
            close(await save(p));
          } catch (er) { btns.forEach(x => { x.disabled = false; }); b.textContent = 'Save changes'; st(er.message || String(er)); }
        }
      });
      draw();
      // A FINGER, NOT A KEYBOARD (2026-11-21, phone critique): on a touch screen the keyboard does not
      // rise on its own; focus starts on the dialog's first tab instead of the Name field
      setTimeout(() => { const i = coarse() ? el.querySelector('.rss-tabs [data-pane]') : $('[data-f="name"]'); if (i) i.focus(); }, 0);
    });
  }
  // Drive keeps the whole plan on the ad set; the old share store keeps the name and product, the
  // Arabic as eng_only, and the plan on this computer (PLAN_LOCAL), as it did when it was made
  // COPY A MARKET'S DESIGNS INTO ANOTHER (2026-11-23): the market a phase's designs are copied from
  // is the first in MARKETS order, not among `to`, that holds a project there (Local, usually)
  function dupFrom(rs, ph, to, root) {
    return MARKETS.concat(((rs && rs.items) || []).map(x => x.market)).find(m => to.indexOf(m) < 0 &&
      ((rs && rs.items) || []).some(x => phOf(rs, x) === ph && x.market === m && (!root || audRoot(x.aud) === root))) || '';
  }
  // WHAT A COPY WOULD MAKE: each project of `from` in phase ph (of audience `root` when given) that
  // a market of `to` plans and does not hold yet. The design's OWN cell decides its Arabic (live case
  // 2026-11-23: International EUR · Broad had Arabic, its Design 2–4 did not, and the base cell's
  // answer copied their Arabic); the audience's cell only when the design has none of its own.
  function dupJobs(rs, ph, from, to, root) {
    const items = (rs && rs.items) || [], cells = rsCellsIn(rs, ph), jobs = [];
    const src = items.filter(x => !x.ext && phOf(rs, x) === ph && x.market === from && (!root || audRoot(x.aud) === root));
    to.forEach(m => src.forEach(it => {
      const c = cells.find(y => y.market === m && y.aud === it.aud) || cells.find(y => y.market === m && y.aud === audRoot(it.aud));
      if (!c) return;
      const lang = it.lang || 'ENG';
      if (lang === 'ARB' && !arbIn(c, ph)) return;
      if (items.some(x => phOf(rs, x) === ph && x.market === m && x.aud === it.aud && (x.lang || 'ENG') === lang)) return;
      jobs.push({ it, to: { market: m, aud: it.aud, lang, phase: ph } });
    }));
    return jobs;
  }
  // runs rsdup under a progress dialog; resolves to the ad set as saved, or null when it failed
  async function dupMarket(id, rs, ph, from, to, by, root) {
    const what = (root ? from + ' · ' + root : from), dlg = busyDlg('Copying the ' + what + ' designs',
      'Each ' + what + ' design, with its pictures and video background, is copied into ' + to.join(' and ') + ' as its own project. The copies start in design: check their words, prices and currency.');
    try {
      const r = await api('rsdup', { id }, { by, phase: ph, from, to, root: root || '', onProg: (t, pr) => dlg.busy(t, pr) });
      dlg.done(r.n ? 'Copied ' + r.n + ' design' + (r.n === 1 ? '' : 's') + ' into ' + to.join(' and ') + '.' : 'Nothing to copy: every planned ' + to.join(' and ') + ' design already has a project.');
      return r.rs;
    } catch (e) { dlg.fail(e.message || String(e)); return null; }
  }
  async function rsSettingsSave(id, rs, p, by) {
    if (isDs(id) || isDs((rs.tok || {}).dd) || Array.isArray(rs.plan)) {
      const vid = p.video, dup = p.dup !== false; p = Object.assign({}, p); delete p.video; delete p.dup;
      let out = (await api('rsset', { id }, Object.assign({ by }, p))).rs;
      if (vid !== undefined) out = (await api('rsvideo', { id }, { by, act: 'on', on: vid })).rs;
      // a market just switched on starts from the designs another market already has (dupMarket)
      if (isDs(id) && dup) for (const ph of phList(out)) {
        const was = new Set(rsCellsIn(rs, ph).map(c => c.market)), now = [...new Set(rsCellsIn(out, ph).map(c => c.market))];
        const to = now.filter(m => !was.has(m) && !(out.items || []).some(x => phOf(out, x) === ph && x.market === m));
        const from = to.length && dupFrom(out, ph, to);
        if (from) out = (await dupMarket(id, out, ph, from, to, by)) || out;
      }
      return out;
    }
    const eo = {}; p.plan.forEach(c => { eo[c.market + '|' + c.aud] = !c.arb; });
    const r = await api('rsset', { id }, { by, name: p.name, product: p.product, eng_only: eo });
    if (rs.tok && rs.tok.dd) lsSet(PLAN_LOCAL + rs.tok.dd, JSON.stringify(p.plan));
    return r.rs;
  }
  // Make the next planned audience FROM THIS DESIGN: this project (already in the ad set, and
  // saved there by the link's own sync) stays where it is; the tab becomes a new project — a
  // new pid, the same design and pictures — saved into the next audience's folder.
  SP.rsNext = async function (key, o) {
    o = o || {};
    const S = this._sh; if (!S || !S.rs || !S.rs.tok || this._rsNextBusy) return;
    const [market, aud, lang, kph] = key.split('|'), dd = S.rs.tok.dd, cur = (S.rs.items || []).find(x => x.sid === S.id);
    const phase = phN(kph) ? kph : phOf(S.rs, cur), label = phPre(S.rs, { phase }) + market + ' · ' + aud + ' · ' + (lang === 'ARB' ? 'Arabic' : 'English');
    // A NEW AUDIENCE STARTS ON A BLANK CANVAS and takes its words from Claude's reply in the Ad
    // set tab; the ARABIC version is a copy of this design, since it is the same ad translated.
    // The UNBRANDED version of a branded audience (Status's Start the unbranded, `o.auto`) is a
    // copy too, from that audience's English, on the unbranded look.
    if (o.auto && lang === 'ARB' && !(cur && cur.market === market && cur.aud === aud)) return;
    const arbCopy = lang === 'ARB', ubCopy = !arbCopy && isUb(aud) && !!cur && cur.aud === ubBase(aud);
    if ((ubCopy || (arbCopy && o.auto)) && (S.rs.items || []).some(x => x.market === market && x.aud === aud && (x.lang || 'ENG') === lang && phOf(S.rs, x) === phase)) {
      busyDlg('Already made', '').fail(label + ' already has a project. Open it from Status.'); return;
    }
    if (!o.auto && !window.confirm(arbCopy ? 'Make the Arabic version of this design?\n\nThis project stays in the ad set as it is. The tab carries on as a copy of it, in Arabic, and its words are translated from the layout with Google Translate.'
      : 'Create ' + label + '?\n\nThis project stays in the ad set as it is. The tab carries on as a new, blank project — fill its words from the copy in the Ad set tab.')) return;
    this._rsNextBusy = key; this.rvRender(); this.forceUpdate();
    // the Source folder belongs to the project this tab is leaving (see rsNextDlg)
    const FO = window.providentFolder, oldH = FO && FO.supported ? FO.handle : null;
    const oldIt = (S.rs.items || []).find(x => x.sid === S.id) || {};
    try { await this.shSave(); } catch (e) {}
    const dlg = busyDlg('Making ' + label, arbCopy ? 'A copy of this design is being saved into the ad set as ' + label + '.'
      : ubCopy ? 'A copy of this design, on the unbranded look, is being saved into the ad set as ' + label + '. The branded project stays as it is.'
      : 'A blank project is being saved into the ad set as ' + label + '.');
    try {
      if (isDs(dd)) await window.providentDrive.signIn();
      try { this.recordSaved && await this.recordSaved(); } catch (e) {}
      this.shareStop(false);
      const pid = StudioBase.newPid(), C = this.constructor;
      if (!arbCopy && !ubCopy) {
        // blank: the pictures leave the store (the project left behind keeps its own on Drive and
        // in Recent) and the state goes back to the studio's defaults, keeping the campaign name
        const IS = customElements.get('image-slot');
        this.shSlots().forEach(sl => { try { if (IS && IS.clearSlot) IS.clearSlot(sl); } catch (e) {} });
        if (this.brRead) { const b = this.brRead(); b.audSet = false; b.filled = ''; b.page = 0; b.head = 0; b.done = {}; }
        this.upd(x => Object.assign(C.defaults(), { pid, campaign: x.campaign || '', screen: 'copy' }));
        this.rsBrandApply(S.rs, { market, aud });
      } else if (ubCopy) {
        // the same design with a new pid, then the unbranded look; the words stay until the Ad set
        // tab fills this audience's own copy
        if (this.brRead) { const b = this.brRead(); b.audSet = false; b.filled = ''; b.page = 0; b.head = 0; b.done = {}; }
        this.upd(x => { x.pid = pid; x.screen = 'copy'; return x; });
        this.rsBrandApply(S.rs, { market, aud });
      } else this.upd(x => { x.pid = pid; x.font = 'arabic'; return x; });
      // A NEW PROJECT NEVER KEEPS THE OLD PROJECT'S SOURCE FOLDER: binding the new pid while
      // the tab still held the English folder saved that folder as the Arabic project's own,
      // and both export under the campaign's name, so the Arabic files overwrote the English
      // ones. The old project keeps its folder (dir:<old pid>); rsNextDlg finds the new one.
      try { if (FO && FO.forget) await FO.forget(); } catch (e) {}
      await new Promise(res => setTimeout(res, 60));
      if (this.bindFolder) this.bindFolder();
      if (lang === 'ARB' && StudioBase.ensureFont) StudioBase.ensureFont('arabic').then(() => { try { this.forceUpdate(); } catch (e) {} });
      const by = StudioBase.shareName() || 'Someone', ans = { mode: 'add', by, dd, market, aud, lang, phase };
      const phDir = phase !== phBase(S.rs) ? phN(phase) : '';
      // SAVING INTO THE AD SET CAN BE TRIED AGAIN (2026-12-10, reported). By this point the tab is
      // already the new project (new pid, Arabic) and has left the old link, so a failure here
      // (a picture upload's network error) left a project that saved nowhere — "I save but it
      // doesn't go to the ad set". Try again repeats only this part; dsProject takes over the
      // file the failed run left in the folder.
      const save = async () => {
        if (isDs(dd)) {
          const rs = await this.dsReview(dlg, ans);
          Arch.add(rs.tok.dd, rs.name, rs.product);
        } else {
          const id = await this.shCreateRaw(dlg, by);
          const r = await api('rsadd', { id: dd }, { by, market, aud, lang, sid: id, sum: this.rvSum(this.shPub()), thumb: await this.rvThumb() });
          const bb = ssGet(this.shKey()) || {}; bb.role = 'dd'; bb.rs = r.rs; ssSet(this.shKey(), bb);
        }
        this.shareStart(true);
        dlg.close();
        this.rsNextDlg({ label, arb: arbCopy, ub: ubCopy, oldH, oldIt, newIt: { market, aud, lang, phDir } });
      };
      const attempt = () => save().catch(e => dlg.fail((e.message || String(e)) + ' — ' + label + ' is not in the ad set yet. Try again, or nothing this tab saves reaches it.', isDs(dd) ? attempt : null));
      await attempt();
    } catch (e) { dlg.fail(e.message || String(e)); }
    this._rsNextBusy = null; try { this.rvRender(); } catch (e) {}
  };
  // This tab's project is in an ad set stored on Google Drive: its file there is the saved
  // project, so writeProject (studio-base.js) writes no session .json or Assets/ beside it.
  SP.shInDrive = function () { const S = this._sh; return !!(S && S.rs && isDs(S.id)); };
  // ---- AFTER "MAKE THE ARABIC VERSION" / "CREATE NEXT AUDIENCE" (2026-10-29) ----
  // One dialog for the two things the new project still needs here: its Source folder, and
  // (Arabic) its words in Arabic.
  //
  // THE FOLDER. The new project's files are on Drive at Main/Market/Audience/Language. A browser
  // can only go DOWN from a folder it was given, never up: so when the old Source folder is a
  // folder of the ad set's tree above the new project (the campaign, the market or the
  // audience), the new folder is found under it and adopted — after Google Drive for desktop
  // has synced it down, which can take a while. When the old folder is the English project's own
  // folder (or anything else), one click opens the picker right there, one level from Arabic.
  async function rsFolderFind(oldH, oldIt, newIt, alive) {
    if (!oldH || !oldIt.market) return null;
    const sub = async (h, n) => { try { return await h.getDirectoryHandle(n); } catch (e) { return null; } };
    let path = null;
    if (newIt.phDir && oldH.name !== newIt.phDir && (await sub(oldH, newIt.phDir))) path = [newIt.phDir, newIt.market, newIt.aud, DS_LANG[newIt.lang]];
    else if ((await sub(oldH, oldIt.market)) || (await sub(oldH, newIt.market))) path = [newIt.market, newIt.aud, DS_LANG[newIt.lang]];
    else if (oldH.name === oldIt.market && (await sub(oldH, oldIt.aud))) path = newIt.market === oldIt.market ? [newIt.aud, DS_LANG[newIt.lang]] : null;
    else if (oldH.name === oldIt.aud && newIt.market === oldIt.market && newIt.aud === oldIt.aud) path = [DS_LANG[newIt.lang]];
    if (!path) return null;
    for (let t = 0; t < 60 && alive(); t++) {        // up to 2 minutes for Drive's sync
      let h = oldH;
      for (const n of path) { h = h && (await sub(h, n)); }
      if (h) return h;
      await new Promise(r => setTimeout(r, 2000));
    }
    return null;
  }
  // GOOGLE TRANSLATE, BUILT INTO CHROME: the Translator API (Chrome 138+ on a computer) runs
  // Google's translation model on the device — no key, no account, nothing sent anywhere. The
  // first use downloads the English→Arabic model once. It is a starting point: the content team
  // checks the Arabic at the translation step.
  // WHEN CHROME HAS NO TRANSLATOR (Safari, an iPad, an embedded browser, or one that never
  // answers — 2026-11-05): Google Translate's own web service, one line at a time. This one does
  // send the words to Google, which is what was asked for ("google translate").
  const AR_WEB = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=';
  const arWeb = { translate: async t => {
    const r = await fetch(AR_WEB + encodeURIComponent(t));
    if (!r.ok) throw new Error('Google Translate did not answer (' + r.status + '). Try again, or translate the words by hand.');
    const j = await r.json();
    return ((j && j[0]) || []).map(x => (x && x[0]) || '').join('') || t;
  }, destroy() {} };
  async function arTranslator(onProg) {
    try { return await arChrome(onProg); } catch (e) { return arWeb; }
  }
  async function arChrome(onProg) {
    const T = self.Translator;
    if (!T || !T.create) throw new Error('This browser has no built-in Google Translate. Use Chrome 138 or later on a computer, or translate the words by hand.');
    const lim = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r('timeout'), ms))]);
    const av = await lim(T.availability({ sourceLanguage: 'en', targetLanguage: 'ar' }), 10000);
    if (av === 'timeout') throw new Error('Chrome’s built-in translator did not answer. Use Chrome 138 or later on a computer, or translate the words by hand.');
    if (av === 'unavailable') throw new Error('Chrome’s built-in translator cannot do English to Arabic on this computer.');
    // a translator that never answers (seen in an embedded browser) must not leave the button
    // on "Translating…" for ever: 20s with no answer and no download progress is a failure
    let last = Date.now();
    const made = T.create({ sourceLanguage: 'en', targetLanguage: 'ar', monitor(m) { m.addEventListener('downloadprogress', e => { last = Date.now(); onProg && onProg(e.loaded); }); } });
    return new Promise((res, rej) => {
      const iv = setInterval(() => { if (Date.now() - last > 20000) { clearInterval(iv); rej(new Error('Chrome’s built-in translator did not start. Use Chrome 138 or later on a computer, or translate the words by hand.')); } }, 1000);
      made.then(t => { clearInterval(iv); res(t); }, e => { clearInterval(iv); rej(e); });
    });
  }
  // Every word field of every component the project draws: text (line by line, so manual
  // breaks hold), the price's small label, each tag, each fact's label and value.
  async function arTranslateState(st, tr, onProg) {
    const lists = [];
    if (st.adMode === 'carousel') (st.variants || []).forEach(v => { if (Array.isArray(v.mods)) lists.push(v.mods); });
    else lists.push(st.modules || []);
    const jobs = [], seen = new Map();
    const want = t => /[A-Za-z]/.test(t || '');
    // each line carries its component and field, so Claude writes it to its slot (a heading's
    // length, a button's 2–4 words)
    const put = (get, set, kind, part) => { const t = get(); if (want(t)) jobs.push({ t, set, kind, part }); };
    lists.forEach(mods => mods.forEach(m => {
      if (!m || typeof m !== 'object') return;
      const kind = m.type || '';
      if (typeof m.text === 'string' && m.text) {
        const lines = m.text.split('\n');
        lines.forEach((ln, i) => put(() => ln, v => { lines[i] = v; m.text = lines.join('\n'); }, kind, 'text'));
      }
      if (typeof m.sub === 'string') put(() => m.sub, v => { m.sub = v; }, kind, 'sub');
      if (Array.isArray(m.chips)) m.chips.forEach((c, i) => put(() => String(c || ''), v => { m.chips[i] = v; }, kind, 'chip'));
      if (Array.isArray(m.cols)) m.cols.forEach(c => { if (c && typeof c === 'object') { put(() => c.l, v => { c.l = v; }, kind, 'l'); put(() => c.v, v => { c.v = v; }, kind, 'v'); } });
    }));
    // CLAUDE writes the whole ad in one go (it needs every line to write any of them well)
    if (tr.many && jobs.length) {
      if (onProg) onProg(0.1);
      const out = await tr.many(jobs.map(j => ({ t: j.t.trim(), kind: j.kind, part: j.part })));
      jobs.forEach((j, i) => { const lead = j.t.match(/^\s*/)[0], tail = j.t.match(/\s*$/)[0]; j.set(lead + String(out[i] == null ? j.t.trim() : out[i]).trim() + tail); });
      if (onProg) onProg(1);
      return jobs.length;
    }
    let k = 0;
    for (const j of jobs) {
      const key = j.t.trim();
      if (!seen.has(key)) seen.set(key, await tr.translate(key));
      const lead = j.t.match(/^\s*/)[0], tail = j.t.match(/\s*$/)[0];
      j.set(lead + seen.get(key) + tail);
      if (onProg) onProg(++k / jobs.length);
    }
    return jobs.length;
  }
  // THE ARABIC PROJECT'S WORDS ARE GOOGLE TRANSLATE'S, straight off the layout (2026-11-05): no
  // Arabic copy is pasted or written — whatever the English design says is translated in place,
  // one Undo. Run on its own when "Make the Arabic version" lands, and again from the Ad set
  // tab's Arabic copy card after the English changed. `say(text)` reports progress. Resolves to
  // the number of lines translated; one run at a time.
  // CLAUDE WRITES THE ARABIC (2026-11-11, by request): the layout's English goes to the site's
  // `arcopy` (api/share.py), where Claude writes it under the content team's Arabic copy rules
  // (AR_RULES there: original, natural Arabic for buyers of every Arab nationality, each line to
  // its slot, no invented facts), for the ad set's audience. Anything wrong — no key on the site,
  // not signed in, Claude down — falls back to Google Translate below, and says so.
  function arClaude(ctx) {
    const A = window.providentAccess;
    if (!A || !A.call) return null;
    return { many: async rows => {
      const r = await A.call('arcopy', { lines: rows, aud: ctx.aud || '', project: ctx.project || '', market: ctx.market || '' });
      if (!r || !Array.isArray(r.lines) || r.lines.length !== rows.length) throw new Error('Claude’s answer did not match the layout.');
      return r.lines;
    } };
  }
  SP.arTranslateLayout = function (say) {
    if (this._arRun) return this._arRun;
    const run = (async () => {
      const st = JSON.parse(JSON.stringify(this.shPub()));
      const rs = this._sh && this._sh.rs, it = rs && this.rsItem ? this.rsItem() : null;
      const ctx = { aud: it ? audRoot(it.aud || '') : '', market: (it && it.market) || '', project: (rs && rs.name) || this.state.campaign || '' };
      let n = 0, why = '';
      const cl = arClaude(ctx);
      if (cl) {
        say && say('Claude is writing the Arabic…');
        try { n = await arTranslateState(st, cl, null); this._arBy = 'Claude'; }
        catch (e) { why = (e && e.message) || String(e); }
      }
      if (!cl || why) {
        const st2 = JSON.parse(JSON.stringify(this.shPub())); Object.keys(st).forEach(k => delete st[k]); Object.assign(st, st2);
        const tr = await arTranslator(p => say && say('Downloading Google Translate’s Arabic, once · ' + Math.round(p * 100) + '%'));
        n = await arTranslateState(st, tr, p => say && say((why ? 'Claude could not write it · Google Translate · ' : 'Translating · ') + Math.round(p * 100) + '%'));
        try { tr.destroy && tr.destroy(); } catch (err) {}
        this._arBy = 'Google Translate'; this._arWhy = why;
      } else this._arWhy = '';
      if (n) this.upd(x => { x.modules = st.modules; (x.variants || []).forEach((v, i) => { if (st.variants && st.variants[i] && st.variants[i].mods) v.mods = st.variants[i].mods; }); return x; });
      return n;
    })();
    this._arRun = run;
    const done = () => { this._arRun = null; };
    run.then(done, done);
    return run;
  };
  // ══ CARRY THE DESIGN TO THE OTHER LANGUAGE (2026-11-30, by request) ═══════════════════════════
  // "the english revised design to be carried over to arabic without touching the approved copy …
  // or vice versa". The English and the Arabic of one audience (same market, audience and phase)
  // are a pair: Make the Arabic copied the whole design, so their components share ids. Carrying
  // takes THIS project's design onto the other one and keeps every word the other one has.
  // - DESIGN is everything but the words: the components and their order, style variants, sizes,
  //   clusters, hidden, spacing, floating graphics, Scaling, every size's own layout, the look,
  //   QR placement, co-brand, photos and graphics (re-uploaded into the target's own Assets).
  // - WORDS are the component fields CARRY_WORDS, matched by page (a carousel) and component id,
  //   when the kind is the same. The target keeps its pid, campaign name, typeface, copy history
  //   and the Arabic face of its look; its review status is not touched.
  // - A component only the source has (added, or Turned into another kind) comes with the
  //   source's words and is listed as needing the other language; an Arabic target can have
  //   Claude write those lines only. A component the source removed goes from the target too.
  // Both projects are stored in the Latin frame (Arabic is mirrored when drawn), so no direction
  // needs anything flipped. One save on the target, logged there; Undo puts it back.
  const CARRY_WORDS = ['text', 'sub', 'chips', 'cols', 'f', 'serif'];
  const CARRY_KEEP = ['pid', 'campaign', 'font', 'copyStatus', 'copyLog'];
  const cjs = o => JSON.parse(JSON.stringify(o));
  // the other language of this project's audience, in this phase
  function carryTwin(rs, it) {
    if (!rs || !it) return null;
    const lang = it.lang || 'ENG', ph = phOf(rs, it);
    return (rs.items || []).find(x => x !== it && x.sid && x.market === it.market && x.aud === it.aud && (x.lang || 'ENG') !== lang && phOf(rs, x) === ph) || null;
  }
  // `src` design + `tgt` words. Returns the new state and what happened, part by part.
  function carryMerge(C, src, tgt) {
    const out = cjs(src), car = s => !!(C.isCarousel && C.isCarousel(s));
    CARRY_KEEP.forEach(k => { if (tgt[k] !== undefined) out[k] = cjs(tgt[k]); else delete out[k]; });
    // the look's Arabic face is the Arabic project's choice
    if (out.look && tgt.look) ['fA', 'wA'].forEach(k => { if (tgt.look[k] !== undefined) out.look[k] = tgt.look[k]; });
    // the ad set's QR stamp belongs to the project that took it (rsQrApply)
    if (out.qr && tgt.qr) { if (tgt.qr.rsq !== undefined) out.qr.rsq = tgt.qr.rsq; else delete out.qr.rsq; }
    const wordy = m => m && (C.COPY_TYPES.indexOf(m.type) >= 0 || m.type === 'cust');
    const nameOf = m => m.type === 'cust' ? ((m.spec && (m.spec.name || m.spec.title)) || 'Custom component') : (C.COPY_NAME[m.type] || m.type);
    const specK = m => m.type === 'cust' ? JSON.stringify(((m.spec && m.spec.fields) || []).map(f => f.key)) : '';
    const nTgt = car(tgt) ? (tgt.variants || []).length : 1;
    const tgtList = vi => car(tgt) ? (vi < nTgt ? C.modulesFor(tgt, vi) : []) : (tgt.modules || []);
    const pageL = vi => car(out) ? 'Page ' + (vi + 1) : '';
    const kept = [], added = [], dropped = [], counts = [], done = new Set();
    const fill = (list, tl, vi) => {
      if (!Array.isArray(list) || done.has(list)) return;
      done.add(list);
      const by = {}; (tl || []).forEach(m => { if (m && m.id) by[m.id] = m; });
      list.forEach(m => {
        if (!wordy(m)) return;
        const t = by[m.id];
        if (t && t.type === m.type && specK(t) === specK(m)) {
          const n = k => Array.isArray(m[k]) && Array.isArray(t[k]) && m[k].length !== t[k].length ? k : '';
          const dk = n('chips') || n('cols');
          if (dk) counts.push({ page: pageL(vi), label: nameOf(m), src: m[dk].length, tgt: t[dk].length });
          CARRY_WORDS.forEach(k => { if (t[k] !== undefined) m[k] = cjs(t[k]); else delete m[k]; });
          kept.push({ page: pageL(vi), label: nameOf(m), id: m.id });
        } else added.push({ page: pageL(vi), label: nameOf(m), id: m.id, vi, m });
      });
    };
    if (car(out)) {
      (out.variants || []).forEach((v, vi) => { if (Array.isArray(v.mods)) fill(v.mods, tgtList(vi), vi); });
      // pages with no list of their own draw the shared one
      fill(out.modules || [], (tgt.modules && tgt.modules.length) ? tgt.modules : tgtList(0), 0);
    } else fill(out.modules || [], tgt.modules && !car(tgt) ? tgt.modules : tgtList(0), 0);
    // what the target had that the design no longer draws
    const nOut = car(out) ? (out.variants || []).length : 1;
    for (let vi = 0; vi < Math.max(nTgt, 1); vi++) {
      const ids = new Set((vi < nOut ? (car(out) ? C.modulesFor(out, vi) : out.modules || []) : []).map(m => m.id));
      tgtList(vi).forEach(m => { if (wordy(m) && !ids.has(m.id)) dropped.push({ page: car(tgt) ? 'Page ' + (vi + 1) : '', label: nameOf(m), id: m.id }); });
      if (!car(tgt)) break;
    }
    return { st: out, kept, added, dropped, counts };
  }
  // only the new parts get the other language: Claude first, Google Translate if Claude cannot
  async function carryWriteAr(added, ctx, say) {
    const sub = { adMode: 'single', modules: added.map(a => a.m) };
    let n = 0, by = 'Claude', why = '';
    const cl = arClaude(ctx);
    if (cl) {
      say && say('Claude is writing the Arabic for the new parts…');
      try { n = await arTranslateState(sub, cl, null); }
      catch (e) { why = (e && e.message) || String(e); }
    }
    if (!cl || why) {
      const tr = await arTranslator(null);
      n = await arTranslateState(sub, tr, p => say && say('Google Translate · ' + Math.round(p * 100) + '%'));
      try { tr.destroy && tr.destroy(); } catch (e) {}
      by = 'Google Translate';
    }
    return { n, by, why };
  }
  function carryDlg(o) {
    injectCss();
    const el = document.createElement('div');
    el.className = 'shl-dlg';
    const row = (b, t, bad) => '<div class="rnx-row"><b>' + esc(b) + '</b><span class="rnx-st' + (bad ? ' bad' : '') + '">' + esc(t) + '</span></div>';
    const names = l => l.map(x => (x.page ? x.page + ' · ' : '') + x.label).join(', ');
    el.innerHTML = '<div class="shl-dlg-c" role="dialog" aria-modal="true" aria-labelledby="cry-t"><h2 id="cry-t">' + esc(o.title) + '</h2>' +
      '<p class="shl-lead">' + esc(o.lead) + '</p>' +
      row('Words kept', o.r.kept.length + (o.r.kept.length === 1 ? ' part keeps its ' : ' parts keep their ') + o.tl + ' words, unchanged.') +
      (o.r.added.length ? row('New, no ' + o.tl + ' yet', names(o.r.added) + (o.arb ? '. Claude can write the Arabic for these only.' : '. They come with the Arabic words; write the English for them.')) : '') +
      (o.r.dropped.length ? row('Removed', names(o.r.dropped) + ' — not in this design any more, so taken out of the ' + o.tl + ' too.') : '') +
      (o.r.counts.length ? row('Check', o.r.counts.map(c => (c.page ? c.page + ' · ' : '') + c.label + ': this design has ' + c.src + ', the ' + o.tl + ' keeps its ' + c.tgt).join('; ') + '.') : '') +
      row('Review', o.copy ? 'The ' + o.tl + ' stays approved' + (o.r.added.length ? ' — reopen its check afterwards for the new parts.' : '.') : 'Its step stays where it is.') +
      (o.arb && o.r.added.length ? '<label class="cry-w" style="display:flex;gap:8px;align-items:center;padding:12px 0 0;font:400 13px/1.5 var(--ps-font);color:var(--ps-ink)"><input type="checkbox" checked> Write the Arabic for the new parts</label>' : '') +
      '<p class="shl-st" aria-live="polite"></p>' +
      '<div class="shl-acts"><button class="p-ghost" type="button" data-a="no">Cancel</button><button class="p-btn shl-go" type="button" data-a="go">' + esc(o.btn) + '</button></div></div>';
    document.body.appendChild(el);
    const $ = q => el.querySelector(q);
    let res;
    const p = new Promise(r => { res = r; });
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return;
      if (b.dataset.a === 'no') { el.remove(); res(null); }
      else if (b.dataset.a === 'go') { const w = $('.cry-w input'); res({ write: !!(w && w.checked) }); }
    });
    el.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('.shl-go').disabled) { el.remove(); res(null); } });
    setTimeout(() => { const g = $('.shl-go'); if (g) g.focus(); }, 0);
    return {
      answer: p,
      busy: t => { $('.shl-st').textContent = t; el.querySelectorAll('.shl-acts button').forEach(b => { b.disabled = true; }); },
      done: (t, acts) => {
        $('.shl-st').textContent = t; $('.shl-st').classList.remove('bad');
        const f = $('.shl-acts');
        f.innerHTML = (acts || []).map((a, i) => '<button type="button" class="p-ghost" data-x="' + i + '">' + esc(a.label) + '</button>').join('') + '<button type="button" class="p-btn" data-x="close">Done</button>';
        f.onclick = async e => {
          const b = e.target.closest('button'); if (!b) return;
          if (b.dataset.x === 'close') { el.remove(); return; }
          const a = acts[+b.dataset.x]; if (!a) return;
          if (a.close) el.remove();
          await a.run(b);
        };
        f.querySelector('.p-btn').focus();
      },
      fail: t => { $('.shl-st').textContent = t; $('.shl-st').classList.add('bad'); const f = $('.shl-acts'); f.innerHTML = '<button type="button" class="p-btn">Close</button>'; f.querySelector('button').onclick = () => el.remove(); },
      close: () => el.remove()
    };
  }
  // put the target's photos in step with this tab's: a slot whose picture differs is uploaded into
  // the target's own store; a slot the design no longer uses is cleared. The ad set's QR stays the
  // target's. Returns the save's `imgs` map, and the target's old pictures (for Undo).
  async function carryPhotos(eng, tsid, timgs, say) {
    const C = IS(), map = {}, old = {}, mine = {};
    (eng.shSlots ? eng.shSlots() : []).forEach(sl => { const r = C && C.getRec ? C.getRec(sl) : null; if (r && r.u) mine[sl] = r; });
    const skip = sl => sl === 'adstudio-qr';
    // the same picture is known by the hash its own project stored it under (a picture pulled from
    // the store serialises differently here, so hashing this tab's copy would call it new)
    const own = (eng._sh && eng._sh.imgs) || {}, same = sl => timgs[sl] && (timgs[sl].h === own[sl] || timgs[sl].h === fnv(JSON.stringify(mine[sl])));
    const up = Object.keys(mine).filter(sl => !skip(sl) && !same(sl));
    const gone = Object.keys(timgs).filter(sl => !skip(sl) && !mine[sl]);
    // the target's own pictures are kept in memory first: uploading reuses its file names
    await pool(up.concat(gone).filter(sl => timgs[sl]), 3, async sl => { try { const r = await fetchRec(tsid, timgs[sl]); if (r) old[sl] = r; } catch (e) {} });
    let k = 0;
    for (const sl of up) { say && say('Copying the pictures · ' + (++k) + ' of ' + up.length); map[sl] = await putRec(tsid, sl, mine[sl]); }
    gone.forEach(sl => { map[sl] = null; });
    return { map, old, n: up.length + gone.length };
  }
  // a variant's video background is a file in the source project's Assets: the target gets its own
  async function carryClips(src, tgt, tsid, say) {
    if (!isDs(tsid)) return;
    const tv = tgt.variants || [];
    for (let vi = 0; vi < (src.variants || []).length; vi++) {
      const v = src.variants[vi], f = v && v.bgClip && v.bgClip.f;
      if (!f || (tv[vi] && tv[vi].bgClip && tv[vi].bgClip.f === f)) continue;
      say && say('Copying the video background…');
      const blob = await dsClipGet(f), m = await dsClipPut(tsid, vi, blob);
      if (m && m.id) v.bgClip = Object.assign({}, v.bgClip, { f: m.id });
    }
  }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__carryMerge = carryMerge;   // a test handle, local only (as __rv)
  SP.carryOn = function () {
    const S = this._sh, rs = S && S.rs, it = rs ? this.rsItem() : null;
    return this.shApp() === 'provident-ad-studio' && rs && rs.tok && rs.tok.dd && it && !isPost(rs) ? carryTwin(rs, it) : null;
  };
  SP.carryDesign = async function () {
    const S = this._sh, rs = S && S.rs, it = rs ? this.rsItem() : null, tw = this.carryOn();
    if (!tw || this._carryBusy) return;
    const C = this.constructor, arb = (tw.lang || 'ENG') === 'ARB', tl = arb ? 'Arabic' : 'English', fl = arb ? 'English' : 'Arabic';
    const title = 'Carry this design to the ' + tl;
    this._carryBusy = true; this.adtRender && this.adtRender();
    let dlg = null;
    try {
      // the design that goes is the latest one: anything waiting to save goes first
      const pend = () => S.busy || canon(this.shPub()) !== S.baseS || S.dirty.size > 0;
      for (let i = 0; i < 40 && pend(); i++) { if (!S.busy) await this.shSave(); else await new Promise(r => setTimeout(r, 250)); if (pend()) await new Promise(r => setTimeout(r, 250)); }
      if (isDs(tw.sid)) await window.providentDrive.signIn();
      let d = await api('get', { id: tw.sid });
      if (!d || !d.state) throw new Error('The ' + tl + ' project could not be read.');
      const prev = cjs(d.state), src = this.shPub();
      let r = carryMerge(C, src, this.shNorm(d.state));
      dlg = carryDlg({ title, tl, arb, r, copy: !!tw.copy, btn: 'Carry the design',
        lead: 'The ' + tl + ' project (' + [tw.market, tw.aud].filter(Boolean).join(' · ') + ') takes this ' + fl + ' design: layout, styles, sizes, Scaling and pictures. Its own words are not touched.' });
      const ans = await dlg.answer;
      if (!ans) return;
      const say = t => dlg.busy(t);
      say('Reading the ' + tl + '…');
      let pics = null, wrote = null;
      const wroteW = {};
      for (let tries = 0; tries < 4; tries++) {
        if (tries) { d = await api('get', { id: tw.sid }); r = carryMerge(C, src, this.shNorm(d.state)); }
        if (!pics) pics = await carryPhotos(this, tw.sid, d.imgs || {}, say);
        await carryClips(r.st, d.state, tw.sid, say);
        // the new parts' Arabic is written once; a retry after someone else's save reuses it
        if (arb && ans.write && r.added.length && !wrote) {
          wrote = await carryWriteAr(r.added, { aud: audRoot(tw.aud || ''), market: tw.market || '', project: rs.name || src.campaign || '' }, say);
          r.added.forEach(a => { wroteW[a.id] = {}; CARRY_WORDS.forEach(k => { if (a.m[k] !== undefined) wroteW[a.id][k] = cjs(a.m[k]); }); });
        } else r.added.forEach(a => { if (wroteW[a.id]) Object.assign(a.m, cjs(wroteW[a.id])); });
        say('Saving the ' + tl + '…');
        const by = StudioBase.shareName() || 'Designer';
        const text = 'Carried the design from the ' + fl + ' (' + r.kept.length + ' kept' + (r.added.length ? ', ' + r.added.length + ' new' : '') + (r.dropped.length ? ', ' + r.dropped.length + ' removed' : '') + ')';
        try {
          const sv = await api('save', { id: tw.sid }, { base: d.rev || 0, state: r.st, by, changes: [{ kind: 'design', page: '', text }], imgs: pics.map, sum: this.rvSum(r.st), rid: rs.rid });
          d.rev = sv.rev;
          break;
        } catch (e) { if (!e.stale || tries === 3) throw e; }
      }
      // the target's preview on Status and the PM link, drawn from its new state and pictures
      try {
        const own = {}, C2 = IS(), q = rs.qr;
        (this.shSlots ? this.shSlots() : []).forEach(sl => { const x = C2 && C2.getRec ? C2.getRec(sl) : null; if (x && x.u && sl !== 'adstudio-qr') own[sl] = x; });
        if (q && q.u) own['adstudio-qr'] = { u: q.u, s: 1, x: 0, y: 0 };
        const th = await this.rvThumb(r.st, own);
        if (th) await api('thumb', { id: tw.sid }, { thumb: th, v: THUMB_V, sum: this.rvSum(r.st) });
      } catch (e) {}
      const acts = [{ label: 'Open the ' + tl, run: () => { window.open(rsLink(tw.sid), '_blank', 'noopener'); } }];
      if (r.added.length && tw.copy) acts.push({ label: arb ? 'Reopen translation check' : 'Reopen copy check', close: true, run: () => this.rvStep('copy-open:' + tw.sid) });
      acts.push({ label: 'Undo', run: async b => {
        b.disabled = true; dlg.busy('Putting the ' + tl + ' back…');
        try {
          const cur = await api('get', { id: tw.sid }), back = {};
          for (const sl of Object.keys(pics.map)) back[sl] = pics.old[sl] ? await putRec(tw.sid, sl, pics.old[sl]) : null;
          await api('save', { id: tw.sid }, { base: cur.rev || 0, state: prev, by: StudioBase.shareName() || 'Designer', changes: [{ kind: 'design', page: '', text: 'Undid the design carried from the ' + fl }], imgs: back, sum: this.rvSum(prev), rid: rs.rid });
          dlg.done('The ' + tl + ' is back as it was.', []);
        } catch (e) { dlg.fail('Could not put it back: ' + (e.message || e)); }
      } });
      dlg.done('Done. The ' + tl + ' has this design' + (pics.n ? ', and ' + pics.n + (pics.n === 1 ? ' picture' : ' pictures') + ' changed' : '') + '.' +
        (wrote ? ' ' + wrote.by + ' wrote the Arabic for ' + r.added.length + (r.added.length === 1 ? ' new part' : ' new parts') + (wrote.why ? ' — Claude could not (' + wrote.why + ')' : '') + '. Check it before the translation check.' : r.added.length ? ' ' + r.added.length + (r.added.length === 1 ? ' new part needs' : ' new parts need') + ' its ' + tl + '.' : ''), acts);
      this.shPoll(true);
    } catch (e) {
      const m = (e && e.message) || String(e);
      if (dlg) dlg.fail(m); else busyDlg(title, '').fail(m);
    } finally { this._carryBusy = false; this.adtRender && this.adtRender(); }
  };
  SP.rsNextDlg = function (o) {
    injectCss();
    const FO = window.providentFolder, el = document.createElement('div');
    el.className = 'shl-dlg';
    const lang = DS_LANG[o.newIt.lang] || 'English';
    el.innerHTML = '<div class="shl-dlg-c" role="dialog" aria-modal="true" aria-labelledby="rnx-t">' +
      '<h2 id="rnx-t">This tab is now ' + esc(o.label) + '</h2>' +
      '<p class="shl-lead">' + (o.arb ? 'A copy of the design, in the Arabic typeface. The English project stays as it was.'
        : o.ub ? 'A copy of the branded design, on the unbranded look. The branded project stays as it was. Fill its own words from the copy in the Ad set tab.'
        : 'A new, blank project — fill its words from the copy in the Ad set tab.') + '</p>' +
      '<div class="rnx-row" data-r="folder"><b>Source folder</b><span class="rnx-st"></span><div class="rnx-act"></div></div>' +
      (o.arb ? '<div class="rnx-row" data-r="tr"><b>Arabic words</b><span class="rnx-st">Claude is writing the Arabic…</span><div class="rnx-act"><button class="p-btn" type="button" data-a="tr">Write the Arabic</button></div></div>' : '') +
      '<div class="shl-acts"><button class="p-ghost" type="button" data-a="close">Done</button></div></div>';
    document.body.appendChild(el);
    const $ = q => el.querySelector(q), row = r => $('[data-r="' + r + '"]');
    const say = (r, t, bad) => { const x = row(r).querySelector('.rnx-st'); x.textContent = t; x.classList.toggle('bad', !!bad); };
    const acts = (r, html) => { row(r).querySelector('.rnx-act').innerHTML = html || ''; };
    let alive = true, picked = false;
    const close = () => { alive = false; el.remove(); this.forceUpdate(); };
    const adopt = async h => { picked = true; await FO.adopt(h); this.forceUpdate(); say('folder', h.name + ' — saves and exports go here.'); acts('folder', ''); };
    const ask = (why) => {
      say('folder', why);
      acts('folder', '<button class="p-ghost" type="button" data-a="pick">Choose the ' + esc(lang) + ' folder…</button>');
    };
    // the folder
    if (!FO || !FO.supported) say('folder', 'This browser cannot set one — exports are downloaded.');
    else if (!o.oldH) say('folder', 'None yet. Set one from the top bar when you save.');
    else {
      say('folder', 'Looking for ' + [o.newIt.market, o.newIt.aud, lang].join(' / ') + ' under “' + o.oldH.name + '”…');
      rsFolderFind(o.oldH, o.oldIt, o.newIt, () => alive && !picked).then(h => {
        if (!alive || picked) return;
        if (h) adopt(h);
        else ask('“' + o.oldH.name + '” is the ' + ((DS_LANG[o.oldIt.lang] || 'old') + ' project’s') + ' folder, so it is not used here. Choose ' + [o.newIt.market, o.newIt.aud, lang].join(' / ') + ' — once Google Drive has synced it to this computer.');
      });
    }
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'close') return close();
      if (b.dataset.a === 'pick') {
        let h = null;
        try { h = await window.showDirectoryPicker({ mode: 'readwrite', startIn: o.oldH || 'documents' }); }
        catch (err) { if (err && err.name === 'AbortError') return; try { h = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (e2) { return; } }
        if (o.oldH && h && (await o.oldH.isSameEntry(h).catch(() => false))) return say('folder', 'That is the ' + (DS_LANG[o.oldIt.lang] || 'old') + ' project’s folder — its files would be overwritten. Choose the ' + lang + ' folder.', true);
        return adopt(h);
      }
      if (b.dataset.a === 'tr') trNow(b);
    });
    // the Arabic words are the layout's English through Google Translate: start at once
    const trNow = async b => {
      if (b) { b.disabled = true; b.textContent = 'Writing…'; }
      try {
        const n = await this.arTranslateLayout(t => alive && say('tr', t));
        if (!alive) return;
        say('tr', n ? (this._arBy === 'Claude' ? 'Claude wrote ' + n + (n === 1 ? ' line' : ' lines') + ' of Arabic' : 'Translated ' + n + (n === 1 ? ' line' : ' lines') + ' with Google Translate' + (this._arWhy ? ' (Claude could not: ' + this._arWhy + ')' : '')) + ' — check them before sending for the translation check.' : 'There were no English words to translate.');
        acts('tr', '');
      } catch (err) {
        if (!alive) return;
        say('tr', err.message || String(err), true);
        acts('tr', '<button class="p-btn" type="button" data-a="tr">Try again</button>');
      }
    };
    if (o.arb) trNow(el.querySelector('[data-a="tr"]'));
  };
  // After the home page's "Start the campaign": the new project names itself and opens the ad
  // set dialog with everything filled in — one click, which Google's sign-in needs anyway.
  SP.rsPlanCheck = function () {
    let g = null; try { g = JSON.parse(localStorage.getItem(PLAN_GO) || 'null'); } catch (e) {}
    if (!g || !g.plan || Date.now() - (g.at || 0) > 180000) return;
    if (this.state.screen !== 'editor') return;   // the new project opens in the editor; anywhere else, wait for it
    try { localStorage.removeItem(PLAN_GO); } catch (e) {}
    if (g.pid && g.pid !== this.state.pid) return;
    if (g.plan.name && !this.state.campaign) this.upd(x => { x.campaign = g.plan.name; return x; });
    setTimeout(() => this.reviewCreate({ plan: g.plan }), 600);
  };
  const STEP_LABELS = ['Design', 'ENG copy check', 'Translation', 'Done'];
  // THE TASKS A PROJECT CAN BE SENT TO (2026-11-16): design and copy are the review's own steps
  // (it.design / it.copy); the others are kept as it.task = { k, by, at }, read through taskOf
  const TASK_L = { design: 'Design', copy: 'Copy check', arabic: 'Arabic', animated: 'Animated', video: 'MVP video', done: 'Done' };
  const taskOf = it => it && it.task && TASK_L[it.task.k] && it.task.k !== 'design' && it.task.k !== 'copy' ? it.task.k : '';
  // THE MINIMUM DELIVERABLES of a design: the Static and the Animated version, in English and in
  // Arabic where the audience has Arabic. Static is read off the projects.
  // COUNTED, NOT TICKED (2026-12-04, by request: "shouldnt it be included here? then it auto updates
  // what deliverables are ready on this adset?"). Animated is read off the design's Animated badge
  // (`an`: sid → true, from each project's sum.anim); a hand mark (rs.dl[audience key]['anim-ENG'])
  // is kept only for a design animated outside PDS, set from the tile's ⋯ menu. The MVP video is NOT
  // a design's deliverable any more: there is one per campaign, in English only (the rule of
  // 2026-11-21), done once a video is in the ad set's MVP video section (dlVid). Old video ticks
  // in rs.dl are left where they are and read by nothing.
  const DL_L = { 'static': 'Static', anim: 'Animated' }, DL_IDS = ['anim-ENG', 'anim-ARB'];
  function dlRows(rs, a, an) {
    const tick = ((rs && rs.dl) || {})[a.key] || {}, sent = it => !!it && (!!it.design || taskOf(it) === 'done');
    const anOf = l => !!an && (a.items || []).some(it => an[it.sid] && (l === 'ARB' ? it.lang === 'ARB' : it.lang !== 'ARB'));
    return ['static', 'anim'].map(k => ({ k, label: DL_L[k], cells: ['ENG', 'ARB'].map(l => {
      if (l === 'ARB' && a.engOnly) return { na: true };
      if (k === 'static') return { auto: true, on: sent(l === 'ARB' ? a.arb : a.eng) };
      const t = tick[k + '-' + l], au = anOf(l);
      return { id: k + '-' + l, on: au || !!t, auto: au, hand: !!t, by: t && t.by };
    }) }));
  }
  // the campaign's one MVP video (English only): done once the MVP video section holds a video
  const dlVid = rs => vidList(rs).length > 0;
  // the audience's checklist: what is delivered and what is still missing (it blocks nothing)
  function dlCardHtml(rs, a, can) {
    const rows = dlRows(rs, a), c = dlCount(rows);
    const cell = x => x.na ? '<span class="dlv-c" data-na="1">Not needed</span>'
      : x.auto || !can ? '<span class="dlv-c"' + (x.on ? ' data-on="1"' : '') + '>' + (x.on ? PICO.tick + 'Done' : 'Missing') + '</span>'
        : '<button type="button" class="dlv-c" aria-pressed="' + x.on + '"' + (x.on ? ' data-on="1"' : '') + ' data-dl="' + x.id + '" data-dlk="' + esc(a.key) + '" title="' + esc(x.on ? 'Ticked by ' + (x.by || 'someone') + '. Click to untick.' : 'Click when it is delivered') + '">' + (x.on ? PICO.tick + 'Done' : 'Missing') + '</button>';
    return '<section class="adt-card adt-dl"><div class="adt-ch"><h3>Deliverables <s>' + c.on + ' of ' + c.n + '</s></h3></div>' +
      '<div class="dlv"><div class="dlv-r dlv-h"><span></span><span>English</span><span>Arabic</span></div>' +
      rows.map(r => '<div class="dlv-r"><b>' + r.label + '</b>' + r.cells.map(cell).join('') + '</div>').join('') + '</div></section>';
  }
  const dlCount = rows => { const c = rows.flatMap(r => r.cells).filter(x => !x.na); return { on: c.filter(x => x.on).length, n: c.length }; };
  const day = ms => ms ? new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const dayS = ms => ms ? new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'short' }) : '';
  const itemLabel = (it, rs) => (rs ? phPre(rs, it) : '') + ([it.market, it.aud, it.lang].filter(Boolean).join(' · ') || 'Project');
  const casFile = () => encodeURIComponent(StudioBase.SESSIONS['provident-ad-studio'].file);
  const rsLink = id => StudioBase.linkBase() + '/' + casFile() + '#share=' + id;

  // Each audience, its ENG and ARB projects and its four steps — the one derivation every
  // surface reads, so the panel, the header and the archive cannot disagree.
  function rsAuds(rs) {
    const map = new Map();
    ((rs && rs.items) || []).forEach(it => {
      // an audience is one per PHASE: Launch · Local · Family and Teaser · Local · Family are two
      const ph = phOf(rs, it), k = it.market || it.aud ? ph + '|' + it.market + '|' + it.aud : 'p:' + it.sid;
      if (!map.has(k)) map.set(k, { key: k, phase: ph, market: it.market || '', aud: it.aud || '', label: phPre(rs, it) + ([it.market, it.aud].filter(Boolean).join(' · ') || 'Project'), eng: null, arb: null, items: [] });
      const a = map.get(k); a.items.push(it);
      if (it.lang === 'ARB') a.arb = a.arb || it; else a.eng = a.eng || it;
    });
    const mo = m => { const i = MARKETS.indexOf(m); return i < 0 ? 9 : i; };
    const phO = phList(rs), po = p => phO.indexOf(p);
    const out = [...map.values()].sort((x, y) => po(x.phase) - po(y.phase) || mo(x.market) - mo(y.market) || x.aud.localeCompare(y.aud));
    const cells = out.length ? rsCells(rs) : [];
    out.forEach(a => {
      const cl = cells.find(c => c.market === a.market && c.aud === a.aud);
      a.engOnly = !!((rs && rs.eng_only) || {})[a.market + '|' + a.aud] || !!(cl && cl.arb && !arbIn(cl, a.phase) && !a.arb)
        // an unbranded version whose branded audience has no Arabic has none either; nor a further design
        || !!(a.aud !== audRoot(a.aud) && cl && !cl.arb && !a.arb);
      a.phOff = a.engOnly && !!(cl && cl.arb);
      const e = a.eng, r = a.arb;
      const d1 = !!(e && e.design), d2 = !!(e && e.copy), d3 = a.engOnly || !!(r && r.design && r.copy);
      // THE TASK THE DESIGNER PICKED says where the work is, over the derived steps: an audience is
      // done when its sign-offs are and nothing was sent on since, or when every project was sent to Done
      const tks = a.items.filter(x => taskOf(x) && taskOf(x) !== 'done');
      a.done = (d1 && d2 && d3 && !tks.length) || (!!e && a.items.every(x => taskOf(x) === 'done'));
      a.steps = [
        { label: STEP_LABELS[0], s: d1 ? 'done' : 'cur', sub: !e ? 'No English project yet' : d1 ? 'Done · ' + e.design.by + ' · ' + dayS(e.design.at) : 'In progress' },
        { label: STEP_LABELS[1], s: d2 ? 'done' : d1 ? 'cur' : 'pend', sub: d2 ? 'Approved · ' + e.copy.by + ' · ' + dayS(e.copy.at) : d1 ? withWho(e, 'content team') : 'After the design' },
        { label: STEP_LABELS[2], s: d3 ? 'done' : d2 ? 'cur' : 'pend',
          sub: a.engOnly ? 'Not needed' : d3 ? 'Approved · ' + r.copy.by + ' · ' + dayS(r.copy.at) : !r ? 'Waiting for the Arabic version' : !r.design ? 'Arabic being laid out' : 'Arabic ' + withWho(r, 'content team').replace(/^With/, 'with') },
        { label: STEP_LABELS[3], s: a.done ? 'done' : 'pend', sub: a.done ? 'Ready to run' : 'Not yet' }
      ];
      a.at = a.done ? Math.max(0, ...a.items.flatMap(x => [x.design, x.copy, x.task]).filter(Boolean).map(v => v.at || 0)) : 0;
      a.now = !a.done ? a.steps.find(x => x.s !== 'done') || a.steps[3] : null;
      const tk = !a.done && tks.sort((x, y) => y.task.at - x.task.at)[0];
      if (tk) a.now = { label: TASK_L[taskOf(tk)], s: 'cur', sub: withWho(tk, 'designers'), task: taskOf(tk) };
    });
    return out;
  }
  function rsOverall(auds) {
    const n = auds.length, cnt = i => auds.filter(a => a.steps[i].s === 'done').length;
    const steps = STEP_LABELS.map((l, i) => {
      const k = cnt(i);
      return { label: l, s: n && k === n ? 'done' : (i === 0 || cnt(i - 1) > 0 || k > 0) && n ? 'cur' : 'pend', sub: n ? k + ' of ' + n + (n === 1 ? ' audience' : ' audiences') : 'No audiences yet' };
    });
    const ready = n > 0 && cnt(3) === n;
    if (ready) steps[3].sub = 'Package ready';
    return { steps, ready, done: cnt(3), n, at: ready ? Math.max(...auds.map(a => a.at)) : 0 };
  }
  // LAUNCHED: while every phase with projects is live (rs.live, written by rslaunch) the ad set
  // has left the queue and the board; the latest launch, or null
  function rsLive(rs) {
    const lv = (rs && rs.live) || {}, phs = [...new Set(rsAuds(rs).map(a => a.phase))];
    if (!phs.length || phs.some(k => !lv[k])) return null;
    return phs.map(k => lv[k]).sort((a, b) => b.at - a.at)[0];
  }
  // A row of steps, each centred over its own label (compact: a vertical list for the panel).
  // THE STEPS AN AUDIENCE REALLY HAS (2026-11-27, branch home/streamline; the user, on CAS's Ad set
  // tab: "I feel it's not working as intended"). rsAuds marks Translation 'done' for an audience
  // with no Arabic, so the tab drew it with a tick before anything had happened. Where a person
  // reads the steps (the tab's stepper and tiles, the top bar's segments) that step is left out.
  const stepsOf = a => a ? a.steps.filter((x, i) => !(i === 2 && a.engOnly)) : [];
  function stepperHtml(steps, compact, bare) {
    const tick = '<svg viewBox="0 -960 960 960"><path d="M382-354 734-706q12-12 28-12t28 12q12 12 12 28t-12 28L410-270q-12 12-28 12t-28-12L170-454q-12-12-11.5-28t12.5-28q12-12 28-12t28 12l155 156Z"/></svg>';
    return '<ol class="rv-st' + (compact ? ' rv-st-c' : '') + (bare ? ' rv-st-b' : '') + '" style="--n:' + steps.length + '" aria-label="Review progress">' + steps.map(x =>
      '<li data-s="' + x.s + '"' + (bare && x.sub ? ' title="' + esc(x.label + ' — ' + x.sub) + '"' : '') + '><i class="rv-dot">' + (x.s === 'done' ? tick : '') + '</i><b>' + esc(x.label) + '</b>' + (bare ? '' : '<s>' + esc(x.sub || '') + '</s>') + '</li>').join('') + '</ol>';
  }
  // an "i" that carries the explanation a surface would otherwise print
  const infoHtml = t => t ? '<span class="rv-i" tabindex="0" role="img" title="' + esc(t) + '" aria-label="' + esc(t) + '">i</span>' : '';
  // four short segments, one per step; each says what it is in its tooltip
  const segHtml = steps => '<span class="rv-seg" role="img" aria-label="' + esc(steps.map(x => x.label + ': ' + (x.s === 'done' ? 'done' : x.s === 'cur' ? 'now' : 'not yet')).join(', ')) + '">' +
    steps.map(x => '<i data-s="' + x.s + '" title="' + esc(x.label + (x.sub ? ' — ' + x.sub : '')) + '"></i>').join('') + '</span>';
  // where a review is now, as one line you can read at a glance: step n of 4, its name, the bar
  function nowHtml(steps, done, info) {
    const i = done ? steps.length - 1 : Math.max(0, steps.findIndex(x => x.s !== 'done'));
    return '<div class="rv-now" data-s="' + (done ? 'done' : 'prog') + '"><span class="rv-k">' + (done ? 'Ready to run' : 'Step ' + (i + 1) + ' of ' + steps.length) + '</span>' +
      '<div class="rv-now-t"><b>' + esc(done ? 'Done' : steps[i].label) + '</b>' + infoHtml(info) + '</div>' + segHtml(steps) + '</div>';
  }
  const pillHtml = (ready, label) => '<span class="rv-pill" data-s="' + (ready ? 'ready' : 'prog') + '">' + esc(label || (ready ? 'Package ready' : 'In progress')) + '</span>';
  const LINK_ROWS = [
    ['dd', 'Designer', 'Opens this ad set’s page in Status. Every project opens in the full studio from there.'],
    ['ct', 'Content team', 'The words of every project beside its images. Approve the English copy and the translation.'],
    ['pm', 'Performance marketing', 'Every project’s images, always the latest. Download each audience when it is done.']
  ];
  // ONE ADDRESS, THE APP (2026-11-27, branch home/streamline, by request: "team links is what made
  // them confused, I want them to go to my app and see everything there, no more needing to send
  // them multiple links"). The three per-team links are not shown or copied anywhere any more.
  // Each person signs in to the home and finds the ad set under My work; the buttons there (Check
  // the copy, Open the package) still carry their team's token. Where a panel used to list the
  // three links it says so, with the app's address to copy once.
  const appLink = () => StudioBase.linkBase() + '/index.html';
  function linkRows() {
    const link = appLink();
    return '<div class="rv-lk"><div class="rv-lk-t"><b>Everyone opens it in the app</b><s>They sign in and find this ad set under My work. There are no separate links to send.</s></div><div class="rv-lk-r"><input class="p-in" readonly value="' + esc(link) + '" aria-label="The app’s address"><button type="button" class="p-ghost" data-copy="' + esc(link) + '">Copy</button></div></div>';
  }
  // the designer's bypass, asked once: it skips the content team, so it says so
  const POST_SEND_Q = 'Send this post to the social media manager?\n\nIt skips the copy check: the post is ready to download and publish. The log says you sent it.';
  const POST_DONE_Q = 'Mark this post done?\n\nIt skips the designer and the copy check and goes straight to Ready to publish. The log says you marked it.';
  const APPROVE_Q = l => 'Mark ' + (l || 'this project') + ' approved without the content team?\n\nUse this for an ad that was already signed off outside the review. It goes straight to approved, and the log says you marked it.';
  // a project as the content team sees it: "Local · Family · English"
  const ctLabel = (it, rs) => (rs ? phPre(rs, it) : '') + ([it.market, it.aud, it.lang === 'ARB' ? 'Arabic' : it.lang ? 'English' : ''].filter(Boolean).join(' · ') || 'Project');
  // where one project stands for the content team: waiting for their check, approved, or still
  // with the designer (they can edit it, but there is nothing to approve yet)
  function ctState(it) {
    const arb = it.lang === 'ARB';
    if (it.copy) return { k: 'done', dot: 'done', word: 'Approved', when: dayS(it.copy.at),
      title: arb ? 'Translation approved' : 'English copy approved', sub: 'Approved by ' + it.copy.by + ' · ' + dayS(it.copy.at) + '. Reopen it to change the words again.' };
    if (it.design) return { k: 'todo', dot: 'prog', word: 'To check', when: '',
      title: arb ? 'Check the Arabic translation' : 'Check the English copy',
      sub: 'Sent by ' + it.design.by + (it.to ? ' to ' + (toMine(it) ? 'you' : toName(it)) : '') + ' · ' + dayS(it.design.at) + (it.ext ? '. Made outside CAS: read the words in the images below, then approve or send it back.' : '. Change the words below — the previews follow as you type — then approve.') };
    return { k: 'wait', dot: 'wait', word: 'With the designer', when: '', title: 'With the designer',
      sub: it.ext ? 'Made outside CAS. You can approve once the designer sends it to you.' : arb ? 'The Arabic is still being laid out. You can edit the words now, and approve once it is sent to you.' : 'The design is still in progress. You can edit the words now, and approve once it is sent to you.' };
  }
  // A signed-in content team member checks one language (access.js: cten / ctar); a link opened
  // with no sign-in, or the older 'ct' role, approves either.
  function ctLangOk(it) {
    let c = null; try { c = window.providentAccess && window.providentAccess.now().copy; } catch (e) {}
    return !c || (c === 'ar') === (it && it.lang === 'ARB');
  }
  // WHO A STEP IS WITH (2026-10-30): it.to is the person the last hand-off named (access.js's
  // picker). Unassigned, it is with the whole team.
  function myEmail() { try { const n = window.providentAccess && window.providentAccess.now(); if (n && n.email) return n.email; } catch (e) {} const w = StudioBase.shareWho && StudioBase.shareWho(); return w && w.email ? String(w.email).toLowerCase() : ''; }
  // FIRST NAMES ON EVERY HAND-OFF (2026-11-23, by request: "just mention their first names, the same
  // site wide"): who a project or ticket is with reads "with Fatemaelzahraa", not the full name. The
  // Activity log keeps full names: it is the record of who did what.
  const firstName = (name, email) => String(name || '').trim().split(/\s+/)[0] || String(email || '').split('@')[0];
  const toName = it => it && it.to ? firstName(it.to.name, it.to.email) : '';
  const toMine = it => !it || !it.to || !it.to.email || !myEmail() || it.to.email === myEmail();
  const withWho = (it, team) => it && it.to ? 'With ' + (it.to.email === myEmail() ? 'you' : toName(it)) : 'With the ' + team;
  async function handOffFor(rs, it, act, opt) {
    const A = window.providentAccess;
    if (!A || !A.handOff) return { em: myEmail() || undefined };
    return A.handOff(rs, it, act, opt);
  }
  // THE RECEIPT OF A HAND-OFF (2026-11-21, /impeccable critique): the last step this project was
  // sent on — what, by whom, when and who has it — read from the ad set's history, so it stays in
  // view after the flash is gone, on the Ad set tab and on the ad set page alike
  function lastSend(rs, it) {
    if (!rs || !it) return null;
    const h = (rs.hist || []).filter(x => x.sid === it.sid && (x.act === 'design-done' || x.act === 'design-open' || /^task-/.test(x.act))).sort((x, y) => (x.at || 0) - (y.at || 0)).pop();
    if (!h) return null;
    const k = h.act === 'design-done' ? 'copy' : h.act === 'design-open' ? 'design' : h.act.slice(5);
    if (k !== 'copy' && k !== 'design' && taskOf(it) !== k) return null;
    const t = new Date(h.at || 0), today = new Date().toDateString() === t.toDateString();
    const when = today ? t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : dayS(h.at) + ', ' + t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const what = k === 'copy' ? (it.lang === 'ARB' ? 'Translation check' : 'Copy check') : TASK_L[k] || 'the next step';
    return { k, what, by: h.by || '', when, who: k === 'done' ? '' : it.to ? (it.to.email === myEmail() ? 'you' : toName(it)) : '',
      note: it.note && it.note.at === h.at ? it.note.t : '', undo: canUndo(it, h) ? h.at : 0 };
  }
  // UNDO IS OFFERED (2026-11-21, by request) to the person who sent it, while the project has not
  // moved on and the store's window (UNDO_MS) has a minute left; the store checks again
  function canUndo(it, h) {
    const u = it && it.undo;
    if (!u || (h && (u.at !== h.at || u.act !== h.act))) return false;
    return u.by === dsWho(StudioBase.shareName() || 'Someone') && Date.now() - u.at < UNDO_MS - 60000;
  }
  window.providentHandOff = handOffFor;
  // SEND TO COPY CHECK TELLS ROAM (2026-11-09): a CAS ad set project sent to the content team
  // posts to Paid Ads Hub through the server (api/share.py op roamnote, which holds the key).
  // After the step has saved, and never in its way: a note that fails only says so.
  // A REOPENED CHECK TELLS ROAM TOO (2026-11-23, by request): a designer's Send to… › Translation
  // (or Copy) check on an approved project posts the same note, marked reopened, with what to check
  // again. The content team reopening their own check (no person picked) posts nothing.
  // ONE THREAD PER AD SET (2026-11-23, by request): filing the ticket (or Start designing) posts the
  // ad set's name; from then on each note replies in that message's thread (the key is the ad
  // set's id, rs.rid): the check (Translation / Copy Check, its checker tagged, with the picture),
  // Done (the package ready for download, performance marketing tagged) and back to design.
  const roamKind = (a, ho) => a === 'design-done' ? 'send' : a === 'copy-open' ? (ho && ho.to ? 'reopen' : '')
    : a === 'copy-done' || a === 'approved' || a === 'task-done' ? 'done' : a === 'design-open' ? 'back' : '';
  const roamWorthy = (a, ho) => !!roamKind(a, ho);
  const roamPicWorthy = (a, ho) => roamKind(a, ho) === 'send' || roamKind(a, ho) === 'reopen';
  const roamKey = rs => String((rs && (rs.rid || (rs.tok && rs.tok.pm))) || '');
  // links: the review links the step's answer carries (dsApi rsstep) — the content team's own
  // view of the ad set holds none, and its approval is the one that names the package link
  function roamNote(rs, sid, ho, flash, pic, act, links) {
    const A = window.providentAccess, it = ((rs || {}).items || []).find(x => x.sid === sid), kind = roamKind(act, ho);
    if (!A || !A.call || !it || isPost(rs) || !kind) return;
    const tk = rs.tok || {}, L = links || {};
    // WHAT IS READY, NOT "THE PACKAGE" (2026-11-25, /impeccable critique, by request: performance
    // marketing downloads an audience's English as soon as it is approved and sets it up on Meta
    // while the rest is made). A done note names the audience, what is ready, what is still to come
    // and how many audiences are complete; each link opens on the project (&p=).
    const auds = kind === 'done' ? rsAuds(rs) : [], au = auds.find(z => z.items.indexOf(it) >= 0);
    const rw = au ? readyWords(au) : null;
    const goTo = (u, sid) => u && sid ? u + '&p=' + sid : u;
    const pmL = tk.pm ? rsLink(tk.pm) : L.pm || '', ctL = tk.ct ? rsLink(tk.ct) : L.ct || '';
    const pmAt = au ? (lgDone(au.eng) ? au.eng : au.arb || it).sid : it.sid;
    A.call('roamnote', { name: rs.name || '', label: au ? au.label : [it.market, it.aud, it.lang === 'ARB' ? 'Arabic' : ''].filter(Boolean).join(' · '), lang: it.lang, to: ho && ho.to,
                         by: StudioBase.shareName() || '', link: appLink(), ctlink: appLink(),
                         ready: rw ? rw.ready : '', left: rw ? rw.left : '', tally: auds.length && auds.every(z => z.done) ? 'The whole package is ready' : auds.length > 1 ? auds.filter(z => z.done).length + ' of ' + auds.length + ' audiences complete' : '',
                         pic: roamPicWorthy(act, ho) ? pic || '' : '', key: L.key || roamKey(rs), kind, note: (ho && ho.note) || '' })
      .then(r => { if (r && r.pic === false && flash) flash('Sent — Roam was told, without the picture: ' + (r.why || '')); })
      .catch(e => flash && flash('Sent — but Roam was not told: ' + (e.message || e)));
  }
  // the thread's first message: the ad set's name, as the ticket is filed or the design starts
  function roamStart(rs, how, to) {
    const A = window.providentAccess, tk = (rs && rs.tok) || {};
    if (!A || !A.call || !rs || isPost(rs)) return;
    A.call('roamnote', { kind: 'start', how, name: rs.name || '', key: roamKey(rs), to: to || null, by: StudioBase.shareName() || '',
                         link: appLink() }).catch(() => {});
  }
  function accRole() { try { return window.providentAccess && window.providentAccess.now().role; } catch (e) { return null; } }
  // VIEW AD SETS (2026-11-18, by request): a role outside the campaign process (access.js viewOnly)
  // reads an ad set and changes nothing. The pages draw no control for it, AV.click drops whatever
  // is not a view control, and dsApi refuses every write (RO_ERR) — the last one is the guard.
  // a role Roles gives no campaigns at all (no View ad sets, tickets or design) reads none here either
  function seesAds() { try { const A = window.providentAccess; return !A || !A.sees || A.sees('cas'); } catch (e) { return true; } }
  function viewOnly() { try { const A = window.providentAccess; return !!(A && A.viewOnly && A.viewOnly()); } catch (e) { return false; } }
  const RO_ERR = 'Your role can view ad sets, not change or download them. Ask the admin if your work needs more.';
  // is anything in this ad set the signed-in person's to do? A designer: a ticket for them (or
  // for nobody yet), or a project sent back to them. The content team: a project sent to them
  // (or to nobody) in their language.
  function rsMine(rs) {
    let r = null; try { r = window.providentAccess && window.providentAccess.now().role; } catch (e) {}
    if (!rs || !r) return false;
    const em = myEmail();
    if (r === 'admin') return isOpen(rs) ? !!(rs.ticket && rs.ticket.to && rs.ticket.to.email === em) : (rs.items || []).some(it => (!it.copy || (taskOf(it) && taskOf(it) !== 'done')) && it.to && it.to.email === em);
    if (r === 'designer') {
      if (isOpen(rs)) return !rs.ticket || !rs.ticket.to || rs.ticket.to.email === em;
      return (rs.items || []).some(it => (!it.design || (taskOf(it) && taskOf(it) !== 'done')) && it.to && it.to.email === em);
    }
    if (r === 'ct') return (rs.items || []).some(it => it.design && !it.copy && ctLangOk(it) && toMine(it));
    // PERFORMANCE MARKETING TAKES WHAT IS READY (2026-11-25, by request: "PM can download any if ENG
    // is ready so he can set up on his meta while waiting for the rest"): an audience whose English
    // is approved waits on them until the ad set is launched
    if (r === 'pm') return !isOpen(rs) && !rsLive(rs) && pmReady(rsAuds(rs)).length > 0;
    return false;
  }
  // the audiences with something approved to download: English signed off (or sent to Done), or
  // Arabic, for an audience that has one; and how much of each is in
  const lgDone = it => !!(it && (it.copy || taskOf(it) === 'done'));
  const pmReady = auds => auds.filter(a => lgDone(a.eng) || lgDone(a.arb));
  // what an audience has ready and what is still to come, in words (Home, the Roam note)
  function readyWords(a) {
    const en = lgDone(a.eng), ar = !a.engOnly && lgDone(a.arb);
    const ready = en && ar ? 'English and Arabic' : en ? 'English' : ar ? 'Arabic' : '';
    const left = a.done || (en && a.engOnly) ? '' : !en ? (!a.eng ? 'English not started' : !a.eng.design ? 'English in design' : 'English in copy check')
      : !a.arb ? 'Arabic not started' : !a.arb.design ? 'Arabic being laid out' : 'Arabic in translation check';
    return { ready, left, done: !left };
  }
  // the buttons a role has on one project
  function itemActs(it, role, busy) {
    const arb = it.lang === 'ARB', out = [];
    if (role === 'dd') out.push(it.design ? ['design-open', arb ? 'Arabic back to design' : 'Back to design', 'p-ghost']
      : ['design-done', arb ? 'Send for translation check' : 'Send to copy check', 'p-btn']);
    if (role === 'ct' && (it.design || it.copy) && ctLangOk(it)) out.push(it.copy ? ['copy-open', arb ? 'Reopen translation check' : 'Reopen copy check', 'p-ghost']
      : ['copy-done', arb ? 'Approve translation' : 'Approve English copy', 'p-btn']);
    if (role === 'dd' && it.copy) out.push(['copy-open', arb ? 'Reopen translation check' : 'Reopen copy check', 'p-ghost']);
    // the bypass: an ad already signed off outside the review
    if (role === 'dd' && !it.copy) out.push(['approved', 'Already approved', 'p-ghost rs-byp']);
    if (!out.length) return '<s class="rs-wait">' + (it.design ? withWho(it, 'content team') : arb ? 'Arabic being laid out' : 'Design in progress') + '</s>';
    return out.map(a => '<button type="button" class="' + a[2] + '" data-act="' + a[0] + ':' + esc(it.sid) + '"' + (busy ? ' disabled' : '') + '>' + (busy === a[0] + ':' + it.sid ? 'Saving…' : esc(a[1])) + '</button>').join('');
  }

  // ---- LIKENESS (2026-11-25, branch cas-similarity; spec docs/cas-similarity-check-spec.md) ----
  // Meta's Creative Insights report (Nov 2026) found 12 identical pairs on our account: the same
  // design in light and dark, the same tower in two near-identical layouts, scored 79–84% similar.
  // Above 65% Meta shows both ads to the same people, so the second one buys no reach. LIKENESS is
  // our own estimate (0–100, never called Meta's number) of how alike two designs that run in ONE
  // Meta ad set are: the same phase, market and audience root (Design 1, Design 2…, Unbranded),
  // English only, plus a later phase against the one before it. Four parts:
  //   picture — the preview Status already shows (rv.thumb): its edges (light vs dark of one layout
  //             still matches) and, lightly, its colours
  //   photo   — the background photo's own bytes (fnv of the slot's data), so a recrop is the same photo
  //   layout  — the visible components of the first variant, each with the cluster it sits in
  //   message — the angle Ad sets › Details reads (Component.adRead, handed over as StudioBase.adRead) and the headline's words
  // The three state parts ride the summary (`sum.sim`), written with every save and preview; the
  // picture is read from the preview where it is compared. Nothing blocks on it: it is a line in
  // Send to copy check and a Variety row on Status.
  const SIM_V = 1, SIM_LINE = 65;
  let simLastU = '', simLastH = '';
  // the state's own parts, with no studio needed: the layout and the headline from the saved
  // design, the angle only where CAS is loaded (StudioBase.adRead; undefined elsewhere: not known)
  function simLite(st) {
    if (!st || typeof st !== 'object') return null;
    const v = (st.variants || [])[0] || {}, hid = v.hidden || {}, cl = v.clusters || {};
    const mods = (st.adMode === 'carousel' && Array.isArray(v.mods) ? v.mods : st.modules || []).filter(m => m && !hid[m.id]);
    let an;
    try { if (StudioBase.adRead) { an = StudioBase.adRead(st, 0, '').angle || ''; if (an === 'No clear angle') an = ''; } } catch (e) {}
    const hero = mods.filter(m => m.type === 'hero').map(m => String(m.text || '')).join(' ');
    return { v: SIM_V, ly: mods.map(m => m.type + ':' + (cl[m.id] || '')), an, hw: simWords(hero) };
  }
  SP.simSum = function (st) {
    st = st || this.state;
    const out = simLite(st); if (!out) return undefined;
    // the photo is only known where it is: this tab's own project (the ad set link and the
    // Tracker send no photo, and the store keeps the one it had — simKeepPh)
    try {
      const own = st === this.state || (st.pid && this.state && st.pid === this.state.pid);
      const r = own && IS() && IS().getRec ? IS().getRec('adstudio-bg-0') : null;
      if (r && typeof r.u === 'string' && r.u) { if (r.u !== simLastU) { simLastU = r.u; simLastH = fnv(r.u); } out.ph = simLastH; }
    } catch (e) {}
    return out;
  };
  function simWords(t) { return [...new Set(String(t || '').replace(/\*\*/g, '').toLowerCase().split(/[^a-z0-9؀-ۿ]+/).filter(w => w.length > 2))].slice(0, 16); }
  function simJac(a, b) {
    if (!a || !b || (!a.length && !b.length)) return null;
    const A = new Set(a), B = new Set(b); let n = 0; A.forEach(x => { if (B.has(x)) n++; });
    return n / (A.size + B.size - n || 1);
  }
  // the layout as a MULTISET: two prices in one design are not one price
  function simLay(a, b) {
    if (!a || !b || (!a.length && !b.length)) return null;
    const ct = l => l.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {}), A = ct(a), B = ct(b);
    let i = 0, u = 0; new Set(Object.keys(A).concat(Object.keys(B))).forEach(k => { i += Math.min(A[k] || 0, B[k] || 0); u += Math.max(A[k] || 0, B[k] || 0); });
    return u ? i / u : null;
  }
  // THE PICTURE'S FINGERPRINT: the preview at 32 x 32. Edges are the gradient's size (not its sign,
  // so a navy and a white version of one layout keep the same edges), kept as the 256 strongest of
  // 1024; colours a 4 x 4 x 4 histogram. One per preview, kept for this page's life.
  const SIMPIC = new Map();
  function simPic(src) {
    if (!src || typeof src !== 'string') return Promise.resolve(null);
    const k = fnv(src); if (SIMPIC.has(k)) return SIMPIC.get(k);
    const p = new Promise(res => {
      const im = new Image();
      im.onload = () => {
        try {
          const N = 32, cv = document.createElement('canvas'); cv.width = N; cv.height = N;
          const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, N, N);
          const d = x.getImageData(0, 0, N, N).data, L = new Float32Array(N * N), hist = new Float32Array(64);
          for (let i = 0; i < N * N; i++) {
            const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
            L[i] = .299 * r + .587 * g + .114 * b;
            hist[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)] += 1 / (N * N);
          }
          const E = new Float32Array(N * N);
          for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
            const i = y * N + xx, gx = (xx < N - 1 ? L[i + 1] : L[i]) - (xx ? L[i - 1] : L[i]), gy = (y < N - 1 ? L[i + N] : L[i]) - (y ? L[i - N] : L[i]);
            E[i] = Math.abs(gx) + Math.abs(gy);
          }
          const cut = Array.from(E).sort((a, b) => b - a)[255];
          const ed = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) ed[i] = E[i] >= cut && E[i] > 0 ? 1 : 0;
          res({ ed, hist });
        } catch (e) { res(null); }
      };
      im.onerror = () => res(null);
      im.src = src;
    });
    SIMPIC.set(k, p);
    return p;
  }
  // edges: the share of strong-edge cells the two have in common, a 3 x 3 neighbourhood counting
  // (a component nudged a few pixels is the same layout), as overlap over union
  function simPicScore(a, b) {
    if (!a || !b) return null;
    const N = 32, near = (ed, i) => { const y = (i / N) | 0, x = i % N; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < N && xx >= 0 && xx < N && ed[yy * N + xx]) return true; } return false; };
    let hit = 0, tot = 0;
    for (let i = 0; i < N * N; i++) { if (a.ed[i]) { tot++; if (near(b.ed, i)) hit++; } if (b.ed[i]) { tot++; if (near(a.ed, i)) hit++; } }
    const edge = tot ? hit / tot : 0;
    let col = 0; for (let i = 0; i < 64; i++) col += Math.min(a.hist[i], b.hist[i]);
    return { edge, col, s: .75 * edge + .25 * col };
  }
  // two designs, 0–100, with the reasons that carried it (strongest first)
  // CALIBRATED (2026-11-25) on the eight pairs in Meta's report (slides 27–30): the picture alone
  // could not tell them apart (its 79–84% pairs scored .46–.61 on it, its 47–48% pairs .49–.61), so
  // it only nudges; what Meta's near-duplicates share is the photo, the layout and the message.
  // With these, the light/dark Open House pair scores ~66 and the recropped beach ~90 (flagged), the
  // Investor Day against a bare house photo ~6. Not caught: the Rockefeller pairs (Meta 79%), two
  // different photos of the same tower under different headlines; that needs to see what a photo
  // shows, which this does not try to do.
  const SIM_W = { pic: .1, ph: .3, ly: .35, msg: .25 };
  function simScore(A, B) {
    const a = A.sim || {}, b = B.sim || {}, parts = [], why = [];
    const add = (w, s, r) => { if (s == null || isNaN(s)) return; parts.push([w, s]); if (r && s >= .75) why.push([w * s, r]); };
    const pp = simPicScore(A.pic, B.pic);
    add(SIM_W.pic, pp && pp.s, 'looks the same');
    if (a.ph && b.ph) add(SIM_W.ph, a.ph === b.ph ? 1 : 0, 'same photo');
    add(SIM_W.ly, simLay(a.ly, b.ly), 'same layout');
    const hw = simJac(a.hw, b.hw), sameA = !!(a.an && a.an === b.an);
    // the message: the angle and the headline's words, half each (the words alone when neither has an angle)
    const anK = a.an !== undefined && b.an !== undefined;
    add(SIM_W.msg, anK && (a.an || b.an) ? .5 * (sameA ? 1 : 0) + .5 * (hw || 0) : hw);
    if (sameA) why.push([SIM_W.msg * .6, 'same angle (' + a.an + ')']);
    if (hw != null && hw >= .6) why.push([SIM_W.msg * hw, 'same headline']);
    const W = parts.reduce((t, p) => t + p[0], 0);
    if (W < .35) return null;   // too little known to say (the photo and the picture are enough)
    return { n: Math.round(100 * parts.reduce((t, p) => t + p[0] * p[1], 0) / W), why: why.sort((x, y) => y[0] - x[0]).map(x => x[1]), pic: pp };
  }
  // the name of a design inside its market · audience card: "Design 2 · Unbranded"
  const simName = (rs, it, other) => (other && phOf(rs, it) !== phOf(rs, other) ? phN(phOf(rs, it)) + ' · ' : '') + 'Design ' + dsgOf(it.aud) + (isUb(it.aud) ? ' · Unbranded' : '');
  // EVERY PAIR THAT RUNS TOGETHER, for one ad set: `proj` is {sid: {sum, thumb}} (dsInfo's).
  // Returns { groups: {'phase|market|root': {items, pairs}}, pairs } — pairs sorted most alike first.
  async function simPairs(rs, proj) {
    const items = ((rs && rs.items) || []).filter(it => it && it.market && it.aud && it.lang !== 'ARB' && proj[it.sid] && proj[it.sid].sum && proj[it.sid].sum.sim);
    const phs = phList(rs), G = {};
    items.forEach(it => { const k = phOf(rs, it) + '|' + it.market + '|' + audRoot(it.aud); (G[k] = G[k] || { items: [], pairs: [], prev: [] }).items.push(it); });
    const pics = {}; await Promise.all(items.map(async it => { pics[it.sid] = await simPic(proj[it.sid].thumb); }));
    const rec = it => ({ sim: proj[it.sid].sum.sim, pic: pics[it.sid] });
    const all = [];
    const pair = (g, x, y, cross) => { const s = simScore(rec(x), rec(y)); if (!s) return; const p = Object.assign({ a: x, b: y, cross }, s); g.pairs.push(p); all.push(p); };
    Object.keys(G).forEach(k => {
      const g = G[k], [ph, market, root] = k.split('|');
      for (let i = 0; i < g.items.length; i++) for (let j = i + 1; j < g.items.length; j++) pair(g, g.items[i], g.items[j], false);
      // a later phase against the one before it: a refresh that looks like Launch is no refresh
      const pi = phs.indexOf(ph), prev = pi > 0 && G[phs[pi - 1] + '|' + market + '|' + root];
      if (prev) g.items.forEach(x => prev.items.forEach(y => pair(g, x, y, true)));
      g.pairs.sort((p, q) => q.n - p.n);
    });
    all.sort((p, q) => q.n - p.n);
    return { groups: G, pairs: all };
  }
  // how many genuinely different designs a group holds: designs joined by a pair over the line count once
  function simDistinct(g) {
    const up = {}, f = s => up[s] && up[s] !== s ? (up[s] = f(up[s])) : s;
    g.items.forEach(it => { up[it.sid] = it.sid; });
    g.pairs.forEach(p => { if (!p.cross && p.n >= SIM_LINE) up[f(p.a.sid)] = f(p.b.sid); });
    return new Set(g.items.map(it => f(it.sid))).size;
  }
  const simLine = (rs, p) => simName(rs, p.a, p.b) + ' and ' + simName(rs, p.b, p.a) + ' look ' + p.n + '% alike' + (p.why.length ? ': ' + p.why.join(', ') : '');
  // for the fixtures and the console: StudioBase.sim.pic(dataUrl), .score({sim, pic}, {sim, pic})
  StudioBase.sim = { pic: simPic, picScore: simPicScore, score: simScore, pairs: simPairs, LINE: SIM_LINE, W: SIM_W };

  SP.rvSum = function (st) {
    if (this.shApp() !== 'provident-ad-studio') return this.postSum ? this.postSum(st) : undefined;
    const C = this.constructor; st = st || this.state;
    try {
      const sz = []; (st.variants || []).forEach(v => C.sizesFor(st, v).forEach(k => { if (sz.indexOf(k) < 0) sz.push(k); }));
      let sim; try { sim = this.simSum(st); } catch (e) {}
      return { campaign: String(st.campaign || ''), mode: C.isCarousel(st) ? 'carousel' : 'single', variants: (st.variants || []).length,
        sizes: sz.map(k => SIZE_LAB[k] || k), comps: C.allMods(st).length, updated: Date.now(), pid: st.pid || '',
        brand: st.look && st.look.on ? 'unbranded' : 'provident',
        // variants with a video background on Drive: Status marks the design Animated
        anim: (st.variants || []).filter(v => v && v.bgVid && v.bgClip && v.bgClip.f).length || undefined,
        // what Likeness compares (above)
        sim };
    } catch (e) { return undefined; }
  };
  // a small picture of a project's first design, for the archive
  // AN ANIMATED DESIGN'S PREVIEW SHOWS ITS VIDEO (2026-11-23, by request: "why these thumbnail
  // previews are disappearing"). A design with Video chosen (bgVid) and a clip plays it where its
  // photo would be; the thumbnail drew the photo slot, which such a design often leaves empty, so
  // Status showed the words on black. As anRecord does, a frame of the clip (half a second in)
  // becomes the 1:1's photo, framed by the 1:1's own video framing (bgVidV.sq) when it has one.
  // The clip: this tab's own when it is this project, else the copy on Drive (bgClip.f).
  // THUMB_V: a preview drawn before this counts as stale for an animated design (dsInfo1, so a
  // studio's own Status heals it), and CAS draws an animated design's preview again when it opens.
  // 3 (2026-11-23): previews saved before the never-without-its-video fix (b56b747) could carry
  // version 2 with no frame; they are redrawn once more
  const THUMB_V = 3;
  // NEVER WITHOUT ITS VIDEO (2026-11-23, by request: "animated thumbnail previews keep on
  // disappearing"). When the frame could not be had — the clip still downloading, a slow decode,
  // a tab in the background — the preview used to be drawn anyway, words on black, and saved over
  // the good one; the Tracker painted its own such redraw at once. Now an animated design with no
  // frame is drawn on its photo when it has one, and gets NO preview when it has none (null here,
  // undefined from rvThumb): the last good one stays. One frame
  // per clip is kept (VFRAME, by Drive file id, else by the blob), so a designer saving every few
  // seconds decodes the clip once, not on every save.
  const VFRAME = new Map(), VFRAME_B = new WeakMap();
  async function vidFrame(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; vid.preload = 'auto'; vid.src = url;
      await new Promise((res, rej) => { vid.onloadeddata = res; vid.onerror = () => rej(new Error('clip')); setTimeout(() => rej(new Error('slow')), 20000); });
      const t = Math.min(.5, (isFinite(vid.duration) && vid.duration ? vid.duration : 1) / 2);
      if (t > 0) await new Promise(res => { vid.onseeked = res; vid.currentTime = t; setTimeout(res, 3000); });
      if (!vid.videoWidth) return null;
      const fc = document.createElement('canvas'); fc.width = vid.videoWidth; fc.height = vid.videoHeight;
      fc.naturalWidth = fc.width; fc.naturalHeight = fc.height;
      fc.getContext('2d').drawImage(vid, 0, 0, fc.width, fc.height);
      return fc;
    } catch (e) { return null; }
    finally { URL.revokeObjectURL(url); }
  }
  SP.thumbVid = async function (st, a) {
    const v = ((st && st.variants) || [])[0];
    if (!v || !v.bgVid) return a;
    const fid = v.bgClip && v.bgClip.f, mine = this._clips && this._clips[0] && this.state && st.pid && st.pid === this.state.pid ? this._clips[0].blob : null;
    // with no frame: the design's photo when it has one (never black); null only when the frame is
    // all there would be — a design with Video chosen and no clip anywhere (not on Drive, not in
    // this tab) is drawn as it is, with its photo if any
    const photo = !!(a && a.bg0 && a.bg0.img);
    let fc = (fid && VFRAME.get(fid)) || (mine && VFRAME_B.get(mine)) || null;
    if (!fc) {
      let blob = mine;
      if (!blob && fid) try { blob = await dsClipGet(fid); } catch (e) {}
      if (!blob) return fid && !photo ? null : a;
      fc = await vidFrame(blob);
      if (!fc) return photo ? a : null;
      if (fid) VFRAME.set(fid, fc); else VFRAME_B.set(blob, fc);
    }
    const own = v.bgVidV && v.bgVidV.sq;
    return Object.assign({}, a, { bg0: Object.assign({ s: 1, x: 0, y: 0 }, a.bg0 || {}, own || {}, { img: fc, u: 'clip' }) });
  };
  SP.rvThumb = async function (st, own) {
    if (this.shApp() !== 'provident-ad-studio') return this.postThumb ? this.postThumb(st, own) : undefined;
    try {
      st = st || this.state;
      const a = await this.thumbVid(st, await this.loadAssets(st, own));
      if (!a) return undefined;   // an animated design whose frame could not be had: keep the last preview
      await projFonts(st);
      const cv = this.renderOpsToCanvas(this.buildOps(st, 0, 'sq', a), .2);
      StudioBase.applyFont(this.state);
      const u = cv.toDataURL('image/webp', .8);
      return /^data:image\/webp/.test(u) && u.length < 110000 ? u : undefined;
    } catch (e) { return undefined; }
  };

  // the master design for the Roam note (2026-11-10): the same render as rvThumb at 540 px
  SP.roamPic = async function (st, own) {
    if (this.shApp() !== 'provident-ad-studio') return undefined;
    try {
      st = st || this.state;
      const a0 = await this.loadAssets(st, own), a = (await this.thumbVid(st, a0)) || a0;
      await projFonts(st);
      const cv = this.renderOpsToCanvas(this.buildOps(st, 0, 'sq', a), .5);
      StudioBase.applyFont(this.state);
      const u = cv.toDataURL('image/jpeg', .85);
      return /^data:image\/jpeg/.test(u) && u.length < 3000000 ? u : undefined;
    } catch (e) { return undefined; }
  };

  // ---- the studio: a project that is in an ad set ----
  // THE AD SET'S QR, IN EVERY DESIGN (2026-11-20, by request): a CAS design in an ad set with a
  // QR (Ad set settings) takes it into its own QR slot once per version, after a poll has settled
  // the design's own pictures — so it is saved with the design, exported, and seen on Status. The
  // version taken is kept in the design (`qr.rsq`); a QR replaced by hand in one design stays
  // until the ad set's QR changes again.
  SP.rsQrApply = function () {
    const S = this._sh, q = S && S.rs && S.rs.qr, C = IS();
    if (!q || !q.u || !q.id || isPost(S.rs) || this.shApp() !== 'provident-ad-studio' || !this.upd || S.busy || S.applying) return;
    if (S.role !== 'dd' && S.role !== 'edit') return;
    if (!C || !C.ready || !C.ready() || !C.putUrl) return;
    const cur = C.getRec('adstudio-qr'), had = (this.state.qr || {}).rsq;
    if (S.qrDone === q.id || (had === q.id && cur && cur.u)) return;
    S.qrDone = q.id;
    if (!(cur && cur.u === q.u)) C.putUrl('adstudio-qr', q.u);
    this.upd(x => { x.qr = Object.assign({}, x.qr, { rsq: q.id }); return x; });
    if (had !== q.id && S.ui) S.ui.flash('QR code filled from ' + (S.rs.name || 'the ad set'));
  };
  SP.rsItem = function () { const S = this._sh; return S && S.rs ? (S.rs.items || []).find(x => x.sid === S.id) || null : null; };
  SP.rsSet = function (rs, role) {
    const S = this._sh; if (!S || rs === undefined) return;
    // Status's Start the unbranded opened this tab on the branded project: copy it once it is
    // loaded (a resumed tab already holds its ad set, so this runs on every refresh; it is one read)
    if (rs && localStorage.getItem(UB_KEY)) setTimeout(() => this.rsUbCheck(99), 300);
    if (role !== undefined && role !== S.role) S.role = role || 'edit';
    if (canon(rs) === canon(S.rs)) return;
    const was = S.rs;
    S.rs = rs;
    if (rs && rs.tok && rs.tok.dd && !isPost(rs)) { Arch.add(rs.tok.dd, rs.name, rs.product); rsPidSet(this.state.pid, { dd: rs.tok.dd, sid: S.id, name: rs.name || '' }); }
    if (was && rs) this.rsNotify(was, rs);
    this.shPersist(); this.rvRender(); this.adtRender(); this.forceUpdate();
  };
  // A CAS project in a campaign carries its activity and hand-offs in the Ad set tab: the
  // floating Changes pill and panel would say the same thing twice, so they step aside.
  SP.adtPill = function () {
    const S = this._sh; if (!S || !S.ui) return;
    const on = this.shApp() === 'provident-ad-studio' && !!S.rs && S.role === 'dd';
    if (on !== (S.ui.root.dataset.camp === '1')) {
      if (on) { S.ui.root.dataset.camp = '1'; S.ui.root.classList.remove('open'); document.documentElement.classList.remove('shl-open'); }
      else delete S.ui.root.dataset.camp;
    }
  };
  // a step someone else took: a pop-up here, a system notification while the tab is in the back
  SP.rsNotify = function (was, now) { notifySteps(was, now, this._sh && this._sh.ui); };
  function notifySteps(was, now, ui) {
    const me = StudioBase.shareName(), seen = new Set((was.hist || []).map(h => h.at + h.act + h.sid));
    (now.hist || []).filter(h => !seen.has(h.at + h.act + h.sid) && h.by !== me).forEach(h => {
      if (isPost(now)) {
        const t = h.by + ' · ' + (POST_TEXT[h.act] || 'changed a step').replace(/^./, c => c.toLowerCase());
        if (ui) ui.flash(t);
        sysNotify((now.name || 'Post') + ' · post', t, 'ps-' + h.at);
        return;
      }
      const it = (now.items || []).find(x => x.sid === h.sid), lab = it ? itemLabel(it) : '';
      const what = { 'design-done': it && it.lang === 'ARB' ? 'laid out the Arabic' : 'marked the design done', 'design-open': 'sent it back to design',
        'copy-done': it && it.lang === 'ARB' ? 'approved the translation' : 'approved the English copy', 'copy-open': 'reopened the copy check', approved: 'marked it approved (signed off before the review)', add: 'added a project', start: 'started the ad set' }[h.act]
        || (/^task-/.test(h.act) && TASK_L[h.act.slice(5)] ? (h.act === 'task-done' ? 'marked it done' : 'sent it to ' + TASK_L[h.act.slice(5)]) : 'changed a step');
      const t = h.by + ' ' + what + (lab ? ' · ' + lab : '') + (h.note ? ' — “' + h.note + '”' : '');
      if (ui) ui.flash(t);
      sysNotify((now.name || 'Ad set') + ' · review', t, 'rs-' + h.at);
    });
  }
  // A CHROME NOTIFICATION, whether or not the tab is in front: a hand-off is the moment the next
  // person has to act. It only reaches a browser that has this ad set open in some tab (the tab
  // polls; there is no push server), and only once that browser has said yes (askNotify).
  function sysNotify(title, body, tag) {
    try {
      if (!window.Notification || Notification.permission !== 'granted') return;
      const n = new Notification(title, { body, tag, icon: 'favicon.ico' });
      n.onclick = () => { try { window.focus(); } catch (e) {} n.close(); };
    } catch (e) {}
  }
  // Asked from a click (a step button, or the Notify button), never on load: Chrome refuses a
  // prompt without a user gesture and remembers a refusal for good.
  function askNotify() {
    try { if (window.Notification && Notification.permission === 'default') return Notification.requestPermission().catch(() => {}); } catch (e) {}
    return Promise.resolve();
  }
  window.providentNotifyAsk = askNotify;
  // What a project still lacks before the content team checks it: empty words on any page, a
  // page or variant with no background photo, a QR code switched on with none dropped in, and
  // copy covering more of a canvas than the brand ceiling. Campaign only (reads its engine).
  SP.rsPrecheck = function () {
    const C = this.constructor, s = this.state, out = [];
    if (!C || !C.copySnap || !s || !Array.isArray(s.variants)) return out;
    const IS = customElements.get('image-slot'), has = id => !!(IS && IS.getRec && IS.getRec(id));
    const lab = vi => (this.vLabel ? this.vLabel(vi) : 'Page ' + (vi + 1));
    try {
      const snap = C.copySnap(s, 'draft', ''), pages = C.copyPages(s), multi = snap.pages.length > 1;
      snap.pages.forEach((pg, k) => {
        const v = s.variants[(pages[k] || {}).vi || 0] || {}, hid = v.hidden || {};
        const empty = pg.fields.filter(f => !hid[f.id] && !String(C.copyValue(f) || '').trim()).map(f => f.label);
        if (empty.length) out.push((multi ? pg.label + ': ' : '') + 'no words in ' + empty.join(', '));
      });
    } catch (e) {}
    const noPic = s.variants.map((v, vi) => vi).filter(vi => !has('adstudio-bg-' + vi));
    if (noPic.length) out.push(noPic.length === s.variants.length && s.variants.length === 1 ? 'no background photo' : 'no background photo on ' + noPic.map(lab).join(', '));
    // ADM & CN in place of the QR (CAS, 2026-11-18): the permit is what can be missing then
    if (s.qr && s.qr.show && s.qr.mode === 'adm') { if (!String(s.qr.adm || '').replace(/\D/g, '')) out.push('ADM & CN is chosen but the ADM permit number is empty'); }
    else if (s.qr && s.qr.show && !has('adstudio-qr')) out.push('the QR code is switched on but none has been added');
    try {
      const max = C.COVER_MAX || 40, over = [], names = { sq: '1:1', pt: '3:4', st: '9:16' };
      (this.renderVals().variantViews || []).forEach((vv, vi) => ['sq', 'pt', 'st'].forEach(k => {
        const c = vv && vv[k]; if (c && c.coverPct > max) over.push(lab(vi) + ' ' + names[k] + ' ' + c.coverPct + '%');
      }));
      if (over.length) out.push('copy covers more than ' + max + '% of the canvas: ' + over.join(', '));
    } catch (e) {}
    return out;
  };
  // LIKENESS AT THE HAND-OFF: this design, as it is now, against every design it runs with (the
  // ad set as Drive holds it). A line per pair over the line; nothing when the read is slow (8 s),
  // fails, or the design is an Arabic one (it runs in its own ad set). It never blocks.
  SP.simCheck = async function () {
    const S = this._sh, rs = S && S.rs;
    if (!rs || isPost(rs) || this.shApp() !== 'provident-ad-studio' || !(rs.tok || {}).dd) return [];
    const me = (rs.items || []).find(x => x.sid === S.id);
    if (!me || me.lang === 'ARB') return [];
    try {
      const r = await Promise.race([api('rsinfo', { ids: rs.tok.dd }), new Promise(res => setTimeout(() => res(null), 8000))]);
      const x = r && (r.items || [])[0]; if (!x || !x.proj) return [];
      const was = x.proj[S.id] || {};
      const now = this.rvSum(this.shPub());
      x.proj[S.id] = { sum: now ? simKeepPh(now, was.sum) : was.sum, thumb: (await this.rvThumb()) || was.thumb };
      const R = x.rs && x.rs.items ? x.rs : rs, res = await simPairs(R, x.proj);
      const out = res.pairs.filter(p => p.n >= SIM_LINE && (p.a.sid === S.id || p.b.sid === S.id))
        .map(p => { const o = p.a.sid === S.id ? p : Object.assign({}, p, { a: p.b, b: p.a });
          return 'it looks ' + o.n + '% like ' + simName(R, o.b, o.a) + (o.why.length ? ': ' + o.why.join(', ') : ''); });
      // the reason once, after the pairs
      return out.length ? out.concat('Meta shows ads over ' + SIM_LINE + '% alike to the same people, so one of them buys no new reach') : out;
    } catch (e) { return []; }
  };
  // what the flash says once a step has saved: the step, and the person it is with now
  function stepFlash(a, tkk, ho, post) {
    const who = ho && ho.to ? ' · with ' + String(ho.to.name || ho.to.email || '').split(/[ @]/)[0] : '';
    if (tkk) return tkk === 'done' ? 'Marked done' : 'Sent to ' + TASK_L[tkk] + who;
    if (post) return POST_TEXT[a] || 'Saved';
    return a === 'design-done' ? 'Sent to the content team' + who : a === 'copy-done' ? 'Approved' : a === 'approved' ? 'Marked approved' : a === 'design-open' ? 'Back to design' + who : 'Copy check reopened';
  }
  SP.rvStep = async function (act, pre) {
    const S = this._sh; if (!S || this._rvBusy) return;
    const [a, sid] = String(act).split(':'), tkk = /^task-/.test(a) ? a.slice(5) : '';
    if (a === 'approved') { const it = ((S.rs || {}).items || []).find(x => x.sid === (sid || S.id)); if (!window.confirm(isPost(S.rs) ? (accRole() === 'smm' ? POST_DONE_Q : POST_SEND_Q) : APPROVE_Q(it && itemLabel(it)))) return; }
    // A HAND-OFF CHECKS FIRST: what would make the content team send it straight back. It never
    // blocks — the designer can send anyway — it only says what is missing before it goes.
    if (!pre && a === 'design-done' && (!sid || sid === S.id) && this.rsPrecheck) {
      const miss = this.rsPrecheck().concat(await this.simCheck());
      if (miss.length && !window.confirm('Before it goes to the content team:\n\n' + miss.map(m => '•  ' + m).join('\n') + '\n\nSend anyway?')) return;
    }
    // WHO PICKS IT UP (access.js): the person on the next team, chosen here
    const ho = pre || await handOffFor(S.rs, ((S.rs || {}).items || []).find(x => x.sid === (sid || S.id)), a);
    if (!ho || ho === 'back') return;
    askNotify();
    this._rvBusy = act; this.rvRender(); this.forceUpdate();
    try {
      // the sign-off covers the latest work: whatever is waiting to save goes first
      const pend = () => S.busy || canon(this.shPub()) !== S.baseS || S.dirty.size > 0;
      for (let i = 0; i < 40 && pend(); i++) { if (!S.busy) await this.shSave(); else await new Promise(r => setTimeout(r, 250)); if (pend()) await new Promise(r => setTimeout(r, 250)); }
      const body = Object.assign({ act: tkk ? 'task' : a, p: sid || S.id, by: StudioBase.shareName() || 'Someone' }, tkk ? { k: tkk } : {}, ho);
      if (a === 'design-done' || (isPost(S.rs) && /-done$/.test(a))) body.thumb = await this.rvThumb();
      // the Roam note's picture is drawn BEFORE the step saves (2026-11-23): drawn after, an
      // Arabic design spent seconds loading its font while "Sent" was already showing, and a
      // designer who left the page then lost the note without a word
      const pic = roamPicWorthy(a, ho) && !isPost(S.rs) ? await this.roamPic().catch(() => undefined) : undefined;
      const r = await api('rsstep', { id: S.id }, body);
      this.rsSet(r.rs);
      if (roamWorthy(a, ho)) roamNote(r.rs, sid || S.id, ho, m => S.ui.flash(m), pic, a, r.links);
      if (isPost(r.rs) && this.postAfterStep) this.postAfterStep(a);
      S.ui.flash(stepFlash(a, tkk, ho, isPost(r.rs)));
    } catch (e) { S.ui.flash(e.message || String(e)); }
    finally { this._rvBusy = null; this.rvRender(); this.forceUpdate(); }
  };
  // SEND TO… (2026-11-16, by request): the hand-off is no longer one fixed next step. The designer
  // picks the task this project goes to — in any order, back included — then who gets it (the
  // picker of access.js). Copy check and Design are the review's own steps; the rest are it.task.
  // ONE DIALOG (2026-11-21, /impeccable critique): the tasks grouped Next · Back · Finish; Done asks
  // in its own row; a copy check with something missing says what in the dialog (no browser
  // confirm); then the person in the same place, with Back to the tasks. Keyboard: arrows move
  // through the tasks, Tab stays inside, focus goes back where it came from. Shared by the
  // editor's Ad set tab and the ad set page on Status. Resolves { act, ho, k } or null.
  // THE USUAL NEXT STEP (2026-11-27, branch home/streamline): a design in the designer's hands goes
  // to its check; a designer's task on an approved project ends in Done. The button is named for
  // it and opens on it; every other task is one press behind it ("Something else"). '' = no usual
  // step, so the button stays Send to… and opens the list.
  const usualTask = it => { const tk = taskOf(it); return !it ? '' : !it.design ? (it.copy ? '' : 'copy') : tk && tk !== 'done' && it.copy ? 'done' : ''; };
  const usualLabel = (it, k) => k === 'copy' ? (it.lang === 'ARB' ? 'Send for translation check' : 'Send to copy check') : k === 'done' ? 'Mark done' : 'Send to…';
  const stoAct = (it, k) => k === 'copy' ? (it.copy ? 'copy-open' : 'design-done') : k === 'design' ? 'design-open' : 'task-' + k;
  function dlgTrap(box, e) {
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button:not([disabled]),input:not([disabled]):not([type=hidden]),textarea,select,a[href],[tabindex="0"]')].filter(x => x.offsetParent !== null);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
  }
  // ON A PHONE (2026-11-21, phone critique): a dialog sits on the visible part of the screen, so the
  // on-screen keyboard never hides its buttons (iOS shrinks the visual viewport, not the layout one)
  const coarse = () => { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } };
  function vvFit(el) {
    const vv = window.visualViewport; if (!vv) return () => {};
    const fit = () => { if (innerWidth > 640) { el.style.top = el.style.height = el.style.bottom = ''; return; } el.style.top = vv.offsetTop + 'px'; el.style.height = vv.height + 'px'; el.style.bottom = 'auto'; };
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); };
  }
  window.providentVvFit = vvFit;
  function sendToDlg(rs, it, miss, opt) {
    injectCss();
    const arb = it.lang === 'ARB', tk = taskOf(it), cur = tk || (!it.design ? 'design' : !it.copy ? 'copy' : ''), from = document.activeElement;
    const R = {
      copy: [arb ? 'Translation check' : 'Copy check', it.copy ? 'Reopens it: the content team checks the words again' : 'The content team checks the words'],
      arabic: ['Arabic', 'A designer lays out the Arabic version'],
      animated: ['Animated', 'A designer makes the animated version in CAS: this design over a video background'],
      video: ['MVP video', 'A designer makes the MVP video in the Video Studio (CASV) and adds it to the ad set’s Video section'],
      design: ['Design', 'Back to design, to change the ad'],
      done: ['Done', 'Nothing is left on this project']
    };
    const groups = [['Next', ['copy', 'arabic', 'animated', 'video'].filter(k => !(arb && k === 'arabic'))], ['Back', ['design']], ['Finish', ['done']]];
    miss = miss || [];
    return new Promise(res => {
      const el = document.createElement('div'); el.className = 'shl-dlg shl-sheet';
      let ask = '', away = false, focusK = '', noteV = '';
      // BACK HAS NO PICKER (it goes to whoever did it last), so its note is asked in its own row
      const noteRow = k => k === 'design' || (k === 'copy' && !!it.copy);
      const askHtml = k => noteRow(k)
        ? '<div class="sto-ask" role="group" aria-label="' + esc(R[k][0]) + '"><label for="sto-nt">' + (k === 'design' ? 'What needs changing?' : 'What should they check again?') + ' <s>optional</s></label>' +
          '<textarea id="sto-nt" rows="2" maxlength="300" placeholder="' + (k === 'design' ? 'The headline is too long on the 9:16' : 'The price changed to AED 1.2M') + '">' + esc(noteV) + '</textarea>' +
          '<div><button type="button" class="p-ghost" data-ask="no">Cancel</button><button type="button" class="p-btn" data-ask="go">' + (k === 'design' ? 'Send back' : 'Reopen it') + '</button></div></div>'
        : k === 'done'
        ? '<div class="sto-ask" role="group" aria-label="Mark it done?"><p>Mark it done? Nothing will be left to do on ' + esc(itemLabel(it)) + '.</p><div><button type="button" class="p-ghost" data-ask="no">Not yet</button><button type="button" class="p-btn" data-ask="go">Mark done</button></div></div>'
        : '<div class="sto-ask" data-warn="1" role="group" aria-label="Before it goes to the content team"><p>' + (miss.every(m => /^it looks \d+% like /.test(m) || /^Meta shows ads/.test(m)) ? 'Before it goes to the content team:' : 'Before it goes to the content team, this is missing:') + '</p><ul>' + miss.map(m => '<li>' + esc(m) + '</li>').join('') +
          '</ul><div><button type="button" class="p-ghost" data-ask="no">Fix it first</button><button type="button" class="p-btn" data-ask="go">Send anyway</button></div></div>';
      const draw = () => {
        el.innerHTML = '<div class="shl-dlg-c sto" role="dialog" aria-modal="true" aria-labelledby="sto-t"><h2 id="sto-t">Send to…</h2>' +
          '<p class="shl-lead">' + esc(itemLabel(it, rs)) + '. Pick where it goes next.</p>' +
          groups.map(g => '<div class="sto-g" role="group" aria-labelledby="sto-g-' + g[0] + '"><h3 id="sto-g-' + g[0] + '">' + g[0] + '</h3><div class="sto-l">' + g[1].map(k => {
            const here = k === cur;
            return '<button type="button" class="sto-o" data-k="' + k + '"' + (here ? ' disabled aria-current="true"' : '') + (ask === k ? ' aria-expanded="true"' : '') + '><b>' + R[k][0] + '</b><s>' + R[k][1] + '</s>' + (here ? '<i>Here now</i>' : '') + '</button>' + (ask === k ? askHtml(k) : '');
          }).join('') + '</div></div>').join('') +
          '<div class="shl-acts"><button type="button" class="p-ghost" data-x="1">Cancel</button></div></div>';
        const f = (focusK && el.querySelector(ask ? '#sto-nt,[data-ask="go"]' : '[data-k="' + focusK + '"]')) || el.querySelector('.sto-o:not([disabled])');
        if (f) f.focus();
      };
      const unfit = vvFit(el);
      const close = v => { unfit(); document.removeEventListener('keydown', key, true); el.remove(); try { if (from && from.isConnected) from.focus(); } catch (e) {} res(v); };
      const key = e => {
        if (away) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (ask) { const k = ask; ask = ''; focusK = k; draw(); } else close(null); return; }
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.classList && e.target.classList.contains('sto-o')) {
          const all = [...el.querySelectorAll('.sto-o:not([disabled])')], i = all.indexOf(e.target), n = all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length];
          if (n) { e.preventDefault(); n.focus(); }
          return;
        }
        dlgTrap(el, e);
      };
      document.addEventListener('keydown', key, true);
      el.addEventListener('input', e => { if (e.target.id === 'sto-nt') noteV = e.target.value; });
      const go = async (k, direct) => {
        const act = stoAct(it, k), warn = k === 'copy' && !it.copy ? miss : [];
        // the person, in the same place: the task list steps aside until the picker answers
        away = true; el.classList.add('sto-away');
        const ho = await handOffFor(rs, it, act, direct
          ? { back: true, backLabel: 'Something else', note: true, noteV, title: usualLabel(it, k), lead: itemLabel(it, rs) + '. It waits in their queue on Home.', warn, go: warn.length ? 'Send anyway' : 'Send',
              warnHead: warn.every(m => /^it looks \d+% like /.test(m) || /^Meta shows ads/.test(m)) ? 'Before it goes to the content team:' : 'Before it goes to the content team, this is missing:' }
          : { back: true, note: k !== 'done' && !noteRow(k), noteV, lead: 'Send to ' + R[k][0] + ' · ' + itemLabel(it) + '. They get a Chrome alert if they have this ad set open; either way it waits in their queue on Home.' });
        away = false; el.classList.remove('sto-away');
        if (ho === 'back') { ask = ''; focusK = k; draw(); return; }
        if (!ho) return close(null);
        if (noteRow(k) && noteV.trim()) ho.note = noteV.trim();
        close({ act, ho, k });
      };
      el.addEventListener('click', e => {
        // a tap beside the sheet never throws away a note being written
        if (e.target === el) { if (noteV.trim()) { const t = el.querySelector('#sto-nt'); if (t) t.focus(); return; } return close(null); }
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.x) return close(null);
        if (b.dataset.ask === 'no') { const k = ask; ask = ''; focusK = k; return draw(); }
        if (b.dataset.ask === 'go') return go(ask);
        const k = b.dataset.k; if (!k) return;
        // Done, and a copy check with something missing, ask in their own row first
        if ((k === 'done' || noteRow(k) || (k === 'copy' && !it.copy && miss.length)) && ask !== k) { ask = k; focusK = k; return draw(); }
        go(k);
      });
      document.body.appendChild(el);
      // OPENED ON THE USUAL STEP: straight to the one sheet (person, what is missing, note) when a
      // picker will open; otherwise the list, with that step's own question already open
      const pre = opt && opt.pre && R[opt.pre] && opt.pre !== cur ? opt.pre : '', A = window.providentAccess;
      if (pre && pre !== 'done' && !noteRow(pre) && A && A.willAsk && A.willAsk(rs, it, stoAct(it, pre))) { focusK = pre; draw(); go(pre, true); }
      else { if (pre) { focusK = pre; if (pre === 'done' || noteRow(pre) || (pre === 'copy' && miss.length)) ask = pre; } draw(); }
    });
  }
  window.providentSendTo = sendToDlg;
  // UNDO A SEND from the Ad set tab: the project goes back to where it was; the flash says so
  SP.rvUndo = async function (sid, at) {
    const S = this._sh; if (!S || this._rvBusy) return;
    const it = ((S.rs || {}).items || []).find(x => x.sid === sid), roam = it && it.undo && it.undo.act === 'design-done';
    this._rvBusy = 'undo:' + sid; this.adtRender(); this.forceUpdate();
    try {
      const r = await api('rsstep', { id: S.id }, { act: 'undo', p: sid, at: Number(at) || undefined, by: StudioBase.shareName() || 'Someone', em: myEmail() || undefined });
      this.rsSet(r.rs);
      S.ui.flash('Undone · ' + (it ? itemLabel(it) : 'the project') + ' is back where it was' + (roam ? '. The Paid Ads Hub message stays' : ''));
    } catch (e) { S.ui.flash(e.message || String(e)); }
    finally { this._rvBusy = null; this.adtRender(); this.forceUpdate(); const f = document.querySelector('.adt [data-send],.adt .adt-go'); if (f) f.focus(); }
  };
  SP.sendTo = async function (sid) {
    const S = this._sh, rs = S && S.rs, it = rs && (rs.items || []).find(x => x.sid === (sid || S.id));
    if (!it || this._rvBusy) return;
    // what would make the content team send it straight back: only this editor's own project can say
    const miss = it.sid === S.id && this.rsPrecheck ? this.rsPrecheck().concat(await this.simCheck()) : [];
    const r = await sendToDlg(rs, it, miss, { pre: usualTask(it) });
    if (r) this.rvStep(r.act + ':' + it.sid, r.ho);
  };
  SP.rvDrive = async function (v) {
    const S = this._sh; if (!S || !S.rs) return;
    try { const r = await api('rsset', { id: S.id }, { drive: v }); this.rsSet(r.rs); S.ui.flash('Drive location saved'); }
    catch (e) { S.ui.flash(e.message || String(e)); }
  };
  // ---- the designer's own project: the AD SET OVERVIEW over the editor (2026-10-26) ----
  // The Ad sets window over every project in this project's ad set — the same stand-in folder
  // the designer's ad set link builds (RV.build), read through the dd token, but embedded: no
  // panel, no timers, no html classes, Images only, closed with × or Escape like any folder.
  // This project is taken from the editor as it is now (state and the local photo store), so
  // what is on the canvas is what the overview shows; the others are read from the share store.
  SP.rsOverview = async function () {
    const S = this._sh, sh = this.host, rs = S && S.rs, tok = rs && rs.tok && rs.tok.dd;
    if (!sh || !rs) return;
    if (!tok) { if (S.ui) S.ui.flash('Only the designer’s link can open the ad set overview.'); return; }
    const v = Object.create(RV);
    Object.assign(v, { shell: sh, eng: this, tok, role: 'view', rs, proj: {}, ver: 1, embed: true });
    sh._asMode = 'images'; sh._asAll = false; sh._ae = null; sh._asErr = '';
    sh._asSrc = { kind: 'review', embed: true, name: rs.name || 'Ad set', share: v, handle: null };
    sh._as = { busy: true, has: true, root: rs.name || 'Ad set' };
    sh.setState({ adSetsOpen: true });
    try {
      // this project from the editor; the rest from the store
      const me = this.shNorm(this.shPub());
      v.rs = Object.assign({}, rs, { items: (rs.items || []).filter(it => it.sid !== S.id) });
      await v.load();
      v.rs = rs;
      v.proj[S.id] = { st: me, base: me, rb: me, cache: {}, log: [], imgs: {}, assets: (async () => { await warmFonts(); return this.loadAssets(me); })() };
    } catch (e) { sh._as = { err: e.message || String(e), has: true, root: rs.name || 'Ad set' }; sh.forceUpdate(); return; }
    if (!sh.state.adSetsOpen || !sh._asSrc || sh._asSrc.share !== v) return;   // closed meanwhile
    const it = this.rsItem();
    if (it) { const pa = v.pathOf(it); sh._asSel = pa[0] + '\u0001' + pa[1]; }
    v.dir = v.build();
    sh.asView({ kind: 'review', embed: true, handle: v.dir, name: rs.name || 'Ad set', share: v });
  };
  // the review section of the Changes panel, for the designer working on one of the ad set's projects
  SP.rvRender = function () {
    const S = this._sh; if (!S || !S.ui) return;
    const sec = S.ui.root.querySelector('.rv');
    S.ui.root.querySelector('.shl-panel h2').textContent = S.rs ? (S.rs.name || 'Ad set') : 'Changes';
    if (!S.rs) { sec.hidden = true; return; }
    if (isPost(S.rs)) {
      sec.hidden = false;
      S.ui.root.querySelector('.shl-sub').textContent = 'Organic post · on Google Drive';
      const html = this.postPanel ? this.postPanel() : '';
      const m = sec.querySelector('.rv-main'); if (m._h !== html) { m._h = html; m.innerHTML = html; }
      sec.querySelector('.rv-dd').hidden = true;
      return;
    }
    sec.hidden = false;
    const rs = S.rs, it = this.rsItem(), auds = rsAuds(rs), all = rsOverall(auds);
    const mine = it ? auds.find(a => a.items.indexOf(it) >= 0) : null;
    S.ui.root.querySelector('.shl-sub').textContent = 'This project · ' + (it ? itemLabel(it) : 'not in the ad set');
    const main = (mine ? nowHtml(mine.steps, mine.done, mine.done ? '' : mine.now ? mine.now.sub : '') : '') +
      (it ? '<div class="rv-acts">' + itemActs(it, 'dd', this._rvBusy) + '</div>' : '') +
      '<p class="rv-sum"><span title="' + esc(all.ready ? 'Every audience is done — the package is ready for performance marketing.' : 'Audiences in this ad set that have finished every step') + '">' + (all.ready ? 'Package ready' : all.done + ' of ' + all.n + (all.n === 1 ? ' audience' : ' audiences') + ' done') + '</span>' +
      '<a href="' + esc(rsLink((rs.tok || {}).dd || '')) + '" target="_blank" rel="noopener">Open the ad set</a></p>' +
      (rs.tok ? planTodoHtml(rs, this._rsNextBusy, phOf(rs, it)) : '') +
      (window.Notification && Notification.permission === 'default' ? '<button type="button" class="rv-ntf" data-ntf="1" title="A Chrome notification when a step changes">Notify me of changes</button>' : '');
    const m = sec.querySelector('.rv-main');
    if (m._h !== main) { m._h = main; m.innerHTML = main; }
    const dd = sec.querySelector('.rv-dd');
    dd.hidden = !rs.tok;
    if (!dd.hidden) {
      const lk = linkRows(rs.tok), box = dd.querySelector('.rv-lks');
      if (box._h !== lk) { box._h = lk; box.innerHTML = lk; }
      const inp = dd.querySelector('.rv-drv input');
      if (document.activeElement !== inp) inp.value = rs.drive || '';
    }
  };

  // ══ THE AD SET TAB (CAS, 2026-10-28) ════════════════════════════════════════════════════════
  // The Copy window is gone; its place in the top bar (Ad set | Design) is this project's place in
  // its campaign. Three moves run the whole flow, and the header always offers the next one:
  //   initial setup (the ticket picked up, the words filled from Claude's reply) ·
  //   Design done (the content team checks the copy) · Create next audience (a blank canvas,
  //   filled from the same reply). Plain DOM in two empty hosts around the reply section, which
  //   stays CAS markup; React never reconciles these hosts.
  SP.adtMount = function () {
    const hosts = document.querySelectorAll('.adt-host[data-adt]');
    if (!hosts.length) return;
    hosts.forEach(el => {
      if (el._adt) return;
      el._adt = 1;
      el.addEventListener('click', e => this.adtClick(e));
    });
    this.adtRender();
    const S = this._sh;
    if (S && S.rs && (!this._adtLog || Date.now() - this._adtLog.at > 20000) && !this._adtLogBusy) this.adtLoadLog();
  };
  SP.adtLoadLog = async function () {
    const S = this._sh; if (!S || !S.rs) return;
    this._adtLogBusy = true;
    try { const r = await api('rsget', { id: S.id, full: '1' }); this._adtLog = { at: Date.now(), log: r.log || [] }; if (r.rs) this.rsSet(r.rs); }
    catch (e) { this._adtLog = { at: Date.now(), log: (this._adtLog || {}).log || [] }; }
    this._adtLogBusy = false; this.adtRender();
  };
  // the stage's action: what the designer does next on this project
  SP.adtNext = function () {
    const S = this._sh, rs = S && S.rs, it = rs ? this.rsItem() : null;
    if (!it) return null;
    const arb = it.lang === 'ARB', ph = phOf(rs, it), todo = rs.tok ? planTodo(rs, ph) : [];
    const eng = todo.find(t => t.lang === 'ENG'), ar = todo.find(t => t.lang === 'ARB' && t.market === it.market && t.aud === it.aud), tk = taskOf(it);
    // sent to Arabic, and the Arabic is not made yet: making it is the task
    if (tk === 'arabic' && !arb && ar) return { next: [ar.market, ar.aud, 'ARB', ph].join('|'), label: 'Make the Arabic', tip: 'A copy of this design for ' + ar.market + ' · ' + ar.aud + ', in Arabic, to translate' };
    // WITH THE DESIGNER: the hand-off opens the list of tasks, and the designer picks where it goes
    if (!it.design || (tk && tk !== 'done')) { const u = usualTask(it); return { send: it.sid, label: usualLabel(it, u), tip: u === 'copy' ? 'Hands it to the content team: pick who checks it and add a note. Something else lists the other tasks' : u === 'done' ? 'Nothing is left on this project. Something else lists the other tasks' : 'Pick the task this project goes to next — copy check, Arabic, animated, video or done — and who gets it' }; }
    if (!arb && ar && it.copy) return { next: [ar.market, ar.aud, 'ARB', ph].join('|'), label: 'Make the Arabic', tip: 'A copy of this design for ' + ar.market + ' · ' + ar.aud + ', in Arabic, to translate' };
    // THE NEXT DESIGN ALREADY STARTED (2026-11-27, branch home/streamline): once this one is sent,
    // the button offers another project of this phase that is still in the designer's hands and
    // theirs, before offering to create a new one. It opens in its own tab, as from the ad set page.
    const nd = (rs.items || []).find(x => x !== it && x.sid && phOf(rs, x) === ph && !x.design && !x.copy && taskOf(x) !== 'done' && toMine(x));
    if (nd) return { open: nd.sid, label: 'Next: ' + [nd.aud || nd.market, nd.lang === 'ARB' ? 'AR' : 'EN'].filter(Boolean).join(' · '), tip: 'Opens ' + itemLabel(nd) + ', which has not been sent yet, in a new tab' };
    if (eng) return { next: [eng.market, eng.aud, 'ENG', ph].join('|'), label: 'Create next audience', tip: 'A blank project for ' + eng.market + ' · ' + eng.aud + ', filled from the pasted copy' };
    if (ar) return { next: [ar.market, ar.aud, 'ARB', ph].join('|'), label: 'Make the Arabic', tip: 'A copy of this design for ' + ar.market + ' · ' + ar.aud + ', in Arabic, to translate' };
    return null;
  };
  SP.adtRender = function () {
    const hosts = document.querySelectorAll('.adt-host[data-adt]'); if (!hosts.length) return;
    const S = this._sh, rs = S && S.rs, it = rs ? this.rsItem() : null, busy = this._rvBusy || this._rsNextBusy;
    let top = '', bot = '';
    if (!it && this._rsFinding) {
      top = '<section class="adt adt-none" aria-busy="true"><div class="adt-h"><div class="adt-ht"><span class="adt-k">Ad set</span><h2>Looking for this project’s ad set…</h2></div></div>' +
        '<p class="adt-lead">Checking the campaigns on this computer’s Status list.</p></section>';
    } else if (!it) {
      top = '<section class="adt adt-none"><div class="adt-h"><div class="adt-ht"><span class="adt-k">Not in a campaign</span><h2>This project is not in an ad set</h2></div>' +
        '<div class="adt-acts"><button type="button" class="adt-q" data-a="find" title="Looks through every campaign on this computer’s Status list for this project">Look again</button>' +
        '<button type="button" class="p-btn" data-a="setup" title="Names its campaign, market, audience and language, and makes the links for the content team and performance marketing">' + PICO.go.replace('<svg', '<svg class="adt-gi"') + '<span>Add to an ad set</span></button></div></div>' +
        '<p class="adt-lead">If it belongs to a campaign that is not on this computer’s Status list, paste that campaign’s designer link into Status first, then Look again.</p></section>';
    } else {
      // Claude's reply lives on the ad set: an empty tab (a new audience, another computer) takes it
      if (rs.reply && this.brRead && !this.brRead().reply && this._adtReplied !== rs.reply) { this._adtReplied = rs.reply; setTimeout(() => this.brSet('reply', rs.reply), 0); }
      const ph = phOf(rs, it), auds = rsAuds(rs).filter(a => a.phase === ph), mine = auds.find(a => a.items.indexOf(it) >= 0), arb = it.lang === 'ARB';
      const nx = this.adtNext(), done = mine && mine.done;
      const back = !it.design ? null : !it.copy ? { act: 'design-open', label: 'Back to design' } : { act: 'copy-open', label: arb ? 'Reopen translation check' : 'Reopen copy check' };
      const btn = nx ? '<button type="button" class="p-btn adt-go" ' + (nx.send ? 'data-send="' + esc(nx.send) + '"' : nx.open ? 'data-opn="' + esc(nx.open) + '"' : nx.act ? 'data-act="' + esc(nx.act) + '"' : 'data-next="' + esc(nx.next) + '"') + ' title="' + esc(nx.tip) + '"' + (busy ? ' disabled' : '') + '>' +
        '<span>' + esc(busy && (busy === nx.act || busy === nx.next) ? 'Saving…' : nx.label) + '</span>' + PICO.go + '</button>' : '';
      const now = done ? 'Done — ready to run' : mine && mine.now ? (mine.now.task ? mine.now.label + ' · ' : '') + mine.now.sub : '';
      // WHAT THIS AUDIENCE DELIVERS, where the designer already looks (the Deliverables card further
      // down said "Missing" for a design being made and drew a column of "Not needed"). Chips, as on
      // the ad set page: the Static follows the project (ready once it is sent for its check); the
      // Animated version and the MVP video are ticked by the designer; what is not needed is not drawn.
      const ddT = !!(rs.tok && rs.tok.dd);
      const dlc = (() => {
        if (!mine) return '';
        // this project's own Animated badge counts at once; the audience's other projects by their hand mark
        const anMe = {}; if ((this.rvSum() || {}).anim) anMe[it.sid] = true;
        const cs = dlRows(rs, mine, anMe).flatMap(r => r.cells.map((x, i) => x.na ? null : Object.assign({ label: r.label + (i ? ' AR' : ' EN'), st: r.k === 'static' || x.auto }, x))).filter(Boolean);
        if (!cs.length) return '';
        return '<div class="adt-dl" role="group" aria-label="What this audience delivers"><span class="rvd-dlk">To deliver <b>' + cs.filter(x => x.on).length + ' of ' + cs.length + '</b></span><div class="rvd-dl">' + cs.map(x => x.st || !ddT
          ? '<span class="rvd-dlc"' + (x.on ? ' data-on="1"' : '') + ' title="' + (x.on ? (x.auto ? 'Ready: it has its Animated badge' : 'Ready') : x.st ? 'Pending: ready once it is sent for its check' : 'Pending') + '">' + (x.on ? PICO.tick : '<i></i>') + esc(x.label) + '</span>'
          : '<button type="button" class="rvd-dlc" data-dl="' + x.id + '" data-dlk="' + esc(mine.key) + '" aria-pressed="' + x.on + '"' + (busy ? ' disabled' : '') + ' title="' + esc(x.on ? 'Ready, ticked by ' + (x.by || 'someone') + '. Click to untick.' : 'Pending. Click when it is delivered.') + '">' + (x.on ? PICO.tick : '<i></i>') + esc(x.label) + '</button>').join('') + '</div></div>';
      })();
      top = '<section class="adt"><div class="adt-h"><div class="adt-ht">' +
        '<span class="adt-k">' + esc([rs.name, PRODUCT_NAME[rs.product], phMulti(rs) ? phN(ph) + ' phase' : ''].filter(Boolean).join(' · ')) + '</span>' +
        '<h2>' + esc([it.market, it.aud].filter(Boolean).join(' · ') || 'This project') + ' <s>' + (arb ? 'Arabic' : 'English') + '</s></h2>' +
        '<p class="adt-now" data-s="' + (done ? 'done' : 'prog') + '"><i></i>' + esc(now) + '</p>' + (() => {
          // the receipt of the last hand-off: it stays here after the flash has gone
          const rc = lastSend(rs, it); if (!rc) return '';
          return '<p class="adt-rc">' + esc((rc.k === 'design' ? 'Sent back to design' : rc.k === 'done' ? 'Marked done' : 'Sent to ' + rc.what) + (rc.by ? ' by ' + rc.by : '') + ' · ' + rc.when + (rc.who ? ' · with ' + rc.who : '')) +
            (rc.undo && !busy ? ' <button type="button" class="adt-undo" data-undo="' + esc(it.sid) + '" data-at="' + rc.undo + '">Undo</button>' : '') + '</p>' +
            (rc.note ? '<p class="adt-nt"><q>' + esc(rc.note) + '</q></p>' : '');
        })() + '</div>' +
        '<div class="adt-acts">' + (rs.tok && rs.tok.dd && !it.copy ? '<button type="button" class="adt-q" data-act="approved:' + esc(it.sid) + '" title="For an ad already signed off outside the review: marks it approved without the content team"' + (busy ? ' disabled' : '') + '>Already approved</button>' : '') +
        (back ? '<button type="button" class="adt-q" data-act="' + back.act + ':' + esc(it.sid) + '"' + (busy ? ' disabled' : '') + '>' + esc(back.label) + '</button>' : '') +
        (rs.tok && rs.tok.dd && !(nx && nx.send) ? '<button type="button" class="adt-q" data-send="' + esc(it.sid) + '" title="Pick the task this project goes to next, and who gets it"' + (busy ? ' disabled' : '') + '>Send to…</button>' : '') +
        (() => { const tw = this.carryOn(); if (!tw) return ''; const tl = (tw.lang || 'ENG') === 'ARB' ? 'Arabic' : 'English';
          return '<button type="button" class="adt-q" data-a="carry" title="' + esc('Puts this design on the ' + tl + ' project and keeps its own words, which stay approved') + '"' + (busy || this._carryBusy ? ' disabled' : '') + '>' + esc(this._carryBusy ? 'Carrying…' : 'Carry design to ' + tl) + '</button>'; })() +
        '<button type="button" class="p-ghost adt-ov" data-a="overview" title="Every audience and language of the campaign, rendered from the latest work">' + PICO.img.replace('<svg', '<svg class="adt-gi"') + '<span>Overview</span></button>' + '</div></div>' +
        (mine ? stepperHtml(stepsOf(mine), false, true) : '') + dlc + '</section>' + briefHtml(rs.ticket, true);
      // the campaign's audiences: each planned cell, with its progress; the designer sets them here
      const cells = rsCellsIn(rs, ph), byK = {};
      auds.forEach(a => { byK[a.market + '|' + a.aud] = a; });
      const keys = cells.map(c => c.market + '|' + c.aud);
      auds.forEach(a => { const ak = a.market + '|' + a.aud; if (keys.indexOf(ak) < 0 && a.market) { keys.push(ak); cells.push({ market: a.market, aud: a.aud, arb: !a.engOnly }); } });
      const dd = !!(rs.tok && rs.tok.dd), pm = phMulti(rs), arOn = c => pm ? arbIn(c, ph) : !!c.arb;
      const tiles = cells.map(c => {
        const k = c.market + '|' + c.aud, a = byK[k], me = mine && mine === a, st = a ? (a.done ? 'Done' : a.now ? a.now.label : '') : 'To make';
        return '<li class="adt-au"' + (me ? ' data-me="1"' : '') + (a && a.done ? ' data-done="1"' : '') + '><div class="adt-au-t"><s>' + esc(c.market) + '</s><b>' + esc(c.aud) + '</b></div>' +
          '<span class="adt-au-s">' + (me ? 'This project' : esc(st)) + '</span>' + (a ? segHtml(stepsOf(a)) : '<span class="rv-seg rv-seg-e"></span>') +
          (dd ? '<button type="button" class="rsp-l rsp-ar" aria-pressed="' + arOn(c) + '" data-arb="' + esc(k) + '"' + (pm ? ' data-ph="' + esc(ph) + '"' : '') + ' title="' + (pm ? (arOn(c) ? 'Arabic planned in ' + esc(phN(ph)) + ' — click: none in this phase' : 'No Arabic in ' + esc(phN(ph)) + ' — click to plan one') : arOn(c) ? 'Arabic version planned — click for English only' : 'English only — click to plan an Arabic version') + '">AR</button>' : '') + '</li>';
      }).join('');
      const tg = (g, v) => { const cur = g === 'markets' ? [...new Set(cells.map(c => c.market))] : [...new Set(cells.map(c => c.aud))], on = cur.indexOf(v) >= 0;
        return '<button type="button" class="rsp-t" aria-pressed="' + on + '" data-tg="' + g + '" data-v="' + esc(v) + '">' + (on ? PICO.tick : '') + esc(v) + '</button>'; };
      const audCard = '<section class="adt-card"><div class="adt-ch"><h3>' + (phMulti(rs) ? esc(phN(ph)) + ' audiences' : 'Audiences') + ' <s>' + cells.length + '</s></h3>' +
        (dd ? '<button type="button" class="adt-ed adt-set" data-a="settings" title="The campaign’s name, product, deadline, brief, markets, audiences and Arabic">' + PICO.tune + '<span>Ad set settings</span></button>' : '') +
        '</div><ul class="adt-aus">' + (tiles || '<li class="shl-empty">No audiences planned.</li>') + '</ul></section>';
      const log = ((this._adtLog || {}).log || []).concat((S.log || []).filter(e => (e.changes || []).some(c => c.kind !== 'note'))).sort((a, b) => b.at - a.at);
      // ACTIVITY FOLDED, NO LINKS (2026-11-27): the log opens on demand; the three team links are gone
      // (everyone opens the app), so only the Drive folder is left of that card
      const act = '<details class="adt-card adt-lk"><summary class="adt-ch"><h3>Activity <s>' + log.length + '</s></h3>' + PICO.more + '</summary><ol class="shl-list adt-log">' +
        (log.length ? log.slice(0, 60).map((e, i, l) => logEntryHtml(e, { max: 8, cont: logCont(l[i - 1], e), mine: e.by === StudioBase.shareName() })).join('') : '<li class="shl-empty">Nothing yet.</li>') + '</ol></details>';
      const links = dd && /^https?:\/\//.test(rs.drive || '') ? '<a class="adt-drv" href="' + esc(rs.drive) + '" target="_blank" rel="noopener">' + PICO.folder + '<span>Drive folder</span></a>' : '';
      // the ad set's video (CASV): the same tiles and Add video placeholder as Status
      const vsec = vidSecHtml(rs), vid = vsec ? '<section class="adt-card adt-vid">' + vsec.replace(/^<section[^>]*>/, '').replace('<h3>', '<div class="adt-ch"><h3>').replace('</h3>', '</h3></div>') : '';
      bot = audCard + vid + act + links;
    }
    hosts.forEach(el => {
      const html = el.dataset.adt === 'top' ? top : bot;
      if (el._h === html) return;
      const open = [...el.querySelectorAll('details')].map(x => x.open);
      el._h = html; el.innerHTML = html;
      el.querySelectorAll('details').forEach((x, i) => { if (open[i]) x.open = true; });
    });
  };
  SP.adtClick = async function (e) {
    const b = e.target.closest('button'); if (!b) return;
    const S = this._sh, rs = S && S.rs;
    if (b.dataset.copy) { const ok = await copyText(b.dataset.copy); b.textContent = ok ? 'Copied' : 'Select it'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); return; }
    if (b.dataset.a === 'setup') return this.reviewCreate();
    if (b.dataset.a === 'find') return this.rsFind(true);
    if (b.dataset.a === 'overview') return this.rsOverview();
    if (b.dataset.a === 'carry') return this.carryDesign();
    if ((b.dataset.a === 'vid' || b.dataset.a === 'vidadd') && rs) {
      const by = StudioBase.shareName() || 'Designer', after = r => { if (r) { this.rsSet(r); this.adtRender(); } };
      if (b.dataset.a === 'vid') vidOpen(S.id, rs, b.dataset.vid, by, after); else vidAdd(S.id, rs, by, after);
      return;
    }
    if (b.dataset.a === 'settings' && rs && rs.tok) {
      const by = StudioBase.shareName() || 'Designer';
      const r = await rsSettings(rs, p => rsSettingsSave(S.id, rs, p, by));
      if (r) { this.rsSet(r); this.adtRender(); S.ui.flash('Ad set settings saved'); }
      return;
    }
    if (b.dataset.act) return this.rvStep(b.dataset.act);
    if (b.dataset.undo) return this.rvUndo(b.dataset.undo, b.dataset.at);
    if (b.dataset.send) return this.sendTo(b.dataset.send);
    if (b.dataset.opn) { window.open(rsLink(b.dataset.opn), '_blank', 'noopener'); return; }
    if (b.dataset.next) return this.rsNext(b.dataset.next);
    if (!rs || !rs.tok) return;
    // a deliverable ticked by hand (animated, the MVP video), saved on the ad set and logged
    if (b.dataset.dl) {
      if (this._dlBusy) return; this._dlBusy = true;
      try { const r = await api('rsset', { id: S.id }, { by: StudioBase.shareName() || 'Designer', dl: { key: b.dataset.dlk, id: b.dataset.dl, on: b.getAttribute('aria-pressed') !== 'true' } }); this.rsSet(r.rs); }
      catch (er) { S.ui.flash(er.message || String(er)); }
      this._dlBusy = false; this.adtRender();
      return;
    }
    // the designer's settings: the planned audiences and their Arabic
    let cells = planCells(planOf(rs)).map(c => Object.assign({}, c));
    rsAuds(rs).forEach(a => { if (a.market && !cells.some(c => c.market === a.market && c.aud === a.aud)) cells.push({ market: a.market, aud: a.aud, arb: !a.engOnly }); });
    if (b.dataset.arb) {
      const c = cells.find(x => x.market + '|' + x.aud === b.dataset.arb), pk = b.dataset.ph; if (!c) return;
      const arbP = (rs.items || []).some(x => x.lang === 'ARB' && x.market === c.market && x.aud === c.aud && (!pk || phOf(rs, x) === pk));
      if (pk) {
        // one phase's Arabic: the others keep theirs
        const phs = phList(rs), off = arbOffOf(c).filter(k => phs.indexOf(k) >= 0), on = arbIn(c, pk);
        if (on && arbP) { S.ui.flash('This audience has an Arabic project in ' + phN(pk) + ' — remove it first.'); return; }
        if (!c.arb) { c.arb = true; c.arbOff = phs.filter(k => k !== pk); }
        else c.arbOff = on ? off.concat([pk]) : off.filter(k => k !== pk);
        if (phs.every(k => c.arbOff.indexOf(k) >= 0)) { c.arb = false; c.arbOff = []; }
      } else {
        if (c.arb && arbP) { S.ui.flash('This audience has an Arabic project — remove it first.'); return; }
        c.arb = !c.arb; c.arbOff = [];
      }
    }
    else if (b.dataset.tg) {
      const g = b.dataset.tg, v = b.dataset.v, ms = [...new Set(cells.map(c => c.market))], as = [...new Set(cells.map(c => c.aud))];
      const list = g === 'markets' ? ms : as, on = list.indexOf(v) >= 0;
      if (on && list.length === 1) { S.ui.flash(g === 'markets' ? 'Keep at least one market.' : 'Keep at least one audience.'); return; }
      const has = c => rsAuds(rs).some(a => a.market === c.market && a.aud === c.aud);
      if (on) {
        const drop = cells.filter(c => (g === 'markets' ? c.market : c.aud) === v);
        if (drop.some(has)) { S.ui.flash('That audience already has a project — remove the project first.'); return; }
        cells = cells.filter(c => drop.indexOf(c) < 0);
      } else {
        const nm = g === 'markets' ? MARKETS.filter(m => m === v || ms.indexOf(m) >= 0) : ms, na = g === 'auds' ? (AUDS[rs.product] || []).filter(a => a === v || as.indexOf(a) >= 0) : as;
        const out = []; nm.forEach(m => na.forEach(a => out.push(cells.find(c => c.market === m && c.aud === a) || { market: m, aud: a, arb: false })));
        cells = out;
      }
    } else return;
    b.disabled = true;
    try { const r = await api('rsset', { id: S.id }, { by: StudioBase.shareName() || 'Designer', plan: cells }); this.rsSet(r.rs); }
    catch (er) { S.ui.flash(er.message || String(er)); }
    this.adtRender();
  };
  // Claude's reply is kept on the ad set, so the next audience — or another designer — fills from it
  SP.rsReplySave = function (v) {
    const S = this._sh; if (!S || !S.rs || !(S.rs.tok && S.rs.tok.dd)) return;
    clearTimeout(this._rsReplyT);
    this._rsReplyT = setTimeout(async () => {
      try { const r = await api('rsset', { id: S.id }, { by: StudioBase.shareName() || 'Designer', reply: String(v || '') }); this._adtReplied = r.rs && r.rs.reply; this.rsSet(r.rs); } catch (e) {}
    }, 1500);
  };
  // Share › Ad set review: start an ad set from this project, or add it to one this computer knows.
  SP.reviewCreate = async function (preset) {
    const S = this._sh, b = this.shBind();
    if (S && S.rs) {
      if (preset && preset.dd && (S.rs.tok || {}).dd !== preset.dd) this.shFlash('This project is already in the ad set ' + (S.rs.name || '') + '. Remove it there first to move it.');
      else if (preset) this.shFlash('This project is already in this ad set.');
      this.shPanel(true); const d = S.ui.root.querySelector('.rv-dd'); if (d) d.open = true; return;
    }
    let known = Arch.list().filter(x => isRsId(x.id));
    if (preset && preset.dd && !known.some(k => k.id === preset.dd)) {
      try { const r = await api('rsinfo', { ids: preset.dd }); const x = (r.items || [])[0]; if (x && x.rs) { Arch.add(preset.dd, x.rs.name, x.rs.product, true); known = Arch.list().filter(k => isRsId(k.id)); } } catch (e) {}
    }
    const st = this.shPub(), C = this.constructor;
    const drive = dsOn();
    const plan = preset && preset.plan;
    const dlg = rsDialog({ known, name: (plan && plan.name) || st.campaign || this.shName(st), preset: preset && preset.dd, phase: preset && preset.phase, drive, folder: (plan && plan.folder) || lsGet('provident-rs-folder'), plan });
    const ans = await dlg.answer();
    if (!ans) return;
    if (plan && ans.mode === 'new') ans.plan = Object.assign({}, plan, { product: ans.product });
    if (!StudioBase.shareWho()) lsSet(NAME_KEY, ans.by);
    const label = itemLabel({ market: ans.market, aud: ans.aud, lang: ans.lang });
    const rejoined = async (rs, sid) => {
      dlg.busy('Reconnecting…');
      if (this._sh) this.shareStop(true);
      if (!(await this.shRejoin(sid, true))) { dlg.fail('This project is already ' + label + ' in ' + (rs.name || 'the ad set') + ', but it could not reconnect — open it from Review links.', 'Close'); return; }
      if (rs.tok && rs.tok.dd) Arch.add(rs.tok.dd, rs.name, rs.product);
      dlg.links(rs, 'This project is already ' + label + ' in ' + (rs.name || 'the ad set') + ' — it is reconnected, so your changes reach the review link again. The links are the same:');
    };
    if (ans.mode === 'add' && ans.dd) {
      try {
        const g = await api('rsget', { id: ans.dd });
        const rsx = g.rs || {}, aph = phList(rsx).indexOf(ans.phase) >= 0 ? ans.phase : phBase(rsx), inPh = x => phOf(rsx, x) === aph;
        const taken = (rsx.items || []).find(x => inPh(x) && x.market === ans.market && x.aud === ans.aud && x.lang === ans.lang);
        if (taken) {
          let pid = '';
          try { pid = (((await api('get', { id: ans.dd, p: taken.sid })) || {}).state || {}).pid || ''; } catch (e) {}
          if (pid && pid === this.state.pid) { await rejoined(rsx, taken.sid); return; }
          // A SECOND DESIGN (2026-11-11, by request): this English design's audience already has
          // one in the ad set, so it joins as the next design of it (“Investor · Design 2”), with
          // its own copy check and Arabic, the same as Add a design on Status
          if (ans.lang === 'ENG') {
            const ub = isUb(ans.aud) ? UB : '', root = audRoot(ans.aud), held = a => (rsx.items || []).some(x => inPh(x) && x.market === ans.market && x.aud === a && x.lang === 'ENG');
            let n = 2; while (held(root + DSG + n + ub) && n < 50) n++;
            ans.aud = root + DSG + n + ub;
          } else {
            dlg.fail(label + ' is already in ' + (rsx.name || 'the ad set') + ' as another project. Pick another audience or language, or open that project from Review links.', 'Close');
            return;
          }
        }
      } catch (e) { if (e && e.gdAuth) { /* signed out: the path below signs in and checks again */ } }
    }
    // A new ad set, or one that lives on Drive: its folder holds everything (see dsApi).
    if (drive && (ans.mode === 'new' || isDs(ans.dd))) {
      try {
        dlg.busy('Signing in to Google…');
        await window.providentDrive.signIn();   // first: the popup needs the click
        if (ans.folder) lsSet('provident-rs-folder', ans.folder);
        if (this._sh) this.shareStop(true);
        const rs = await this.dsReview(dlg, ans);
        if (rs.rejoin) { await rejoined(rs, rs.rejoin); return; }
        Arch.add(rs.tok.dd, rs.name, rs.product);
        dlg.links(rs, ans.mode === 'new' ? 'The ad set is ready in its Drive folder, with this project in ' + [ans.market, ans.aud, DS_LANG[ans.lang]].join(' / ') + '. ' + (ans.plan ? 'When this design is done, make each other audience from it in the Ad set review panel. ' : 'Add each other audience and language from its own project, the same way. ') + 'Send each team its link once:'
          : 'Added as ' + itemLabel({ market: ans.market, aud: ans.aud, lang: ans.lang }) + ' to ' + rs.name + ', in its own folder. The links are the same for the whole ad set:');
        this.shareStart(true);
      } catch (e) { dlg.fail(e.message || String(e), 'Close'); }
      return;
    }
    try {
      const id = b ? b.id : await this.shCreateRaw(dlg, ans.by);
      dlg.busy(ans.mode === 'new' ? 'Making the ad set…' : 'Adding the project…');
      const body = { by: ans.by, market: ans.market, aud: ans.aud, lang: ans.lang, sum: this.rvSum(this.shPub()), thumb: await this.rvThumb() };
      let r;
      if (ans.mode === 'new') r = await api('rsmake', { id }, Object.assign(body, { name: ans.name, product: ans.product }));
      else r = await api('rsadd', { id: ans.dd }, Object.assign(body, { sid: id }));
      if (ans.plan && r.rs && r.rs.tok) {
        // the share store keeps no plan: it is remembered on this computer, and the audiences
        // planned without Arabic are marked so on the ad set itself
        const cells = planCells(ans.plan), eo = {};
        lsSet(PLAN_LOCAL + r.rs.tok.dd, JSON.stringify(cells));
        cells.forEach(c => { if (!c.arb) eo[c.market + '|' + c.aud] = true; });
        if (Object.keys(eo).length) try { r = { rs: (await api('rsset', { id: r.rs.tok.dd }, { by: ans.by, eng_only: eo })).rs || r.rs }; } catch (e) {}
      }
      const bb = ssGet(this.shKey()) || {}; bb.role = 'dd'; bb.rs = r.rs; ssSet(this.shKey(), bb);
      Arch.add(r.rs.tok.dd, r.rs.name, r.rs.product);
      dlg.links(r.rs, ans.mode === 'new' ? 'The ad set is ready, with this project as ' + itemLabel({ market: ans.market, aud: ans.aud, lang: ans.lang }) + '. Add each other audience and language from its own project, the same way. Send each team its link once:'
        : 'Added as ' + itemLabel({ market: ans.market, aud: ans.aud, lang: ans.lang }) + ' to ' + r.rs.name + '. The links are the same for the whole ad set:');
      if (this._sh) { this._sh.role = 'dd'; this._sh.rs = r.rs; this.shPanel(true); this.shPoll(true); }
      else this.shareStart(true);
    } catch (e) { dlg.fail(e.message || String(e), 'Close'); }
  };
  // the dialog: a new ad set (name, product) or one this computer knows; then this project's
  // market, audience and language
  // A progress bar under a dialog's status line: p 0..1 fills it, no p runs it, null removes it.
  function stBar(box, p) {
    const st = box.querySelector('.shl-st'); if (!st) return;
    let b = box.querySelector('.shl-pg');
    if (p === null) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'shl-pg'; b.setAttribute('role', 'progressbar'); b.setAttribute('aria-label', 'Saving'); b.innerHTML = '<i></i>'; st.after(b); }
    if (typeof p === 'number') { b.removeAttribute('data-run'); b.setAttribute('aria-valuenow', Math.round(p * 100)); b.firstChild.style.width = Math.max(4, Math.min(100, p * 100)).toFixed(1) + '%'; }
    else { b.setAttribute('data-run', ''); b.removeAttribute('aria-valuenow'); b.firstChild.style.width = ''; }
  }
  function rsDialog(o) {
    injectCss();
    const el = document.createElement('div');
    el.className = 'shl-dlg';
    const opt = (v, l, on) => '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(l) + '</option>';
    el.innerHTML = '<div class="shl-dlg-c shl-wide" role="dialog" aria-modal="true" aria-labelledby="rsd-t"><h2 id="rsd-t">Ad set review</h2>' +
      '<p class="shl-lead">An ad set holds every project of a campaign — each market, audience and language — under one set of links for the content team and performance marketing.</p>' +
      '<div class="rsd">' +
      (o.known.length ? '<div class="rsd-mode p-tabs" role="radiogroup"><button type="button" data-mode="new" data-on="1">Start a new ad set</button><button type="button" data-mode="add">Add to an ad set</button></div>' : '') +
      '<div class="rsd-new"><label class="shl-fld"><span>Ad set name</span><input class="p-in" data-f="name" maxlength="120" value="' + esc(o.name || '') + '"></label>' +
      '<div class="shl-fld"><span>Product</span><div class="p-tabs rsd-prod"><button type="button" data-prod="residential" data-on="1">Residential</button><button type="button" data-prod="commercial">Commercial</button></div></div>' +
      (o.drive ? '<label class="shl-fld"><span>Main folder · Google Drive</span><input class="p-in" data-f="folder" placeholder="Empty: the campaigns folder" autocomplete="off" value="' + esc(o.folder || '') + '">' +
        '<small class="rsd-hint">Every project of the ad set is saved in it, one folder per market, audience and language, with its pictures in Assets. Everyone who opens a link signs in with their Provident Google account and needs access to this folder.</small></label>' : '') +
      '</div>' +
      (o.known.length ? '<label class="shl-fld rsd-add" hidden><span>Ad set</span><select class="p-in" data-f="dd">' + o.known.map(k => opt(k.id, (k.name || 'Ad set') + (k.product ? ' · ' + (PRODUCT_NAME[k.product] || k.product) : ''))).join('') + '</select></label>' : '') +
      '<p class="rsd-cap">This project is</p><div class="rsd-row">' +
      '<label class="shl-fld"><span>Market</span><select class="p-in" data-f="market">' + MARKETS.map((m, i) => opt(m, m, !i)).join('') + '</select></label>' +
      '<label class="shl-fld"><span>Audience</span><select class="p-in" data-f="aud"></select></label>' +
      '<label class="shl-fld"><span>Language</span><select class="p-in" data-f="lang">' + opt('ENG', 'English', true) + opt('ARB', 'Arabic') + '</select></label>' +
      // WHICH PHASE (2026-11-11): an ad set with phases files the project in the one picked — the
      // Status tab it was added from, else the newest. Without it every project went to the first.
      '<label class="shl-fld rsd-ph" hidden><span>Phase</span><select class="p-in" data-f="phase"></select></label></div>' +
      '<label class="shl-fld"><span>Your name</span><input class="p-in" data-f="by" maxlength="60" autocomplete="name" placeholder="e.g. Sara"></label></div>' +
      '<p class="shl-note">' + (o.drive ? 'Whoever holds a link has its role. Your name is shown beside every change you make.' : 'No sign-in — whoever holds a link has its role. Your name is shown beside every change you make.') + '</p><p class="shl-st" aria-live="polite"></p>' +
      '<div class="shl-lks-h" hidden></div><div class="shl-acts"><button class="p-ghost shl-x">Cancel</button><button class="p-btn shl-go">Make the ad set</button></div></div>';
    document.body.appendChild(el);
    const $ = s => el.querySelector(s), go = $('.shl-go'), x = $('.shl-x');
    let mode = 'new', prod = 'residential', res;
    const known = id => o.known.find(k => k.id === id) || {};
    const fillAud = () => {
      const p = mode === 'new' ? prod : (known($('[data-f="dd"]').value).product || '');
      const list = (AUDS[p] || ['Family', 'Investor', 'Hybrid']).concat(BROAD), cur = $('[data-f="aud"]').value;
      $('[data-f="aud"]').innerHTML = list.map(a => opt(a, a, a === cur)).join('');
    };
    const setMode = m => {
      mode = m;
      el.querySelectorAll('[data-mode]').forEach(b => { if (b.dataset.mode === m) b.dataset.on = '1'; else delete b.dataset.on; });
      $('.rsd-new').hidden = m !== 'new'; if ($('.rsd-add')) $('.rsd-add').hidden = m !== 'add';
      go.textContent = m === 'new' ? 'Make the ad set' : 'Add to the ad set';
      fillAud(); fillPh();
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mode) setMode(b.dataset.mode);
      if (b.dataset.prod) { prod = b.dataset.prod; el.querySelectorAll('[data-prod]').forEach(y => { if (y === b) y.dataset.on = '1'; else delete y.dataset.on; }); fillAud(); }
    });
    const phSeq = { n: 0 };
    const fillPh = async () => {
      const box = $('.rsd-ph'), sel = $('[data-f="phase"]'), id = mode === 'add' && $('[data-f="dd"]') ? $('[data-f="dd"]').value : '', n = ++phSeq.n;
      box.hidden = true; sel.innerHTML = '';
      if (!id) return;
      let list = [];
      try { list = phList((await api('rsget', { id })).rs || {}); } catch (e) { return; }
      if (n !== phSeq.n || !list.length) return;
      const pick = list.indexOf(o.phase) >= 0 && id === o.preset ? o.phase : list[list.length - 1];
      sel.innerHTML = list.map(k => opt(k, phN(k), k === pick)).join('');
      box.hidden = list.length < 2;
    };
    if ($('[data-f="dd"]')) $('[data-f="dd"]').addEventListener('change', () => { fillAud(); fillPh(); });
    $('[data-f="by"]').value = StudioBase.shareName();
    if (o.preset && $('[data-f="dd"]')) { $('[data-f="dd"]').value = o.preset; setMode('add'); }
    if (o.plan) {
      // set up on the home page: everything is already chosen — this project is the plan's first
      // audience in English, and the dialog is only the click Google's sign-in needs
      const c0 = planCells(o.plan)[0] || {};
      if ($('.rsd-mode')) $('.rsd-mode').style.display = 'none';   // .p-tabs' display beats [hidden]
      prod = o.plan.product === 'commercial' ? 'commercial' : 'residential';
      el.querySelectorAll('[data-prod]').forEach(y => { if (y.dataset.prod === prod) y.dataset.on = '1'; else delete y.dataset.on; });
      fillAud();
      if (c0.market) $('[data-f="market"]').value = c0.market;
      if (c0.aud) $('[data-f="aud"]').value = c0.aud;
      $('.shl-lead').textContent = 'Your campaign’s ad set, as set up on the home page. This project is its first audience. Check the details, then make it.';
      if (o.plan.by) $('[data-f="by"]').value = o.plan.by;
    }
    fillAud();
    const p = new Promise(r => { res = r; });
    const close = v => { el.remove(); res(v); };
    go.onclick = () => {
      const v = f => ($('[data-f="' + f + '"]') || {}).value || '';
      const by = v('by').replace(/\s+/g, ' ').trim();
      if (!by) { $('.shl-st').textContent = 'Add your name so others know who made a change.'; $('[data-f="by"]').focus(); return; }
      if (mode === 'new' && !v('name').trim()) { $('.shl-st').textContent = 'Name the ad set.'; $('[data-f="name"]').focus(); return; }
      if (mode === 'new' && o.drive && v('folder').trim() && !window.providentDrive.id(v('folder'))) { $('.shl-st').textContent = 'Paste the link of the Google Drive folder the ad set goes in — open the folder in Drive and copy the address; it contains /folders/.'; $('[data-f="folder"]').focus(); return; }
      res({ mode, by, name: v('name').trim(), product: prod, dd: v('dd'), market: v('market'), aud: v('aud'), lang: v('lang'), phase: mode === 'add' ? v('phase') : '', folder: v('folder').trim() });
    };
    x.onclick = () => close(null);
    el.onkeydown = e => { if (e.key === 'Escape') close(null); };
    setTimeout(() => ($('[data-f="name"]') || $('[data-f="by"]')).focus(), 30);
    return {
      answer: () => p,
      busy: (t, pr) => { $('.shl-st').textContent = t; stBar(el, pr); go.disabled = true; go.textContent = 'Saving…'; el.querySelectorAll('input,select,.rsd button').forEach(i => { i.disabled = true; }); },
      fail: (t, btn) => { stBar(el, null); $('.shl-st').textContent = t; $('.shl-st').classList.add('bad'); go.textContent = btn || 'Close'; go.disabled = false; go.onclick = () => el.remove(); x.hidden = true; },
      links: (rs, lead) => {
        stBar(el, null); $('.rsd').hidden = true; $('.shl-note').textContent = ''; $('.shl-st').textContent = '';
        $('.shl-lead').textContent = lead;
        const box = $('.shl-lks-h'); box.hidden = false; box.className = 'rv-lks shl-lks'; box.innerHTML = linkRows(rs.tok);
        box.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; const ok = await copyText(b.dataset.copy); b.textContent = ok ? 'Copied' : 'Select it'; });
        x.hidden = true; go.textContent = 'Done'; go.disabled = false; go.onclick = () => el.remove();
      }
    };
  }

  // ---- an AD SET LINK: the Ad sets window over every project in the ad set ----
  // The window reads a stand-in folder (the shape Drive and dropped folders use): one folder per
  // market, one per audience and language inside it, each holding the project's file and its
  // Variant folders. Every image is rendered on demand from that project's state with its own
  // photos (fetched from the share store), so it is always the latest. Edit text writes the
  // words back into that project on the share store, merged over anything saved meanwhile.
  const RS_KEY = 'provident-share:rs';
  const RS = {
    cur: null,
    async open(shell, tok, d) {
      const role = d.role, rs = d.rs || {};
      const dlg = nameDialog({ title: role === 'ct' ? 'Check the copy' : role === 'pm' ? 'Ad set package' : 'Your ad set', btn: 'Open', auto: true,
        lead: '<b>' + esc(rs.name || 'Ad set') + '</b> · ' + (rs.items || []).length + ((rs.items || []).length === 1 ? ' project' : ' projects') + '. ' +
          (role === 'ct' ? 'You see the words of every project beside its images. Change them as needed — the images update as you type — then approve the English copy, and later the translation, for each audience.'
            : role === 'pm' ? 'You see every project’s images, rendered from the latest work. Each audience can be downloaded when it is done; the whole set is Package ready when every audience is. Edit text changes the words of a project, and the images update as you type.'
              : 'The designer’s overview: every project, its status, and a link to open each in the full studio.'),
        note: 'Your name is shown beside every change you make.' });
      const name = await dlg.name();
      if (!name) return;
      if (!StudioBase.shareWho()) lsSet(NAME_KEY, name);
      dlg.busy('Loading the projects…');
      try { await this.start(shell, tok, d); dlg.close(); }
      catch (e) { dlg.fail(e.message || String(e), 'Close'); }
    },
    async resume(shell, tok) {
      try {
        const d = await api('rsget', { id: tok, full: '1' });
        // a tab that once opened the designer's link kept it, and the old overview window came
        // back over whatever loaded next (any project with no id yet matched): drop it instead
        if (d.role === 'dd') { ssSet(RS_KEY, null); return; }
        await this.start(shell, tok, d);
      }
      catch (e) { ssSet(RS_KEY, null); }
    },
    async start(shell, tok, d) {
      if (this.cur) this.cur.stop(true);
      if (d.role === 'dd' && d.rs && d.rs.tok && !isPost(d.rs)) Arch.add(tok, d.rs.name, d.rs.product);
      const v = this.cur = new RsView(shell, tok, d);
      v.want = shell._shP || ''; shell._shP = '';
      ssSet(RS_KEY, { id: tok, pid: (shell.eng && shell.eng.state && shell.eng.state.pid) || '' });
      await v.load();
      v.view();
      // Performance marketing has the bar and its See details window: no side panel at all.
      // The content team opens on the words; their Activity panel opens from the top bar.
      if (v.role === 'dd' ? lsGet('provident-share-open') === '1' : v.role === 'ct' && lsGet('provident-share-open-ct') === '1') v.shPanel(true);
    }
  };
  function RsView(shell, tok, d) {
    this.shell = shell; this.eng = shell.eng; this.tok = tok; this.role = d.role; this.rs = d.rs;
    this.proj = {}; this.ln = d.ln || 0; this.rlog = d.log || []; this.ver = 1; this.scanned = 0;
    this.busy = false; this.err = ''; this.burst = null; this.lastW = 0;
    this.seen = +lsGet('provident-share-seen:' + tok) || Date.now();
    injectCss();
    this.ui = buildUi(this);
    this.ui.root.dataset.role = this.role;
    this.ui.root.querySelector('.shl-share').hidden = true;
    const h = document.documentElement;
    h.classList.add('shl-on', 'rs-on');
    h.classList.remove('lnk-wait');   // studio-base: the link's cover over the start screen
    h.classList.toggle('rv-as', this.role !== 'dd');
    h.classList.toggle('rv-pm', this.role === 'pm');
    h.dataset.rvRole = this.role;
    if (this.role === 'pm' || this.role === 'ct') this.barMake();
    this.tick = setInterval(() => this.onTick(), 1000);
    this.poll = setInterval(() => this.shPoll(), POLL);
    this.clock = setInterval(() => this.shRender(), 30000);
    this.onVis = () => { if (!document.hidden) this.shPoll(); };
    document.addEventListener('visibilitychange', this.onVis);
    this.ui.status('ok');
  }
  const RV = RsView.prototype;
  // the project a folder of the overview holds: its own designer link, or this one
  RV.projOf = function (key) {
    const it = (this.rs.items || []).find(x => { const pa = this.pathOf(x); return pa[0] + '\u0001' + pa[1] === key; });
    if (!it || it.ext) return null;
    return { sid: it.sid, label: itemLabel(it), here: !!(this.embed && this.eng._sh && this.eng._sh.id === it.sid), href: this.eng.shLink(it.sid) };
  };

  RV.link = function () { return rsLink(this.tok); };
  RV.here = function () { const sh = this.shell; return !!(sh.state.adSetsOpen && sh._asSrc && sh._asSrc.share === this); };
  // every project's state, its revision and its photo map
  RV.load = async function () {
    const items = (this.rs.items || []).filter(it => !this.proj[it.sid]), warm = isDs(this.tok) && !this.loaded;
    this.loaded = true;
    await pool(items, 3, async it => {
      try {
        // the first load follows rsget, which has just read every project file from Drive
        const d = await api('get', Object.assign({ id: this.tok, p: it.sid }, warm ? { warm: '1' } : {}));
        const st = this.eng.shNorm(d.state);
        this.proj[it.sid] = { st, base: st, rb: st, rev: d.rev, n: d.n, from: d.from, log: d.log || [], imgs: d.imgs || {}, cache: {}, photos: null, assets: null, pend: false, ext: d.ext || null };
      } catch (e) { this.proj[it.sid] = { gone: e.message || String(e), st: null, cache: {}, log: [] }; }
    });
    Object.keys(this.proj).forEach(sid => { if (!(this.rs.items || []).some(it => it.sid === sid)) delete this.proj[sid]; });
    this.ver++;
  };
  RV.photos = function (sid) {
    const p = this.proj[sid];
    if (!p.photos) p.photos = (async () => {
      const out = {};
      await pool(Object.keys(p.imgs || {}), 3, async sl => { const r = await fetchRec(this.tok, p.imgs[sl], sid); if (r) out[sl] = r; });
      // the ad set's QR (Ad set settings) before the design has been opened to take it (rsQrApply)
      const q = this.rs && this.rs.qr;
      if (q && q.u && q.id && !isPost(this.rs) && ((p.st && p.st.qr) || {}).rsq !== q.id) out['adstudio-qr'] = { u: q.u, s: 1, x: 0, y: 0 };
      return out;
    })();
    return p.photos;
  };
  // `small`: the tile's thumbnail, drawn 640px tall instead of shrinking the full export (a
  // Story is 2160 x 3840) — the full file is rendered only when someone opens or downloads it
  RV.render = function (sid, vi, sk, small) {
    const p = this.proj[sid], k = (small ? 's' : '') + vi + ':' + sk;
    if (!p.cache[k]) p.cache[k] = (async () => {
      const st = p.st, C = this.eng.constructor, full = C.exportScale(sk, st), t = C.PXT[sk];
      if (!p.assets) p.assets = (async () => { await warmFonts(); return this.eng.loadAssets(st, await this.photos(sid)); })();
      const a = await p.assets;
      await projFonts(st);
      const r = await this.eng.rasterFile(this.eng.buildOps(st, vi, sk, a), 'jpg', small && t ? Math.min(full, 640 / t.H) : full);
      StudioBase.applyFont(this.eng.state);
      return r.data;
    })();
    return p.cache[k];
  };
  // A variant's design over its video background, for the window's tiles and placement preview:
  // the project, its photos and the clip from Drive (CampaignStudio.anLive draws it)
  RV.animOf = function (sid, vi, sk) {
    const p = this.proj[sid], v = p && p.st && (p.st.variants || [])[vi];
    if (!v || !v.bgClip || !v.bgClip.f) return Promise.resolve(null);
    const k = 'a' + vi;
    if (!p.cache[k]) p.cache[k] = (async () => {
      if (!p.assets) p.assets = (async () => { await warmFonts(); return this.eng.loadAssets(p.st, await this.photos(sid)); })();
      const [a, b] = await Promise.all([p.assets, dsClipGet(v.bgClip.f)]);
      await projFonts(p.st);
      return { eng: this.eng, st: p.st, vi, assets: a, url: URL.createObjectURL(b) };
    })().catch(e => { delete p.cache[k]; throw e; });
    return p.cache[k].then(x => x && Object.assign({}, x, { sk }));
  };
  // English first: "Family" sorts before "Family · Arabic" in the window's list
  // (with more than one phase the market folder carries it: "Launch · Local", "Teaser · Local")
  RV.pathOf = function (it) { return it.market && it.aud ? [phPre(this.rs, it) + it.market, it.aud + (it.lang === 'ARB' ? ' · Arabic' : '')] : ['Ad set', ((this.proj[it.sid] || {}).st || {}).campaign || 'Project']; };
  RV.build = function () {
    const me = this, C = this.eng.constructor, lm = Date.now();
    const file = (nm, type, data, extra) => Object.assign({ kind: 'file', name: nm, modified: lm, live: true,
      getFile: async () => new File([await data()], nm, { type, lastModified: lm }),
      createWritable: async () => ({ write: async () => {}, close: async () => {} }) }, extra || {});
    const dirH = (nm, kids) => ({ kind: 'directory', name: nm, queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      async *entries() { for (const k of kids) yield [k.name, k]; },
      async getDirectoryHandle(x) { const f = kids.find(k => k.kind === 'directory' && k.name === x); if (f) return f; const e = new Error('Not found'); e.name = 'NotFoundError'; throw e; } });
    const tree = {};
    this.extMp4 = {};
    (this.rs.items || []).forEach(it => {
      const p = this.proj[it.sid]; if (!p || !p.st) return;
      const [m, a] = this.pathOf(it), sid = it.sid, st = p.st;
      // A DESIGN MADE OUTSIDE CAS (op rsext): a stand-in project file and its uploaded images, read
      // from Drive as they are — named as CAS's exports, so the window files them by shape — and
      // its animated MP4s noted for the package (RV.download)
      if (p.ext) {
        const xf = p.ext.files || {}, nm = String(p.ext.name || 'Outside design').replace(/[^\w\-. ]/g, '').trim() || 'Outside design';
        const imgs = EXT_SK.filter(k => xf[k] && xf[k].f).map(k => {
          const o = xf[k], fn = nm + '_Variant A_' + EXT_NAME[k] + (/png/.test(o.type || '') ? '.png' : '.jpg');
          if (o.mp4) this.extMp4[fn] = o.mp4;
          return file(fn, o.type || 'image/jpeg', () => dsClipGet(o.f), { lazy: true, dim: o.w && o.h ? o.w + ' × ' + o.h : '', thumb: () => dsClipGet(o.f) });
        });
        const stub = file(itemLabel(it) + '.adstudio.json', 'application/json', async () => JSON.stringify({ app: EXT_APP, state: { campaign: p.ext.name || 'Outside design', outside: 1 } }));
        if (imgs.length) (tree[m] || (tree[m] = [])).push(dirH(a, [stub, dirH('Variant A', imgs)]));
        return;
      }
      const nm = (st.campaign || 'Campaign').replace(/[^\w\-. ]/g, '').trim() || 'Campaign';
      const pub = () => { p.rb = p.st; return { app: 'provident-ad-studio', state: p.st }; };
      const json = file(itemLabel(it) + '.adstudio.json', 'application/json', async () => JSON.stringify(pub()), {
        getFull: async () => new File([JSON.stringify(Object.assign(pub(), { images: await me.photos(sid) }))], itemLabel(it) + '.adstudio.json', { type: 'application/json' })
      });
      if (!this.embed) json.createWritable = async () => {
        const parts = [];
        return { write: async x => { parts.push(x && x.data !== undefined ? x.data : x); },
          close: async () => { const doc = JSON.parse(await new Blob(parts.map(q => q instanceof Blob ? q : new Blob([q]))).text()); me.onJson(sid, doc.state); } };
      };
      const kids = [json];
      (st.variants || []).slice(0, 26).forEach((v, vi) => {
        const L = 'Variant ' + String.fromCharCode(65 + vi);
        // lazy: the window lays the tile out from its size and renders it in the background
        const dim = sk => { const t = C.PXT[sk] || {}, sc = C.exportScale(sk, st); return t.W ? Math.round(t.W * sc) + ' × ' + Math.round(t.H * sc) : ''; };
        const files = C.sizesFor(st, v).filter(k => RV_SIZES.indexOf(k) >= 0)
          .map(sk => file(nm + '_' + L + '_' + (C.EXPORT_NAME[sk] || sk) + '.jpg', 'image/jpeg', () => me.render(sid, vi, sk),
            { lazy: true, dim: dim(sk), thumb: async () => new Blob([await me.render(sid, vi, sk, true)], { type: 'image/jpeg' }),
              // a video background (1:1 and 9:16): what the window needs to play the design live
              anim: (sk === 'sq' || sk === 'st') && v.bgVid && v.bgClip && v.bgClip.f ? () => me.animOf(sid, vi, sk) : undefined }));
        if (files.length) kids.push(dirH(L, files));
      });
      (tree[m] || (tree[m] = [])).push(dirH(a, kids));
    });
    return dirH(this.rs.name || 'Ad set', Object.keys(tree).map(m => dirH(m, tree[m])));
  };
  RV.view = function () {
    const sh = this.shell;
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__rv = this;   // a test handle, local only (as __casAn)
    this.dir = this.build(); this.scanned = this.ver;
    sh._asMode = this.role === 'ct' ? 'text' : 'images'; sh._asAll = false; sh._ae = null;
    // THE FIRST PROJECT ON SCREEN (2026-11-25, /impeccable critique): the one the link names, else
    // for the content team the first waiting on their check — not the nav's first row, which is the
    // English an Arabic checker has nothing to do with. Once per open; later redraws keep the choice.
    if (!this.picked && this.role !== 'dd') {
      this.picked = true;
      const its = this.rs.items || [], it = (this.want && its.find(x => x.sid === this.want)) || (this.role === 'ct' ? this.ctQueue()[0] : null);
      if (it) sh._asSel = this.pathOf(it).join('\u0001');
    }
    if (!sh.state.adSetsOpen) sh.setState({ adSetsOpen: true });
    sh.asView({ kind: 'review', handle: this.dir, name: this.rs.name || 'Ad set', share: this, lock: this.role !== 'dd' });
  };
  RV.editing = function () {
    const ae = this.shell._ae, a = document.activeElement;
    return !!((ae && (ae.dirty || ae.saving)) || (a && a.closest && a.closest('.as-ov') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)));
  };
  RV.onTick = function () {
    const sh = this.shell, here = this.here();
    if (!here && this.role !== 'dd' && !StudioBase.loadingSession) { this.view(); return; }
    this.ui.root.classList.toggle('away', !here);
    document.documentElement.classList.toggle('shl-open', here && this.ui.root.classList.contains('open'));
    document.documentElement.classList.toggle('rs-on', here);
    if (here) {
      // the content team stays on the words; performance marketing switches Images | Edit text
      const mode = this.role === 'ct' ? 'text' : null;
      if (mode && (sh._asMode || 'images') !== mode && sh.asSetMode) sh.asSetMode(mode);
      if (this.ver !== this.scanned && !(sh._as && sh._as.busy) && !this.editing()) {
        const sel = sh._asSel;
        this.dir = this.build(); this.scanned = this.ver;
        sh._asSrc = Object.assign({}, sh._asSrc, { handle: this.dir });
        sh._ae = null; sh._asSel = sel; sh.asScan();
      }
    }
    const queued = Object.keys(this.proj).filter(s => this.proj[s].pend);
    if (queued.length && !this.busy && Date.now() - this.lastW > 1500) this.save(queued[0]);
    this.ui.status(this.busy || queued.length ? 'saving' : (this.err ? 'error' : 'ok'), this.err || undefined);
    this.panelRender();
    if (this.role === 'pm' || this.role === 'ct') this.barRender();
  };
  // Edit text saved a project: merge it onto that project as it is now, against what was read
  RV.onJson = function (sid, st) {
    const p = this.proj[sid]; if (!p) return;
    const mine = this.eng.shNorm(st);
    p.st = merge3(p.rb || p.st, mine, p.st); p.rb = mine;
    p.cache = {}; p.pend = true; this.lastW = Date.now();
  };
  RV.words = function (it, st) {
    const out = {}, C = this.eng.constructor;
    try { const flat = C.copyFlat(C.copySnap(st, 'draft')); Object.keys(flat).forEach(k => { out[k] = flat[k]; }); } catch (e) {}
    return out;
  };
  RV.save = async function (sid) {
    if (this.busy) return;
    this.busy = true;
    const p = this.proj[sid], it = (this.rs.items || []).find(x => x.sid === sid), by = StudioBase.shareName() || 'Someone';
    try {
      for (let tries = 0; tries < 4; tries++) {
        const sent = JSON.parse(JSON.stringify(p.st));
        const A = this.words(it, p.base), B = this.words(it, sent), ch = [], lab = itemLabel(it);
        Object.keys(B).forEach(k => { const x = A[k], y = B[k]; if (!x || x.value !== y.value) ch.push({ kind: x && x.value ? (y.value ? 'changed' : 'removed') : 'added', page: lab + (y.page ? ' · ' + y.page : ''), label: y.label, was: x ? x.value : '', now: y.value }); });
        Object.keys(A).forEach(k => { if (!B[k] && A[k].value) ch.push({ kind: 'removed', page: lab, label: A[k].label, was: A[k].value, now: '' }); });
        const burst = this.burstOf(ch);
        try {
          const r = await api('save', { id: this.tok, p: sid }, { base: p.rev, state: sent, by, burst: burst.id, changes: burst.list, sum: this.eng.rvSum(sent) });
          p.rev = r.rev; p.base = sent;
          if (canon(p.st) === canon(sent)) p.pend = false;
          this.err = '';
          await this.pull(sid, true);
          this.thumbFor(sid);
          return;
        } catch (e) {
          if (!e.stale) throw e;
          await this.pull(sid);
        }
      }
      throw new Error('Could not save — others kept saving at the same moment. It will try again.');
    } catch (e) { this.err = e.message || String(e); this.lastW = Date.now() + 8000; }
    finally { this.busy = false; }
  };
  // A save from the ad set link changes a project the designer may not have open, so the
  // preview on Review links is redrawn here too: that project's own state and photos.
  RV.thumbFor = async function (sid) {
    const p = this.proj[sid]; if (!p || this.embed) return;
    const now = Date.now(); if (now - (p.thumbAt || 0) < 5000) { p.thumbDue = true; return; }
    p.thumbAt = now; p.thumbDue = false;
    try {
      const th = await this.eng.rvThumb(p.st, await this.photos(sid));
      if (th) await api('thumb', { id: this.tok, p: sid }, { thumb: th, v: THUMB_V, sum: this.eng.rvSum(p.st) });
    } catch (e) { p.thumbDue = true; }
    if (p.thumbDue) setTimeout(() => { if (this.proj[sid] && this.proj[sid].thumbDue) this.thumbFor(sid); }, 5200);
  };
  RV.burstOf = function (ch) {
    const now = Date.now();
    if (!this.burst || now - this.burst.t > BURST) this.burst = { id: Math.random().toString(36).slice(2, 12), t: now, map: {}, order: [] };
    const B = this.burst; B.t = now;
    ch.forEach(c => {
      const k = [c.page || '', c.label || ''].join('|'), o = B.map[k];
      if (!o) { B.map[k] = Object.assign({}, c); B.order.push(k); }
      else { o.now = c.now; o.kind = o.was ? (c.now ? 'changed' : 'removed') : 'added'; }
    });
    return { id: B.id, list: B.order.map(k => B.map[k]).filter(c => c.was !== c.now) };
  };
  // someone else's save on one project: their state, with this person's unsaved words on top
  RV.pull = async function (sid, logOnly) {
    const p = this.proj[sid];
    const d = await api('sync', { id: this.tok, p: sid, from: Math.max(0, (p.n || 0) - 1) });
    p.log = p.log.slice(0, Math.max(0, d.from - (p.from || 0))).concat(d.log || []).slice(-150); p.from = Math.max(0, d.n - p.log.length); p.n = d.n;
    if (!logOnly && d.rev !== p.rev) {
      const theirs = this.eng.shNorm(d.state);
      p.st = merge3(p.base, p.st, theirs); p.base = theirs; p.rev = d.rev;
      if (canon(d.imgs || {}) !== canon(p.imgs || {})) { p.imgs = d.imgs || {}; p.photos = null; p.assets = null; }
      p.cache = {}; this.ver++;
    }
  };
  RV.shPoll = async function (force) {
    if (this.polling || this.busy) return;
    // in the background: only the steps (for the notification), every 45s, no project pulls
    const bg = !force && document.hidden;
    if (bg && Date.now() - (this.hidPoll || 0) < 45000) return;
    if (bg) this.hidPoll = Date.now();
    this.polling = true;
    try {
      const d = await api('rsget', { id: this.tok });
      if (bg) { if (canon(d.rs) !== canon(this.rs)) { notifySteps(this.rs, d.rs, this.ui); this.rsBg = true; } return; }
      if (d.ln !== this.ln) { const f = await api('rsget', { id: this.tok, full: '1' }); this.rlog = f.log || []; this.ln = f.ln; }
      if (canon(d.rs) !== canon(this.rs)) {
        if (!this.rsBg) notifySteps(this.rs, d.rs, this.ui);
        this.rsBg = false;
        const items = canon((d.rs.items || []).map(x => [x.sid, x.market, x.aud, x.lang])) !== canon((this.rs.items || []).map(x => [x.sid, x.market, x.aud, x.lang]));
        this.rs = d.rs;
        if (items) await this.load();
      }
      for (const sid of Object.keys(d.proj || {})) {
        const p = this.proj[sid]; if (!p || p.gone) continue;
        if (d.proj[sid].rev !== p.rev) await this.pull(sid);
        else if (d.proj[sid].n !== p.n) await this.pull(sid, true);
      }
      this.err = '';
    } catch (e) { if (/expired|never made|not valid/.test(e.message || '')) this.err = e.message; }
    finally { this.polling = false; }
    this.shRender();
  };
  RV.rvStep = async function (act) {
    if (this.stepBusy) return;
    const [a, sid] = String(act).split(':');
    if (a === 'approved') { const it = ((this.rs || {}).items || []).find(x => x.sid === sid); if (!window.confirm(APPROVE_Q(it && itemLabel(it)))) return; }
    const ho = await handOffFor(this.rs, ((this.rs || {}).items || []).find(x => x.sid === sid), a);
    if (!ho) return;
    askNotify();
    this.stepBusy = act; this.panelRender(true); if (this.bar) this.barRender();
    try {
      // the approval covers the words just typed: a pending save goes first
      for (let i = 0; i < 40 && (this.busy || (this.proj[sid] && this.proj[sid].pend)); i++) { if (!this.busy) await this.save(sid); else await new Promise(r => setTimeout(r, 250)); }
      // the Roam note's picture first, then the step, then the note at once (see SP.rvStep)
      let pic;
      if (roamPicWorthy(a, ho)) {
        const p = this.proj[sid] || {}, eng = this.eng;
        pic = await Promise.resolve(eng && eng.roamPic && p.st ? Promise.resolve(this.photos(sid)).then(own => eng.roamPic(p.st, own)) : undefined).catch(() => undefined);
      }
      const r = await api('rsstep', { id: this.tok }, Object.assign({ p: sid, act: a, by: StudioBase.shareName() || 'Someone' }, ho));
      this.rs = r.rs;
      if (roamWorthy(a, ho)) roamNote(r.rs, sid, ho, m => this.ui.flash(m), pic, a, r.links);
      this.ui.flash(a === 'copy-done' ? 'Approved' : a === 'approved' ? 'Marked approved' : a === 'design-done' ? 'Marked done' : a === 'design-open' ? 'Back to design' : 'Copy check reopened');
      this.shPoll(true);
    } catch (e) { this.ui.flash(e.message || String(e)); }
    finally { this.stepBusy = null; this.panelRender(true); if (this.bar) this.barRender(); }
  };
  RV.rvDrive = async function (v) {
    try { const r = await api('rsset', { id: this.tok }, { drive: v }); this.rs = r.rs; this.ui.flash('Drive location saved'); }
    catch (e) { this.ui.flash(e.message || String(e)); }
  };
  RV.selItem = function () {
    const sel = this.shell._asSel;
    return (this.rs.items || []).find(it => this.pathOf(it).join('\u0001') === sel) || null;
  };
  // the panel's review section: the whole ad set, the audience on screen, every audience below
  RV.panelRender = function (force) {
    const sec = this.ui.root.querySelector('.rv');
    const rs = this.rs, auds = rsAuds(rs), all = rsOverall(auds), role = this.role, busy = this.stepBusy, cur = this.selItem();
    const np = (rs.items || []).length;
    // the content team's panel is the activity alone: what to check, and the approve button,
    // live in the window (ctRender)
    if (role === 'ct') {
      sec.hidden = true;
      this.ui.root.querySelector('.shl-panel h2').textContent = 'Activity';
      this.ui.root.querySelector('.shl-sub').textContent = (rs.name || 'Ad set') + ' · every change and approval';
      return;
    }
    sec.hidden = false;
    this.ui.root.querySelector('.shl-panel h2').textContent = rs.name || 'Ad set';
    this.ui.root.querySelector('.shl-sub').textContent = [ROLE_NAME[role], PRODUCT_NAME[rs.product], np + (np === 1 ? ' project' : ' projects')].filter(Boolean).join(' · ');
    const lead = role === 'ct' ? 'Pick a project on the left, change its words, then approve it here. The English copy comes first; the Arabic version is checked once the designer has laid it out.'
      : role === 'pm' ? 'Each audience can be downloaded from the bar above as soon as it is done.'
        : 'Open a project to design it. Add each other audience and language from its own project: Share › Ad set review › Add to an ad set.';
    // one audience whose only project is the one on screen: the card already says it all
    const solo = role === 'ct' && cur && auds.length === 1 && auds[0].items.length === 1;
    const audRow = a => '<li class="rs-a' + (cur && a.items.indexOf(cur) >= 0 ? ' rs-on' : '') + '"><div class="rs-ah" title="' + esc(a.done ? 'Ready to run' : a.now ? a.now.sub : '') + '"><b>' + esc(a.label) + '</b>' +
      '<span class="rs-st" data-s="' + (a.done ? 'done' : 'prog') + '">' + esc(a.done ? 'Done' : a.now ? a.now.label : '') + '</span></div>' + segHtml(a.steps) +
      (role !== 'pm' ? '<div class="rs-its">' + a.items.map(it => '<div class="rs-it"><span>' + esc(it.lang || 'ENG') + '</span>' + itemActs(it, role, busy) +
        (role === 'dd' && !it.ext ? '<a class="p-ghost" href="' + esc(rsLink(it.sid)) + '" target="_blank" rel="noopener">Open</a>' : '') + '</div>').join('') +
        (role === 'dd' && !a.arb ? '<label class="rs-eo"><input type="checkbox" data-eo="' + esc(a.market + '|' + a.aud) + '"' + (a.engOnly ? ' checked' : '') + '> No Arabic for this audience</label>' : '') + '</div>' : '') + '</li>';
    const curNote = cur && cur.lang === 'ARB' && !cur.design ? 'The designer is still laying out the Arabic. You can edit it; approve it once it is marked laid out.' : '';
    const html = nowHtml(all.steps, all.ready, lead + (auds.length > 1 ? ' ' + all.done + ' of ' + all.n + ' audiences done.' : '')) +
      (cur && role === 'ct' ? '<div class="rs-cur"><span class="rv-k">On screen</span><div class="rs-cur-t"><b>' + esc(itemLabel(cur)) + '</b>' + infoHtml(curNote) + '</div><div class="rv-acts">' + itemActs(cur, role, busy) + '</div></div>' : '') +
      (solo ? '' : '<div class="rs-sec"><h3 class="rs-h">Audiences <s>' + auds.length + '</s></h3><ul class="rs-auds">' + (auds.length ? auds.map(audRow).join('') : '<li class="shl-empty">No projects yet.</li>') + '</ul></div>') +
      (window.Notification && Notification.permission === 'default' ? '<button type="button" class="rv-ntf" data-ntf="1" title="A Chrome notification when a step changes">Notify me of changes</button>' : '');
    const m = sec.querySelector('.rv-main');
    if (force || m._h !== html) { m._h = html; m.innerHTML = html; }
    const dd = sec.querySelector('.rv-dd');
    dd.hidden = role !== 'dd' || !rs.tok;
    if (!dd.hidden) {
      const lk = linkRows(rs.tok), box = dd.querySelector('.rv-lks');
      if (box._h !== lk) { box._h = lk; box.innerHTML = lk; }
      const inp = dd.querySelector('.rv-drv input');
      if (document.activeElement !== inp) inp.value = rs.drive || '';
    }
    if (!sec._eo) { sec._eo = true; sec.addEventListener('change', async e => {
      const c = e.target.closest('[data-eo]'); if (!c) return;
      try { const r = await api('rsset', { id: this.tok }, { eng_only: { [c.dataset.eo]: c.checked } }); this.rs = r.rs; this.panelRender(true); }
      catch (er) { this.ui.flash(er.message || String(er)); }
    }); }
  };
  RV.shPanel = function (open) {
    if (this.role === 'pm') return;
    if (!this.here()) { this.view(); open = true; }
    open = open == null ? !this.ui.root.classList.contains('open') : !!open;
    this.ui.root.classList.toggle('open', open);
    document.documentElement.classList.toggle('shl-open', open && this.here());
    lsSet(this.role === 'ct' ? 'provident-share-open-ct' : 'provident-share-open', open ? '1' : '0');
    if (open) { this.seen = Date.now(); lsSet('provident-share-seen:' + this.tok, String(this.seen)); }
    this.shRender(); if (this.bar) this.barRender();
  };
  // the log: the ad set's own (steps, projects added) and every project's words, newest first
  RV.shRender = function () {
    const me = StudioBase.shareName(), open = this.ui.root.classList.contains('open');
    const log = this.rlog.slice();
    (this.rs.items || []).forEach(it => { const p = this.proj[it.sid]; (p && p.log || []).forEach(e => { if ((e.changes || []).some(c => c.kind !== 'note')) log.push(e); }); });
    log.sort((a, b) => b.at - a.at);
    const unseen = log.filter(e => e.at > this.seen && e.by !== me).length;
    this.unseen = open ? 0 : unseen;
    this.ui.set({ link: this.link(), me, people: new Set(log.map(e => e.by).filter(Boolean)).size, unseen: open ? 0 : unseen, log: log.slice(0, 200) });
    if (this.role !== 'ct') this.ui.root.querySelector('.shl-sub').textContent = (this.rs.items || []).length + ' projects · ' + (this.rs.name || 'Ad set');
    this.panelRender();
  };
  RV.shareStop = function () { this.stop(); if (this.here()) this.shell.asClose(); };
  RV.stop = function (keep) {
    clearInterval(this.tick); clearInterval(this.poll); clearInterval(this.clock);
    document.removeEventListener('visibilitychange', this.onVis);
    this.ui.root.remove(); if (this.bar) this.bar.remove(); if (this.strip) this.strip.remove(); if (this.dlg) this.dlg.remove();
    const h = document.documentElement;
    h.classList.remove('shl-on', 'shl-open', 'rs-on', 'rv-as', 'rv-pm'); delete h.dataset.rvRole;
    if (RS.cur === this) RS.cur = null;
    if (!keep) ssSet(RS_KEY, null);
  };
  // PERFORMANCE MARKETING'S WINDOW (2026-10-29): the package controls sit in the window's own
  // top bar (status, Notify, See details, Download package), and the pane carries a strip for
  // the audience on screen — ready with its Download, or where it stands — or, under All
  // audiences, one row per audience. The ad set's name is the window's title (pmHead).
  RV.barMake = function () {
    const el = this.bar = document.createElement('div');
    el.className = 'rvh'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Ad set package');
    const st = this.strip = document.createElement('div');
    st.className = 'rvp'; st.setAttribute('role', 'region'); st.setAttribute('aria-label', 'Audience status');
    const dlg = this.dlg = document.createElement('dialog');
    dlg.className = 'rvh-dlg'; dlg.setAttribute('aria-label', 'Ad set details');
    document.body.appendChild(dlg);
    const click = e => {
      const b = e.target.closest('[data-dl],[data-det],[data-x],[data-ntf],[data-go],[data-act],[data-pnl],[data-vid]');
      if (e.target === dlg) { dlg.close(); return; }          // a click on the backdrop
      if (!b) return;
      if (b.dataset.vid) { vidOpen(this.tok, this.rs, b.dataset.vid, StudioBase.shareName() || 'Performance marketing', r => { if (r) { this.rs = r; this._barH = ''; this.barRender(); } }, this.role); return; }
      if (b.dataset.dl) this.download(b.dataset.dl);
      if (b.dataset.det) { this.barRender(); dlg.showModal(); }
      if (b.dataset.ntf) askNotify().then(() => { this._barH = ''; this.barRender(); });
      if (b.dataset.go && this.shell.asPickAud) { this.shell._asAll = false; this.shell.asPickAud(b.dataset.go); }
      if (b.dataset.act) this.rvStep(b.dataset.act);
      if (b.dataset.pnl) this.shPanel();
      if (b.dataset.x) dlg.close();
    };
    el.addEventListener('click', click); st.addEventListener('click', click); dlg.addEventListener('click', click);
  };
  // the window's title and line under it, read by the studio's Ad sets header
  RV.pmHead = function (a) {
    const rs = this.rs, auds = rsAuds(rs), all = rsOverall(auds), pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    if (this.role === 'ct') {
      const q = this.ctQueue(), its = rs.items || [], ok = its.filter(it => it.copy).length;
      return { title: rs.name || 'Ad set', sub: ['Copy check', PRODUCT_NAME[rs.product], pl(its.length, 'project'), q.length ? q.length + ' to check' : '', ok ? ok + ' approved' : ''].filter(Boolean).join(' · ') };
    }
    return { title: rs.name || 'Ad set', sub: [PRODUCT_NAME[rs.product], pl(auds.length, 'audience'), a && a.sets ? pl(a.sets, 'variant') : '', a && a.files ? pl(a.files, 'image') : '', all.ready ? 'ready ' + dayS(all.at) : ''].filter(Boolean).join(' · ') };
  };
  // THE MVP VIDEO IN THE AD SETS LIST (2026-11-23, by request): performance marketing's nav ends on
  // the ad set's videos; a row opens the player (play, comment, download one size or both)
  RV.vidRows = function () {
    if (this.role !== 'pm') return [];
    return vidList(this.rs).map(v => ({ id: v.id, title: v.title || 'Video', sub: [['9x16', '1x1'].filter(k => v.f && v.f[k]).map(k => VID_SIZE[k]).join(' · '), v.dur ? vidT(v.dur) : ''].filter(Boolean).join(' · '),
      play: () => vidOpen(this.tok, this.rs, v.id, StudioBase.shareName() || 'Performance marketing', r => { if (r) { this.rs = r; this._barH = ''; this.barRender(); } }, this.role) }));
  };
  // the ad set's audience a folder of the overview belongs to (English and Arabic alike)
  RV.audOf = function (key, auds) {
    return (auds || rsAuds(this.rs)).find(a => a.items.some(it => this.pathOf(it).join('\u0001') === key)) || null;
  };
  RV.audState = function (key) {
    if (this.role === 'ct') { const it = this.itemOf(key); if (!it) return null; const s = ctState(it); return { st: s.dot, word: s.word }; }
    const a = this.audOf(key); if (!a) return null;
    return { st: a.done ? 'done' : 'prog', word: a.done ? 'Ready to run' : (a.now ? a.now.label : '') };
  };
  // THE CONTENT TEAM'S WINDOW (2026-10-29). Their unit is a PROJECT (one audience in one
  // language), not an audience: each is waiting for their check, approved, or still with the
  // designer. The nav says which, the strip under the pane's header says what to do with the
  // one on screen (and offers the next one to check), and the top bar counts what is left.
  RV.itemOf = function (key) { return (this.rs.items || []).find(it => this.pathOf(it).join('\u0001') === key) || null; };
  // the projects waiting for the content team, in the nav's order (audiences, English first)
  RV.ctQueue = function () {
    const out = [];
    rsAuds(this.rs).forEach(a => [a.eng].concat(a.items.filter(it => it !== a.eng)).forEach(it => { if (it && it.design && !it.copy && ctLangOk(it) && toMine(it) && out.indexOf(it) < 0) out.push(it); }));
    return out;
  };
  RV.ctRender = function () {
    const el = this.bar, sh = this.shell, rs = this.rs, its = rs.items || [], q = this.ctQueue(), busy = this.stepBusy;
    const ico = d => '<svg class="mk-g" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + d + '"/></svg>';
    const TICK = 'M382-354 734-706q12-12 28-12t28 12q12 12 12 28t-12 28L410-270q-12 12-28 12t-28-12L170-454q-12-12-11.5-28t12.5-28q12-12 28-12t28 12l155 156Z';
    const NEXT = 'M647-440H200q-17 0-28.5-11.5T160-480q0-17 11.5-28.5T200-520h447L451-716q-12-12-11.5-28t12.5-28q12-11 28-11.5t28 11.5l264 264q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L508-188q-11 11-27.5 11T452-188q-12-12-12-28.5t12-28.5l195-195Z';
    const ok = its.filter(it => it.copy).length, open = this.ui.root.classList.contains('open'), un = this.unseen || 0;
    // 1 — the top bar: what is left, then the activity
    const pill = q.length ? pillHtml(false, q.length + ' to check') : its.length && ok === its.length ? pillHtml(true, 'All copy approved') : '<span class="rv-pill" data-s="wait">Nothing to check yet</span>';
    const html = pill +
      (window.Notification && Notification.permission === 'default' ? '<button type="button" class="p-ghost rvh-ntf" data-ntf="1" title="A Chrome notification when the designer sends you a project">Notify me</button>' : '') +
      '<button type="button" class="p-ghost rvh-act" data-pnl="1" aria-expanded="' + (open ? 'true' : 'false') + '" title="Every change and approval on this ad set, newest first">' + ico(ICON.hist) + 'Activity' + (un ? '<b class="rvh-n">' + (un > 9 ? '9+' : un) + '</b>' : '') + '</button>';
    if (html !== this._barH) { this._barH = html; el.innerHTML = html; }
    const bh = document.querySelector('[data-rvh-bar]');
    if (bh && el.parentNode !== bh) bh.appendChild(el);
    // 2 — the strip
    const goKey = it => this.pathOf(it).join('\u0001');
    const act = it => { const s = ctState(it);
      if (s.k === 'wait' || !ctLangOk(it)) return '';
      const a = s.k === 'todo' ? ['copy-done', it.lang === 'ARB' ? 'Approve translation' : 'Approve English copy', 'p-btn'] : ['copy-open', 'Reopen', 'p-ghost'];
      return '<button type="button" class="' + a[2] + ' rvp-ap" data-act="' + a[0] + ':' + esc(it.sid) + '"' + (busy ? ' disabled' : '') + ' title="' + esc(s.k === 'todo' ? 'Approve the words of ' + ctLabel(it, this.rs) + ' as they are now' : 'Take the approval back, to change the words again') + '">' + (s.k === 'todo' ? ico(TICK) : '') + (busy === a[0] + ':' + it.sid ? 'Saving…' : esc(a[1])) + '</button>'; };
    let sh2;
    const cur = sh._asAll ? null : this.itemOf(sh._asSel);
    if (!cur) {
      const row = it => { const s = ctState(it);
        return '<li data-s="' + s.dot + '"><button type="button" class="rvp-go" data-go="' + esc(goKey(it)) + '" title="Open ' + esc(ctLabel(it, this.rs)) + '"><i class="rvp-ic">' + (s.k === 'done' ? ico(TICK) : '') + '</i><span><b>' + esc(ctLabel(it, this.rs)) + '</b><s>' + esc(s.word + (s.when ? ' · ' + s.when : '')) + '</s></span></button>' + act(it) + '</li>'; };
      const order = q.concat(rsAuds(rs).reduce((o, a) => o.concat([a.eng].concat(a.items.filter(x => x !== a.eng))), []).filter(it => it && q.indexOf(it) < 0));
      sh2 = '<div class="rvp-all"><div class="rvp-ah"><b>' + (q.length ? q.length + (q.length === 1 ? ' project' : ' projects') + ' to check' : ok === its.length && its.length ? 'Every project is approved' : 'Nothing is waiting for you yet') + '</b><s>' + ok + ' of ' + its.length + ' approved</s></div><ul>' + order.map(row).join('') + '</ul></div>';
    } else {
      const s = ctState(cur), a = this.audOf(sh._asSel), nx = q.find(it => it !== cur);
      sh2 = '<div class="rvp-one" data-s="' + s.dot + '"><i class="rvp-ic">' + (s.k === 'done' ? ico(TICK) : '') + '</i><span class="rvp-t"><b>' + esc(s.title) + '</b><s>' + esc(s.sub) + '</s></span>' +
        (a ? segHtml(a.steps) : '') + act(cur) +
        (nx && s.k !== 'todo' ? '<button type="button" class="' + (s.k === 'done' ? 'p-btn' : 'p-ghost') + ' rvp-nx" data-go="' + esc(goKey(nx)) + '" title="Open ' + esc(ctLabel(nx, this.rs)) + ', the next project waiting for you">Next: ' + esc(ctLabel(nx, this.rs)) + ico(NEXT) + '</button>' : '') + '</div>';
    }
    const st = this.strip;
    if (sh2 !== this._stripH) { this._stripH = sh2; st.innerHTML = sh2; }
    const host = document.querySelector('[data-rvh-host]');
    if (host && st.parentNode !== host) host.appendChild(st);
  };
  // PM DOWNLOADS WHAT THE DESIGNER SENT FOR REVIEW (2026-11-13, by request; replaces the
  // English-once-approved rule of 2026-11-10): every project the designer has marked Design done
  // can be downloaded, whatever its copy check says. A finished audience zips every project.
  const dlIts = a => a.done ? a.items : a.items.filter(it => it.design);
  const canDl = a => dlIts(a).length > 0;
  // only its English is designed while it has (or wants) an Arabic: the button says so
  const dlEn = a => !a.done && !a.engOnly && dlIts(a).every(it => it.lang !== 'ARB');
  const dlWord = a => dlEn(a) ? 'Download English' : 'Download';
  // what the zip holds beyond the images: animated ads as MP4, the audience's MVP video
  const dlTip = (a, rs) => (a.done ? 'Every image of ' + a.label + ', English and Arabic, in one zip'
    : canDl(a) ? 'The images of ' + a.label + ' the designer has sent for review, as they are now, in one zip — not approved yet, so the copy may still change'
    : 'It can be downloaded once the designer sends it for review') + (canDl(a) ? ' — with any animated ad as MP4' + (vidFor(rs, a).length ? ' and the MVP video (Reel 9:16 and Square 1:1)' : '') : '');
  RV.barRender = function () {
    const el = this.bar; if (!el) return;
    // a step moved: the studio redraws the window's title line and the nav's dots and words
    const sk = (this.rs.items || []).map(it => it.sid + (it.design ? 'd' : '') + (it.copy ? 'c' : '')).join(',');
    if (sk !== this._stepK) { const first = this._stepK == null; this._stepK = sk; if (!first) this.shell.forceUpdate(); }
    if (this.role === 'ct') return this.ctRender();
    const rs = this.rs, auds = rsAuds(rs), all = rsOverall(auds), busy = this.dl, sh = this.shell;
    const ico = d => '<svg class="mk-g" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + d + '"/></svg>';
    const DL = 'M480-337q-8 0-15-2.5t-13-8.5L308-492q-12-12-11.5-28t11.5-28q12-12 28.5-12.5T365-549l75 75v-286q0-17 11.5-28.5T480-800q17 0 28.5 11.5T520-760v286l75-75q12-12 28.5-11.5T652-548q11 12 11.5 28T652-492L508-348q-6 6-13 8.5t-15 2.5ZM240-160q-33 0-56.5-23.5T160-240v-80q0-17 11.5-28.5T200-360q17 0 28.5 11.5T240-320v80h480v-80q0-17 11.5-28.5T760-360q17 0 28.5 11.5T800-320v80q0 33-23.5 56.5T720-160H240Z';
    const TICK = 'M382-354 734-706q12-12 28-12t28 12q12 12 12 28t-12 28L410-270q-12 12-28 12t-28-12L170-454q-12-12-11.5-28t12.5-28q12-12 28-12t28 12l155 156Z';
    const nDl = auds.filter(canDl).length;
    const dlBtn = '<button type="button" class="' + (nDl ? 'p-btn' : 'p-ghost') + ' rvh-dl" data-dl="*"' + (nDl && !busy ? '' : ' disabled') + ' title="' + (all.ready ? 'Every audience, both languages, in one zip' : nDl ? 'Every audience the designer has sent for review, in one zip — the ones not yet approved as they are now' : 'Nothing has been sent for review yet') + (nDl ? ', with every animated ad as MP4' + (vidList(rs).length ? ' and the MVP video (Reel 9:16 and Square 1:1)' : '') : '') + '">' + ico(DL) +
      (busy === '*' ? 'Zipping…' : all.ready ? 'Download package' : 'Download ' + nDl + ' of ' + all.n) + '</button>';
    // 1 — the top bar: status, then the actions, the download last and loudest
    const html = pillHtml(all.ready, all.ready ? 'Package ready' : all.done + ' of ' + all.n + ' ready') +
      (window.Notification && Notification.permission === 'default' ? '<button type="button" class="p-ghost rvh-ntf" data-ntf="1" title="A Chrome notification when an audience moves on">Notify me</button>' : '') +
      // the ad set's videos (CASV): play, comment on the timeline, download the Reel and the Square
      vidList(rs).map((v, i, l) => '<button type="button" class="p-ghost rvh-vid" data-vid="' + esc(v.id) + '" title="' + esc(v.title + ' — play it, comment on its timeline, download the Reel 9:16 and the Square 1:1') + '">' + (l.length > 1 ? 'Video ' + (i + 1) : 'Video') + '</button>').join('') +
      '<button type="button" class="p-ghost rvh-det" data-det="1" title="Who did what and when, audience by audience">See details</button>' + dlBtn;
    if (html !== this._barH) { this._barH = html; el.innerHTML = html; }
    const bh = document.querySelector('[data-rvh-bar]');
    if (bh && el.parentNode !== bh) bh.appendChild(el);
    // 2 — the pane's strip: the audience on screen, or every audience under All audiences
    const st = this.strip;
    const dlA = a => '<button type="button" class="' + (canDl(a) ? 'p-btn' : 'p-ghost') + ' rvp-dl" data-dl="' + esc(a.key) + '"' + (canDl(a) && !busy ? '' : ' disabled') + ' title="' + esc(dlTip(a, rs)) + '">' + ico(DL) + (busy === a.key ? 'Zipping…' : dlWord(a)) + '</button>';
    const who = a => { const e = a.eng, r = a.arb, out = []; if (e && e.design) out.push('Design · ' + e.design.by); if (e && e.copy) out.push('Copy · ' + e.copy.by); if (r && r.copy) out.push('Arabic · ' + r.copy.by); return out.join('   '); };
    const line = a => a.done ? 'Ready to run' + (a.at ? ' · ' + dayS(a.at) : '') : (a.now ? a.now.label + ' — ' + a.now.sub : '');
    const goKey = a => this.pathOf(a.eng || a.items[0]).join('\u0001');
    let sh2;
    if (sh._asAll || !this.audOf(sh._asSel, auds)) {
      sh2 = '<div class="rvp-all"><div class="rvp-ah"><b>' + all.done + ' of ' + all.n + (all.n === 1 ? ' audience' : ' audiences') + ' ready to run</b>' + segHtml(all.steps) + '</div><ul>' +
        auds.map(a => '<li data-s="' + (a.done ? 'done' : 'prog') + '"><button type="button" class="rvp-go" data-go="' + esc(goKey(a)) + '"><i class="rvp-ic">' + (a.done ? ico(TICK) : '') + '</i><span><b>' + esc(a.label) + '</b><s>' + esc(line(a)) + '</s></span></button>' + segHtml(a.steps) + dlA(a) + '</li>').join('') + '</ul></div>';
    } else {
      const a = this.audOf(sh._asSel, auds);
      sh2 = '<div class="rvp-one" data-s="' + (a.done ? 'done' : 'prog') + '"><i class="rvp-ic">' + (a.done ? ico(TICK) : '') + '</i><span class="rvp-t"><b>' + esc(a.done ? 'Ready to run' : a.now ? a.now.label : '') + '</b><s>' + esc(a.done ? (who(a) || line(a)) + (a.at ? ' · ' + dayS(a.at) : '') : a.now ? a.now.sub : '') + '</s></span>' +
        segHtml(a.steps) + dlA(a) + '</div>';
    }
    if (sh2 !== this._stripH) { this._stripH = sh2; st.innerHTML = sh2; }
    // it lives in the pane's empty host (React gives that host no children); the pane can be
    // drawn again, so the strip is moved back in whenever its host changes
    const host = document.querySelector('[data-rvh-host]');
    if (host && st.parentNode !== host) host.appendChild(st);
    // the details window: everything the bar leaves out
    const dlg = this.dlg; if (!dlg) return;
    const meta = [PRODUCT_NAME[rs.product], 'Created ' + day(rs.created) + (rs.by ? ' by ' + String(rs.by).split(' ')[0] : '')].filter(Boolean).join(' · ');
    const audCard = a => '<li data-s="' + (a.done ? 'done' : 'prog') + '"><div class="rvh-ah"><div><b>' + esc(a.label) + '</b><s>' + esc(a.done ? 'Ready to run' : a.now ? a.now.sub : '') + '</s></div>' +
      (canDl(a) ? '<button type="button" class="p-ghost" data-dl="' + esc(a.key) + '"' + (busy ? ' disabled' : '') + ' title="' + esc(dlTip(a, rs)) + '">' + (busy === a.key ? 'Zipping…' : dlWord(a)) + '</button>' : '') + '</div>' +
      stepperHtml(a.steps, false, true) + '</li>';
    const det = '<header class="rvh-dh"><div><h2>' + esc(rs.name || 'Ad set') + '</h2><p class="rvh-sub">' + esc(meta) + '</p></div>' +
      '<div class="rvh-dhr">' + pillHtml(all.ready) + '<button type="button" class="p-ghost rvh-x" data-x="1" aria-label="Close">×</button></div></header>' +
      '<div class="rvh-db">' +
      (auds.length > 1 ? '<section class="rvh-ov">' + nowHtml(all.steps, all.ready, all.done + ' of ' + all.n + ' audiences done' + (all.ready ? ' · ready ' + day(all.at) : '')) + '</section>' : '') +
      '<section>' + (auds.length > 1 ? '<h3>Audiences <s>' + auds.length + '</s></h3>' : '') + (auds.length ? '<ul class="rvh-al">' + auds.map(audCard).join('') + '</ul>' : '<p class="rvh-none">No audiences yet.</p>') + '</section></div>' +
      '<footer class="rvh-df">' + dlBtn + '</footer>';
    if (det !== this._dlgH) { this._dlgH = det; dlg.innerHTML = det; }
  };
  // one zip of an audience, or of every audience: the projects sent for review (all of a
  // finished audience), whatever their copy check says — Static/, Animated/, the MVP video at the root
  RV.download = async function (key) {
    if (this.dl) return;
    const auds = rsAuds(this.rs).filter(a => canDl(a) && (key === '*' || a.key === key));
    const en = key !== '*' && auds.length === 1 && dlEn(auds[0]);
    const want = new Set(); auds.forEach(a => dlIts(a).forEach(it => want.add(this.pathOf(it).join('\u0001'))));
    const a = this.shell._as || {}, items = [];
    for (const m of a.mains || []) for (const au of m.auds) if (want.has(au.key)) for (const c of au.cols) for (const pl of c.plats) for (const t of pl.tiles) items.push({ t, name: String(t.name).split('/').pop(), pre: au.key.replace('\u0001', ' ') });
    if (!items.length) return;
    this.dl = key; this.barRender();
    // EVERYTHING, OR SAY WHAT IS NOT (2026-11-24, by request: "the download package downloads
    // everything in an adset, including animated and mvp videos"): one design that cannot be
    // rendered, one clip that cannot be read or recorded, one video Drive will not give, no longer
    // stops the zip or the animated ads after it. Each is left out, the rest is zipped, and the
    // closing note names every file that is missing.
    const missing = [];
    auds.forEach(a => dlIts(a).forEach(it => { const p = this.proj[it.sid]; if (!p || !p.st) missing.push(itemLabel(it, this.rs) + ' (its project could not be read)'); }));
    // NOTHING WAITS ITS TURN (2026-11-26, by request: "speeding up the time to save the MVP and
    // animated"): the MVP videos and the animated ads' clips are asked of Drive now, all at once,
    // while the images render and the animated ads record — they used to be fetched one after the
    // other at the very end. A video Drive will not give resolves to null and is named as missing.
    const vids = vidFor(this.rs, key === '*' ? null : auds[0]), vidGet = {};
    vids.forEach(v => ['9x16', '1x1'].forEach(z => { const f = v.f && v.f[z]; if (f && !vidGet[f]) vidGet[f] = vidBlob(f).then(b => b.arrayBuffer()).then(x => new Uint8Array(x)).catch(() => null); }));
    items.forEach(it => { if (it.t.anim) Promise.resolve().then(() => it.t.anim()).catch(() => {}); });
    try {
      // the window renders tiles in the background, the audience on screen first: wait for the rest
      await Promise.all(items.map(async it => { try { it.file = it.t.load ? await it.t.load() : it.t.file; } catch (e) { it.file = null; } }));
      for (let i = items.length - 1; i >= 0; i--) if (!items[i].file) { missing.unshift(items[i].name); items.splice(i, 1); }
      // THE ANIMATED ADS GO IN THE PACKAGE (2026-11-17): a design with a video background also
      // gets its 1:1 and 9:16 as MP4, recorded here by the export's own method (anRecord) from the
      // project and the clip on Drive — in real time, so the dialog says so. Kept for the session:
      // a second download of an unchanged design is instant.
      const anims = items.filter(it => it.t.anim);
      if (anims.length) {
        const C = this.eng.constructor, mime = C.anMime && C.anMime();
        const anNm = it => String(it.name).replace(/\.jpg$/i, '') + '_animated';
        if (!mime) { this.ui.flash('This browser cannot record video, so the animated ads are not in the zip. Use Chrome.', 8000); anims.forEach(it => missing.push(anNm(it))); }
        else {
          const ui = this.eng.anDlg(), cache = this.anMp4 || (this.anMp4 = new WeakMap()), ext = /mp4/.test(mime) ? 'mp4' : 'webm';
          ui.el.querySelector('h2').textContent = 'Recording the animated ads';
          try {
            // ONE PLAY OF THE CLIP PER DESIGN (2026-11-26): a design's 1:1 and 9:16 read the same
            // clip, so they are recorded together (anRecordSet) — half the wait of one after the other
            ui.say('Reading the clips…'); ui.progress(0);
            await Promise.all(anims.map(async it => { try { it.info = await it.t.anim(); } catch (e) { it.info = null; } }));
            const groups = [];
            for (const it of anims) {
              const info = it.info;
              if (!info) { missing.push(anNm(it)); continue; }
              const had = (cache.get(info.st) || {})[info.vi + ':' + info.sk];
              if (had) { it.mp4 = { name: anNm(it) + '.' + ext, data: had }; continue; }
              let g = groups.find(x => x.info.st === info.st && x.info.vi === info.vi);
              if (!g) groups.push(g = { info, its: [] });
              g.its.push(it);
            }
            for (let i = 0; i < groups.length && !ui.cancelled; i++) {
              const g = groups[i], info = g.info, sks = g.its.map(it => it.info.sk);
              ui.say((i + 1) + ' of ' + groups.length + ' · ' + g.its[0].pre + ' · ' + String(g.its[0].name).replace(/\.jpg$/i, '').replace(/_(feed|story)$/i, '') + (sks.length > 1 ? '. Its 1:1 and 9:16 record together, in' : '. It takes') + ' as long as the clip plays; keep this tab in front.');
              ui.progress(0);
              let out = null;
              try {
                if (info.eng.anRecordSet) out = await info.eng.anRecordSet(info.st, info.vi, sks, info.assets, { url: info.url }, mime, ui);
                else { out = {}; for (const sk of sks) { if (ui.cancelled) break; out[sk] = await info.eng.anRecord(info.st, info.vi, sk, info.assets, { url: info.url }, mime, ui); } }
              } catch (e) { out = null; }
              if (ui.cancelled) break;
              const got = cache.get(info.st) || {};
              g.its.forEach(it => {
                const data = out && out[it.info.sk];
                if (!data) { missing.push(anNm(it)); return; }
                got[info.vi + ':' + it.info.sk] = data; it.mp4 = { name: anNm(it) + '.' + ext, data };
              });
              cache.set(info.st, got);
            }
          } finally { ui.close(); }
          if (ui.cancelled) { this.ui.flash('Download stopped.'); this.dl = null; this.barRender(); return; }
        }
      }
      const clean = v => String(v || '').replace(/[\\/:*?"<>|]+/g, '-').trim(), used = new Set(), files = [];
      // TWO FOLDERS IN THE ZIP (2026-11-26, by request; it was flat): the images in Static/, the
      // animated ads' MP4s in Animated/, the MVP video at the root. A name two audiences share
      // gets its market and audience added, per folder.
      const put = (dir, nm, pre, data) => { let n = clean(nm); if (used.has(dir + n)) n = clean(pre) + ' ' + n; used.add(dir + n); files.push({ name: dir + n, data }); };
      for (const it of items) {
        put('Static/', it.name, it.pre, new Uint8Array(await it.file.arrayBuffer()));
        if (it.mp4) put('Animated/', it.mp4.name, it.pre, it.mp4.data);
        // a design made outside CAS brings its animated MP4 as uploaded (RV.build's extMp4)
        const xm = this.extMp4 && this.extMp4[it.name], xn = String(it.name).replace(/\.\w+$/, '') + '_animated.mp4';
        if (xm) { try { put('Animated/', xn, it.pre, new Uint8Array(await (await dsClipGet(xm)).arrayBuffer())); } catch (e) { missing.push(xn); } }
      }
      // THE MVP VIDEO GOES IN THE PACKAGE (2026-11-23, by request): the whole-package zip carries
      // every video of the ad set's Video section, both sizes, beside the images; an audience's own
      // zip carries the videos added for it or for All audiences (2026-11-24; vidFor)
      const vidsIn = new Set();
      for (const v of vids) for (const z of ['9x16', '1x1']) {
        const fn = dsSafe(v.title) + '_' + z + '.mp4';
        if (!(v.f && v.f[z])) { missing.push(fn + ' (not uploaded)'); continue; }
        const data = await vidGet[v.f[z]];
        if (data) { put('', fn, 'MVP video', data); vidsIn.add(v.id); } else missing.push(fn);
      }
      if (!files.length) throw new Error('nothing could be read');
      const nm = clean(this.rs.name) + (key === '*' ? '' : ' - ' + clean(auds[0].label)) + (en ? ' - English' : '');
      const how = await this.eng.saveAs(this.eng.zip(files), nm + '.zip', 'Zip archive', 'application/zip', '.zip');
      const not = auds.filter(x => !x.done).length, andV = vidsIn.size ? ' and the MVP video' : '';
      if (how !== 'cancelled') {
        this.logDl((key === '*' ? (auds.length > 1 ? 'every audience sent for review (' + auds.length + (not ? ', ' + not + ' not yet approved' : '') + ')' : 'the images of ' + auds[0].label + (not ? ' (not yet approved)' : '')) : (en ? 'the English images of ' : 'the images of ') + auds[0].label + (not ? ' (not yet approved)' : '')) + andV);
        if (missing.length) this.ui.flash('Downloaded, but ' + missing.length + (missing.length === 1 ? ' file is' : ' files are') + ' not in the zip: ' + missing.slice(0, 6).join(', ') + (missing.length > 6 ? ' and ' + (missing.length - 6) + ' more' : '') + '. Try the download again; if it stays missing, tell the designer.', 12000);
      }
    } catch (e) { this.ui.flash('Could not zip — ' + (e.message || e), 8000); }
    this.dl = null; this.barRender();
  };
  // performance marketing's download goes in the ad set's Activity (op rsdl, Drive ad sets only);
  // the Ad sets window's own Download calls it too (asDownload, through _asSrc.share)
  RV.logDl = function (what) {
    if (this.role !== 'pm' || !isDs(this.tok)) return;
    api('rsdl', { id: this.tok }, { by: StudioBase.shareName() || 'Performance marketing', what }).then(r => { if (r && r.rs) this.rs = r.rs; this.shPoll(); }).catch(() => {});
  };
  // A project's OWN faces, before anything draws it outside the editor: the Google Font pair of
  // an unbranded look (and Readex Pro for Arabic) is fetched on demand, and a canvas never pulls
  // a webfont, so a render that starts before the face lands is drawn in Google Sans Flex. The
  // editor had always loaded them by then; performance marketing's window had not.
  async function projFonts(st) {
    try { StudioBase.applyFont(st); await StudioBase.ensureFont(StudioBase.fontKey(st)); } catch (e) {}
  }
  async function warmFonts() {
    const L = f => { try { return document.fonts.load(f).catch(() => null); } catch (e) { return null; } };
    await Promise.all(['100 103px "Google Sans Flex"', '300 41px "Google Sans Flex"', '400 59px "Google Sans Flex"', '500 28px "Google Sans Flex"'].map(L));
    try { await document.fonts.ready; } catch (e) {}
  }

  // ---------- the designer's archive: Review links on CAS's home page ----------
  // Every ad set this computer started, added to, or opened as the designer, kept by its
  // designer token in localStorage; the records come from the share store, where an ad set never
  // expires. Plain DOM mounted into an empty host in the home page's markup — React never
  // reconciles it.
  const ARCH_KEY = 'provident-reviews', ARCH_HIDE = 'provident-reviews-hidden';
  const hidden = () => { try { const a = JSON.parse(localStorage.getItem(ARCH_HIDE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const Arch = {
    list() { try { const a = JSON.parse(localStorage.getItem(ARCH_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => x && SHARE_ID.test(x.id || '')) : []; } catch (e) { return []; } },
    save(a) { lsSet(ARCH_KEY, JSON.stringify(a.slice(0, 200))); },
    // An ad set removed from this computer's list stays removed: opening one of its projects
    // used to put it straight back. Only pasting its link (force) brings it back.
    add(id, name, product, force) {
      if (!id || !isRsId(id)) return;
      if (force) lsSet(ARCH_HIDE, JSON.stringify(hidden().filter(x => x !== id)));
      else if (hidden().indexOf(id) >= 0) return;
      const a = this.list(), o = a.find(x => x.id === id);
      if (o) { if (name) o.name = name; if (product) o.product = product; } else a.unshift({ id, name: name || '', product: product || '', at: Date.now() });
      this.save(a);
    },
    swap(old, id) { if (old === id) return; const a = this.list(), o = a.find(x => x.id === old); if (!o) return; if (a.some(x => x.id === id)) this.save(a.filter(x => x.id !== old)); else { o.id = id; this.save(a); } },
    drop(id) { this.save(this.list().filter(x => x.id !== id)); lsSet(ARCH_HIDE, JSON.stringify([id].concat(hidden().filter(x => x !== id)).slice(0, 400))); },
    mount(eng) { document.querySelectorAll('[data-rv-arch]').forEach(el => {
      if (!el._rva) el._rva = new ArchView(el, eng);
      else if (this.want) { const w = this.want; this.want = null; el._rva.edit = null; el._rva.open(w); }
    }); },
    // the Home page's subtitle: how many campaigns are open tickets, in design, ready to run —
    // the counts Status last read, refreshed in the background (never with a sign-in prompt)
    summary() { try { return JSON.parse(localStorage.getItem(SUM_KEY) || 'null'); } catch (e) { return null; } },
    async refreshSum(eng) {
      const s0 = this.summary();
      if (!(s0 && Date.now() - (s0.at || 0) < 120000)) await dsDiscover();
      const s = this.summary(), ids = this.list().map(x => x.id);
      // nothing left on the list (the last one deleted or removed): the queue says so too, rather
      // than keeping the gone campaign (2026-11-03)
      if (!ids.length) { if (!this._sumBusy) statusSave([], eng); return; }
      if (this._sumBusy || (s && Date.now() - (s.at || 0) < 120000)) return;
      const D = window.providentDrive;
      // the Home page's only read for a CAS-only role: renew an expired token (silently, never a
      // prompt) rather than skip, which left Home on the old queue; sumSign tells Home when the
      // renewal failed and the sign-in is needed again (2026-11-04)
      if (ids.some(isDs) && !(D && (D.ensure ? await D.ensure() : D.valid && D.valid()))) { this.sumSign = true; return; }
      this.sumSign = false;
      this._sumBusy = true;
      try { const out = []; let sign = 0; for (let i = 0; i < ids.length; i += 50) { const r = await api('rsinfo', { ids: ids.slice(i, i + 50).join(',') }); out.push(...(r.items || [])); sign += r.sign || 0; }
        if (sign) this.sumSign = true; else statusSave(out, eng); }
      catch (e) {}
      this._sumBusy = false;
    }
  };
  const SUM_KEY = 'provident-status-sum';
  function statusSave(items, eng) {
    const live = (items || []).filter(x => !x.gone && x.rs);
    const open = live.filter(x => isOpen(x.rs)).length, ready = live.filter(x => !isOpen(x.rs) && rsOverall(rsAuds(x.rs)).ready).length;
    lsSet(SUM_KEY, JSON.stringify({ open, design: live.length - open - ready, ready, at: Date.now() }));
    try { inboxCas(live); } catch (e) {}
    try { if (eng && eng.host) eng.host.forceUpdate(); } catch (e) {}
  }
  // the landing page's queue (StudioBase.inboxSave): every campaign on Status, judged for the
  // signed-in person — the ticket to pick up, the design to finish, the copy to check
  function inboxCas(live) {
    const r = accRole(), em = myEmail(), file = 'Provident%20Campaign%20Studio.dc.html';
    const rows = live.map(x => {
      const rs = x.rs, open = isOpen(rs), t = rs.ticket || {};
      const auds = open ? [] : rsAuds(rs), ov = open ? null : rsOverall(auds);
      const a = auds.filter(z => !z.done).sort((p, q) => p.steps.findIndex(s => s.s !== 'done') - q.steps.findIndex(s => s.s !== 'done'))[0];
      const k = open ? -1 : ov.ready ? 4 : a ? a.steps.findIndex(s => s.s !== 'done') : 0;
      let last = null; (rs.items || []).forEach(it => ['design', 'copy'].forEach(f => { const v = it[f]; if (v && v.at && (!last || v.at > last.at)) last = v; }));
      const tok = rs.tok || {}, link = (r === 'ct' && tok.ct) || (r === 'pm' && tok.pm) || x.id;
      // launched (rsLive): no longer ready, and the home drops it; launch is the id Launch writes through
      const lv = ov && ov.ready ? rsLive(rs) : null, lid = tok.pm || x.id;
      // THE CONTENT TEAM'S ROW IS THEIR CHECK (2026-11-18): the Arabic can reach its checker while
      // the English is still being designed, and the campaign's first unfinished step then read
      // "Design · In progress" — on Home, and in Status's Design column. For the content team the
      // row names what is waiting on them: the check in their language, and how many designs.
      const chk = r === 'ct' && !open && !lv ? (rs.items || []).filter(it => it.design && !it.copy && ctLangOk(it) && toMine(it)) : [];
      const chkAr = chk.length && chk.every(it => it.lang === 'ARB'), chkEn = chk.length && chk.every(it => it.lang !== 'ARB');
      const chkSub = chk.length ? chk.length + (chkAr ? ' Arabic' : chkEn ? ' English' : '') + (chk.length > 1 ? ' designs' : ' design') + ' to check' : '';
      // PERFORMANCE MARKETING'S ROW SAYS WHAT IS READY (2026-11-25): "English ready · 2 of 5 audiences"
      const pmR = r === 'pm' && !open && !lv && !(ov && ov.ready) ? pmReady(auds) : [];
      const pmEn = pmR.filter(z => lgDone(z.eng)).length;
      const pmSub = pmR.length ? (pmEn ? 'English ready · ' + pmEn + ' of ' + auds.length + (auds.length === 1 ? ' audience' : ' audiences') : 'Arabic ready · ' + pmR.length + ' of ' + auds.length + ' audiences') : '';
      // the link opens on the project to act on: the first waiting on the check, the first ready audience
      const goP = chk.length ? [].concat(...auds.map(z => [z.eng].concat(z.items.filter(it => it !== z.eng)))).find(it => chk.indexOf(it) >= 0) : pmR.length ? (lgDone(pmR[0].eng) ? pmR[0].eng : pmR[0].arb) : null;
      // THE TRACKER'S DELIVERABLES (2026-11-20): per kind, how many audiences have it in English
      // and in Arabic ([done, of]), off the same dlRows the ad set's Deliverables card reads; copy
      // is the English copy check and the Arabic translation
      // THE AD SET'S VIDEO COUNTS AS ITS MVP VIDEO, AND DESIGNS ARE COUNTED AS DESIGNS (2026-11-21, by
      // request): a video in the ad set's Video section ticks MVP video, in both languages, for the
      // audience it was added for (every design and the unbranded version of that audience), or for
      // every audience when it was added for All audiences. A manual tick still counts. Each cell
      // counts designs (an audience's "· Design 2", "· Unbranded" are designs of it); the row also
      // says how many audiences that is (dsg: designs, auds: audiences).
      // ONE MVP VIDEO PER CAMPAIGN, ENGLISH ONLY (2026-12-04, by request): it is counted once for the
      // ad set (done once its MVP video section holds a video), not once per design
      const dl = open ? null : {};
      if (dl) {
        const add = (k, l, c) => { if (c.na) return; const z = dl[k] = dl[k] || { e: [0, 0], a: [0, 0] }; z[l][1]++; if (c.on) z[l][0]++; };
        // A DESIGN MARKED ANIMATED COUNTS AS ANIMATED (2026-11-21, by request): a project of the
        // design with a video behind it (its Animated badge, x.anim by sid) ticks Animated in its
        // language; a manual tick still counts
        auds.forEach(a => {
          // ENGLISH ONLY (2026-11-21, by request): the MVP video and the copy are counted in English
          // only; the Arabic words come from the Google Translate rail
          dlRows(rs, a, x.anim || {}).forEach(rw => rw.cells.forEach((c, i) => add(rw.k, i ? 'a' : 'e', c)));
          add('copy', 'e', { on: !!(a.eng && a.eng.copy) });
        });
        if (auds.length) add('video', 'e', { on: dlVid(rs) });
      }
      return {
        dlv: dl, brand: rs.brand || '', dsg: auds.length, auds: new Set(auds.map(a => a.phase + '|' + a.market + '|' + audRoot(a.aud))).size,
        studio: 'cas', id: x.id, name: rs.name || 'Campaign', mine: !!rsMine(rs), ready: !!(ov && ov.ready) && !lv, open,
        live: lv ? lv.at || 1 : 0, launch: ov && ov.ready && !lv && isDs(lid) ? lid : '',
        step: open ? 'Ticket' : lv ? 'Launched' : ov.ready ? 'Ready to run' : chk.length ? (chkAr ? STEP_LABELS[2] : STEP_LABELS[1]) : STEP_LABELS[k] || 'Design',
        sub: open ? (t.to && t.to.email ? (t.to.email === em ? 'For you' : 'For ' + toName({ to: t.to })) : 'Waiting to be picked up') : lv ? 'Launched by ' + lv.by : ov.ready ? 'Package ready' : chkSub ? chkSub : pmSub ? pmSub : a ? a.label + ' · ' + (a.now ? a.now.sub : '') : '',
        segs: open ? [] : ov.steps.map(s => s.s), steps: STEP_LABELS,
        verb: open ? 'Pick up the ticket' : r === 'ct' ? (chkAr ? 'Check the translation' : 'Check the copy') : r === 'pm' ? (pmSub ? 'Download what is ready' : 'Open the package') : viewOnly() ? 'View the ad set' : 'Open the design',
        due: t.deadline || '', from: last ? last.by : rs.by || '', at: Math.max(x.mod || 0, rs.created || 0, last ? last.at : 0),
        thumb: x.thumb || '', ratio: 1, href: file + '#share=' + encodeURIComponent(link) + (goP && link !== x.id ? '&p=' + encodeURIComponent(goP.sid) : ''),
        // the note of the latest hand-off to this person (2026-11-21, by request)
        note: open || !em ? null : (rs.items || []).filter(it => it.note && it.note.t && it.to && it.to.email === em).sort((p, q) => q.note.at - p.note.at).map(it => ({ t: it.note.t, by: it.note.by || '' }))[0] || null
      };
    });
    StudioBase.inboxSave('cas', rows, { email: em, role: r, name: StudioBase.shareName ? StudioBase.shareName() : '' });
  }
  window.providentReviews = Arch;
  // THE DRIVE KIT, for post-flow.js (OPS's posts): the same Drive calls, cache and write
  // discipline the ad sets use — one place for every Drive read and write in the studios.
  window.providentDsKit = { api, dsFetch, dsList, dsQuery, dsFolder, dsCreate, dsRead, dsWrite, dsMeta, dsPutRec, dsRand, dsSafe, dsJson, dsGate,
    dsOn, dsLog, dsPub, dsWho, dsFlush, DSC, DS_FOLDER, get PICO() { return PICO; },   // PICO is declared further down: read it late
    IS, esc, ago, clip, busyDlg, askNotify, sysNotify, copyText, injectCss, pool, lsGet, lsSet, ssSet, isDs, fnv };

  // ---- THE HOME PAGE'S CAMPAIGN SETUP: the ad set, defined before the first design ----
  // Quick: a name, the product and the Drive folder. More settings: the markets, the
  // audiences and which of them get an Arabic version — not every campaign runs abroad or
  // in Arabic, so the defaults are Local, both audiences, English only. The draft is kept on
  // this computer, so a half-set-up campaign survives a reload. "Start the campaign" opens a
  // new project which then makes the ad set from the plan (rsPlanCheck).
  const Plan = {
    mount(eng) { document.querySelectorAll('[data-rs-plan]').forEach(el => { if (!el._rsp) el._rsp = new PlanView(el, eng); Arch.refreshSum(eng); }); }
  };
  function planDraft() {
    let d = null; try { d = JSON.parse(lsGet(PLAN_KEY) || 'null'); } catch (e) {}
    d = Object.assign({ name: '', product: 'residential', folder: '', deadline: '', brief: '', markets: ['Local'], auds: null, arb: {}, open: false }, d || {});
    if (!AUDS[d.product]) d.product = 'residential';
    d.markets = MARKETS.filter(m => (d.markets || []).indexOf(m) >= 0); if (!d.markets.length) d.markets = ['Local'];
    const as = AUDS[d.product]; d.auds = as.filter(a => (d.auds || as).indexOf(a) >= 0); if (!d.auds.length) d.auds = as.slice();
    // AUDIENCE CARDS (2026-10-29): each audience keeps its own markets and its own Arabic switch.
    // A draft from before carries its markets × audiences over.
    if (!d.am || typeof d.am !== 'object') { d.am = {}; d.arA = {}; as.forEach(a => { d.am[a] = d.auds.indexOf(a) >= 0 ? d.markets.slice() : []; d.arA[a] = d.markets.some(m => d.arb[m + '|' + a]); }); }
    d.arA = d.arA || {};
    as.forEach(a => { d.am[a] = MARKETS.filter(m => (d.am[a] || []).indexOf(m) >= 0); });
    if (!as.some(a => d.am[a].length)) d.am[as[0]] = ['Local'];
    return d;
  }
  const PICO = {
    tune: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M450-130v-220h60v80h320v60H510v80h-60Zm-320-80v-60h220v60H130Zm160-160v-80H130v-60h160v-80h60v220h-60Zm160-80v-60h380v60H450Zm160-160v-220h60v80h160v60H670v80h-60Zm-480-80v-60h380v60H130Z"/></svg>',
    go: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M647.85-450H190q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q177.25-510 190-510h457.85L516.31-641.54q-8.92-8.92-8.81-20.88.12-11.96 9.42-21.27 9.31-8.69 21.08-8.89 11.77-.19 21.08 9.12l179.77 179.77q5.61 5.61 7.92 11.92 2.31 6.31 2.31 13.46t-2.31 13.46q-2.31 6.31-7.92 11.92L558.08-275.15q-8.31 8.3-20.58 8.5-12.27.19-21.58-8.5-9.3-9.31-9.3-21.38 0-12.08 9.3-21.39L647.85-450Z"/></svg>',
    more: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-357.85q-6.46 0-11.92-2.11-5.46-2.12-10.7-7.35L281.85-543.85q-8.31-8.3-8.5-20.88-.19-12.58 8.5-21.27t21.08-8.69q12.38 0 21.07 8.69L480-430.15 635.85-586q8.3-8.31 20.88-8.5 12.58-.19 21.27 8.5t8.69 21.08q0 12.38-8.69 21.07L502.62-367.31q-5.24 5.23-10.7 7.35-5.46 2.11-11.92 2.11Z"/></svg>',
    tick: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M382-354 734-706q12-12 28-12t28 12q12 12 12 28t-12 28L410-270q-12 12-28 12t-28-12L170-454q-12-12-11.5-28t12.5-28q12-12 28-12t28 12l155 156Z"/></svg>',
    set: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M212.31-140Q182-140 161-161q-21-21-21-51.31v-535.38Q140-778 161-799q21-21 51.31-21h535.38Q778-820 799-799q21 21 21 51.31v535.38Q820-182 799-161q-21 21-51.31 21H212.31Zm0-60h535.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46V-620H200v407.69q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85ZM200-680h560v-67.69q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H212.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46V-680Zm0 0v-80 80Z"/></svg>',
    attach: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M706.92-334.23q0 97.44-67.81 165.83-67.8 68.4-165.07 68.4t-165.27-68.4q-68-68.39-68-165.83v-359.62q0-69.23 48.08-117.69Q336.92-860 406.15-860q69.23 0 117.31 48.46t48.08 117.69v340.39q0 40.61-28.29 69.34-28.3 28.73-68.96 28.73-40.67 0-69.4-28.53-28.73-28.53-28.73-69.54v-321.15q0-12.75 8.62-21.38 8.63-8.62 21.39-8.62 12.75 0 21.37 8.62 8.61 8.63 8.61 21.38v321.15q0 16.08 10.81 27.08t26.89 11q16.07 0 26.88-11 10.81-11 10.81-27.08v-340.77q-.62-44.31-30.85-75.04Q450.46-800 406.19-800q-44.28 0-74.85 30.92-30.57 30.93-30.57 75.23v359.62q-.62 72.54 50.15 123.38Q401.69-160 474.18-160q71.46 0 121.49-50.85 50.02-50.84 51.25-123.38v-340.38q0-12.75 8.63-21.38 8.63-8.62 21.39-8.62 12.75 0 21.37 8.62 8.61 8.63 8.61 21.38v340.38Z"/></svg>',
    ticket: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M172.31-180q-29.83 0-51.07-21.24Q100-222.48 100-252.31v-109.61q0-9.85 5.66-17.46 5.65-7.62 15.11-10.39 26.31-12.23 42.77-36.32Q180-450.19 180-480.02t-16.46-53.9q-16.46-24.08-42.77-36.31-9.46-2.77-15.11-10.39-5.66-7.61-5.66-17.46v-109.61q0-29.83 21.24-51.07Q142.48-780 172.31-780h615.38q29.83 0 51.07 21.24Q860-737.52 860-707.69v109.61q0 9.85-5.66 17.46-5.65 7.62-15.11 10.39-26.31 12.23-42.77 36.32Q780-509.81 780-479.98t16.46 53.9q16.46 24.08 42.77 36.31 9.46 2.77 15.11 10.39 5.66 7.61 5.66 17.46v109.61q0 29.83-21.24 51.07Q817.52-180 787.69-180H172.31Zm0-60h615.38q5.39 0 8.85-3.46t3.46-8.85V-342q-37-22-58.5-58.5T720-480q0-43 21.5-79.5T800-618v-89.69q0-5.39-3.46-8.85t-8.85-3.46H172.31q-5.39 0-8.85 3.46t-3.46 8.85V-618q37 22 58.5 58.5T240-480q0 43-21.5 79.5T160-342v89.69q0 5.39 3.46 8.85t8.85 3.46Zm307.7-53.85q12.76 0 21.37-8.63 8.62-8.62 8.62-21.38t-8.63-21.37q-8.63-8.62-21.38-8.62-12.76 0-21.37 8.63-8.62 8.63-8.62 21.39 0 12.75 8.63 21.37 8.63 8.61 21.38 8.61Zm0-156.15q12.76 0 21.37-8.63 8.62-8.63 8.62-21.38 0-12.76-8.63-21.37-8.63-8.62-21.38-8.62-12.76 0-21.37 8.63-8.62 8.63-8.62 21.38 0 12.76 8.63 21.37 8.63 8.62 21.38 8.62Zm0-156.15q12.76 0 21.37-8.63 8.62-8.63 8.62-21.39 0-12.75-8.63-21.37-8.63-8.61-21.38-8.61-12.76 0-21.37 8.63-8.62 8.62-8.62 21.38t8.63 21.37q8.63 8.62 21.38 8.62ZM480-480Z"/></svg>',
    img: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M212.31-140Q182-140 161-161q-21-21-21-51.31v-535.38Q140-778 161-799q21-21 51.31-21h535.38Q778-820 799-799q21 21 21 51.31v535.38Q820-182 799-161q-21 21-51.31 21H212.31Zm0-60h535.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46v-535.38q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H212.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v535.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85ZM200-200v-560 560Zm106.16-90h350.76q10.85 0 16.08-9.85 5.23-9.84-1.62-19.07L576-446.69q-5.62-7.23-14.46-7.23-8.85 0-14.46 7.23l-97.85 127.46-65.54-84q-5.61-6.85-14.27-6.85-8.65 0-14.27 7.24l-63.07 83.92q-7.23 9.23-2 19.07 5.23 9.85 16.08 9.85Z"/></svg>',
    doc: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M360-250h240q12.77 0 21.38-8.62Q630-267.23 630-280t-8.62-21.38Q612.77-310 600-310H360q-12.77 0-21.38 8.62Q330-292.77 330-280t8.62 21.38Q347.23-250 360-250Zm0-160h240q12.77 0 21.38-8.62Q630-427.23 630-440t-8.62-21.38Q612.77-470 600-470H360q-12.77 0-21.38 8.62Q330-452.77 330-440t8.62 21.38Q347.23-410 360-410ZM252.31-100Q222-100 201-121q-21-21-21-51.31v-615.38Q180-818 201-839q21-21 51.31-21h287.77q14.46 0 27.81 5.62 13.34 5.61 23.19 15.46l167.84 167.84q9.85 9.85 15.46 23.19 5.62 13.35 5.62 27.81v447.77Q780-142 759-121q-21 21-51.31 21H252.31ZM540-656.16V-800H252.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v615.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85h455.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46V-620H576.16q-15.47 0-25.81-10.35Q540-640.69 540-656.16ZM240-800v180-180V-160v-640Z"/></svg>',
    x: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-437.85 277.08-234.92q-8.31 8.3-20.89 8.5-12.57.19-21.27-8.5-8.69-8.7-8.69-21.08 0-12.38 8.69-21.08L437.85-480 234.92-682.92q-8.3-8.31-8.5-20.89-.19-12.57 8.5-21.27 8.7-8.69 21.08-8.69 12.38 0 21.08 8.69L480-522.15l202.92-202.93q8.31-8.3 20.89-8.5 12.57-.19 21.27 8.5 8.69 8.7 8.69 21.08 0 12.38-8.69 21.08L522.15-480l202.93 202.92q8.3 8.31 8.5 20.89.19 12.57-8.5 21.27-8.7 8.69-21.08 8.69-12.38 0-21.08-8.69L480-437.85Z"/></svg>',
    link: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M281.54-298.46q-75.34 0-128.44-53.1Q100-404.65 100-479.98q0-75.33 53.1-128.44 53.1-53.12 128.44-53.12h120.77q12.75 0 21.37 8.63 8.63 8.63 8.63 21.39 0 12.75-8.63 21.37-8.62 8.61-21.37 8.61H281.49q-50.34 0-85.91 35.58Q160-530.38 160-480q0 50.38 35.58 85.96 35.57 35.58 85.91 35.58h120.82q12.75 0 21.37 8.63 8.63 8.63 8.63 21.38 0 12.76-8.63 21.37-8.62 8.62-21.37 8.62H281.54ZM360-450q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q347.25-510 360-510h240q12.75 0 21.37 8.63 8.63 8.63 8.63 21.38 0 12.76-8.63 21.37Q612.75-450 600-450H360Zm197.69 151.54q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.39 0-12.75 8.63-21.37 8.62-8.61 21.37-8.61h120.82q50.34 0 85.91-35.58Q800-429.62 800-480q0-50.38-35.58-85.96-35.57-35.58-85.91-35.58H557.69q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37 8.62-8.62 21.37-8.62h120.77q75.34 0 128.44 53.1Q860-555.35 860-480.02q0 75.33-53.1 128.44-53.1 53.12-128.44 53.12H557.69Z"/></svg>',
    send: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="m748.92-446.46-558.3 235.38q-18.08 7.23-34.35-3.11Q140-224.54 140-244.23v-471.54q0-19.69 16.27-30.04 16.27-10.34 34.35-3.11l558.3 235.38q22.31 9.85 22.31 33.54 0 23.69-22.31 33.54ZM200-280l474-200-474-200v147.69L416.92-480 200-427.69V-280Zm0 0v-400 400Z"/></svg>',
    event: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M522.27-266.88q-26.88-26.89-26.88-65.43 0-38.54 26.88-65.42 26.88-26.88 65.42-26.88 38.54 0 65.43 26.88Q680-370.85 680-332.31q0 38.54-26.88 65.43Q626.23-240 587.69-240q-38.54 0-65.42-26.88ZM212.31-100Q182-100 161-121q-21-21-21-51.31v-535.38Q140-738 161-759q21-21 51.31-21h55.38v-53.85q0-13.15 8.81-21.96 8.81-8.8 21.96-8.8 13.16 0 21.96 8.8 8.81 8.81 8.81 21.96V-780h303.08v-54.61q0-12.77 8.61-21.39 8.62-8.61 21.39-8.61 12.77 0 21.38 8.61 8.62 8.62 8.62 21.39V-780h55.38Q778-780 799-759q21 21 21 51.31v535.38Q820-142 799-121q-21 21-51.31 21H212.31Zm0-60h535.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46v-375.38H200v375.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85ZM200-607.69h560v-100q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H212.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v100Zm0 0V-720v112.31Z"/></svg>',
    folder: '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M170-180q-29.15 0-49.58-20.42Q100-220.85 100-250v-457.69q0-29.15 21.58-50.73T172.31-780H362q14.46 0 27.81 5.62 13.34 5.61 23.19 15.46L471.92-700h354.62q12.77 0 21.38 8.62 8.62 8.61 8.62 21.38t-8.62 21.38q-8.61 8.62-21.38 8.62H447.38l-80-80H172.31q-5.39 0-8.85 3.46t-3.46 8.85V-240q0-5.39 2.12-4.04 2.11 1.35 5.57 3.27l77.85-259.92q7.23-23.31 26.61-37.46 19.39-14.16 43.08-14.16h514.46q36.77 0 58.35 29.23 21.57 29.23 11.34 63.77l-68.92 229.62q-6.85 22.53-25.65 36.11Q786-180 763.08-180H170Zm60.54-60h531q4.23 0 7.5-2.31 3.27-2.31 4.42-6.54l68.16-227.69q1.92-6.15-1.93-10.96-3.84-4.81-10-4.81H315.23q-4.23 0-7.5 2.31-3.27 2.31-4.42 6.54L230.54-240ZM160-500.08V-720-500.08ZM230.54-240l72.77-243.46q1.15-4.23 1.92-6.54l.77-2.31-1.35 4.81q-1.34 4.81-3.27 10.96l-68.15 227.69q-1.15 4.23-1.92 6.54l-.77 2.31Z"/></svg>'
  };
  function PlanView(el, eng) {
    injectCss();
    this.el = el; this.eng = eng; this.d = planDraft(); this.drive = dsOn(); this.files = [];
    const d = this.d;
    // NEW CAMPAIGN (2026-10-28). One form for both ways a campaign starts: performance marketing
    // FILES IT AS A TICKET (the raw material, for a designer to pick up from Status), or the
    // designer STARTS DESIGNING at once (the same ticket, picked up in the same click).
    // Hierarchy: what this is, then the three facts every campaign needs, then the raw material,
    // then who it is for. Explanations live in tooltips.
    // THE BRIEF SHEET (redesigned 2026-10-29). No card around it: the campaign's NAME is the
    // page's headline (an input set at display size), the three facts sit on one quiet line
    // under it, and the BRIEF is the one big surface, with the files attached to its foot. The
    // Hairline figure and the recent projects live in the column beside it (CAS markup).
    el.innerHTML = '<section class="rsp rsp2" aria-label="New campaign">' +
      '<div class="rsp-body">' +
        '<label class="rsp-namew"><span class="rsp-sr">Campaign name</span>' +
          '<input class="rsp-name" data-f="name" maxlength="120" placeholder="Name the campaign" autocomplete="off" spellcheck="false"></label>' +
        '<div class="rsp-q">' +
          '<div class="rsp-f rsp-fp"><span class="rsp-sr" id="rsp-prod-l">Product</span><div class="p-tabs rsp-prod" role="radiogroup" aria-labelledby="rsp-prod-l"></div></div>' +
          '<div class="rsp-f rsp-fp" title="Branded: the Provident wordmark and colours. Unbranded: no wordmark or QR — each project opens on the unbranded look, its colours read from the photo."><span class="rsp-sr" id="rsp-br-l">Brand</span><div class="p-tabs rsp-prod rsp-brand" role="radiogroup" aria-labelledby="rsp-br-l"></div></div>' +
          '<div class="rsp-f rsp-fp" title="Broad reach: one design for everyone in each market, in English and Arabic — how a campaign starts. Audience-based: a design per audience."><span class="rsp-sr" id="rsp-re-l">Reach</span><div class="p-tabs rsp-prod rsp-reach" role="radiogroup" aria-labelledby="rsp-re-l"></div></div>' +
          '<label class="rsp-chip rsp-dl" title="Deadline"><span class="rsp-dlt">Deadline</span><input type="date" data-f="deadline"></label>' +
          '<label class="rsp-chip rsp-phs" title="The package this ad set starts with. Add more phases later from the ad set’s page on Status, or its settings."><span class="rsp-dlt">Phase</span><input data-f="phase" maxlength="40" placeholder="Launch" size="12" autocomplete="off" spellcheck="false"></label>' +
          '<label class="rsp-chip rsp-fo" title="The Google Drive folder the campaign lives in: the ticket, the files, then one folder per market, audience and language.">' + PICO.folder + '<span class="rsp-sr">Drive folder</span>' +
            '<input data-f="folder" placeholder="Campaigns folder (default)" autocomplete="off" spellcheck="false"></label>' +
        '</div>' +
        '<div class="rsp-raw">' +
          '<label class="rsp-bl" for="rsp-brief">Brief</label>' +
          '<div class="rsp-sheet">' +
            '<textarea id="rsp-brief" data-f="brief" rows="7" placeholder="Paste the script, fact sheet or WhatsApp brief"></textarea>' +
            '<div class="rsp-files"><label class="rsp-add" title="Renders, logos, brochures (PDF). Saved into the folder’s Brief/ for the designer.">' + PICO.attach + '<span>Attach files</span><input type="file" multiple accept="image/*,application/pdf,.pdf,.doc,.docx,.txt" hidden></label></div>' +
          '</div>' +
        '</div>' +
        // WHO IT'S FOR (2026-10-29): one card per AUDIENCE. Inside it, the markets it runs in as
        // currency coins and one switch for its Arabic version. Who first, then where.
        '<div class="rsp-plan rsp-plan3">' +
          '<div class="rsp-ph"><b>Who it’s for</b><span class="rsp-n"></span></div>' +
          '<div class="rsp-auds" role="list"></div>' +
        '</div>' +'</div>' +
      '</div>' +
      '<footer class="rsp-ft">' +
        '<button type="button" class="p-btn rsp-go" title="Files the ticket and opens its first audience to design">Start designing' + PICO.go + '</button>' +
        '<button type="button" class="p-ghost rsp-tk" title="Saves the campaign in its Drive folder as an open ticket. A designer picks it up from Status.">' + PICO.ticket + 'File as ticket</button>' +
        '<p class="rsp-st" aria-live="polite"></p></footer>' +
    '</section>';
    const $ = q => el.querySelector(q);
    // the phase is typed (2026-11-06); a draft saved with a key shows its name
    if (phN(d.phase)) d.phase = phN(d.phase); else if (typeof d.phase !== 'string') d.phase = 'Launch';
    ['name', 'folder', 'deadline', 'brief', 'phase'].forEach(f => { const i = $('[data-f="' + f + '"]'); if (i) { i.value = d[f] || ''; i.addEventListener('input', () => { d[f] = i.value; this.save(); this.st(''); }); } });
    $('.rsp-add input').addEventListener('change', e => { Array.from(e.target.files || []).forEach(f => { if (!this.files.some(x => x.name === f.name && x.size === f.size)) this.files.push(f); }); e.target.value = ''; this.drawFiles(); });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      if (b.dataset.prod) this.setProd(b.dataset.prod);
      if (b.dataset.brand) { d.brand = b.dataset.brand; this.save(); this.draw(); }
      if (b.dataset.reach) { d.reach = b.dataset.reach; this.st(''); this.save(); this.draw(); }
      if (b.dataset.tg) this.toggle(b.dataset.tg, b.dataset.v);
      if (b.dataset.arb) { d.arb[b.dataset.arb] = !d.arb[b.dataset.arb]; this.save(); this.draw(); }
      if (b.dataset.coinA) this.coin(b.dataset.coinA, b.dataset.coinM);
      if (b.dataset.arA) { d.arA[b.dataset.arA] = !d.arA[b.dataset.arA]; this.save(); this.draw(); }
      if (b.dataset.rmf) { this.files.splice(+b.dataset.rmf, 1); this.drawFiles(); }
      if (b.dataset.a === 'again') this.reset();
      if (b.dataset.a === 'status') StudioBase.goHome('status');   // Status is the home's (2026-11-03)
      if (b.dataset.copy) copyText(b.dataset.copy).then(ok => { b.lastChild.textContent = ok ? 'Copied' : 'Select it'; });
    });
    $('.rsp-tk').onclick = () => this.go(false);
    $('.rsp-go').onclick = () => this.go(true);
    this.draw(); this.drawFiles();
    // the figure mounts through the shell's own Hairline binding, which also destroys it
    // when the splash leaves the page
    setTimeout(() => { const h = eng.host; if (h && h.hlBind) h.hlBind(); }, 0);
  }
  const PV = PlanView.prototype;
  PV.save = function () { lsSet(PLAN_KEY, JSON.stringify(this.d)); };
  PV.st = function (t, bad) { const p = this.el.querySelector('.rsp-st'); if (!p) return; p.textContent = t; p.classList.toggle('bad', !!t && bad !== false); };
  // the plan's cells, market first (the order the review runs in), from each audience's coins
  // REACH (2026-11-16): a campaign starts broad — one Broad audience, its markets and its Arabic —
  // unless the setup says audience-based, which lists the product's audiences as before
  PV.auds = function () {
    const d = this.d;
    if (d.reach !== 'aud') d.reach = 'broad';
    if (d.reach !== 'broad') return AUDS[d.product];
    if (!Array.isArray(d.am[BROAD])) { d.am[BROAD] = ['Local']; d.arA[BROAD] = true; }
    if (!d.am[BROAD].length) d.am[BROAD] = ['Local'];
    return [BROAD];
  };
  PV.cells = function () {
    const d = this.d, as = this.auds(), out = [];
    MARKETS.forEach(m => as.forEach(a => { if ((d.am[a] || []).indexOf(m) >= 0) out.push({ market: m, aud: a, arb: !!d.arA[a] }); }));
    return out;
  };
  PV.coin = function (a, m) {
    const d = this.d, l = d.am[a] = d.am[a] || [], i = l.indexOf(m);
    if (i >= 0) { if (this.cells().length === 1) { this.st('Keep at least one audience in one market.'); return; } l.splice(i, 1); }
    else { l.push(m); d.am[a] = MARKETS.filter(x => l.indexOf(x) >= 0); }
    this.st(''); this.save(); this.draw();
  };
  PV.setProd = function (p) {
    const d = this.d; if (d.product === p) return;
    d.product = p; const as = AUDS[p]; d.auds = as.filter(a => d.auds.indexOf(a) >= 0); if (!d.auds.length) d.auds = as.slice();
    as.forEach(a => { if (!d.am[a]) d.am[a] = ['Local']; });
    if (!as.some(a => d.am[a].length)) d.am[as[0]] = ['Local'];
    this.save(); this.draw();
  };
  PV.toggle = function (g, v) {
    const d = this.d, a = d[g], i = a.indexOf(v);
    if (i >= 0) { if (a.length === 1) { this.st(g === 'markets' ? 'Keep at least one market.' : 'Keep at least one audience.'); return; } a.splice(i, 1); }
    else a.push(v);
    this.st(''); this.save(); this.draw();
  };
  const AUD_TIP = { Broad: 'Everyone — the key facts', Family: 'Buys to live in', Investor: 'Buys for returns', Hybrid: 'Rents, may convert to buying' };
  const MKT_TIP = { Local: 'AED', International: 'USD', 'International EUR': 'EUR' };
  const MKT_SYM = { Local: 'AED', International: '$', 'International EUR': '€' };
  const MKT_SHORT = { Local: 'Local', International: 'Intl', 'International EUR': 'EUR' };
  const AUD_PL = { Broad: 'Broad reach', Family: 'Families', Investor: 'Investors', Hybrid: 'Hybrid' };
  const AUD_ICO = { Broad: 'M480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Z', Family: 'M240-200h133.85v-201.54q0-15.36 10.39-25.76 10.4-10.39 25.76-10.39h140q15.36 0 25.76 10.39 10.39 10.4 10.39 25.76V-200H720v-353.85q0-3.07-1.35-5.57-1.34-2.5-3.65-4.43L487.31-735q-3.08-2.69-7.31-2.69-4.23 0-7.31 2.69L245-563.85q-2.31 1.93-3.65 4.43-1.35 2.5-1.35 5.57V-200Zm-60 0v-353.85q0-17.17 7.68-32.53 7.69-15.37 21.24-25.31l227.7-171.54q18.95-14.46 43.32-14.46t43.44 14.46l227.7 171.54q13.55 9.94 21.24 25.31 7.68 15.36 7.68 32.53V-200q0 24.54-17.73 42.27Q744.54-140 720-140H562.31q-15.37 0-25.76-10.4-10.4-10.39-10.4-25.76v-201.53h-92.3v201.53q0 15.37-10.4 25.76-10.39 10.4-25.76 10.4H240q-24.54 0-42.27-17.73Q180-175.46 180-200Zm300-269.23Z', Investor: 'M121.08-269.62q-9.31-9.3-8.81-21.38.5-12.08 8.81-20.38l201.77-204.39q20.69-21.08 51.23-21.08 30.53 0 51.61 21.08l99.92 100.54q3.47 3.46 8.47 3.46t8.84-3.46l215.7-213.31H670q-12.77 0-21.38-8.61-8.62-8.62-8.62-21.39 0-12.77 8.62-21.38 8.61-8.62 21.38-8.62h153.84q15.47 0 25.81 10.35Q860-667.84 860-652.38v153.84q0 12.77-8.62 21.39-8.61 8.61-21.38 8.61t-21.38-8.42q-8.62-8.42-8.62-21.19v-88.24l-214.69 214.7Q564.61-351 534.08-351q-30.54 0-51.23-20.69l-99.93-99.93q-3.46-3.46-8.84-3.46-5.39 0-8.85 3.46l-202 202q-8.69 8.7-21.08 8.7-12.38 0-21.07-8.7Z', Hybrid: 'M234.27-434.27q-18.88-18.88-18.88-45.73 0-26.85 18.88-45.73 18.88-18.88 45.73-18.88 26.85 0 45.73 18.88 18.88 18.88 18.88 45.73 0 26.85-18.88 45.73-18.88 18.88-45.73 18.88-26.85 0-45.73-18.88ZM280-260q-91.54 0-155.77-64.23T60-480q0-91.54 64.23-155.77T280-700q64.31 0 116.31 33.19 52 33.2 79.38 86.81h345q7.23 0 13.77 2.62 6.54 2.61 12.15 8.23l63.85 63.84q5.62 5.62 7.92 11.85 2.31 6.23 2.31 13.46t-2.31 13.46q-2.3 6.23-7.92 11.85L804.62-349.23q-4.62 4.61-10.85 7.42-6.23 2.81-12.46 3.42-6.23.62-12.46-1.19T757-345.62l-49.31-37.07-55.84 41.46q-4.62 3.61-9.85 5.23-5.23 1.61-10.85 1.61-5.61 0-11.15-1.8-5.54-1.81-10.15-5.04L553.46-380h-77.77q-27.38 53.23-79.38 86.61Q344.31-260 280-260Zm0-60q57.54 0 99.65-34.77 42.12-34.77 54.97-85.23h137.69l57.61 39.85q-.38 0-.19.3.19.31.19-.3l78.16-57.16L776-405.38v-.2.2L850.62-480h-.31.31l-40-40v-.31.31h-376q-12.85-50.46-54.97-85.23Q337.54-640 280-640q-66 0-113 47t-47 113q0 66 47 113t113 47Z' };
  const fsize = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
  PV.drawFiles = function () {
    const box = this.el.querySelector('.rsp-files'); if (!box) return;
    box.querySelectorAll('.rsp-fc').forEach(x => x.remove());
    const add = box.querySelector('.rsp-add');
    this.files.forEach((f, i) => {
      const c = document.createElement('span'); c.className = 'rsp-fc'; c.title = f.name + ' · ' + fsize(f.size);
      c.innerHTML = (/^image\//.test(f.type) ? PICO.img : PICO.doc) + '<b>' + esc(f.name) + '</b><button type="button" data-rmf="' + i + '" aria-label="Remove ' + esc(f.name) + '">' + PICO.x + '</button>';
      box.insertBefore(c, add);
    });
  };
  PV.draw = function () {
    const d = this.d, el = this.el, $ = q => el.querySelector(q), cells = this.cells();
    if (!$('.rsp-prod')) return;
    const tab = (k, l, on) => '<button type="button" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-prod="' + k + '"' + (on ? ' data-on="1"' : '') + '>' + esc(l) + '</button>';
    $('.rsp-prod').innerHTML = tab('residential', 'Residential', d.product === 'residential') + tab('commercial', 'Commercial', d.product === 'commercial');
    const bt = (k, l) => '<button type="button" role="radio" aria-checked="' + (d.brand === k) + '" data-brand="' + k + '"' + (d.brand === k ? ' data-on="1"' : '') + '>' + l + '</button>';
    if (d.brand !== 'unbranded') d.brand = 'provident';
    $('.rsp-brand').innerHTML = bt('provident', 'Branded') + bt('unbranded', 'Unbranded');
    const rt = (k, l) => '<button type="button" role="radio" aria-checked="' + (d.reach === k) + '" data-reach="' + k + '"' + (d.reach === k ? ' data-on="1"' : '') + '>' + l + '</button>';
    if ($('.rsp-reach')) $('.rsp-reach').innerHTML = rt('broad', 'Broad reach') + rt('aud', 'Audience-based');
    const arbN = cells.filter(c => c.arb).length, n = cells.length + arbN;
    $('.rsp-n').textContent = n + (n === 1 ? ' project' : ' projects') + (arbN ? ' · ' + arbN + ' in Arabic' : '');
    $('.rsp-auds').innerHTML = this.auds().map(a => {
      const ms = d.am[a] || [], on = ms.length > 0, ar = on && !!d.arA[a];
      const coins = MARKETS.map(m => { const c = ms.indexOf(m) >= 0;
        return '<button type="button" class="rsp-coin" aria-pressed="' + c + '" data-coin-a="' + esc(a) + '" data-coin-m="' + esc(m) + '" title="' + esc(m) + ' · prices in ' + MKT_TIP[m] + (c ? ' — click to leave it out' : ' — click to add') + '"><b>' + MKT_TIP[m] + '</b><s>' + (m === 'Local' ? 'Local' : 'International') + '</s></button>'; }).join('');
      const sub = on ? ms.length + (ms.length === 1 ? ' market' : ' markets') + ' · ' + (ar ? 'English and Arabic' : 'English') : 'Not in this campaign — pick a market';
      return '<div class="rsp-ac" role="listitem"' + (on ? ' data-on="1"' : '') + '>' +
        '<div class="rsp-ach"><div><b>' + esc(AUD_PL[a] || a) + '</b><s>' + esc(AUD_TIP[a] || '') + '</s></div><svg class="rsp-aci" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + AUD_ICO[a] + '"/></svg></div>' +
        '<div class="rsp-coins" role="group" aria-label="Markets for ' + esc(AUD_PL[a] || a) + '">' + coins + '</div>' +
        '<div class="rsp-acf"><span>' + esc(sub) + '</span>' +
          '<button type="button" class="rsp-sw" role="switch" aria-checked="' + ar + '" data-ar-a="' + esc(a) + '"' + (on ? '' : ' disabled') + ' title="' + (ar ? 'Arabic version on for every market — click for English only' : 'Add an Arabic version in every market') + '"><span>Arabic</span><i></i></button></div>' +
      '</div>';
    }).join('');
    if (!this.drive) this.st('Google Drive is not set up on this site, so a campaign cannot be filed here.');
  };
  PV.busy = function (t, p) {
    this.st(t, false);
    const box = this.el.querySelector('.rsp-ft');
    let b = box.querySelector('.shl-pg');
    if (p == null) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'shl-pg rsp-pg'; b.innerHTML = '<i></i>'; box.appendChild(b); }
    b.firstChild.style.width = Math.max(4, Math.min(100, p * 100)).toFixed(1) + '%';
  };
  PV.go = async function (design) {
    const d = this.d, $ = q => this.el.querySelector(q);
    if (!this.drive) return;
    d.name = (d.name || '').replace(/\s+/g, ' ').trim();
    if (!d.name) { this.st('Name the campaign first.'); $('[data-f="name"]').focus(); return; }
    if ((d.folder || '').trim() && !window.providentDrive.id(d.folder)) { this.st('That is not a Drive folder link — it contains /folders/. Leave it empty to use the campaigns folder.'); $('[data-f="folder"]').focus(); return; }
    if (design && this.eng.confirmDiscard && !this.eng.confirmDiscard()) return;
    const btns = this.el.querySelectorAll('.rsp-ft button'); btns.forEach(b => { b.disabled = true; });
    const cells = this.cells(), arb = {}; cells.forEach(c => { if (c.arb) arb[c.market + '|' + c.aud] = true; });
    const plan = { name: d.name, product: d.product, brand: d.brand === 'unbranded' ? 'unbranded' : 'provident', phase: phKey(d.phase) || 'launch', reach: d.reach === 'aud' ? 'aud' : 'broad', folder: (d.folder || '').trim(), cells: cells, markets: MARKETS.filter(m => cells.some(c => c.market === m)), auds: AUDS[d.product].filter(a => cells.some(c => c.aud === a)), arb: arb };
    try {
      this.busy('Signing in to Google…', .02);
      await window.providentDrive.signIn();   // first: the popup needs the click
      const by = StudioBase.shareName() || 'Someone';
      // which designer it is for: asked when filed as a ticket; yourself when you start designing
      let to = null;
      if (!design) {
        this.busy('Choosing a designer…', .03);
        const ho = await handOffFor(null, null, 'ticket');
        if (!ho) { this.busy('', null); btns.forEach(b => { b.disabled = false; }); return; }
        to = ho.to || null;
      } else if (myEmail()) to = { email: myEmail(), name: by };
      const rs = await dsMakeSet(plan, by, { brief: d.brief || '', deadline: d.deadline || '', to }, this.files, (t, p) => this.busy(t, p));
      lsSet('provident-rs-folder', plan.folder);
      Arch.add(rs.tok.dd, rs.name, rs.product, true);
      roamStart(rs, design ? 'start' : 'ticket', to);
      // the draft is spent: the next campaign starts from the defaults, keeping the product
      this.d = Object.assign(planDraft(), { name: '', brief: '', deadline: '', folder: '', phase: 'Launch', brand: 'provident', arb: {}, arA: {} }); this.files = []; this.save();
      if (design) { this.busy('Opening the first audience…', 1); pickUp(this.eng, rs.tok.dd); return; }
      this.busy('', null);
      this.done(rs);
    } catch (e) { this.busy('', null); this.st(e.message || String(e)); btns.forEach(b => { b.disabled = false; }); }
  };
  // filed: what it is, the link a designer opens, and the way on
  PV.done = function (rs) {
    const link = rsLink(rs.tok.dd), body = this.el.querySelector('.rsp-body'), ft = this.el.querySelector('.rsp-ft');
    body.innerHTML = '<div class="rsp-done"><span class="rsp-ok">' + PICO.tick + '</span><div><span class="rsp-k">Open ticket</span><b>' + esc(rs.name) + '</b>' +
      '<s>' + (rs.ticket && rs.ticket.to ? 'For ' + esc(firstName(rs.ticket.to.name, rs.ticket.to.email)) + ' — it is on their My work. ' : 'Listed on All work. ') + 'A designer picks it up from the app; there is no link to send.</s></div></div>';
    ft.innerHTML = '<p class="rsp-st"></p><button type="button" class="p-ghost" data-a="again">File another</button><button type="button" class="p-btn rsp-go" data-a="status">See all work' + PICO.go + '</button>';
  };
  PV.reset = function () { const el = this.el, eng = this.eng; el._rsp = null; el.innerHTML = ''; el._rsp = new PlanView(el, eng); };
  window.providentPlan = Plan;
  function ArchView(el, eng) {
    injectCss();
    this.el = el; this.eng = eng; this.items = null; this.sel = null; this.det = null; this.err = '';
    // ONE HEADER (2026-10-29): the summary and the one action on top, then a quiet footer row with
    // where the data comes from (Google Drive) and the way to list a campaign by its link. It was
    // three stacked bands, each as loud as the others.
    el.innerHTML = '<div class="rva"><div class="rva-hl" data-s="wait" data-mode="list">' +
      '<div class="rvo-h"><span class="rvo-fig" data-hl="stack" aria-hidden="true"></span><div class="rvo-ht"></div>' +
        '<div class="rva-bar"><button type="button" class="p-btn rva-new" data-a="newt" title="File a new campaign as an open ticket: the brief, the files and the audiences">' + ico('add') + 'New ticket</button></div></div>' +
      '<div class="rvo-in"></div>' +
      '<div class="rva-foot"><div class="rva-gd" hidden></div>' +
        '<form class="rva-add" title="Paste a campaign’s designer link to list it on this computer">' + ico('link', 'rva-add-i') + '<input class="p-in" placeholder="Paste a campaign link" aria-label="Campaign designer link"><button class="p-ghost" type="submit">Add</button></form></div>' +
      '</div><div class="rva-body" aria-live="polite"></div></div>';
    // the Stack figure mounts through the shell's own Hairline binding, which also destroys it
    // when the view leaves the page; it sits outside the part the overview redraws
    setTimeout(() => { const h = eng.host; if (h && h.hlBind) h.hlBind(); }, 0);
    el.addEventListener('click', e => this.click(e));
    // a folded "not started yet" list stays as the person left it across the page's redraws
    el.addEventListener('toggle', e => { const t = e.target; if (t && t.dataset && t.dataset.ns) (this.nsOpen = this.nsOpen || {})[t.dataset.ns] = t.open; }, true);
    el.addEventListener('keydown', e => { if (e.key === 'Escape' && this.addOpen) { this.addOpen = false; this.draw(); } });
    // a project's actions menu: Escape closes it and hands focus back to its button
    el.addEventListener('keydown', e => { const m = e.key === 'Escape' && el.querySelector('details.rvd-mn[open]'); if (m) { m.open = false; m.querySelector('summary').focus(); } });
    // the Add phase menu's own-name field: kept across redraws, Enter adds it
    el.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-phx-st]')) this.phTyped = e.target.value; });
    // Change audience's ad set field: the phase field lists the picked ad set's phases (shown
    // when it has more than one), and Save says Move
    el.addEventListener('change', e => {
      const sel = e.target; if (!(sel.matches && sel.matches('.rva-rl [data-f="dd"]'))) return;
      const f = sel.closest('.rva-rl'), ph = f.querySelector('[data-f="ph"]'), o = sel.selectedOptions[0];
      let list = []; try { list = JSON.parse((o && o.dataset.ph) || '[]'); } catch (er) {}
      const cur = !sel.value && f.dataset.ph;
      ph.innerHTML = list.map((p, i) => '<option value="' + esc(p[0]) + '"' + ((cur ? p[0] === cur : i === list.length - 1) ? ' selected' : '') + '>' + esc(p[1]) + '</option>').join('');
      ph.hidden = list.length < 2;
      const b = f.querySelector('[data-a="relabsave"]'); if (b) b.textContent = sel.value ? 'Move' : 'Save';
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-phx-st]')) { e.preventDefault(); const b = this.el.querySelector('[data-a="phtype"]'); if (b && !b.disabled) b.click(); } });
    // It refreshes itself: on a timer while on screen, and the moment the window comes back,
    // so a step someone took in another tab or on another computer shows without a reload.
    const tick = () => {
      if (!el.isConnected) { clearInterval(this.timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); return; }
      if (document.hidden || Date.now() - (this.at || 0) < 10000) return;
      this.refresh();
    };
    this.timer = setInterval(tick, 20000);
    document.addEventListener('visibilitychange', tick); window.addEventListener('focus', tick);
    window.addEventListener('provident-drive-signed', () => { if (el.isConnected) this.refresh(); });
    el.querySelector('.rva-add').addEventListener('submit', e => {
      e.preventDefault();
      const inp = el.querySelector('.rva-add input'), m = /#share=([\w.-]{8,140})/.exec(inp.value || '') || /^([\w.-]{8,140})$/.exec((inp.value || '').trim());
      if (!m || !SHARE_ID.test(m[1])) { this.err = 'That is not an ad set link.'; this.draw(); return; }
      if (isRsId(m[1])) Arch.add(m[1], '', '', true);
      else { const a = Arch.list(); if (!a.some(x => x.id === m[1])) { a.unshift({ id: m[1], name: '', at: Date.now() }); Arch.save(a); } }
      inp.value = ''; this.err = ''; this.load();
    });
    // opened from the designer's link (or a reload on an ad set's page): straight to that ad
    // set's page, and the whole list only after it — read together, the list's dozens of Drive
    // reads queued in front of the page's own (2026-11-05)
    if (Arch.want) { const w = Arch.want; Arch.want = null; this.open(w).then(() => this.load(true)); }
    else this.load();
  }
  const AV = ArchView.prototype;
  // A TICKET is an ad set nobody has picked up yet: it holds the brief and no project.
  const isOpen = rs => !!(rs && rs.ticket && !(rs.items || []).length);
  const dueLabel = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return String(v || ''); const t = new Date(+m[1], m[2] - 1, +m[3]);
    return t.toLocaleDateString([], t.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
  const fileUrl = f => 'https://drive.google.com/file/d/' + encodeURIComponent(f.id) + '/view';
  // The ticket's raw material, read by the Status page and the Ad set tab alike.
  function briefHtml(tk, open, ro) {
    if (!tk || !(tk.brief || (tk.files || []).length)) return '';
    // view only: the files are named, not linked (a Drive link is a download)
    const files = ro ? (tk.files || []).map(f => '<span class="rva-fl" title="' + esc(f.name) + '">' + ico(/^image\//.test(f.type) ? 'img' : 'doc', 'rva-fi') + '<span>' + esc(f.name) + '</span></span>').join('') : (tk.files || []).map(f => '<a class="rva-fl" href="' + esc(fileUrl(f)) + '" target="_blank" rel="noopener" title="' + esc(f.name) + '">' +
      ico(/^image\//.test(f.type) ? 'img' : 'doc', 'rva-fi') + '<span>' + esc(f.name) + '</span></a>').join('');
    return '<section class="rva-card rva-brief"><h3>Brief' + (tk.by ? ' <s>from ' + esc(tk.by) + '</s>' : '') + '</h3>' +
      (tk.brief ? '<details class="rva-bt"' + (open ? ' open' : '') + '><summary>' + esc(tk.brief.split(/\n/)[0].slice(0, 140)) + '</summary><p>' + esc(tk.brief) + '</p></details>' : '') +
      (files ? '<div class="rva-fls">' + files + '</div>' : '') + '</section>';
  }
  // When an ad set last changed: its own steps and log, each project's last save (on Drive),
  // and when it was made — whichever is newest.
  function modOf(it) {
    const rs = (it && it.rs) || {}, at = x => (x && x.at) || 0;
    let m = Math.max(it.mod || 0, rs.created || 0);
    (rs.hist || []).forEach(h => { m = Math.max(m, at(h)); });
    (rs.items || []).forEach(x => { m = Math.max(m, x.added || 0, at(x.design), at(x.copy)); });
    return m;
  }
  AV.refresh = function () {
    if (!this.sel) return this.load(true);
    // the detail page is redrawn whole, so not while someone is typing in it
    const f = document.activeElement, drv = this.el.querySelector('.rva-drv input');
    if (this.edit || (f && this.el.contains(f) && /INPUT|SELECT|TEXTAREA/.test(f.tagName))) return;
    if (drv && this.det && this.det.rs && drv.value.trim() !== (this.det.rs.drive || '')) return;
    return this.open(this.sel, true);
  };
  // The strip above the list: where every ad set and audience on this computer stands.
  AV.drawHealth = function () {
    const hl = this.el.querySelector('.rva-hl'), head = this.el.querySelector('.rvo-ht'), box = this.el.querySelector('.rvo-in'); if (!box) return;
    hl.hidden = false; hl.dataset.mode = this.sel ? 'det' : 'list';
    const at = this.at ? 'Updated ' + new Date(this.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Updating…';
    const up = '<span class="rvo-up">' + at + '<button type="button" class="rvo-re" data-a="refresh" aria-label="Refresh" title="Refresh">' + ico('ref', 'rvo-re-i') + '</button></span>';
    if (this.items === null) { hl.dataset.s = 'wait'; head.innerHTML = '<div class="rvo-t"><h2>Reading the campaigns…</h2><p>' + up + '</p></div>'; box.innerHTML = ''; box.hidden = true; return; }
    if (!(this.items || []).length) { hl.dataset.s = 'empty'; head.innerHTML = '<div class="rvo-t"><h2>No campaigns yet</h2><p><span>' + (accRole() === 'ct' ? 'Copy requests show up here when a designer sends one to you.' : viewOnly() ? 'Campaigns show up here as they are filed.' : 'File one with New ticket, or paste a campaign link below.') + '</span></p></div>'; box.hidden = true; return; }
    const sets = (this.items || []).filter(x => !x.gone), miss = (this.items || []).length - sets.length;
    const all = sets.map(x => ({ x, auds: rsAuds(x.rs || {}) })), done = all.filter(o => rsOverall(o.auds).ready);
    const auds = [].concat(...all.map(o => o.auds));
    const projs = sets.reduce((n, x) => n + ((x.rs || {}).items || []).length, 0);
    const at3 = auds.filter(a => a.done).length;
    // each audience sits at its first unfinished step; a finished one counts as Done
    const by = STEP_LABELS.map((l, i) => ({ l, i, n: auds.filter(a => (a.done ? 3 : a.steps.findIndex(x => x.s !== 'done')) === i).length }));
    const n = (c, w) => c + ' ' + w + (c === 1 ? '' : 's');
    hl.dataset.s = 'ok';
    // The setup widget's shape: a header band (figure, a small label, the one number as the
    // title, the counts as one line), then the body — where every audience is, as four
    // columns: the step, how many sit there, and a bar for its share.
    head.innerHTML = '<div class="rvo-t">' +
        '<h2>' + at3 + ' of ' + n(auds.length, 'audience') + ' done</h2>' +
        '<p><span>' + [n(sets.length, 'campaign'), n(projs, 'project'), done.length + ' ready to run'].join(' · ') + '</span>' + up + '</p></div>';
    // THE BOARD (2026-10-29) carries the steps as its columns, so the overview is only the
    // summary line; the note about uncounted or missing ad sets stays under it
    box.hidden = !this.sign;
    box.innerHTML = (false ? '<ol class="rvo-steps">' + by.map(x => '<li data-i="' + x.i + '"' + (x.n ? '' : ' data-zero="1"') + '><span><i></i>' + esc(x.l) + '</span><b>' + x.n + '</b><em><s style="width:' + (auds.length ? Math.round(x.n / auds.length * 100) : 0) + '%"></s></em></li>').join('') + '</ol>' : '') +
      (miss || this.sign ? '<p class="rva-sx-w">' + [this.sign ? this.sign + ' on Google Drive not counted until you sign in' : ''].filter(Boolean).join(' · ') + '.</p>' : '');
  };
  // THE LIST SHOWS AT ONCE (2026-10-29). Status drew nothing until it had scanned the campaigns
  // folder and then read every ad set and every project file, one after another. Now it paints
  // the list it read last time (kept on this computer), reads the ad sets it already knows while
  // the folder scan runs, and adds any the scan found after.
  const LIST_KEY = 'provident-status-list';
  function listCache() { try { const c = JSON.parse(localStorage.getItem(LIST_KEY) || 'null'); return c && Array.isArray(c.items) ? c : null; } catch (e) { return null; } }
  function listKeep(items) {
    const keep = (items || []).filter(x => x && !x.gone && x.rs).map(x => { const o = Object.assign({}, x); delete o.log; delete o.plog; delete o.proj; return o; });
    let j = JSON.stringify({ at: Date.now(), items: keep });
    // previews are data URLs; a long list keeps the names and steps and leaves the pictures
    if (j.length > 1500000) j = JSON.stringify({ at: Date.now(), items: keep.map(x => Object.assign({}, x, { thumb: '' })) });
    lsSet(LIST_KEY, j);
  }
  // THE TRACKER'S PREVIEWS, KEPT ON THIS COMPUTER (2026-11-24): each ad set's designs (summary and
  // preview) as last read, so its page — opened from the list, a link or a reload — shows the
  // pictures and the Animated marks before Drive answers. Newest ad sets first, under ~1.5 MB.
  const PREV_KEY = 'provident-tracker-previews';
  function prevAll() { try { const c = JSON.parse(localStorage.getItem(PREV_KEY) || 'null'); return c && typeof c === 'object' ? c : {}; } catch (e) { return {}; } }
  function prevKeep(items) {
    const c = prevAll();
    (items || []).forEach(x => { if (x && x.id && !x.gone && x.proj && Object.keys(x.proj).length) c[x.id] = { at: Date.now(), proj: x.proj }; });
    const ids = Object.keys(c).sort((a, b) => (c[b].at || 0) - (c[a].at || 0)), out = {};
    let n = 0;
    for (const id of ids) { const j = JSON.stringify(c[id]); if (n + j.length > 1500000) break; n += j.length; out[id] = c[id]; }
    lsSet(PREV_KEY, JSON.stringify(out));
  }
  AV.load = async function (quiet) {
    if (!seesAds()) { this.items = []; this.sign = 0; this.at = Date.now(); if (!this.sel) this.draw(); return; }
    const cache = !quiet && !this.items ? listCache() : null;
    if (cache) {
      const on = new Set(Arch.list().map(x => x.id));
      this.items = cache.items.filter(x => on.has(x.id)); this.at = cache.at; this.healPaint(this.items); this.draw();
    } else if (!quiet) { this.items = null; this.draw(); }
    const disc = dsDiscover(!quiet), ids0 = Arch.list().map(x => x.id);
    if (!ids0.length) await disc;
    const ids = Arch.list().map(x => x.id);
    if (!ids.length) this.sign = 0;
    if (!this.items) this.items = ids.length ? null : [];
    if (!quiet && !cache) this.draw();
    if (!ids.length) { this.at = Date.now(); this.draw(); return; }
    try {
      const out = []; let sign = 0;
      const read = async list => { for (let i = 0; i < list.length; i += 50) { const r = await api('rsinfo', { ids: list.slice(i, i + 50).join(',') }); out.push(...(r.items || [])); sign += r.sign || 0; } };
      await Promise.all([read(ids), disc]);
      const more = Arch.list().map(x => x.id).filter(x => ids.indexOf(x) < 0);
      if (more.length) await read(more);
      this.sign = sign;
      // a review from before ad sets was kept by its project's id: from now on, by its designer link
      // an OPS post that reached this list (a build before posts kept to their own) leaves it
      out.filter(x => x.rs && isPost(x.rs)).forEach(x => Arch.save(Arch.list().filter(y => y.id !== x.id)));
      out.forEach(x => { if (x.rs && isPost(x.rs)) return; if (x.dd && x.dd !== x.id) { Arch.swap(x.id, x.dd); x.id = x.dd; } if (x.rs) Arch.add(x.id, x.rs.name, x.rs.product); });
      const seen = new Set(); this.items = out.filter(x => !(x.rs && isPost(x.rs)) && !seen.has(x.id) && seen.add(x.id)); this.err = ''; this.at = Date.now();
      // a read that needed the Google sign-in (sign > 0) left those ad sets out: never save it as
      // the queue, or Home and Status lose every Drive campaign until the next good read (2026-11-04)
      if (!sign) { statusSave(this.items, this.eng); listKeep(this.items); }
      prevKeep(this.items);
    } catch (e) { if (!quiet || !this.items) this.items = []; this.err = e.message || String(e); }
    this.healPaint(this.items);
    if (!this.sel) this.draw();
    this.heal(this.items);
  };
  // PREVIEWS ARE DRAWN HERE WHEN NOBODY ELSE DID. A project's preview was only ever sent by the
  // designer's own tab after a save, and on the live Drive no project had one at all, so every
  // card showed the ad set's first, photo-less picture. Review links runs the studio, so it
  // renders any preview that is missing or older than its project's last change — from the
  // project's state and its Drive photos — shows it, and writes it back (op 'thumb') for the
  // next reader. One at a time; a render is kept per project revision for this page's life.
  const HEAL = {};
  // Branded or not: Provident's own look, or the Unbranded look (no wordmark, no QR). An ad set
  // whose projects differ says Mixed, with the counts in the tooltip.
  function brandHtml(b) {
    if (!b) return '';
    const p = b.provident || 0, u = b.unbranded || 0;
    if (!p && !u) return '';
    const k = p && u ? 'mixed' : u ? 'unbranded' : 'provident';
    const lab = { provident: 'Branded', unbranded: 'Unbranded', mixed: 'Mixed' }[k];   // the settings' own words (2026-11-21)
    const tip = k === 'mixed' ? p + ' Provident, ' + u + ' Unbranded' : k === 'provident' ? 'Branded: Provident wordmark and QR' : 'Unbranded: no Provident wordmark or QR';
    return '<span class="rva-br" data-k="' + k + '" title="' + tip + '">' + lab + '</span>';
  }
  AV.healPaint = function (list) {
    (list || []).forEach(it => {
      if (!it || !it.lead) return;
      const h = HEAL[it.lead]; if (h && h.th) it.thumb = h.th;
      else (it.stale || []).forEach(x => { if (HEAL[x.sid] && HEAL[x.sid].th) it.thumb = HEAL[x.sid].th; });
      if (it.proj) Object.keys(it.proj).forEach(sid => { if (HEAL[sid] && HEAL[sid].th) it.proj[sid].thumb = HEAL[sid].th; });
    });
  };
  const HEAL_QUIET = 3 * 60 * 1000;
  // A RENDERER FOR THE HOME (2026-11-23, by request: "why are they still missing"). The home's
  // Tracker has no CAS engine (CAS_ENG is a stub), so a stale preview — an animated design's drawn
  // without its video — stayed until the designer opened the design. The first time the Tracker
  // has one to redraw, it loads CAS out of sight (?headless=1: goHome stays put) and draws with
  // its engine (window.pdsStudioLast, set by StudioBase's constructor). One per page; 40 s to load, else nothing is redrawn.
  let healEngP = null;
  function healEng(own) {
    if (own && own.rvThumb) return Promise.resolve(own);
    if (healEngP) return healEngP;
    healEngP = new Promise(res => {
      const fr = document.createElement('iframe');
      fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1; fr.title = '';
      fr.style.cssText = 'position:fixed;left:-4000px;top:0;width:1200px;height:800px;border:0;opacity:0;pointer-events:none';
      fr.src = casFile() + '?ws=heal' + Math.random().toString(36).slice(2, 8) + '&headless=1';
      document.body.appendChild(fr);
      const t0 = Date.now(), look = () => {
        let e = null; try { const W = fr.contentWindow; e = W && W.pdsStudioLast; } catch (er) {}
        if (e && e.rvThumb && e.buildOps && e.renderOpsToCanvas && e.shNorm) return res(e);
        if (Date.now() - t0 > 40000) { healEngP = null; fr.remove(); return res(null); }
        setTimeout(look, 500);
      };
      look();
    });
    return healEngP;
  }
  AV.heal = async function (list) {
    if (!dsOn()) return;
    const jobs = [];
    (list || []).forEach(it => (it && it.stale || []).forEach(x => {
      if (!isDs(it.id)) return;
      const h = HEAL[x.sid]; if (h && (h.busy || h.rev === x.rev)) return;
      jobs.push({ id: it.id, sid: x.sid, rev: x.rev });
    }));
    if (!jobs.length || this.healing) return;
    this.healing = true;
    const eng = await healEng(this.eng);
    if (!eng) { this.healing = false; return; }
    try {
      for (const j of jobs) {
        if (!this.el || !document.body.contains(this.el)) break;
        HEAL[j.sid] = { busy: true, rev: j.rev };
        try {
          const d = await dsRead(j.sid.slice(1), true), rv = d.review || {}, imgs = rv.imgs || {};
          const st = eng.shNorm(d.state || {}), own = {};
          // only the pictures the first variant's square can show
          const want = Object.keys(imgs).filter(sl => /^adstudio-(bg-0|fg-0|qr|colog|ic-.+|mod-.+)$/.test(sl));
          await pool(want, 3, async sl => { try { const r = await fetchRec(j.id, imgs[sl], j.sid); if (r) own[sl] = r; } catch (e) {} });
          const th = await eng.rvThumb(st, own);
          HEAL[j.sid] = { rev: j.rev, th: th || '' };
          if (th) {
            this.healPaint(this.items); if (this.det) this.healPaint([this.det]);
            this.draw();
            // Written only to a project nobody has changed for a few minutes, and only at the
            // revision it was drawn from: this page is not the designer's, and a preview written
            // over a save made meanwhile in their tab would put the old photos back.
            const last = Math.max(+((rv.sum || {}).updated) || 0, +(((rv.log || [])[(rv.log || []).length - 1] || {}).at) || 0);
            if (Date.now() - last > HEAL_QUIET) { try { await api('thumb', { id: j.id, p: j.sid }, { thumb: th, v: THUMB_V, rev: rv.rev || 0 }); } catch (e) {} }
          }
        } catch (e) { HEAL[j.sid] = { rev: j.rev, th: '' }; if (e && e.gdAuth) break; }
      }
    } finally { this.healing = false; }
    // the previews are on Drive now: read the list again so every card shows its own
    if (this.el && document.body.contains(this.el)) { if (this.sel) this.open(this.sel, true); else this.load(true); }
  };
  AV.open = async function (id, quiet) {
    if (!seesAds()) { this.sel = id; this.det = { id, error: 'Your role doesn’t follow ad sets. The admin can give it “View ad sets” under Access › Roles.' }; this.draw(); return; }
    // THE PAGE DRAWS AT ONCE (2026-11-05) from the ad set's card on the list (this page's, or the
    // one kept on this computer) — name, audiences and steps; `part` until the full read lands
    // with the previews, the brief's files and the activity
    const known = id => {
      const x = (this.items || (listCache() || {}).items || []).find(y => y && y.id === id && y.rs); if (!x) return null;
      const o = Object.assign({}, x, { part: true });
      if (!o.proj || !Object.keys(o.proj).length) o.proj = (prevAll()[id] || {}).proj || {};
      return o;
    };
    this.sel = id; if (!quiet) { this.det = known(id); if (this.det) this.healPaint([this.det]); this.draw(); }
    try { const r = await api('rsinfo', { ids: id, full: '1' }); this.det = (r.items || [])[0] || { id, gone: true }; this.at = Date.now(); this.healPaint([this.det]); prevKeep([this.det]); }
    catch (e) { if (!quiet) this.det = { id, error: e.message || String(e), auth: !!e.gdAuth }; }
    if (this.sel === id) this.draw();
    if (this.det && this.det.stale) this.heal([this.det]);
  };
  AV.click = async function (e) {
    this.el.querySelectorAll('details.rvd-mn[open]').forEach(m => { if (!m.contains(e.target)) m.open = false; });
    let t = e.target.closest('button,[data-id],.rva-mod'); if (!t || !this.el.contains(t)) return;
    if (t.dataset.a === 'actcat') { this.actCat = t.dataset.c; this.actAll = false; this.draw(); const b = this.el.querySelector('.act-f [data-c="' + t.dataset.c + '"]'); if (b) b.focus(); return; }
    if (t.dataset.a === 'actmore') { this.actAll = !this.actAll; this.draw(); const b = this.el.querySelector('.act-m'); if (b) b.focus(); return; }
    if (t.dataset.a === 'jump') {
      const r = [...this.el.querySelectorAll('.rvd-lk[data-k]')].find(x => x.dataset.k === t.dataset.k); if (!r) return;
      let calm = false; try { calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (er) {}
      r.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); r.setAttribute('data-hit', '1'); setTimeout(() => r.removeAttribute('data-hit'), 1800);
      return;
    }
    if (t.dataset.copy && viewOnly()) return;
    if (t.dataset.copy) { const ok = await copyText(t.dataset.copy), sp = t.querySelector('span') || t, was = sp.textContent; sp.textContent = ok ? 'Copied' : 'Select it'; t.dataset.done = ok ? '1' : ''; setTimeout(() => { sp.textContent = was; t.dataset.done = ''; }, 1600); return; }
    if (t.dataset.id) { this.edit = null; this.open(t.dataset.id); return; }
    const a = t.dataset.a;
    // a view-only role: the view's own controls and nothing else, whatever the page happens to hold
    if (viewOnly() && !window.providentAccess.viewOk(a)) return;
    if (a === 'back') { this.sel = null; this.det = null; this.addOpen = false; this.sentNote = null; this.load(); }
    if (a === 'newt') { const h = this.eng.host; if (h) h.setState({ splashView: 'all' }, () => setTimeout(() => { const i = document.querySelector('.rsp [data-f="name"]'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 60)); return; }
    if (a === 'pick') { const dd = (this.det && this.det.dd) || this.sel; t.disabled = true; t.lastChild.textContent = 'Opening…'; if (!pickUp(this.eng, dd)) { t.disabled = false; t.lastChild.textContent = 'Pick up'; } return; }
    if (a === 'open') window.open(rsLink(this.sel), '_blank', 'noopener');
    if (a === 'proj') window.open(rsLink(t.dataset.sid), '_blank', 'noopener');
    if (a === 'refresh') { if (dsOn()) { dsFlush(); dsFindAt = 0; } this.at = 0; this.refresh(); }
    if (a === 'gdref' || a === 'gdre' || a === 'gdsw') {
      const D = window.providentDrive;
      this.gdBusy = a === 'gdref' ? 'ref' : 're'; this.drawGd();
      try {
        if (a === 'gdsw') D.signOut();
        else if (a === 'gdre') D.drop();   // a fresh session; the remembered account comes back with no chooser
        if (a !== 'gdref') await D.signIn();
        this.gdBusy = 'ref'; this.drawGd();
        await this.gdRefresh();
      } catch (er) { window.alert(er.message || String(er)); }
      this.gdBusy = null; this.draw();
      return;
    }
    if (a === 'gsign') {
      t.disabled = true;
      try { await window.providentDrive.signIn(); window.dispatchEvent(new Event('provident-drive-signed')); }
      catch (er) { t.disabled = false; window.alert(er.message || String(er)); }
      return;
    }
    const by = StudioBase.shareName() || 'Designer', again = () => this.open(this.sel);
    if (a === 'startub') { const [market, aud, lang, phase] = (t.dataset.cell || '').split('|'); ubStart(t.dataset.sid, [market, aud, lang, phase].join('|')); return; }
    if (a === 'startcell') { const [market, aud, lang, phase] = (t.dataset.cell || '').split('|'), dd = (this.det && this.det.dd) || this.sel; startCell(dd, { market, aud, lang, phase: phase || undefined }); return; }
    if (a === 'phtab') { (this.phTabs || (this.phTabs = {}))[this.sel] = t.dataset.ph; this.phMenu = false; this.draw(); const b = this.el.querySelector('.rvd-pt[aria-selected="true"]'); if (b) b.focus(); return; }
    if (a === 'phadd') { this.phMenu = !this.phMenu; this.draw(); const f = this.el.querySelector('[data-phx-st]'); if (f) f.focus(); return; }
    if (a === 'phtype') {
      const rs = this.det && this.det.rs, i = this.el.querySelector('[data-phx-st]'), k = phKey(i ? i.value : '');
      if (!rs) return;
      if (!k) { if (i) i.focus(); return; }
      const was = phFind(phList(rs), i ? i.value : '');
      if (was) { (this.phTabs || (this.phTabs = {}))[this.sel] = was; this.phMenu = false; this.phTyped = ''; this.draw(); return; }
      t.dataset.ph = k;
    }
    if (a === 'phtype') {
      const rs = this.det && this.det.rs, k = t.dataset.ph; if (!rs || !phN(k)) return;
      t.disabled = true; t.textContent = 'Adding…';
      try { await api('rsset', { id: this.sel }, { by, phases: phList(rs).concat(k) }); this.phMenu = false; this.phTyped = ''; (this.phTabs || (this.phTabs = {}))[this.sel] = k; again(); }
      catch (er) { t.disabled = false; t.textContent = 'Add'; window.alert(er.message || String(er)); }
      return;
    }
    if (a === 'addopen') { this.addOpen = true; this.draw(); const f = this.el.querySelector('.rva-mod button[data-a="addproj"],.rva-mod-x'); if (f) f.focus(); return; }
    if (a === 'addx') { if (t.classList.contains('rva-mod') && e.target !== t) return; this.addOpen = false; this.draw(); const o = this.el.querySelector('[data-a="addopen"]'); if (o) o.focus(); return; }
    if (a === 'vid' || a === 'vidadd' || a === 'vidrep' || a === 'vidrm') {
      const rs = this.det && this.det.rs; if (!rs) return;
      const m = t.closest('details'); if (m) m.open = false;
      if (a === 'vid') vidOpen(this.sel, rs, t.dataset.vid, by, again, viewOnly() ? 'ro' : undefined);
      else if (viewOnly()) return;
      else if (a === 'vidadd') vidAdd(this.sel, rs, by, again);
      else { const v = vidList(rs).find(x => x.id === t.dataset.vid); if (!v) return;
        if (a === 'vidrep') vidAdd(this.sel, rs, by, again, v);
        else if (window.confirm(VID_RM_Q(v))) { try { await api('rsvideo', { id: this.sel }, { by, vid: v.id, act: 'rm' }); again(); } catch (er) { window.alert(er.message || String(er)); } } }
      return;
    }
    if (a === 'extadd' || a === 'extopen') {
      const rs = this.det && this.det.rs; if (!rs || viewOnly()) return;
      const dd = (this.det && this.det.dd) || this.sel;
      if (a === 'extadd') { const [market, aud, lang, phase] = (t.dataset.cell || '').split('|'); extAdd(dd, rs, by, () => { this.at = 0; again(); }, { market, aud, lang, phase: phase || undefined }); }
      else { const it = (rs.items || []).find(x => x.sid === t.dataset.sid); if (it) extAdd(dd, rs, by, () => { this.at = 0; again(); }, null, it); }
      return;
    }
    if (a === 'dupmkt') {
      const rs = this.det && this.det.rs; if (!rs || viewOnly()) return;
      t.disabled = true;
      const r = await dupMarket(this.sel, rs, t.dataset.ph, t.dataset.from, [t.dataset.to], by, t.dataset.root);
      if (r) { this.at = 0; again(); } else t.disabled = false;
      return;
    }
    if (a === 'settings') {
      const rs = this.det && this.det.rs; if (!rs) return;
      const id = this.sel, phWas = phList(rs), r = await rsSettings(rs, p => rsSettingsSave(id, rs, p, by), { ticket: isDs(id) || !!rs.ticket });
      if (r) {
        if (r.name && r.name !== rs.name) Arch.add(id, r.name, r.product);
        // a phase just added opens, its audiences waiting as Start placeholders
        const nph = phList(r).filter(k => phWas.indexOf(k) < 0).pop();
        if (nph) (this.phTabs || (this.phTabs = {}))[id] = nph;
        this.at = 0; again();
      }
      const o = this.el.querySelector('[data-a="settings"]'); if (o) o.focus();
      return;
    }
    // SEND TO… ON THE AD SET PAGE (2026-11-21, /impeccable critique): the same dialog and picker as
    // the editor's Ad set tab, so a project is handed on from here without opening the studio. No
    // pre-check here: what a design lacks is only known inside its editor.
    if (a === 'sendto') {
      const rs = this.det && this.det.rs, it = rs && (rs.items || []).find(x => x.sid === t.dataset.sid); if (!it) return;
      const m = t.closest('details'); if (m) m.open = false;
      const r = await sendToDlg(rs, it, [], { pre: usualTask(it) }); if (!r) return;
      const tkk = /^task-/.test(r.act) ? r.act.slice(5) : '';
      askNotify();
      // WHILE IT SAVES, AND AFTER (2026-11-21, second critique): the tile's button says Sending…; the
      // receipt stays until the page is left or the next send (no timer), a failure shows there in
      // place of a browser alert, and focus lands back on the tile the work left from
      const sb = this.el.querySelector('.rvd-snd[data-sid="' + CSS.escape(it.sid) + '"]'); if (sb) { sb.disabled = true; sb.lastChild.textContent = 'Sending…'; }
      try {
        const out = await api('rsstep', { id: this.sel }, Object.assign({ act: tkk ? 'task' : r.act, p: it.sid, by }, tkk ? { k: tkk } : {}, r.ho));
        const ni = ((out.rs || {}).items || []).find(x => x.sid === it.sid);
        this.sentNote = { sid: it.sid, t: stepFlash(r.act, tkk, r.ho, false) + ' · ' + itemLabel(it), at: ni && canUndo(ni) ? ni.undo.at : 0 };
        // the home cannot draw a design, so the note carries the tile's own picture (2026-11-23,
        // by request): the design's thumbnail saved at its last send
        const th = ((this.det.proj || {})[it.sid] || {}).thumb || '';
        if (roamWorthy(r.act, r.ho)) roamNote(out.rs || rs, it.sid, r.ho, msg => { this.sentNote = { sid: it.sid, t: msg, bad: true }; this.draw(); }, /^data:image\/(png|jpeg|webp);base64,/.test(th) ? th : undefined, r.act, out.links);
      } catch (er) { this.sentNote = { sid: it.sid, t: 'Not sent: ' + (er.message || String(er)), bad: true }; }
      await again();
      const f = this.el.querySelector('.rvd-snd[data-sid="' + CSS.escape(it.sid) + '"]') || this.el.querySelector('.rvd-sent'); if (f) f.focus();
      return;
    }
    // on a phone the receipt is a bar at the foot of the screen: its × puts it away
    if (a === 'sentx') { this.sentNote = null; this.draw(); return; }
    // UNDO (2026-11-21, by request): the receipt's own button puts the project back where it was
    if (a === 'undo') {
      const sid = t.dataset.sid, rs = this.det && this.det.rs, it = rs && (rs.items || []).find(x => x.sid === sid), roam = it && it.undo && it.undo.act === 'design-done';
      t.disabled = true; t.textContent = 'Undoing…';
      try {
        await api('rsstep', { id: this.sel }, { act: 'undo', p: sid, at: Number(t.dataset.at) || undefined, by, em: myEmail() || undefined });
        this.sentNote = { sid, t: 'Undone · ' + (it ? itemLabel(it) : 'the project') + ' is back where it was' + (roam ? '. The Paid Ads Hub message stays' : '') };
      } catch (er) { this.sentNote = { sid, t: 'Not undone: ' + (er.message || String(er)), bad: true }; }
      await again();
      const f = this.el.querySelector('.rvd-snd[data-sid="' + CSS.escape(sid) + '"]') || this.el.querySelector('.rvd-sent'); if (f) f.focus();
      return;
    }
    if (a === 'approve' && window.confirm(APPROVE_Q(t.dataset.lab))) {
      t.disabled = true; t.textContent = 'Saving…';
      try {
        const out = await api('rsstep', { id: this.sel }, { act: 'approved', p: t.dataset.sid, by, em: myEmail() || undefined });
        roamNote(out.rs || (this.det && this.det.rs), t.dataset.sid, null, null, undefined, 'approved', out.links);
        again();
      }
      catch (er) { t.disabled = false; t.textContent = 'Already approved'; window.alert(er.message || String(er)); }
      return;
    }
    if (a === 'relab') { this.edit = t.dataset.sid; this.draw(); }
    if (a === 'relabx') { this.edit = null; this.draw(); }
    if (a === 'relabsave') {
      const f = t.closest('.rva-rl'), v = k => f.querySelector('[data-f="' + k + '"]').value;
      t.disabled = true; t.textContent = 'Saving…';
      const to = f.querySelector('[data-f="dd"]') ? v('dd') : '';
      const body = to ? { by, move: { sid: t.dataset.sid, dd: to, market: v('market'), aud: v('aud'), lang: v('lang'), phase: v('ph') } }
        : { by, relabel: { sid: t.dataset.sid, market: v('market'), aud: v('aud'), lang: v('lang'), phase: v('ph') } };
      try { await api('rsset', { id: this.sel }, body); this.edit = null; if (to) this.load(true); again(); }
      catch (er) { t.disabled = false; t.textContent = 'Save'; window.alert(er.message || String(er)); }
    }
    if (a === 'rmproj' && window.confirm('Remove ' + (t.dataset.lab || 'this project') + ' from the ad set?\n\nIts folder in the ad set’s Google Drive folder (the project, its pictures and exports) goes to Drive’s trash, where it can be restored for 30 days.')) {
      try { await api('rsset', { id: this.sel }, { by, remove: t.dataset.sid }); again(); } catch (er) { window.alert(er.message || String(er)); }
    }
    if (a === 'grant') {
      t.disabled = true;
      try { await api('rsgrant', { id: this.sel }, { by, em: t.dataset.em, role: t.dataset.r, act: t.dataset.g }); again(); }
      catch (er) { t.disabled = false; window.alert(er.message || String(er)); }
      return;
    }
    if (a === 'delset' && window.confirm('Delete this whole ad set for everyone?\n\nIts three links stop working and its review history goes. On Google Drive every project folder, the videos and the ad set’s record go to the trash (restorable for 30 days), then the campaign folder if nothing else is in it.')) {
      try { await api('rsdel', { id: this.sel }, {}); Arch.drop(this.sel); this.sel = null; this.det = null; this.load(); }
      catch (er) { window.alert(er.message || String(er)); }
    }
    if (a === 'addfile') { joinFile((this.det && this.det.dd) || this.sel, this.curTab); this.addOpen = false; this.draw(); return; }
    if (a === 'addproj') {
      lsSet(JOIN_KEY, JSON.stringify({ dd: this.sel, pid: t.dataset.pid, ph: this.curTab || '', at: Date.now() }));
      window.open(encodeURIComponent(StudioBase.SESSIONS['provident-ad-studio'].file), '_blank', 'noopener');
      t.textContent = 'Opened in a new tab';
    }
    if (a === 'rm' && window.confirm('Remove this ad set from the list on this computer? The links keep working, and the record stays on the share store — paste the designer’s link to add it back.')) { Arch.drop(this.sel); this.sel = null; this.det = null; this.load(); }
    // A DELIVERABLE TICKED ON THE AD SET PAGE: the same write as the editor's Ad set tab (rsset dl)
    if (a === 'dltick') {
      const on = t.getAttribute('aria-pressed') !== 'true', key = t.dataset.dlk, id = t.dataset.dl;
      t.disabled = true;
      try {
        const r = await api('rsset', { id: this.sel }, { by: StudioBase.shareName() || 'Designer', dl: { key, id, on } });
        if (this.det && r && r.rs) this.det.rs.dl = r.rs.dl;
        this.draw();
        const f = [...this.el.querySelectorAll('.rvd-dlc[data-dl="' + id + '"]')].find(b => b.dataset.dlk === key); if (f) f.focus();
      } catch (er) { t.disabled = false; this.sentNote = { sid: '', t: 'Not saved: ' + (er.message || String(er)), bad: true }; window.alert(er.message || String(er)); }
      return;
    }
    if (a === 'drive') {
      const v = this.el.querySelector('.rva-drv input').value.trim();
      t.disabled = true;
      try {
        const r = await api('rsset', { id: this.sel }, { drive: v }); if (this.det && this.det.rs) this.det.rs.drive = r.rs.drive;
        this.draw(); t = this.el.querySelector('[data-a="drive"]') || t; t.disabled = true; t.textContent = 'Saved';
      } catch (er) { t.textContent = 'Not saved'; window.alert(er.message || String(er)); }
      setTimeout(() => { t.disabled = false; t.textContent = 'Save'; }, 1600);
    }
  };
  // GOOGLE DRIVE, AS A CONTROL: who this computer is signed in as, and two buttons. Refresh
  // forgets every cached Drive read and reads the ad sets again; Reconnect gets a new Google
  // session (the remembered account, so the popup closes by itself) and then refreshes —
  // the fix for a page that stopped picking up changes because its session lapsed.
  AV.drawGd = function () {
    const box = this.el.querySelector('.rva-gd'); if (!box) return;
    const D = window.providentDrive;
    if (!dsOn() || !D) { box.hidden = true; return; }
    const w = D.who && D.who(), ok = D.valid && D.valid(), busy = this.gdBusy;
    const st = busy ? 'busy' : ok ? 'ok' : w ? 'exp' : 'out';
    const line = busy === 'ref' ? 'Reading every campaign again…' : busy === 're' ? 'Reconnecting…'
      : ok ? 'Connected' + (w ? ' as <b title="' + esc(w.email) + '">' + esc(w.name || w.email) + '</b>' : '')
        : w ? 'Session ended — reconnect to see the latest' : 'Not signed in — campaigns on Drive aren’t listed';
    box.hidden = false; box.dataset.s = st;
    box.innerHTML = '<span class="rva-gd-t"><i></i><span><b class="rva-gd-k">Google Drive</b><s>' + line + '</s></span></span>' +
      '<span class="rva-gd-a">' +
      '<button type="button" class="rva-gd-b' + (ok ? '' : ' rva-gd-go') + '" data-a="gdre"' + (busy ? ' disabled' : '') + '>' + (ok ? 'Reconnect' : w ? 'Reconnect' : 'Sign in with Google') + '</button>' +
      (w ? '<button type="button" class="rva-gd-sw" data-a="gdsw"' + (busy ? ' disabled' : '') + '>Use another account</button>' : '') +
      '</span>';
  };
  AV.gdRefresh = async function () {
    dsFlush(); dsFindAt = 0;
    this.at = 0;
    if (this.sel) await this.open(this.sel, true); else await this.load(true);
  };
  AV.draw = function () {
    this.drawGd();
    const body = this.el.querySelector('.rva-body'), errHtml = this.err ? '<p class="rva-err" role="alert">' + esc(this.err) + '</p>' : '';
    this.el.querySelector('.rva-bar').hidden = !!this.sel;
    this.drawHealth();
    if (this.sel) {
      // a redraw (a refresh, the clock) keeps the caret in the Add phase field
      const f = document.activeElement, keep = f && f.matches && f.matches('[data-phx-st]') ? [f.selectionStart, f.selectionEnd] : null;
      const mo = body.querySelector('details.rvd-mn[open] [data-sid]'), moSid = mo && mo.dataset.sid;
      body.innerHTML = this.detHtml();
      if (moSid) { const b = [...body.querySelectorAll('details.rvd-mn [data-a="relab"]')].find(x => x.dataset.sid === moSid); if (b) b.closest('details').open = true; }
      if (keep) { const i = body.querySelector('[data-phx-st]'); if (i) { i.focus(); try { i.setSelectionRange(keep[0], keep[1]); } catch (e) {} } }
      return;
    }
    if (this.items === null) { body.innerHTML = errHtml + '<p class="rva-wait">Reading the ad sets…</p>'; return; }
    const signHtml = this.sign ? '<div class="rva-sign"><span><b>' + (this.sign === 1 ? 'One ad set is' : this.sign + ' ad sets are') + ' stored on Google Drive.</b><s>Sign in with your Provident Google account to list ' + (this.sign === 1 ? 'it' : 'them') + ' here. Your account needs access to the ad set’s folder.</s></span><button type="button" class="p-btn" data-a="gsign">Sign in with Google</button></div>' : '';
    if (!this.items.length && this.sign) { body.innerHTML = errHtml + signHtml; return; }
    if (!this.items.length) { body.innerHTML = errHtml + '<div class="p-empty2">' + (accRole() === 'ct' ? 'No copy requests yet.' : viewOnly() ? 'No campaigns yet.' : 'No campaigns yet. File one with New ticket.') + '</div>'; return; }
    const names = {}; Arch.list().forEach(x => { names[x.id] = x.name; });
    // THE BOARD (2026-10-29). Status is read as "where is everything", so every campaign sits in
    // the column of the step it is waiting on — its least advanced audience — and the card lists
    // each audience with the step it is at. Newest change first inside a column.
    const ago = ms => { if (!ms) return ''; const m = Math.round((Date.now() - ms) / 6e4); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
      const h = Math.round(m / 60); if (h < 24) return h + ' h ago'; const d = Math.round(h / 24); return d < 7 ? d + (d === 1 ? ' day ago' : ' days ago') : dayS(ms); };
    const dueOf = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return null; const t = new Date(+m[1], m[2] - 1, +m[3]), n = new Date(); n.setHours(0, 0, 0, 0);
      const days = Math.round((t - n) / 864e5); return { days, label: days < 0 ? 'Overdue · ' + dueLabel(v) : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : 'Due ' + dueLabel(v) }; };
    const stageOf = it => { const rs = it.rs || {}; if (isOpen(rs)) return 'o'; const auds = rsAuds(rs); if (!auds.length) return 0; if (rsOverall(auds).ready) return 3;
      return Math.min(...auds.filter(a => !a.done).map(a => a.steps.findIndex(q => q.s !== 'done'))); };
    const STEP_SHORT = ['Design', 'Copy check', 'Translation', 'Done'];
    const card = it => {
      const rs = it.rs || {}, name = rs.name || names[it.id] || 'Ad set', open = isOpen(rs), stage = stageOf(it);
      const th = it.thumb ? '<span class="rvb-th"><img src="' + esc(it.thumb) + '" alt=""></span>' : '';
      let body = '';
      if (open) {
        const tk = rs.ticket || {}, due = dueOf(tk.deadline), cells = planCells(planOf(rs));
        body = (due ? '<span class="rvb-due"' + (due.days < 0 ? ' data-s="late"' : due.days <= 2 ? ' data-s="soon"' : '') + '>' + ico('event', 'rvb-di') + esc(due.label) + '</span>' : '') +
          '<span class="rvb-aud">' + esc(cells.length + (cells.length === 1 ? ' audience' : ' audiences')) + (cells.some(c => c.arb) ? ' · with Arabic' : '') + '</span>' +
          '<span class="rvb-m">' + (tk.to ? 'For ' + esc(tk.to.email === myEmail() ? 'you' : firstName(tk.to.name, tk.to.email)) + ' · ' : '') + (tk.by ? 'Filed by ' + esc(tk.by) + ' · ' : '') + esc(ago(tk.at || rs.created)) + '</span>';
      } else {
        const auds = rsAuds(rs), show = auds.slice(0, 3);
        body = '<ul class="rvb-auds">' + show.map(a => { const si = a.done ? 3 : a.steps.findIndex(q => q.s !== 'done');
          return '<li title="' + esc(a.label + ' — ' + (a.now ? a.now.label + ' · ' + a.now.sub : 'Ready to run')) + '"><span>' + esc(a.label) + '</span><b data-i="' + si + '"><i></i>' + esc(a.done ? 'Done' : STEP_SHORT[si]) + '</b></li>'; }).join('') +
          (auds.length > show.length ? '<li class="rvb-more">+' + (auds.length - show.length) + ' more</li>' : '') + (auds.length ? '' : '<li class="rvb-more">No projects yet</li>') + '</ul>' +
          '<span class="rvb-m">' + brandHtml(it.brands) + esc([rs.product ? PRODUCT_NAME[rs.product] || '' : '', modOf(it) ? 'changed ' + ago(modOf(it)) : ''].filter(Boolean).join(' · ')) + '</span>';
      }
      const me = rsMine(rs);
      return '<button type="button" class="rvb-c" data-id="' + esc(it.id) + '"' + (open ? ' data-open="1"' : '') + (stage === 3 ? ' data-ready="1"' : '') + (me ? ' data-me="1"' : '') + '>' +
        '<span class="rvb-h">' + th + '<b title="' + esc(name) + '">' + esc(name) + '</b></span>' + body + (me ? '<span class="rvb-you">Your turn</span>' : '') + '</button>';
    };
    const sorted = this.items.slice().sort((a, b) => modOf(b) - modOf(a)), live = sorted.filter(x => !x.gone), gone = sorted.filter(x => x.gone);
    const COLS = [['o', 'Open tickets', 'Waiting for a designer'], [0, 'Design', 'Being laid out'], [1, 'Copy check', 'With the content team'], [2, 'Translation', 'Arabic in progress'], [3, 'Ready to run', 'Performance marketing can download']];
    const col = ([k, t, sub]) => { const l = live.filter(x => stageOf(x) === k);
      return '<section class="rvb-col" data-k="' + k + '" aria-label="' + esc(t) + '"><header><i></i><h3>' + esc(t) + '</h3><s>' + l.length + '</s><p>' + esc(sub) + '</p></header>' +
        '<div class="rvb-list">' + (l.length ? l.map(card).join('') : '<span class="rvb-empty">Nothing here</span>') + '</div></section>'; };
    const missing = gone.length ? '<p class="rvb-miss">' + ico('x', 'rvb-mi') + (gone.length === 1 ? 'One campaign' : gone.length + ' campaigns') + ' could not be found in Google Drive. ' +
      gone.map(it => '<button type="button" data-id="' + esc(it.id) + '" data-gone="1">' + esc(names[it.id] || 'Unknown ad set') + '</button>').join(', ') + '</p>' : '';
    body.innerHTML = errHtml + signHtml + '<div class="rvb">' + COLS.map(col).join('') + '</div>' + missing;
  };
  // Material Rounded, wght 300 — the studio's icon family
  const ICO = {
    ticket: 'M172.31-180q-29.83 0-51.07-21.24Q100-222.48 100-252.31v-109.61q0-9.85 5.66-17.46 5.65-7.62 15.11-10.39 26.31-12.23 42.77-36.32Q180-450.19 180-480.02t-16.46-53.9q-16.46-24.08-42.77-36.31-9.46-2.77-15.11-10.39-5.66-7.61-5.66-17.46v-109.61q0-29.83 21.24-51.07Q142.48-780 172.31-780h615.38q29.83 0 51.07 21.24Q860-737.52 860-707.69v109.61q0 9.85-5.66 17.46-5.65 7.62-15.11 10.39-26.31 12.23-42.77 36.32Q780-509.81 780-479.98t16.46 53.9q16.46 24.08 42.77 36.31 9.46 2.77 15.11 10.39 5.66 7.61 5.66 17.46v109.61q0 29.83-21.24 51.07Q817.52-180 787.69-180H172.31Zm0-60h615.38q5.39 0 8.85-3.46t3.46-8.85V-342q-37-22-58.5-58.5T720-480q0-43 21.5-79.5T800-618v-89.69q0-5.39-3.46-8.85t-8.85-3.46H172.31q-5.39 0-8.85 3.46t-3.46 8.85V-618q37 22 58.5 58.5T240-480q0 43-21.5 79.5T160-342v89.69q0 5.39 3.46 8.85t8.85 3.46Zm307.7-53.85q12.76 0 21.37-8.63 8.62-8.62 8.62-21.38t-8.63-21.37q-8.63-8.62-21.38-8.62-12.76 0-21.37 8.63-8.62 8.63-8.62 21.39 0 12.75 8.63 21.37 8.63 8.61 21.38 8.61Zm0-156.15q12.76 0 21.37-8.63 8.62-8.63 8.62-21.38 0-12.76-8.63-21.37-8.63-8.62-21.38-8.62-12.76 0-21.37 8.63-8.62 8.63-8.62 21.38 0 12.76 8.63 21.37 8.63 8.62 21.38 8.62Zm0-156.15q12.76 0 21.37-8.63 8.62-8.63 8.62-21.39 0-12.75-8.63-21.37-8.63-8.61-21.38-8.61-12.76 0-21.37 8.63-8.62 8.62-8.62 21.38t8.63 21.37q8.63 8.62 21.38 8.62ZM480-480Z',
    attach: 'M706.92-334.23q0 97.44-67.81 165.83-67.8 68.4-165.07 68.4t-165.27-68.4q-68-68.39-68-165.83v-359.62q0-69.23 48.08-117.69Q336.92-860 406.15-860q69.23 0 117.31 48.46t48.08 117.69v340.39q0 40.61-28.29 69.34-28.3 28.73-68.96 28.73-40.67 0-69.4-28.53-28.73-28.53-28.73-69.54v-321.15q0-12.75 8.62-21.38 8.63-8.62 21.39-8.62 12.75 0 21.37 8.62 8.61 8.63 8.61 21.38v321.15q0 16.08 10.81 27.08t26.89 11q16.07 0 26.88-11 10.81-11 10.81-27.08v-340.77q-.62-44.31-30.85-75.04Q450.46-800 406.19-800q-44.28 0-74.85 30.92-30.57 30.93-30.57 75.23v359.62q-.62 72.54 50.15 123.38Q401.69-160 474.18-160q71.46 0 121.49-50.85 50.02-50.84 51.25-123.38v-340.38q0-12.75 8.63-21.38 8.63-8.62 21.39-8.62 12.75 0 21.37 8.62 8.61 8.63 8.61 21.38v340.38Z',
    img: 'M212.31-140Q182-140 161-161q-21-21-21-51.31v-535.38Q140-778 161-799q21-21 51.31-21h535.38Q778-820 799-799q21 21 21 51.31v535.38Q820-182 799-161q-21 21-51.31 21H212.31Zm0-60h535.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46v-535.38q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H212.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v535.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85ZM200-200v-560 560Zm106.16-90h350.76q10.85 0 16.08-9.85 5.23-9.84-1.62-19.07L576-446.69q-5.62-7.23-14.46-7.23-8.85 0-14.46 7.23l-97.85 127.46-65.54-84q-5.61-6.85-14.27-6.85-8.65 0-14.27 7.24l-63.07 83.92q-7.23 9.23-2 19.07 5.23 9.85 16.08 9.85Z',
    doc: 'M360-250h240q12.77 0 21.38-8.62Q630-267.23 630-280t-8.62-21.38Q612.77-310 600-310H360q-12.77 0-21.38 8.62Q330-292.77 330-280t8.62 21.38Q347.23-250 360-250Zm0-160h240q12.77 0 21.38-8.62Q630-427.23 630-440t-8.62-21.38Q612.77-470 600-470H360q-12.77 0-21.38 8.62Q330-452.77 330-440t8.62 21.38Q347.23-410 360-410ZM252.31-100Q222-100 201-121q-21-21-21-51.31v-615.38Q180-818 201-839q21-21 51.31-21h287.77q14.46 0 27.81 5.62 13.34 5.61 23.19 15.46l167.84 167.84q9.85 9.85 15.46 23.19 5.62 13.35 5.62 27.81v447.77Q780-142 759-121q-21 21-51.31 21H252.31ZM540-656.16V-800H252.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v615.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85h455.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46V-620H576.16q-15.47 0-25.81-10.35Q540-640.69 540-656.16ZM240-800v180-180V-160v-640Z',
    event: 'M522.27-266.88q-26.88-26.89-26.88-65.43 0-38.54 26.88-65.42 26.88-26.88 65.42-26.88 38.54 0 65.43 26.88Q680-370.85 680-332.31q0 38.54-26.88 65.43Q626.23-240 587.69-240q-38.54 0-65.42-26.88ZM212.31-100Q182-100 161-121q-21-21-21-51.31v-535.38Q140-738 161-759q21-21 51.31-21h55.38v-53.85q0-13.15 8.81-21.96 8.81-8.8 21.96-8.8 13.16 0 21.96 8.8 8.81 8.81 8.81 21.96V-780h303.08v-54.61q0-12.77 8.61-21.39 8.62-8.61 21.39-8.61 12.77 0 21.38 8.61 8.62 8.62 8.62 21.39V-780h55.38Q778-780 799-759q21 21 21 51.31v535.38Q820-142 799-121q-21 21-51.31 21H212.31Zm0-60h535.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46v-375.38H200v375.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85ZM200-607.69h560v-100q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H212.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v100Zm0 0V-720v112.31Z',
    go: 'M665.08-450H210q-12.77 0-21.38-8.62Q180-467.23 180-480t8.62-21.38Q197.23-510 210-510h455.08L458.31-716.77q-8.92-8.92-8.81-20.88.12-11.96 9.42-21.27 9.31-8.69 21.08-9 11.77-.31 21.08 9l253.61 253.61q5.62 5.62 7.92 11.85 2.31 6.23 2.31 13.46t-2.31 13.46q-2.3 6.23-7.92 11.85L501.08-201.08q-8.31 8.31-20.58 8.5-12.27.19-21.58-8.5-9.3-9.31-9.3-21.38 0-12.08 9.3-21.39L665.08-450Z',
    add: 'M450-450H230q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q217.25-510 230-510h220v-220q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63Q510-742.75 510-730v220h220q12.75 0 21.37 8.63 8.63 8.63 8.63 21.38 0 12.76-8.63 21.37Q742.75-450 730-450H510v220q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63Q450-217.25 450-230v-220Z',
    x: 'M480-437.85 277.08-234.92q-8.31 8.3-20.89 8.5-12.57.19-21.27-8.5-8.69-8.7-8.69-21.08 0-12.38 8.69-21.08L437.85-480 234.92-682.92q-8.3-8.31-8.5-20.89-.19-12.57 8.5-21.27 8.7-8.69 21.08-8.69 12.38 0 21.08 8.69L480-522.15l202.92-202.93q8.31-8.3 20.89-8.5 12.57-.19 21.27 8.5 8.69 8.7 8.69 21.08 0 12.38-8.69 21.08L522.15-480l202.93 202.92q8.3 8.31 8.5 20.89.19 12.57-8.5 21.27-8.7 8.69-21.08 8.69-12.38 0-21.08-8.69L480-437.85Z',
    link: 'M432.31-298.46H281.54q-75.34 0-128.44-53.1Q100-404.65 100-479.98q0-75.33 53.1-128.44 53.1-53.12 128.44-53.12h150.77v60H281.54q-50.39 0-85.96 35.58Q160-530.38 160-480q0 50.38 35.58 85.96 35.57 35.58 85.96 35.58h150.77v60ZM330-450v-60h300v60H330Zm197.69 151.54v-60h150.77q50.39 0 85.96-35.58Q800-429.62 800-480q0-50.38-35.58-85.96-35.57-35.58-85.96-35.58H527.69v-60h150.77q75.34 0 128.44 53.1Q860-555.35 860-480.02q0 75.33-53.1 128.44-53.1 53.12-128.44 53.12H527.69Z',
    ref: 'M481.54-180q-125.63 0-212.81-87.17-87.19-87.17-87.19-212.77 0-125.6 87.19-212.83Q355.91-780 481.54-780q70.15 0 132.77 31.19 62.61 31.2 104.15 88.04V-750q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63 8.62 8.62 8.62 21.37v178.46q0 15.37-10.39 25.76-10.4 10.39-25.76 10.39H563.85q-12.75 0-21.38-8.62-8.62-8.63-8.62-21.39 0-12.75 8.62-21.37 8.63-8.61 21.38-8.61h128q-31.62-57.93-87.7-91.27Q548.08-720 481.54-720q-100 0-170 70t-70 170q0 100 70 170t170 70q69.73 0 127.67-36.62 57.94-36.61 87.79-97.69 5.69-10.92 16.73-15.27 11.04-4.34 22.5-.5 12.23 3.85 17.12 16 4.88 12.16-.81 23.08-37.16 77.69-109.7 124.34Q570.3-180 481.54-180Z',
    chev: 'M517.85-480 354.92-642.92q-8.3-8.31-8.5-20.89-.19-12.57 8.5-21.27 8.7-8.69 21.08-8.69 12.38 0 21.08 8.69l179.77 179.77q5.61 5.62 7.92 11.85 2.31 6.23 2.31 13.46t-2.31 13.46q-2.31 6.23-7.92 11.85L397.08-274.92q-8.31 8.3-20.89 8.5-12.57.19-21.27-8.5-8.69-8.7-8.69-21.08 0-12.38 8.69-21.08L517.85-480Z',
    back: 'm294.92-450 206.77 206.77q8.92 8.92 8.81 20.88-.12 11.96-9.42 21.27-9.31 8.69-21.08 9-11.77.31-21.08-9L205.31-454.69q-5.62-5.62-7.92-11.85-2.31-6.23-2.31-13.46t2.31-13.46q2.3-6.23 7.92-11.85l253.61-253.61q8.31-8.31 20.58-8.5 12.27-.19 21.58 8.5 9.3 9.31 9.3 21.38 0 12.08-9.3 21.39L294.92-510H750q12.77 0 21.38 8.62Q780-492.77 780-480t-8.62 21.38Q762.77-450 750-450H294.92Z',
    dd: 'M247.69-147.69q-34.33 0-67.89-15.08-33.57-15.08-55.95-40.31 22.92-6.54 43.38-27.81 20.46-21.26 20.46-56.8 0-41.93 29.04-70.96 29.04-29.04 70.96-29.04 41.93 0 70.96 29.04 29.04 29.03 29.04 70.96 0 57.75-41.12 98.87-41.13 41.13-98.88 41.13Zm0-60q33 0 56.5-23.5t23.5-56.5q0-17-11.5-28.5t-28.5-11.5q-17 0-28.5 11.5t-11.5 28.5q0 23-5.5 42t-14.5 36q5 2 10 2h10ZM460-370l-89.23-89.23 342.61-342.61q11-11 27.5-11.5t28.5 11.5l33.23 33.23q12 12 12 28t-12 28L460-370Zm-172.31 82.31Z',
    ct: 'M210-400q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q197.25-460 210-460h220q12.75 0 21.38 8.63 8.62 8.63 8.62 21.38 0 12.76-8.62 21.37Q442.75-400 430-400H210Zm0-160q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q197.25-620 210-620h380q12.75 0 21.38 8.63 8.62 8.63 8.62 21.38 0 12.76-8.62 21.37Q602.75-560 590-560H210Zm0-160q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q197.25-780 210-780h380q12.75 0 21.38 8.63 8.62 8.63 8.62 21.38 0 12.76-8.62 21.37Q602.75-720 590-720H210Zm314.62 503.84v-54.46q0-7.06 2.61-13.68 2.62-6.62 8.23-12.24l206.31-205.31q7.46-7.46 16.11-10.5 8.65-3.03 17.3-3.03 9.43 0 18.25 3.53 8.82 3.54 16.03 10.62l37 37.38q6.46 7.47 10 16.16Q860-439 860-430.31t-3.23 17.69q-3.23 9-10.31 16.46L641.15-190.85q-5.61 5.62-12.23 8.23-6.63 2.62-13.69 2.62h-54.46q-15.37 0-25.76-10.4-10.39-10.39-10.39-25.76Zm287.69-214.15-37-37.38 37 37.38Zm-240 202.62h38l129.84-130.47-18.38-19-18.62-18.76-130.84 130.23v38Zm149.46-149.47-18.62-18.76 37 37.76-18.38-19Z',
    pm: 'M138.62-138.63Q130-147.25 130-160v-35.77q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63 8.62 8.62 8.62 21.37V-160q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63Zm160 0Q290-147.25 290-160v-215.77q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63 8.62 8.62 8.62 21.37V-160q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63Zm160 0Q450-147.25 450-160v-135.77q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63 8.62 8.62 8.62 21.37V-160q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63Zm160 0Q610-147.25 610-160v-195.77q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63 8.62 8.62 8.62 21.37V-160q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63Zm160 0Q770-147.25 770-160v-355.77q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63 8.62 8.62 8.62 21.37V-160q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63ZM560-491.77q-14.08 0-27.22-5.4-13.14-5.4-24.01-15.29l-99.92-99.93q-3.46-3.46-8.85-3.46t-8.85 3.46L181.08-402.31q-8.93 8.92-21.39 8.81-12.46-.12-21.38-9.42-8.31-8.93-7.94-21.24.37-12.32 8.55-20.53l209.85-209.85q10.87-10.79 24.01-15.74 13.14-4.95 27.22-4.95 14.08 0 27.67 4.95 13.59 4.95 23.56 15.74l99.92 99.93q3.46 3.46 8.85 3.46t8.85-3.46l210.07-210.08q8.93-8.92 21.39-8.81 12.46.12 21.38 9.42 8.31 8.93 7.94 21.24-.37 12.32-8.55 20.53L611.23-512.46q-9.97 9.89-23.56 15.29-13.59 5.4-27.67 5.4Z',
    copy: 'M362.31-260Q332-260 311-281q-21-21-21-51.31v-455.38Q290-818 311-839q21-21 51.31-21h335.38Q728-860 749-839q21 21 21 51.31v455.38Q770-302 749-281q-21 21-51.31 21H362.31Zm0-60h335.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46v-455.38q0-4.62-3.85-8.46-3.84-3.85-8.46-3.85H362.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v455.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85Zm-140 200Q192-120 171-141q-21-21-21-51.31v-485.38q0-12.77 8.62-21.39 8.61-8.61 21.38-8.61t21.39 8.61q8.61 8.62 8.61 21.39v485.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85h365.38q12.77 0 21.39 8.61 8.61 8.62 8.61 21.39 0 12.77-8.61 21.38-8.62 8.62-21.39 8.62H222.31ZM350-320v-480 480Z',
    ext: 'M212.31-140Q182-140 161-161q-21-21-21-51.31v-535.38Q140-778 161-799q21-21 51.31-21h222.3q12.77 0 21.39 8.62 8.61 8.61 8.61 21.38T456-768.62q-8.62 8.62-21.39 8.62h-222.3q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v535.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85h535.38q4.62 0 8.46-3.85 3.85-3.84 3.85-8.46v-222.3q0-12.77 8.62-21.39 8.61-8.61 21.38-8.61t21.38 8.61q8.62 8.62 8.62 21.39v222.3Q820-182 799-161q-21 21-51.31 21H212.31ZM760-717.85 409.85-367.69q-8.31 8.3-20.89 8.5-12.57.19-21.27-8.5-8.69-8.7-8.69-21.08 0-12.38 8.69-21.08L717.85-760H590q-12.77 0-21.38-8.62Q560-777.23 560-790t8.62-21.38Q577.23-820 590-820h193.84q15.47 0 25.81 10.35Q820-799.31 820-783.84V-590q0 12.77-8.62 21.38Q802.77-560 790-560t-21.38-8.62Q760-577.23 760-590v-127.85Z',
    del: 'M292.31-140q-29.83 0-51.07-21.24Q220-182.48 220-212.31V-720h-10q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q197.25-780 210-780h150q0-14.69 10.35-25.04 10.34-10.34 25.03-10.34h169.24q14.69 0 25.03 10.34Q600-794.69 600-780h150q12.75 0 21.37 8.63 8.63 8.63 8.63 21.38 0 12.76-8.63 21.37Q762.75-720 750-720h-10v507.69q0 29.83-21.24 51.07Q697.52-140 667.69-140H292.31ZM680-720H280v507.69q0 5.39 3.46 8.85t8.85 3.46h375.38q5.39 0 8.85-3.46t3.46-8.85V-720ZM427.54-288.62q8.61-8.63 8.61-21.38v-300q0-12.75-8.63-21.38-8.62-8.62-21.38-8.62-12.75 0-21.37 8.62-8.61 8.63-8.61 21.38v300q0 12.75 8.62 21.38 8.63 8.62 21.39 8.62 12.75 0 21.37-8.62Zm147.69 0q8.61-8.63 8.61-21.38v-300q0-12.75-8.62-21.38-8.63-8.62-21.39-8.62-12.75 0-21.37 8.62-8.61 8.63-8.61 21.38v300q0 12.75 8.63 21.38 8.62 8.62 21.38 8.62 12.75 0 21.37-8.62ZM280-720v520-520Z'
  };
  // Material Rounded play_circle, for a design with a video background
  const PLAY_I = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="m426-330 195-125q14-9 14-25t-14-25L426-630q-15-10-30.5-1.5T380-605v250q0 18 15.5 26.5T426-330Zm54 250q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"/></svg>';
  // Material Rounded visibility, for the View only mark
  const EYE = '<svg class="rva-i" viewBox="0 -960 960 960" aria-hidden="true"><path d="M480.09-336.92q62.76 0 106.79-43.93 44.04-43.92 44.04-106.68 0-62.76-43.93-106.8-43.92-44.03-106.68-44.03-62.77 0-106.8 43.92-44.03 43.93-44.03 106.69 0 62.76 43.92 106.79 43.93 44.04 106.69 44.04ZM480-392q-38 0-64.5-26.5T389-483q0-38 26.5-64.5T480-574q38 0 64.5 26.5T571-483q0 38-26.5 64.5T480-392Zm.11 172q-129.96 0-237.38-71.08-107.42-71.07-164.27-189.38-3-5.39-4.5-11.06-1.5-5.67-1.5-11.99 0-6.33 1.5-12 1.5-5.67 4.5-11.06 56.85-118.31 164.16-189.38 107.3-71.07 237.27-71.07 129.96 0 237.38 71.07 107.42 71.07 164.27 189.38 3 5.39 4.5 11.06 1.5 5.67 1.5 12 0 6.32-1.5 11.99t-4.5 11.06q-56.85 118.31-164.16 189.38Q610.08-220 480.11-220Z"/></svg>';
  const MORE = '<svg class="rva-i" viewBox="0 -960 960 960" aria-hidden="true"><path d="M240-420q-25 0-42.500-17.500T180-480q0-25 17.500-42.500T240-540q25 0 42.500 17.500T300-480q0 25-17.500 42.500T240-420Zm240 0q-25 0-42.500-17.500T420-480q0-25 17.500-42.500T480-540q25 0 42.500 17.500T540-480q0 25-17.500 42.500T480-420Zm240 0q-25 0-42.500-17.500T660-480q0-25 17.500-42.500T720-540q25 0 42.500 17.500T780-480q0 25-17.500 42.500T720-420Z"/></svg>';
  const ico = (k, c) => '<svg class="' + (c || 'rva-i') + '" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + ICO[k] + '"/></svg>';
  // The phase tabs on an ad set's page: one per package, its done/planned count, and (for the
  // designer, on a Drive ad set) "Add phase", a menu of the phases not added yet.
  AV.phTabsHtml = function (d, rs, phs, tab, allAuds) {
    const plan = rsCells(rs), n = plan.length || 0;
    const r = accRole(), canAdd = isDs(d.id) && (!r || r === 'designer' || r === 'admin');
    const t = phs.map(k => {
      const au = allAuds.filter(a => a.phase === k), dn = au.filter(a => a.done).length, tot = Math.max(rsCellsIn(rs, k).length, au.length);
      const st = tot && dn === tot ? 'done' : au.length ? 'prog' : 'new';
      return '<button type="button" role="tab" class="rvd-pt" data-a="phtab" data-ph="' + k + '" aria-selected="' + (k === tab) + '" data-s="' + st + '" title="' + esc(phN(k) + ' — ' + (au.length ? dn + ' of ' + tot + ' audiences done' : 'not started')) + '">' +
        '<i></i>' + esc(phN(k)) + '<s>' + dn + '/' + tot + '</s></button>';
    }).join('');
    const add = canAdd ? '<span class="rvd-pa"><button type="button" class="rvd-pt rvd-padd" data-a="phadd" aria-expanded="' + !!this.phMenu + '" title="Add another package to this ad set — its audiences start empty, in their own Drive folder">' + ico('add') + 'Add phase</button>' +
      // a field for the new phase's name, typed (2026-11-06); rename one in Ad set settings
      (this.phMenu ? '<span class="rvd-pm">' +
        '<span class="rvd-pmx" data-only="1"><input class="p-in" data-phx-st maxlength="40" placeholder="Name a phase" aria-label="A phase of your own" autocomplete="off" spellcheck="false" value="' + esc(this.phTyped || '') + '">' +
        '<button type="button" class="p-ghost" data-a="phtype">Add</button></span></span>' : '') + '</span>' : '';
    return '<div class="rvd-phs" role="tablist" aria-label="Phases">' + t + add + '</div>';
  };
  // ════ VIDEO ON AN AD SET (2026-11-13, CASV) ═══════════════════════════════════════════
  // The Video Studio (CASV) runs on the designer's own computer; this page holds the Google
  // sign-in. So the designer's "Add video" FETCHES the two recorded sizes from CASV's local server
  // (its outbox, http://localhost:8794) or takes two chosen files, and uploads them to the ad
  // set's Drive folder, in Video/. Everyone else plays them here, comments on the timeline and
  // downloads the Reel 9:16 and the Square 1:1. The record is rs.video (dsApi op `rsvideo`).
  // Comments go back to CASV the same way they came: this page posts them to the local server
  // whenever the designer has the video open, and CASV pins them on its timeline.
  const CASV_AT = () => (lsGet('provident-casv-local') || 'http://localhost:8794').replace(/\/+$/, '');
  const vidCan = () => { const r = accRole(); return !r || r === 'designer' || r === 'admin'; };
  const vidT = t => { t = Math.max(0, +t || 0); return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); };
  const vidList = rs => ((rs && rs.video && rs.video.list) || []);
  // the videos an audience's download carries: those added for it (its designs and unbranded
  // version count as it, as on Status) or for All audiences; no audience = every video
  const vidRoot = s => String(s || '').replace(/ · Unbranded$/, '').replace(/ · Design \d+$/, '');
  const vidFor = (rs, a) => vidList(rs).filter(v => !a || !v.aud || vidRoot(v.aud) === vidRoot(a.label));
  const VID_RM_Q = v => 'Remove “' + v.title + '” from this ad set?\n\nIts comments go with it. The Reel, the Square and its Video Studio project go to Google Drive’s trash, where they can be restored for 30 days.';
  // EVERY AD SET HAS ONE (2026-11-30, by request): the MVP video is in every campaign's minimum and
  // Ad set settings lost its Video switch on 27 Nov, so the section no longer waits for rs.video.on
  // (older ad sets never had it set, and showed no way to add the video)
  const vidOn = rs => !!rs;
  const VID_SIZE = { '9x16': 'Reel 9:16', '1x1': 'Square 1:1' };
  const VID_BLOBS = {};
  // COMMENTS REACH CASV WITHOUT THE PLAYER (2026-11-16). A PM's comment used to sit on Drive until
  // the designer opened that video's player here. Now every read of an ad set by a designer's page
  // (the Status list, the ad set page, the Ad set tab) hands the comments of its CASV videos to the
  // local server. Only a browser that has talked to CASV before, or the person who added the
  // video, tries: nobody else's browser is asked for this computer's local network. One post per
  // change; a computer with no CASV running is left alone for five minutes.
  const VID_TOLD = {}; let vidTellOff = 0;
  function vidTell(rs) {
    try {
      if (!vidCan() || Date.now() < vidTellOff) return;
      const me = (StudioBase.shareName && StudioBase.shareName()) || '', seen = lsGet('provident-casv-seen');
      vidList(rs).forEach(v => {
        if (!v.casv || !(seen || (me && v.by === me))) return;
        const notes = (v.notes || []).map(n => ({ t: n.t, text: n.text, by: n.by, done: !!n.done })), sig = JSON.stringify(notes);
        if (VID_TOLD[v.casv] === sig) return;
        VID_TOLD[v.casv] = sig;
        fetch(CASV_AT() + '/api/outbox/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: v.casv, notes }) })
          .then(r => { if (r.ok) lsSet('provident-casv-seen', '1'); else delete VID_TOLD[v.casv]; })
          .catch(() => { delete VID_TOLD[v.casv]; vidTellOff = Date.now() + 300000; });
      });
    } catch (e) {}
  }
  function vidBlob(fid) {
    return VID_BLOBS[fid] || (VID_BLOBS[fid] = dsFetch('/drive/v3/files/' + fid + '?alt=media&supportsAllDrives=true').then(r => r.blob())
      .then(b => new Blob([b], { type: 'video/mp4' })).catch(e => { delete VID_BLOBS[fid]; throw e; }));
  }
  let vidCssDone = false;
  function vidCss() {
    injectCss(); if (vidCssDone) return; vidCssDone = true;
    const s = document.createElement('style'); s.id = 'vdo-css';
    s.textContent = `
.vdo-sec .rvd-aut,.adt-vid .rvd-aut{margin-top:0;padding-top:0;border-top:none}
.rss .rsp-vid{align-self:flex-start}
.vdo-th{position:relative}
.vdo-th img{width:100%;height:100%;object-fit:cover;display:block}
.vdo-dlg .shl-dlg-c.vdo{width:min(980px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;padding:20px 24px 24px;overflow:hidden}
.vdo-h{display:flex;align-items:baseline;gap:12px;margin:0 0 16px}
.vdo-h h2{margin:0;font:500 20px/1.25 var(--ps-font);color:var(--ps-ink)}
.vdo-h span{font:400 13px/1.3 var(--ps-font);color:var(--ps-ink-2);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vdo-h .vdo-x{margin-left:auto;flex:none}
.vdo-b{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,340px);gap:24px;min-height:0;overflow:auto}
.vdo-l{display:flex;flex-direction:column;gap:12px;min-width:0}
.vdo-stage{position:relative;height:min(56vh,560px);border-radius:12px;background:#0A0B0D;overflow:hidden}
.vdo-stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
.vdo-stage p{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);margin:0;padding:0 16px;text-align:center;font:400 13px/1.4 var(--ps-font);color:#fff}
.vdo-tl{position:relative;height:28px;border-radius:8px;background:var(--ps-fill-h);cursor:pointer}
.vdo-tl i{position:absolute;top:0;bottom:0;left:0;width:0;border-right:2px solid var(--ps-ink);pointer-events:none}
.vdo-tl button{position:absolute;top:4px;width:20px;height:20px;margin-left:-10px;padding:0;border:none;border-radius:10px;background:var(--ps-ink);color:var(--ps-card);font:600 11px/20px var(--ps-font);text-align:center;cursor:pointer}
.vdo-tl button[data-done]{opacity:.45}
.vdo-tl button:focus-visible,.vdo-notes button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.vdo-dl{display:flex;flex-wrap:wrap;gap:8px}
.vdo-r{display:flex;flex-direction:column;gap:12px;min-width:0}
.vdo-r h3{margin:0;font:500 15px/1.3 var(--ps-font);color:var(--ps-ink)}
.vdo-r h3 s{text-decoration:none;font-weight:400;color:var(--ps-dim)}
.vdo-new{display:flex;flex-direction:column;gap:8px;margin:0}
.vdo-new span{font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.vdo-new textarea{resize:vertical;min-height:56px}
.vdo-notes{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.vdo-notes li{padding:10px 12px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.vdo-notes li[data-done]{opacity:.6}
.vdo-notes .vdo-nt{display:flex;align-items:center;gap:8px;width:100%;padding:0;border:none;background:none;color:var(--ps-ink);font:500 13px/1.3 var(--ps-font);text-align:left;cursor:pointer}
.vdo-notes .vdo-nt b{flex:none;min-width:20px;height:20px;border-radius:10px;background:var(--ps-ink);color:var(--ps-card);font:600 11px/20px var(--ps-font);text-align:center}
.vdo-notes .vdo-nt s{text-decoration:none;font-weight:400;color:var(--ps-ink-2);margin-left:auto}
.vdo-notes p{margin:6px 0 0;font:400 14px/1.45 var(--ps-font);color:var(--ps-ink);white-space:pre-wrap;overflow-wrap:anywhere}
.vdo-notes .vdo-na{display:flex;gap:12px;margin-top:6px}
.vdo-notes .vdo-na button{padding:0;border:none;background:none;color:var(--ps-ink-2);font:500 12px/1.3 var(--ps-font);text-decoration:underline;cursor:pointer}
.vdo-empty{margin:0;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.vdo-own{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:12px;border-top:1px solid var(--ps-hair)}
.shl-dlg-c.vda{width:min(540px,100%);max-height:calc(100vh - 32px);padding:0;display:flex;flex-direction:column;overflow:hidden}
.vda [hidden]{display:none!important}
.vda-h{display:flex;align-items:center;gap:12px;padding:18px 20px 16px;border-bottom:1px solid var(--ps-hair)}
.vda-ic{flex:none;width:40px;height:40px;border-radius:12px;background:var(--ps-fill-on);color:var(--ps-ink);display:grid;place-items:center}
.vda-tt{flex:1;min-width:0}
.vda .vda-tt h2{margin:0;font:500 19px/1.25 var(--ps-font);color:var(--ps-ink);letter-spacing:0}
.vda-tt span{display:block;font:400 13px/1.35 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vda-x{flex:none;width:32px;height:32px;padding:0;border:none;border-radius:10px;background:none;color:var(--ps-ink-2);display:grid;place-items:center;cursor:pointer}
.vda-x .rva-i{width:20px;height:20px;fill:currentColor}
.vda-x:hover:not(:disabled){background:var(--ps-fill);color:var(--ps-ink)}
.vda-b{display:flex;flex-direction:column;gap:16px;padding:18px 20px;min-height:0;overflow:auto}
.vda-flds{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px}
.vda-f{display:flex;flex-direction:column;gap:6px;min-width:0}
.vda-f>span{font:500 11px/1.2 var(--ps-font);letter-spacing:.06em;text-transform:uppercase;color:var(--ps-ink-2)}
.vda-f .p-in{width:100%;box-sizing:border-box;height:40px;font-size:14px}
.vda-seg{display:flex;gap:2px;padding:3px;border-radius:12px;background:var(--ps-fill)}
.vda-seg button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 10px;border:none;border-radius:9px;background:none;color:var(--ps-ink-2);font:400 13px/1 var(--ps-font);cursor:pointer}
.vda-seg button:hover:not(:disabled){color:var(--ps-ink)}
.vda-seg button[aria-checked=true]{background:var(--ps-card);color:var(--ps-ink);box-shadow:0 0 0 1px var(--ps-line)}
.vda-seg b{font:500 11px/1 var(--ps-font);padding:3px 6px;border-radius:6px;background:var(--ps-fill-on);color:var(--ps-ink)}
.vda-list{display:flex;flex-direction:column;gap:8px}
.vda-vc,.vda-mk{display:flex;align-items:center;gap:12px;width:100%;min-width:0;border:none;background:none;color:var(--ps-ink);font-family:var(--ps-font);text-align:left;cursor:pointer}
.vda-vc{padding:8px 12px 8px 8px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.vda-vc:hover:not(:disabled){background:var(--ps-fill)}
.vda-vc[aria-pressed=true]{background:var(--ps-card-h);box-shadow:inset 0 0 0 2px var(--ps-ink)}
.vda-po{position:relative;flex:none;width:36px;height:64px;border-radius:6px;overflow:hidden;background:var(--ps-fill-h)}
.vda-po img{width:100%;height:100%;object-fit:cover;display:block}
.vda-po i{position:absolute;right:3px;bottom:3px;padding:2px 3px;border-radius:3px;background:rgba(10,11,13,.72);color:#fff;font:500 9px/1 var(--ps-font);font-style:normal}
.vda-tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.vda-tx b{font:400 14px/1.3 var(--ps-font);color:var(--ps-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vda-tx s{text-decoration:none;font:400 12px/1.35 var(--ps-font);color:var(--ps-ink-2)}
.vda-rd{flex:none;width:20px;height:20px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--ps-dim);display:grid;place-items:center;color:transparent}
.vda-vc[aria-pressed=true] .vda-rd{background:var(--ps-ink);box-shadow:none;color:var(--ps-card)}
.vda-mk{padding:12px;border-radius:12px;outline:1.5px dashed var(--ps-line);outline-offset:-1.5px}
.vda-mk:hover:not(:disabled){background:var(--ps-fill)}
.vda-mk:disabled{cursor:default}
.vda-mk:disabled .vda-pl,.vda-mk:disabled .vda-ext{opacity:.5}
.vda-pl{flex:none;width:36px;height:36px;border-radius:10px;background:var(--ps-fill);display:grid;place-items:center}
.vda-pl .rva-i,.vda-ext{width:20px;height:20px;fill:currentColor}
.vda-ext{flex:none;color:var(--ps-ink-2)}
.vda-wait{margin:0;padding:6px 2px;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.vda-empty{display:flex;flex-direction:column;gap:4px;padding:14px;border-radius:12px;background:var(--ps-card-h)}
.vda-empty b{font:400 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.vda-empty s{text-decoration:none;font:400 12px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.vda-slots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.vda-sl{position:relative;display:flex;min-width:0;min-height:188px;border-radius:12px;outline:1.5px dashed var(--ps-line);outline-offset:-1.5px;cursor:pointer}
.vda-sl:hover,.vda-sl.over{background:var(--ps-fill)}
.vda-sl.over{outline-color:var(--ps-ink)}
.vda-sl:focus-within{outline:2px solid var(--ps-ink);outline-offset:2px}
.vda-fi{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.vda-sv{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px 12px;text-align:center}
.vda-sv>b{font:400 14px/1.2 var(--ps-font);color:var(--ps-ink)}
.vda-sv>s,.vda-fn s{text-decoration:none;font:400 12px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.vda-sv u{color:var(--ps-ink);text-underline-offset:2px}
.vda-sh{display:grid;place-items:center;border:1.5px solid var(--ps-dim);border-radius:5px;color:var(--ps-dim)}
.vda-sh-9x16{width:34px;height:60px}
.vda-sh-1x1{width:52px;height:52px}
.vda-sl.on{outline:none;background:var(--ps-card-h);box-shadow:inset 0 0 0 1px var(--ps-line)}
.vda-sl.on:focus-within{outline:2px solid var(--ps-ink);outline-offset:2px}
.vda-sl.on .vda-sv{align-items:stretch;justify-content:flex-start;text-align:left;gap:8px;padding:12px}
.vda-top{display:flex;align-items:center;gap:8px}
.vda-top b{flex:1;font:400 14px/1.2 var(--ps-font);color:var(--ps-ink)}
.vda-ok{flex:none;width:20px;height:20px;border-radius:50%;background:var(--ps-good,#22B457);color:var(--ps-card);display:grid;place-items:center}
.vda-th{flex:none;height:104px;border-radius:8px;overflow:hidden;background:var(--ps-stage,#0A0B0D)}
.vda-th img{width:100%;height:100%;object-fit:cover;display:block}
.vda-fn{display:flex;flex-direction:column;gap:2px;min-width:0}
.vda-fn>span{font:400 12px/1.3 var(--ps-font);color:var(--ps-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vda-prog{display:flex;flex-direction:column;gap:14px}
.vda-sum{display:flex;align-items:center;gap:12px;padding:10px;border-radius:12px;background:var(--ps-card-h)}
.vda-rows{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.vda-rows li{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:6px 10px}
.vda-rows b{font:400 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.vda-rows s{text-decoration:none;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2);font-variant-numeric:tabular-nums;text-align:right}
.vda-dot{width:20px;height:20px;border-radius:50%;box-sizing:border-box;display:grid;place-items:center;color:transparent;box-shadow:inset 0 0 0 1.5px var(--ps-line)}
.vda-rows li[data-s=done] .vda-dot{background:var(--ps-good,#22B457);color:var(--ps-card);box-shadow:none}
.vda-rows li[data-s=bad] .vda-dot{background:var(--ps-bad);color:transparent;box-shadow:none}
.vda-rows li[data-s=bad] s{color:var(--ps-bad)}
.vda-rows li[data-s=run] .vda-dot{box-shadow:none;border:2px solid var(--ps-line);border-top-color:var(--ps-ink);animation:vda-sp 1s linear infinite}
.vda-rows li[data-s=wait] b,.vda-rows li[data-s=skip] b{color:var(--ps-ink-2)}
.vda-bar{display:none;grid-column:2/4;height:4px;border-radius:2px;background:var(--ps-fill);overflow:hidden}
.vda-rows li[data-s=run] .vda-bar{display:block}
.vda-bar i{display:block;width:38%;height:100%;border-radius:2px;background:var(--ps-ink);animation:vda-mv 1.4s ease-in-out infinite}
@keyframes vda-sp{to{transform:rotate(360deg)}}
@keyframes vda-mv{0%{transform:translateX(-100%)}100%{transform:translateX(270%)}}
@media (prefers-reduced-motion:reduce){.vda-rows li[data-s=run] .vda-dot,.vda-bar i{animation:none}}
.vda-ft{display:flex;align-items:center;gap:8px;padding:14px 20px;border-top:1px solid var(--ps-hair)}
.vda .vda-st{flex:1;min-width:0;margin:0;min-height:0;font:400 12px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.vda .vda-st.bad{color:var(--ps-bad)}
.vda-ft .p-ghost,.vda-ft .p-btn{flex:none;white-space:nowrap}
.vda-vc:focus-visible,.vda-mk:focus-visible,.vda-seg button:focus-visible,.vda-x:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
@media (max-width:520px){.vda-flds{grid-template-columns:minmax(0,1fr)}.vda-sl{min-height:156px}.vda-h,.vda-b,.vda-ft{padding-left:16px;padding-right:16px}.vda-ft{flex-wrap:wrap}.vda .vda-st{flex-basis:100%}.vda-ft .p-ghost{margin-left:auto}}
@media (max-width:760px){.vdo-b{grid-template-columns:minmax(0,1fr)}.vdo-stage{height:46vh}}
`;
    document.head.appendChild(s);
  }
  // The Status ad set page's Video section: a tile per video, then the Add video placeholder.
  // `menu`: the Status page's ··· on each tile (Replace video, Remove), as its project tiles have
  function vidSecHtml(rs, menu) {
    if (!vidOn(rs)) return '';
    vidCss(); vidTell(rs);
    const can = vidCan(), list = vidList(rs);
    const card = v => { const all = v.notes || [], open = all.filter(n => !n.done).length;
      return '<div class="rva-lt"><button type="button" class="rva-pj" data-a="vid" data-vid="' + esc(v.id) + '" title="' + (viewOnly() ? 'Play it and read its comments' : 'Play it, comment on its timeline, download the Reel and the Square') + '">' +
        '<span class="rva-lt-th vdo-th">' + (v.thumb ? '<img src="' + esc(v.thumb) + '" alt="">' : '') + '</span>' +
        '<span class="rva-lt-t"><b>' + esc(v.title) + '</b><s>' + esc([vidT(v.dur), v.aud || 'All audiences', '9:16 and 1:1'].join(' · ')) + '</s><u><i></i>' +
        (open ? open + (open === 1 ? ' comment' : ' comments') + ' open' : all.length ? 'Comments dealt with' : 'No comments yet') + '</u></span>' + ico('ext') + '</button>' +
        (menu && can ? '<details class="rvd-mn" name="rvd-mn"><summary title="Replace or remove this video" aria-label="' + esc('Actions for ' + v.title) + '">' + MORE + '</summary><span class="rvd-mnl">' +
          '<button type="button" data-a="vidrep" data-vid="' + esc(v.id) + '">Replace video</button>' +
          '<button type="button" class="rva-dng" data-a="vidrm" data-vid="' + esc(v.id) + '">Remove</button></span></details>' : '') + '</div>'; };
    const ph = can ? '<button type="button" class="rvd-ph" data-a="vidadd" title="Takes the two sizes from the Video Studio on this computer, or two files you choose, into this ad set’s Drive folder">' +
        '<span class="rvd-phi">' + ico('add') + '</span><span class="rva-lt-t"><b>' + (list.length ? 'Add another video' : 'Make the MVP video') + '</b><s>In CASV, or add your own two files</s></span></button>'
      : list.length ? '' : '<div class="rva-lt" data-empty="1"><span class="rva-lt-th"></span><span class="rva-lt-t"><b>Video</b><s>Not added yet — the designer makes it in the Video Studio</s></span></div>';
    return '<section class="rvd-sec vdo-sec"><h3>MVP video <s>' + list.length + '</s></h3><div class="rvd-aut">' + list.map(card).join('') + ph + '</div></section>';
  }
  // (the download buttons are data-vdl, never data-dl: the home page's own click handler takes every
  // [data-dl] on the page for an OPS post's files and answers with an alert)
  // a small still for the tiles: from a poster image, or a frame a third of the way into a video
  async function vidThumb(blob, video) {
    const url = URL.createObjectURL(blob);
    try {
      let src, w, h;
      if (video) {
        src = document.createElement('video'); src.muted = true; src.playsInline = true; src.preload = 'auto'; src.src = url;
        await new Promise((res, rej) => { src.onloadeddata = res; src.onerror = rej; setTimeout(rej, 15000); });
        await new Promise(res => { src.onseeked = res; src.currentTime = Math.min((src.duration || 3) * .33, 4); setTimeout(res, 4000); });
        w = src.videoWidth; h = src.videoHeight;
      } else {
        src = new Image(); src.src = url; await new Promise((res, rej) => { src.onload = res; src.onerror = rej; });
        w = src.naturalWidth; h = src.naturalHeight;
      }
      const c = document.createElement('canvas'); c.width = 220; c.height = Math.max(1, Math.round(220 * h / w));
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      return { thumb: c.toDataURL('image/webp', .7), dur: video ? src.duration || 0 : 0, w, h };
    } catch (e) { return { thumb: '', dur: 0 }; } finally { URL.revokeObjectURL(url); }
  }
  // MAKE A NEW ONE IN CASV (2026-11-16, by request; a tile of Add video since 2026-11-30): opens the
  // Video Studio on this computer and waits, and the video it sends (Send to CAS) comes back picked.
  // The MVP video is CASV's alone; the animated ads are CAS's.
  const CASV_PAGE = () => CASV_AT() + '/Provident%20Video%20Studio.html';
  // CASV ON DEMAND (2026-11-26, by request): CASV is not on a Mac until someone asks for it.
  // Everything that calls CASV (Add video › Make a new one here, CAS's Edit in CASV, the home's
  // Video Studio row) first awaits CasvGet.ensure(). CASV answering → true at once. Not answering →
  // "Install CASV on this Mac?". A page cannot run an installer, so Install copies the one Terminal
  // line; the progress bar then follows the installer's own feed on 127.0.0.1:8793
  // (tools/video-dev/casv-local.sh on the video-studio branch: Apple's tools if missing, CASV into
  // ~/Provident Video Studio, a login item for localhost:8794, the Higgsfield tools, an app).
  // Done → "Open CASV", which resolves true on that click so the caller's new tab is not a
  // blocked pop-up. Not now, Esc, or not a Mac → false. A custom CASV address skips all this.
  const CASV_LINE = 'curl -fsSL https://raw.githubusercontent.com/kelvin-inigo/Provident-Design-Studio/video-studio/tools/video-dev/casv-local.sh | bash';
  const CASV_FEED = 'http://127.0.0.1:8793/';
  const casvUp = () => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 2500);
    // no-cors: any answer at all means CASV's helper is there; a refused connection rejects
    return fetch(CASV_PAGE(), { mode: 'no-cors', cache: 'no-store', signal: c.signal }).then(() => true, () => false).finally(() => clearTimeout(t));
  };
  function casvEnsure(o) {
    o = o || {};
    const own = lsGet('provident-casv-local');
    return casvUp().then(up => {
      if (up || (own && !/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(own))) return true;
      injectCss();
      const mac = /Mac/.test(navigator.platform || navigator.userAgent || '') && !(navigator.maxTouchPoints > 1);
      return new Promise(done => {
        const el = document.createElement('div'); el.className = 'shl-dlg';
        el.innerHTML = '<div class="shl-dlg-c cvg" role="dialog" aria-modal="true" aria-labelledby="cvg-t">' +
          '<h2 id="cvg-t">' + (mac ? 'Install CASV on this Mac?' : 'CASV needs a Mac') + '</h2>' +
          '<p class="shl-lead">' + (o.why ? esc(o.why) + ' ' : '') + (mac
            ? 'The Video Studio runs on your own computer and is not on this one yet. It takes a few minutes, then starts by itself and keeps itself up to date.'
            : 'The Video Studio runs on the designer’s own Mac. Open this page on a Mac to install it there.') + '</p>' +
          '<div class="cvg-run" hidden><ol class="cvg-steps"><li>Open <b>Terminal</b>: press ⌘ Space, type Terminal, press Return.</li>' +
          '<li>Paste the line with ⌘V and press Return. If Apple asks to install its Command Line Tools, click Install.</li></ol>' +
          '<div class="cvg-line"><code>' + esc(CASV_LINE) + '</code><button type="button" class="p-ghost" data-copy="1">Copy</button></div></div>' +
          '<p class="shl-st" aria-live="polite"></p>' +
          '<div class="shl-acts"><button type="button" class="p-ghost" data-x="1">' + (mac ? 'Not now' : 'Close') + '</button>' +
          (mac ? '<button type="button" class="p-btn" data-go="1">Install CASV</button>' : '') + '</div></div>';
        document.body.appendChild(el);
        const $ = q => el.querySelector(q), go = $('[data-go]');
        const st = (t, bad) => { const p = $('.shl-st'); p.textContent = t || ''; p.classList.toggle('bad', !!bad); };
        let poll = 0, ready = false, seen = false, n = 0;
        const end = v => { clearInterval(poll); el.remove(); done(v); };
        const copy = () => { try { navigator.clipboard.writeText(CASV_LINE).catch(() => {}); } catch (e) {} };
        const finish = () => {
          clearInterval(poll); ready = true; stBar(el, 1);
          $('h2').textContent = 'CASV is installed';
          $('.shl-lead').textContent = 'From now on it starts with this Mac and keeps itself up to date. You can also open it from Applications › Provident Video Studio.';
          $('.cvg-run').hidden = true; st('');
          go.hidden = false; go.textContent = 'Open CASV'; $('[data-x]').textContent = 'Close'; go.focus();
        };
        const tick = async () => {
          let f = null;
          try { const c = new AbortController(), t = setTimeout(() => c.abort(), 1500); f = await (await fetch(CASV_FEED, { cache: 'no-store', signal: c.signal })).json(); clearTimeout(t); } catch (e) {}
          if (f && f.pct != null) {
            seen = true;
            if (f.state === 'error') { clearInterval(poll); stBar(el, null); st(f.text || 'The installer stopped.', true); go.hidden = false; go.textContent = 'Try again'; return; }
            stBar(el, Math.max(.03, f.pct / 100)); st(f.text || 'Installing…');
            if (f.state === 'done' && await casvUp()) finish();
          } else if ((seen || ++n % 3 === 0) && await casvUp()) finish();   // installed some other way
        };
        el.addEventListener('keydown', e => { if (e.key === 'Escape') end(false); });
        el.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b) return;
          if (b.dataset.x) return end(false);
          if (b.dataset.copy) { copy(); st('Copied. Paste it in Terminal.'); return; }
          if (!b.dataset.go) return;
          if (ready) return end(true);
          copy(); go.hidden = true; $('.cvg-run').hidden = false; $('[data-x]').textContent = 'Cancel';
          st('The line is copied. Paste it in Terminal; the progress shows here.'); stBar(el);
          clearInterval(poll); poll = setInterval(tick, 1000);
        });
        setTimeout(() => (go || $('[data-x]')).focus(), 0);
      });
    });
  }
  window.CasvGet = { ensure: casvEnsure, up: casvUp, at: CASV_AT };
  // ADD (or replace) a video: ONE dialog (2026-11-30 redesign, by request; mock
  // https://claude.ai/artifact/838PRDno1FKP5aNP633oDN). The chooser it used to open first is folded
  // in: "Make a new one in CASV" is the last tile of the From CASV list, and the video CASV sends
  // back lands in that list, picked. A header band (icon, title, the ad set), Name and Audience in
  // one row, the source as a switch (From CASV | Your files), the two sizes as shaped drop slots,
  // and the save as a checklist per file. What is saved, and where, is unchanged.
  // `rep` is the record being replaced: its id, comments and name stay. `want`: the CASV video to have picked.
  const VDA_I = {
    cam: 'M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l2.29 2.29c.63.63 1.71.18 1.71-.71V8.91c0-.89-1.08-1.34-1.71-.71L17 10.5z',
    ok: 'M9 16.17 5.53 12.7a.996.996 0 1 0-1.41 1.41l4.18 4.18c.39.39 1.02.39 1.41 0L20.29 7.71a.996.996 0 1 0-1.41-1.41L9 16.17z',
    up: 'M10 16h4c.55 0 1-.45 1-1v-5h1.59c.89 0 1.34-1.08.71-1.71L12.71 3.7a.996.996 0 0 0-1.41 0L6.71 8.29c-.63.63-.19 1.71.7 1.71H9v5c0 .55.45 1 1 1zm-4 2h12c.55 0 1 .45 1 1s-.45 1-1 1H6c-.55 0-1-.45-1-1s.45-1 1-1z'
  };
  const vdaI = (k, s) => '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true"><path fill="currentColor" d="' + VDA_I[k] + '"/></svg>';
  const vdaMB = b => Math.max(1, Math.round((b || 0) / 1048576)) + ' MB';
  // a failure in words: the browser's bare "Failed to fetch" means the connection dropped
  const vdaWhy = e => { const m = String((e && e.message) || e || 'unknown error'); return /^(Failed to fetch|NetworkError|Load failed|network error)/i.test(m) ? 'the connection dropped' : m.replace(/\.$/, ''); };
  // A FILE FROM CASV, IN PIECES (2026-12-04): the helper's outbox file read chunk by chunk into the
  // page's memory and joined once, never as one big Blob (Chrome keeps large Blobs in a store the
  // whole browser shares, and CASV's own tab holds hundreds of MB of video there). A short or
  // dropped read is tried once more; a missing file says to send it again.
  async function casvRead(id, part, label, onBytes) {
    let last = null;
    for (let t = 0; t < 2; t++) {
      let got = 0, total = 0;
      try {
        const r = await fetch(CASV_AT() + '/api/outbox/file?id=' + encodeURIComponent(id) + '&part=' + part, { cache: 'no-store' });
        if (r.status === 404) throw Object.assign(new Error('The Video Studio no longer has the ' + label + '. Send it to CAS again.'), { step: 1 });
        if (!r.ok) throw new Error('the Video Studio answered ' + r.status);
        total = +r.headers.get('Content-Length') || 0;
        const rd = r.body.getReader(), parts = [];
        let shown = 0;
        for (;;) {
          const x = await rd.read(); if (x.done) break;
          parts.push(x.value); got += x.value.length;
          if (onBytes && got - shown > 4194304) { shown = got; onBytes(got, total); }
        }
        if (total && got !== total) throw new Error('it stopped at ' + vdaMB(got) + ' of ' + vdaMB(total));
        const out = new Uint8Array(got); let at = 0;
        for (const p of parts) { out.set(p, at); at += p.length; }
        return out;
      } catch (e) {
        if (e && e.step) throw e;
        last = e; if (got && total) last = new Error(vdaWhy(e) + ' after ' + vdaMB(got) + ' of ' + vdaMB(total));
      }
    }
    throw Object.assign(new Error('Taking the ' + label + ' from the Video Studio failed: ' + vdaWhy(last) + '. Check CASV is still open on this computer and try again.'), { step: 1 });
  }
  function vidAdd(id, rs, by, after, rep, want) {
    vidCss();
    const auds = [...new Set(rsAuds(rs).map(a => a.label))];
    let pick = null, out = [], src = 'casv', looked = false, down = false, poll = 0, busy = false, waiting = false;
    const files = { '9x16': null, '1x1': null }, info = {}, posters = {};
    const slot = k => '<label class="vda-sl" data-slot="' + k + '"><input type="file" class="vda-fi" accept="video/mp4,.mp4" data-file="' + k + '" aria-label="' + esc(VID_SIZE[k]) + ' file"><span class="vda-sv"></span></label>';
    const el = document.createElement('div'); el.className = 'shl-dlg';
    el.innerHTML = '<div class="shl-dlg-c vda" role="dialog" aria-modal="true" aria-labelledby="vda-t">' +
      '<div class="vda-h"><span class="vda-ic">' + vdaI('cam', 22) + '</span><div class="vda-tt"><h2 id="vda-t">' + (rep ? 'Replace the video' : 'Add video') + '</h2>' +
      '<span>' + esc(['MVP video', rs.name || ''].filter(Boolean).join(' · ')) + '</span></div>' +
      '<button type="button" class="vda-x" data-x="1" aria-label="Close">' + ico('x') + '</button></div>' +
      '<div class="vda-b">' +
      '<div class="vda-flds" data-edit><label class="vda-f"><span>Name</span><input class="p-in" data-f="title" maxlength="80" autocomplete="off" placeholder="Name the video"></label>' +
      '<label class="vda-f"><span>Audience</span><select class="p-in" data-f="aud"><option value="">All audiences</option>' + auds.map(a => '<option>' + esc(a) + '</option>').join('') + '</select></label></div>' +
      '<div class="vda-seg" role="radiogroup" aria-label="Where the video comes from" data-edit>' +
      '<button type="button" role="radio" data-src="casv">From CASV<b data-n hidden></b></button><button type="button" role="radio" data-src="files">Your files</button></div>' +
      '<div class="vda-list" data-pane="casv" data-out></div>' +
      '<div class="vda-slots" data-pane="files" hidden>' + slot('9x16') + slot('1x1') + '</div>' +
      '<div class="vda-prog" data-prog hidden></div>' +
      '</div>' +
      '<div class="vda-ft"><p class="shl-st vda-st" aria-live="polite"></p><button type="button" class="p-ghost" data-x="1">Cancel</button>' +
      '<button type="button" class="p-btn" data-go="1">' + (rep ? 'Replace video' : 'Add video') + '</button></div></div>';
    document.body.appendChild(el);
    const $ = q => el.querySelector(q);
    const ti = $('[data-f="title"]'), au = $('[data-f="aud"]'), go = $('[data-go]');
    if (rep) { ti.value = rep.title || ''; au.value = rep.aud || ''; }
    // the footer line: a message when there is one, otherwise what the dialog needs next
    let msg = '', bad = false;
    const hint = () => src === 'files'
      ? (files['9x16'] && files['1x1'] ? 'Saved to the ad set’s Drive, in Video' : files['9x16'] ? 'Add the Square 1:1 too' : files['1x1'] ? 'Add the Reel 9:16 too' : 'The Reel 9:16 and the Square 1:1, as MP4')
      : (pick ? 'Saved to the ad set’s Drive, in Video' : out.length ? 'Pick the video CASV sent' : '');
    const foot = () => {
      const p = $('.shl-st'); p.textContent = msg || hint(); p.classList.toggle('bad', !!msg && bad);
      if (!busy) go.disabled = src === 'files' ? !(files['9x16'] && files['1x1']) : !pick;
    };
    const st = (t, b) => { msg = t || ''; bad = !!t && b !== false; foot(); };
    const setSrc = s => {
      src = s;
      el.querySelectorAll('[data-src]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.src === s)));
      el.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== s; });
      st('');
    };
    const drawOut = () => {
      const n = $('[data-n]'); n.hidden = !out.length; n.textContent = out.length;
      const mk = '<button type="button" class="vda-mk" data-new="1"' + (waiting ? ' disabled' : '') + '><span class="vda-pl">' + ico('add') + '</span><span class="vda-tx"><b>Make a new one in CASV</b>' +
        '<s>' + (waiting ? 'The Video Studio is open in a new tab. Press Send to CAS there and it shows up here.' : 'Opens the Video Studio. Press Send to CAS there and it shows up here.') + '</s></span>' + ico('ext', 'rva-i vda-ext') + '</button>';
      const list = out.slice(0, 6).map(o => '<button type="button" class="vda-vc" data-pick="' + esc(o.id) + '" aria-pressed="' + (pick === o.id) + '">' +
        '<span class="vda-po">' + (posters[o.id] ? '<img src="' + esc(posters[o.id]) + '" alt="">' : '') + '<i>' + esc(vidT(o.dur)) + '</i></span>' +
        '<span class="vda-tx"><b>' + esc(o.title || 'Video') + '</b><s>' + esc('Reel and Square · sent ' + ago((o.at || 0) * 1000)) + '</s></span>' +
        '<span class="vda-rd">' + vdaI('ok', 14) + '</span></button>').join('');
      const empty = !looked ? '<p class="vda-wait">Looking for the Video Studio…</p>'
        : '<div class="vda-empty"><b>' + (down ? 'The Video Studio isn’t running on this computer' : 'Nothing sent from CASV yet') + '</b>' +
          '<s>' + (down ? 'Make a new one below starts it. On another computer, use Your files.' : 'In the Video Studio press Send to CAS, or make a new one below. On another computer, use Your files.') + '</s></div>';
      $('[data-out]').innerHTML = (out.length ? list : empty) + mk;
      foot();
    };
    const drawSlot = k => {
      const f = files[k], i = info[k] || {}, box = $('[data-slot="' + k + '"]');
      box.classList.toggle('on', !!f);
      box.querySelector('.vda-sv').innerHTML = f
        ? '<span class="vda-top"><b>' + esc(VID_SIZE[k]) + '</b><span class="vda-ok">' + vdaI('ok', 14) + '</span></span>' +
          '<span class="vda-th">' + (i.thumb ? '<img src="' + esc(i.thumb) + '" alt="">' : '') + '</span>' +
          '<span class="vda-fn"><span>' + esc(f.name) + '</span><s>' + esc([vdaMB(f.size), i.dur ? vidT(i.dur) : ''].filter(Boolean).join(' · ')) + ' · <u>Change</u></s></span>'
        : '<span class="vda-sh vda-sh-' + k + '">' + vdaI('up', 20) + '</span><b>' + esc(VID_SIZE[k]) + '</b><s>Drop the MP4 here<br>or <u>choose a file</u></s>';
    };
    const take = async (k, f) => {
      if (!f) return;
      if (!/\.mp4$/i.test(f.name) && f.type !== 'video/mp4') return st('Choose an MP4 for the ' + VID_SIZE[k] + '.');
      files[k] = f; info[k] = {}; drawSlot(k); st('');
      const th = await vidThumb(f, true);
      if (files[k] !== f) return;
      info[k] = th; drawSlot(k);
      // the right file in the right slot: a Reel is taller than wide, a Square is not
      if (k === '9x16' && th.w && th.h && th.w >= th.h) st('That file is not a tall video. Check the Reel 9:16 and the Square 1:1 are the right way round.');
      else if (k === '1x1' && th.w && th.h && th.h > th.w * 1.2) st('That file is a tall video. Check the Reel 9:16 and the Square 1:1 are the right way round.');
    };
    // the checklist the save works through, one row per file
    const prog = rows => {
      el.querySelectorAll('[data-edit],[data-pane]').forEach(x => { x.hidden = true; });
      const box = $('[data-prog]'); box.hidden = false;
      const o = src === 'casv' && out.find(x => x.id === pick), f9 = info['9x16'] || {};
      const th = o ? posters[o.id] : f9.thumb;
      box.innerHTML = '<div class="vda-sum"><span class="vda-po">' + (th ? '<img src="' + esc(th) + '" alt="">' : '') + '</span><span class="vda-tx"><b>' + esc(ti.value.trim()) + '</b>' +
        '<s>' + esc([vidT(o ? o.dur : f9.dur), au.value || 'All audiences', o ? 'from CASV' : 'your files'].join(' · ')) + '</s></span></div>' +
        '<ul class="vda-rows" aria-live="polite">' + rows.map(r => '<li data-row="' + r.k + '" data-s="wait"><span class="vda-dot">' + vdaI('ok', 14) + '</span><b>' + esc(r.t) + '</b><s>' + esc(r.s || '') + '</s><span class="vda-bar"><i></i></span></li>').join('') + '</ul>';
      $('#vda-t').textContent = rep ? 'Replacing the video' : 'Adding the video';
    };
    const row = (k, s, sub) => { const r = $('[data-row="' + k + '"]'); if (!r) return; r.dataset.s = s; if (sub != null) r.querySelector('s').textContent = sub; };
    const unprog = () => {
      el.querySelectorAll('[data-edit]').forEach(x => { x.hidden = false; });
      $('[data-prog]').hidden = true; $('#vda-t').textContent = rep ? 'Replace the video' : 'Add video';
      setSrc(src);
    };
    const close = () => {
      if (busy) return;
      clearInterval(poll); el.remove();
      Object.values(posters).forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
    };
    const fromCasv = j => (j.videos || []).filter(o => o.sizes && o.sizes['9x16'] && o.sizes['1x1']);
    const poster = o => {
      if (posters[o.id] !== undefined) return; posters[o.id] = '';
      fetch(CASV_AT() + '/api/outbox/file?id=' + encodeURIComponent(o.id) + '&part=poster').then(r => r.ok ? r.blob() : null)
        .then(b => { if (b && el.isConnected) { posters[o.id] = URL.createObjectURL(b); drawOut(); } }).catch(() => {});
    };
    const load = async () => {
      try { out = fromCasv(await (await fetch(CASV_AT() + '/api/outbox/list')).json()); down = false; }
      catch (er) { out = []; down = true; }
      looked = true; out.slice(0, 6).forEach(poster);
    };
    load().then(() => {
      if (rep && rep.casv && out.some(o => o.id === rep.casv)) pick = rep.casv; else if (want && out.some(o => o.id === want)) pick = want; else if (out.length === 1) pick = out[0].id;
      if (pick && !ti.value) ti.value = (out.find(o => o.id === pick) || {}).title || '';
      // opens on From CASV when CASV answered; on Your files when it did not, or when the video
      // being replaced was added from files
      if (down || (rep && !rep.casv && !pick)) setSrc('files');
      drawOut();
    });
    // MAKE A NEW ONE: CASV starts a new video named after the ad set (asking first, keeping the one
    // open as its last video); the ad set's QR goes with it, parked on CASV's inbox. This dialog
    // waits, and the first new video in CASV's outbox comes back picked.
    const makeNew = async () => {
      if (!(await casvEnsure({ why: 'The MVP video is made in CASV.' }))) return;
      let seen;
      try { seen = new Set(fromCasv(await (await fetch(CASV_AT() + '/api/outbox/list')).json()).map(o => o.id + ':' + (o.at || ''))); }
      catch (er) { return st('The Video Studio is not running on this computer. Start it, then press Make a new one again.'); }
      let qid = '';
      if (rs.qr && rs.qr.u) try {
        const qi = Math.random().toString(36).slice(2, 12), photo = await qrJpeg(rs.qr.u);
        const r = await fetch(CASV_AT() + '/api/inbox/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: qi, photo }) });
        if (r.ok) qid = qi;
      } catch (er) {}
      window.open(CASV_PAGE() + '#new=' + encodeURIComponent(rs.name || '') + (qid ? '&qr=' + qid : ''), '_blank');
      waiting = true; down = false; drawOut();
      clearInterval(poll);
      poll = setInterval(async () => {
        if (!el.isConnected) return clearInterval(poll);
        let now; try { now = fromCasv(await (await fetch(CASV_AT() + '/api/outbox/list')).json()); } catch (er) { return; }
        const got = now.find(o => !seen.has(o.id + ':' + (o.at || '')));
        if (!got) return;
        clearInterval(poll); waiting = false; out = now; out.slice(0, 6).forEach(poster);
        pick = got.id; if (!ti.value.trim()) ti.value = got.title || '';
        setSrc('casv'); drawOut(); st('It came back from the Video Studio. Check the name, then add it.', false);
      }, 3000);
    };
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    el.addEventListener('change', e => { const i = e.target.closest('[data-file]'); if (i) take(i.dataset.file, i.files[0]); });
    el.querySelectorAll('[data-slot]').forEach(box => {
      box.addEventListener('dragover', e => { if (busy) return; e.preventDefault(); box.classList.add('over'); });
      box.addEventListener('dragleave', () => box.classList.remove('over'));
      box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('over'); if (!busy) take(box.dataset.slot, e.dataTransfer.files[0]); });
    });
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.x) return close();
      if (b.dataset.src) return setSrc(b.dataset.src);
      if (b.dataset.new) return makeNew();
      if (b.dataset.pick) { pick = pick === b.dataset.pick ? null : b.dataset.pick; if (pick && !ti.value.trim()) ti.value = (out.find(o => o.id === pick) || {}).title || ''; st(''); drawOut(); return; }
      if (!b.dataset.go) return;
      const own = src === 'files', title = ti.value.replace(/\s+/g, ' ').trim();
      if (!title) { st('Name the video.'); ti.focus(); return; }
      if (own && !(files['9x16'] && files['1x1'])) return st('Choose both files: the Reel 9:16 and the Square 1:1.');
      if (!own && !pick) return st('Pick the video CASV sent, or switch to Your files.');
      const o = own ? null : out.find(x => x.id === pick);
      if (!own && !o) return st('Pick the video CASV sent, or switch to Your files.');
      const ctl = el.querySelectorAll('button,input,select'); ctl.forEach(x => { x.disabled = true; });
      busy = true; go.textContent = rep ? 'Replacing…' : 'Adding…';
      prog([{ k: '9x16', t: VID_SIZE['9x16'], s: own ? vdaMB(files['9x16'].size) : '' }, { k: '1x1', t: VID_SIZE['1x1'], s: own ? vdaMB(files['1x1'].size) : '' }]
        .concat(o && o.project ? [{ k: 'proj', t: 'Video Studio project' }] : []));
      st('Keep this tab open until it’s done.', false);
      try {
        // ONE FILE AT A TIME, EACH STEP NAMED (2026-12-04, reported: "Failed to fetch" on Add video
        // from CASV; the helper's log showed the page dropping the Reel's read part-way, 57 MB). A
        // CASV file is read in pieces into the page's memory (casvRead: no 57 MB Blob, one retry),
        // uploaded the way a video background is (dsPutBig), and let go before the next one starts.
        // A failure says which step and which file, and how far it got.
        const bytes = {}, f = {}; let th = { thumb: '', dur: 0 }, casv = '', proj = '', projBytes = 0;
        const step = async (what, fn) => { try { return await fn(); } catch (e) { if (e && e.step) throw e; throw Object.assign(new Error(what + ' failed: ' + vdaWhy(e) + '.'), { step: 1 }); } };
        if (own) {
          th = info['9x16'] && info['9x16'].thumb ? info['9x16'] : await vidThumb(files['9x16'], true);
          if (th.w && th.h && th.w >= th.h) throw new Error('The file chosen as the Reel 9:16 is not a tall video. Check the two files are the right way round.');
        } else {
          try { th = await vidThumb(new Blob([await casvRead(o.id, 'poster', 'poster')], { type: 'image/jpeg' }), false); } catch (er) { th = { thumb: '', dur: 0 }; }
          th.dur = o.dur || th.dur; casv = o.id;
        }
        st('Opening the ad set’s Video folder…', false);
        const folder = await step('Opening the ad set’s Video folder on Drive', () => dsFolder(rs.folder, 'Video')), base = dsSafe(title);
        st('Keep this tab open until it’s done.', false);
        for (const k of ['9x16', '1x1']) {
          let data = files[k];
          if (!own) {
            row(k, 'run', 'taking it from the Video Studio');
            data = await casvRead(o.id, k, VID_SIZE[k], (n, t) => row(k, 'run', (t ? vdaMB(n) + ' of ' + vdaMB(t) : vdaMB(n)) + ' · from the Video Studio'));
            if (k === '9x16' && !th.thumb) { try { th = Object.assign(await vidThumb(new Blob([data], { type: 'video/mp4' }), true), { dur: o.dur }); } catch (er) {} }
          }
          const n = data.size != null ? data.size : data.byteLength;
          row(k, 'run', vdaMB(n) + ' · uploading to Drive');
          try { f[k] = (await dsPutBig(folder, base + '_' + k + '.mp4', data, 'video/mp4')).id; }
          catch (e) { row(k, 'bad', 'not uploaded'); throw Object.assign(new Error('Uploading the ' + VID_SIZE[k] + ' to Drive failed: ' + vdaWhy(e) + '. Try again; the file is still in the Video Studio.'), { step: 1 }); }
          bytes[k] = n; data = null;
          delete VID_BLOBS[f[k]];
          row(k, 'done', vdaMB(n) + ' · uploaded');
        }
        // THE PROJECT GOES WITH IT (2026-11-16): CASV's one-file project (.casv: the project and its
        // media) is saved beside the two videos. If it cannot be saved the video is still added.
        if (o && o.project) {
          try {
            row('proj', 'run', 'taking it from the Video Studio');
            let pb = await casvRead(o.id, 'project', 'Video Studio project', (n, t) => row('proj', 'run', (t ? vdaMB(n) + ' of ' + vdaMB(t) : vdaMB(n)) + ' · from the Video Studio'));
            projBytes = pb.byteLength;
            row('proj', 'run', vdaMB(projBytes) + ' · uploading to Drive');
            proj = (await dsPutBig(folder, base + '.casv', pb, 'application/octet-stream')).id; pb = null;
            row('proj', 'done', vdaMB(projBytes) + ' · saved');
          } catch (er) { proj = ''; projBytes = 0; row('proj', 'skip', 'not saved (' + vdaWhy(er) + '); the video is still added'); }
        }
        st('Saving…', false);
        const r = await step('Saving the video to the ad set', () => api('rsvideo', { id }, { by, act: 'add', v: { id: rep ? rep.id : '', title, aud: au.value, dur: th.dur, f, bytes, casv: casv || (rep && rep.casv) || '', thumb: th.thumb, proj, projBytes } }));
        busy = false; close(); if (after) after(r.rs);
      } catch (er) {
        busy = false; ctl.forEach(x => { x.disabled = false; }); go.textContent = rep ? 'Replace video' : 'Add video';
        unprog(); drawOut(); st(er.message || String(er));
      }
    });
    setSrc('casv'); drawOut(); drawSlot('9x16'); drawSlot('1x1');
    setTimeout(() => ti.focus(), 0);
  }
  // UPLOAD A DESIGN MADE OUTSIDE CAS (2026-12-04, by request). One window, built like Add video:
  // a name, then one drop slot per Meta shape (Feed 1:1, Portrait 3:4, Story 9:16, Horizontal
  // 1.91:1) taking a PNG or JPG, each with its animated MP4 where Meta plays one (1:1 and 9:16).
  // A shape that is not the slot's ratio is said, not refused. Then a checklist while it saves
  // (op rsext). `cell`: where a new one goes { market, aud, lang, phase }; `it`: the outside
  // design whose files are replaced (they are read first, and shown as they are on Drive).
  const EXT_AN = { sq: 1, st: 1 };
  const EXT_TAG = '<em class="rvd-xt" title="Uploaded as finished images; there is no CAS project behind it">Made outside CAS</em>';
  const EXT_UP = '<svg class="rva-i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + 'M10 16h4c.55 0 1-.45 1-1v-5h1.59c.89 0 1.34-1.08.71-1.71L12.71 3.7a.996.996 0 0 0-1.41 0L6.71 8.29c-.63.63-.19 1.71.7 1.71H9v5c0 .55.45 1 1 1zm-4 2h12c.55 0 1 .45 1 1s-.45 1-1 1H6c-.55 0-1-.45-1-1s.45-1 1-1z' + '"/></svg>';
  let extCssDone = false;
  function extCss() {
    vidCss(); if (extCssDone) return; extCssDone = true;
    const s = document.createElement('style'); s.id = 'xda-css';
    s.textContent = `
.xda-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.xda-g .vda-sl{min-height:176px;cursor:default}
.xda-g .vda-sl:hover{background:none}
.xda-g .vda-sl.over,.xda-g .vda-sl:has(.xda-pk:hover){background:var(--ps-fill)}
.xda-pk{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px 12px;text-align:center;cursor:pointer}
.xda-pk>b{font:400 14px/1.2 var(--ps-font);color:var(--ps-ink)}
.xda-pk>s{text-decoration:none;font:400 12px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.xda-pk u{color:var(--ps-ink);text-underline-offset:2px}
.xda-g .vda-sv{padding:0}
.xda-g .vda-sl.on .vda-sv{padding:12px}
.xda-sh{display:block;border:1.5px solid var(--ps-dim);border-radius:4px;box-sizing:border-box}
.xda-sh-sq{width:44px;height:44px}.xda-sh-pt{width:39px;height:52px}.xda-sh-st{width:30px;height:53px}.xda-sh-ls{width:62px;height:32px}
.xda-g .vda-th{min-height:72px;max-height:96px}
.xda-g .vda-th img{object-fit:contain}
.xda-mt{display:block;font:400 12px/1.35 var(--ps-font);color:var(--ps-ink-2);font-variant-numeric:tabular-nums}
.xda-wn{display:block;font:400 12px/1.35 var(--ps-font);color:var(--ps-warn-ink,var(--ps-ink))}
.xda-wn::before{content:'';display:inline-block;width:6px;height:6px;margin:0 6px 1px 0;border-radius:50%;background:var(--ps-warn,#F3793C);vertical-align:middle}
.xda-ac{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px}
.xda-ln{padding:0;border:none;background:none;font:400 12px/1.4 var(--ps-font);color:var(--ps-ink);text-decoration:underline;text-underline-offset:2px;cursor:pointer}
.xda-ln:hover{color:var(--ps-link,var(--ps-ink))}
.xda-an{display:flex;align-items:center;gap:6px;min-width:0;padding-top:8px;border-top:1px solid var(--ps-hair);font:400 12px/1.35 var(--ps-font);color:var(--ps-ink-2)}
.xda-an svg{flex:none;fill:currentColor}
.xda-an b{font-weight:400;color:var(--ps-ink)}
.xda-ok-w{background:var(--ps-warn,#F3793C)!important}
.xda-ex{display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border-radius:6px;background:var(--ps-fill);color:var(--ps-ink-2);font:500 11px/1.2 var(--ps-font);letter-spacing:.02em}
@media (max-width:520px){.xda-g{grid-template-columns:minmax(0,1fr)}}
`;
    document.head.appendChild(s);
  }
  // a small picture of the design for its tile on Tracker (the first shape there is)
  async function extThumb(blob) {
    const bmp = await createImageBitmap(blob), k = Math.min(1, 320 / bmp.height);
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    return c.toDataURL('image/jpeg', .8);
  }
  const extOff = (k, w, h) => !!(w && h && Math.abs(w / h - EXT_RATIO[k]) / EXT_RATIO[k] > .03);
  const extKB = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB';
  async function extAdd(id, rs, by, after, cell, it) {
    extCss();
    const c0 = it || cell, where = [phMulti(rs) ? phN(it ? phOf(rs, it) : cell.phase) : '', c0.market, c0.aud, DS_LANG[c0.lang] || 'English'].filter(Boolean).join(' · ');
    const cur = {}, files = {}, mp4s = {}, drop = new Set(), dropMp4 = new Set(), urls = [];
    let busy = false, name = '';
    const slot = k => '<div class="vda-sl" data-slot="' + k + '">' +
      '<input type="file" class="vda-fi" id="xda-f-' + k + '" accept="image/png,image/jpeg,.png,.jpg,.jpeg" data-file="' + k + '" aria-label="' + esc(EXT_LABEL[k]) + ' image">' +
      (EXT_AN[k] ? '<input type="file" class="vda-fi" id="xda-m-' + k + '" accept="video/mp4,.mp4" data-mp4="' + k + '" aria-label="' + esc(EXT_LABEL[k]) + ' animated MP4">' : '') +
      '<div class="vda-sv"></div></div>';
    const el = document.createElement('div'); el.className = 'shl-dlg';
    el.innerHTML = '<div class="shl-dlg-c vda" role="dialog" aria-modal="true" aria-labelledby="vda-t">' +
      '<div class="vda-h"><span class="vda-ic">' + vdaI('up', 22) + '</span><div class="vda-tt"><h2 id="vda-t">' + (it ? 'Replace the files' : 'Upload a design') + '</h2>' +
      '<span>' + esc(where + ' · made outside CAS') + '</span></div>' +
      '<button type="button" class="vda-x" data-x="1" aria-label="Close">' + ico('x') + '</button></div>' +
      '<div class="vda-b">' +
      '<div class="vda-flds" data-edit style="grid-template-columns:minmax(0,1fr)"><label class="vda-f"><span>Name</span><input class="p-in" data-f="name" maxlength="80" autocomplete="off" placeholder="Name the design"></label></div>' +
      '<div class="xda-g" data-edit>' + EXT_SK.map(slot).join('') + '</div>' +
      '<div class="vda-prog" data-prog hidden></div>' +
      '</div>' +
      '<div class="vda-ft"><p class="shl-st vda-st" aria-live="polite"></p><button type="button" class="p-ghost" data-x="1">Cancel</button>' +
      '<button type="button" class="p-btn" data-go="1">' + (it ? 'Save the files' : 'Upload design') + '</button></div></div>';
    document.body.appendChild(el);
    const $ = q => el.querySelector(q), nm = $('[data-f="name"]'), go = $('[data-go]');
    const close = () => { if (busy) return; urls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }); el.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = e => { if (e.key === 'Escape' && el.isConnected) { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    const has = k => !!(files[k] || (cur[k] && !drop.has(k)));
    let msg = '', bad = false;
    const hint = () => {
      const n = EXT_SK.filter(has).length;
      return !n ? 'Add the shapes this ad runs in. Each is a PNG or JPG.' : n + (n === 1 ? ' shape' : ' shapes') + ' · saved in the audience’s Drive folder';
    };
    const changed = () => !it || Object.keys(files).length || Object.keys(mp4s).length || drop.size || dropMp4.size || nm.value.replace(/\s+/g, ' ').trim() !== name;
    const foot = () => {
      const p = $('.shl-st'); p.textContent = msg || hint(); p.classList.toggle('bad', !!msg && bad);
      if (!busy) go.disabled = !EXT_SK.some(has) || !changed();
    };
    const st = (t, b) => { msg = t || ''; bad = !!t && b !== false; foot(); };
    const draw = k => {
      const box = $('[data-slot="' + k + '"]'), f = files[k], c = !f && !drop.has(k) ? cur[k] : null, on = !!(f || c);
      box.classList.toggle('on', on);
      if (!on) {
        box.querySelector('.vda-sv').innerHTML = '<label class="xda-pk" for="xda-f-' + k + '"><span class="xda-sh xda-sh-' + k + '"></span><b>' + esc(EXT_LABEL[k]) + '</b><s>Drop a PNG or JPG<br>or <u>choose a file</u></s></label>';
        return;
      }
      const w = f ? f.w : c.w, h = f ? f.h : c.h, off = extOff(k, w, h), m = mp4s[k] ? { size: mp4s[k].size } : c && c.mp4 && !dropMp4.has(k) ? { size: c.mp4Bytes, was: 1 } : f && cur[k] && cur[k].mp4 && !dropMp4.has(k) ? { size: cur[k].mp4Bytes, was: 1 } : null;
      box.querySelector('.vda-sv').innerHTML = '<span class="vda-top"><b>' + esc(EXT_LABEL[k]) + '</b><span class="vda-ok' + (off ? ' xda-ok-w' : '') + '" title="' + (off ? 'Not the shape Meta expects here' : 'Ready') + '">' + (off ? '' : vdaI('ok', 14)) + '</span></span>' +
        '<span class="vda-th">' + ((f || c).url ? '<img src="' + esc((f || c).url) + '" alt="">' : '') + '</span>' +
        '<span class="vda-fn"><span>' + esc(f ? f.file.name : c.name) + '</span>' +
        '<span class="xda-mt">' + esc([w && h ? w + ' × ' + h : '', extKB(f ? f.file.size : c.bytes), f ? '' : 'on Drive'].filter(Boolean).join(' · ')) + '</span>' +
        (off ? '<span class="xda-wn">Not ' + esc(EXT_LABEL[k].split(' ').pop()) + '. Meta may crop it</span>' : '') +
        '<span class="xda-ac"><label class="xda-ln" for="xda-f-' + k + '">Change</label><button type="button" class="xda-ln" data-rm="' + k + '">Remove</button></span></span>' +
        (EXT_AN[k] ? '<span class="xda-an">' + vdaI('cam', 16) + (m ? '<b>Animated</b> · ' + esc(extKB(m.size)) + ' · <button type="button" class="xda-ln" data-rmmp4="' + k + '">Remove</button>'
          : '<label class="xda-ln" for="xda-m-' + k + '">Add the animated MP4</label>') + '</span>' : '');
    };
    const drawAll = () => { EXT_SK.forEach(draw); foot(); };
    const takeImg = async (k, f) => {
      if (!f) return;
      if (!/^image\/(png|jpeg)$/.test(f.type) && !/\.(png|jpe?g)$/i.test(f.name)) return st('Choose a PNG or JPG for the ' + EXT_LABEL[k] + '.');
      let w = 0, h = 0; try { const b = await createImageBitmap(f); w = b.width; h = b.height; b.close && b.close(); } catch (e) { return st('That file could not be read as an image.'); }
      const u = URL.createObjectURL(f); urls.push(u);
      files[k] = { file: f, w, h, url: u }; drop.delete(k); st(''); draw(k); foot();
      if (extOff(k, w, h)) st('The ' + EXT_LABEL[k] + ' is ' + w + ' × ' + h + ', not ' + EXT_LABEL[k].split(' ').pop() + '. It can still be uploaded.', false);
    };
    const takeMp4 = (k, f) => {
      if (!f) return;
      if (!EXT_AN[k]) return st('Meta plays animated ads in the Feed 1:1 and Story 9:16 only.');
      if (!/\.mp4$/i.test(f.name) && f.type !== 'video/mp4') return st('Choose an MP4 for the animated ' + EXT_LABEL[k] + '.');
      if (!has(k)) return st('Add the ' + EXT_LABEL[k] + ' image first; the animated MP4 goes with it.');
      mp4s[k] = f; dropMp4.delete(k); st(''); draw(k); foot();
    };
    el.addEventListener('change', e => {
      const i = e.target.closest('input[type=file]'); if (!i) return;
      const f = i.files[0]; i.value = '';
      if (i.dataset.file) takeImg(i.dataset.file, f); else if (i.dataset.mp4) takeMp4(i.dataset.mp4, f);
    });
    nm.addEventListener('input', () => foot());
    el.querySelectorAll('[data-slot]').forEach(box => {
      box.addEventListener('dragover', e => { if (busy) return; e.preventDefault(); box.classList.add('over'); });
      box.addEventListener('dragleave', () => box.classList.remove('over'));
      box.addEventListener('drop', e => {
        e.preventDefault(); box.classList.remove('over'); if (busy) return;
        const f = e.dataTransfer.files[0]; if (!f) return;
        if (/\.mp4$/i.test(f.name) || f.type === 'video/mp4') takeMp4(box.dataset.slot, f); else takeImg(box.dataset.slot, f);
      });
    });
    const prog = rows => {
      el.querySelectorAll('[data-edit]').forEach(x => { x.hidden = true; });
      const box = $('[data-prog]'); box.hidden = false;
      const k0 = EXT_SK.find(has), th = k0 ? (files[k0] || cur[k0]).url : '';
      box.innerHTML = '<div class="vda-sum"><span class="vda-po" style="width:52px;height:52px">' + (th ? '<img src="' + esc(th) + '" alt="">' : '') + '</span><span class="vda-tx"><b>' + esc(nm.value.trim()) + '</b>' +
        '<s>' + esc(where) + '</s></span></div>' +
        '<ul class="vda-rows" aria-live="polite">' + rows.map(r => '<li data-row="' + r.k + '" data-s="wait"><span class="vda-dot">' + vdaI('ok', 14) + '</span><b>' + esc(r.t) + '</b><s>' + esc(r.s || '') + '</s><span class="vda-bar"><i></i></span></li>').join('') + '</ul>';
      $('#vda-t').textContent = it ? 'Saving the files' : 'Uploading the design';
    };
    const row = (k, s, t) => { const li = $('[data-row="' + k + '"]'); if (!li) return; li.dataset.s = s; if (t != null) li.querySelector('s').textContent = t; };
    const unprog = () => { el.querySelectorAll('[data-edit]').forEach(x => { x.hidden = false; }); $('[data-prog]').hidden = true; $('#vda-t').textContent = it ? 'Replace the files' : 'Upload a design'; };
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.x) return close();
      if (b.dataset.rm) { const k = b.dataset.rm; delete files[k]; delete mp4s[k]; if (cur[k]) drop.add(k); st(''); draw(k); foot(); return; }
      if (b.dataset.rmmp4) { const k = b.dataset.rmmp4; delete mp4s[k]; if (cur[k] && cur[k].mp4) dropMp4.add(k); st(''); draw(k); foot(); return; }
      if (!b.dataset.go) return;
      const title = nm.value.replace(/\s+/g, ' ').trim();
      if (!title) { st('Name the design.'); nm.focus(); return; }
      if (!EXT_SK.some(has)) return st('Add at least one shape.');
      const rows = [];
      EXT_SK.forEach(k => { if (files[k]) rows.push({ k, t: EXT_LABEL[k], s: extKB(files[k].file.size) }); if (mp4s[k]) rows.push({ k: k + 'm', t: EXT_LABEL[k] + ' animated', s: extKB(mp4s[k].size) }); });
      rows.push({ k: 'save', t: 'The ad set', s: '' });
      const ctl = el.querySelectorAll('button,input'); ctl.forEach(x => { x.disabled = true; });
      busy = true; go.textContent = it ? 'Saving…' : 'Uploading…';
      prog(rows); st('Keep this tab open until it’s done.', false);
      let run = '';
      const onProg = t => {
        const k = EXT_SK.find(x => t.indexOf(EXT_LABEL[x]) === 0), key = /^Saving/.test(t) ? 'save' : k ? k + (/ animated /.test(t) ? 'm' : '') : '';
        if (!key || key === run) return;
        if (run) row(run, 'done', null);
        run = key; row(key, 'run', null);
      };
      try {
        const k0 = EXT_SK.find(has), tb = files[k0] ? files[k0].file : await dsClipGet(cur[k0].f);
        let thumb = ''; try { thumb = await extThumb(tb); } catch (er) {}
        const body = {};
        EXT_SK.forEach(k => {
          if (files[k]) body[k] = { img: files[k].file, w: files[k].w, h: files[k].h };
          if (mp4s[k]) (body[k] = body[k] || {}).mp4 = mp4s[k];
          else if (dropMp4.has(k)) (body[k] = body[k] || {}).dropMp4 = 1;
        });
        const r = await api('rsext', { id }, Object.assign({ by, name: title, files: body, drop: [...drop], thumb, onProg }, it ? { sid: it.sid } : { cell }));
        if (run) row(run, 'done', null);
        row('save', 'done', 'saved');
        busy = false; close(); if (after) after(r.rs, r.sid);
      } catch (er) {
        busy = false; ctl.forEach(x => { x.disabled = false; }); go.textContent = it ? 'Save the files' : 'Upload design';
        unprog(); st(er.message || String(er));
      }
    });
    if (it) {
      // what is on Drive now, read first
      nm.value = name = ''; go.disabled = true; st('Reading the files on Drive…', false);
      try {
        const d = await api('get', { id, p: it.sid }), xf = (d.ext && d.ext.files) || {};
        nm.value = name = (d.ext && d.ext.name) || '';
        EXT_SK.forEach(k => { if (xf[k] && xf[k].f) cur[k] = Object.assign({}, xf[k]); });
        st(''); drawAll();
        await Promise.all(EXT_SK.filter(k => cur[k]).map(async k => { try { const u = URL.createObjectURL(await dsClipGet(cur[k].f)); urls.push(u); cur[k].url = u; draw(k); } catch (er) {} }));
      } catch (er) { st(er.message || String(er)); }
    } else drawAll();
    setTimeout(() => nm.focus(), 0);
  }
  // PLAY, COMMENT, DOWNLOAD. Anyone on the ad set comments; the designer replaces or removes.
  // `role`: the review link's own role (the PM / content team window, where no account role is
  // known); without it the signed-in account's role decides.
  function vidOpen(id, rs, vid, by, after, role) {
    vidCss();
    let v = vidList(rs).find(x => x.id === vid); if (!v) return;
    let size = v.f['9x16'] ? '9x16' : '1x1', changed = false, told = '';
    // 'ro' (2026-11-18): a view-only role plays it and reads the comments; no download, no comment
    const ro = role === 'ro' || viewOnly();
    const can = !ro && (role ? role === 'dd' && vidCan() : vidCan()), isPm = role ? role === 'pm' : accRole() === 'pm', urls = {};
    let em = ''; try { em = (window.providentAccess.now().email || '').toLowerCase(); } catch (e) {}
    const el = document.createElement('div'); el.className = 'shl-dlg vdo-dlg';
    el.innerHTML = '<div class="shl-dlg-c vdo" role="dialog" aria-modal="true" aria-labelledby="vdo-t">' +
      '<div class="vdo-h"><h2 id="vdo-t"></h2><span data-meta></span><button type="button" class="p-ghost vdo-x" data-x="1">Close</button></div>' +
      '<div class="vdo-b"><div class="vdo-l">' +
      '<div class="p-tabs" role="radiogroup" aria-label="Size" data-sz></div>' +
      '<div class="vdo-stage"><video playsinline controls preload="auto"' + (ro ? ' controlslist="nodownload noremoteplayback" disablepictureinpicture oncontextmenu="return false"' : '') + '></video><p data-wait>Loading the video…</p></div>' +
      '<div class="vdo-tl" data-tl title="Click to move to that moment. The numbered pins are comments."><i></i></div>' +
      (ro ? '' : '<div class="vdo-dl"><button type="button" class="p-ghost" data-vdl="9x16">Download Reel 9:16</button><button type="button" class="p-ghost" data-vdl="1x1">Download Square 1:1</button><button type="button" class="p-ghost" data-vdl="both" title="The Reel 9:16 and the Square 1:1 in one zip">Download both</button></div>') +
      '</div><div class="vdo-r"><h3>Comments <s data-n></s></h3>' +
      (ro ? '' : '<form class="vdo-new"><span data-at>Comment at 0:00</span><textarea class="p-in" rows="2" maxlength="600" placeholder="What should change at this moment?" aria-label="Comment"></textarea><div><button type="submit" class="p-btn">Add comment</button></div></form>') +
      '<ol class="vdo-notes"></ol><p class="shl-st" aria-live="polite"></p>' +
      (can ? '<div class="vdo-own">' + (v.proj ? '<button type="button" class="p-ghost" data-proj="1" title="Sends the saved project and its media from this ad set’s Drive folder to the Video Studio on this computer">Open in Video Studio</button>' : '') + '<button type="button" class="p-ghost" data-rep="1">Replace video</button><button type="button" class="p-ghost" data-rm="1">Remove</button></div>' : '') +
      '</div></div></div>';
    document.body.appendChild(el);
    const $ = q => el.querySelector(q), vd = $('video'), tl = $('[data-tl]'), ta = $('textarea');
    const st = (t, bad) => { const p = $('.shl-st'); p.textContent = t || ''; p.classList.toggle('bad', !!t && bad !== false); };
    const dur = () => (isFinite(vd.duration) && vd.duration) || v.dur || 1;
    // the designer's own computer hears about every comment, so CASV can pin them on its timeline
    const push = () => {
      if (!can || !v.casv) return;
      fetch(CASV_AT() + '/api/outbox/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: v.casv, notes: (v.notes || []).map(n => ({ t: n.t, text: n.text, by: n.by, done: !!n.done })) }) })
        .then(r => { if (r.ok) { lsSet('provident-casv-seen', '1'); told = 'The comments are pinned on the Video Studio’s timeline on this computer.'; if (!$('.shl-st').textContent) st(told, false); } }).catch(() => {});
    };
    const draw = () => {
      const all = v.notes || [], open = all.filter(n => !n.done).length;
      $('#vdo-t').textContent = v.title;
      $('[data-meta]').textContent = [vidT(v.dur), v.aud || 'All audiences', 'Added ' + dayS(v.at) + ' by ' + v.by, v.n > 1 ? 'version ' + v.n : ''].filter(Boolean).join(' · ');
      $('[data-sz]').innerHTML = ['9x16', '1x1'].filter(k => v.f[k]).map(k => '<button type="button" role="radio" aria-checked="' + (size === k) + '" data-size="' + k + '"' + (size === k ? ' data-on="1"' : '') + '>' + VID_SIZE[k] + '</button>').join('');
      el.querySelectorAll('[data-vdl]').forEach(b => { b.hidden = b.dataset.vdl === 'both' ? !(v.f['9x16'] && v.f['1x1']) : !v.f[b.dataset.vdl]; });
      $('[data-n]').textContent = all.length ? open + ' open of ' + all.length : '';
      tl.querySelectorAll('button').forEach(b => b.remove());
      all.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1; b.dataset.seek = n.t; if (n.done) b.dataset.done = '1'; b.style.left = Math.min(100, n.t / dur() * 100) + '%'; b.title = vidT(n.t) + ' · ' + n.by + ': ' + n.text; b.setAttribute('aria-label', 'Comment ' + (i + 1) + ' at ' + vidT(n.t)); tl.appendChild(b); });
      $('.vdo-notes').innerHTML = all.length ? all.map((n, i) => '<li' + (n.done ? ' data-done="1"' : '') + '><button type="button" class="vdo-nt" data-seek="' + n.t + '" title="Go to this moment"><b>' + (i + 1) + '</b>' + vidT(n.t) + ' · ' + esc(n.by) + '<s>' + (n.done ? 'Done' : esc(ago(n.at))) + '</s></button><p>' + esc(n.text) + '</p>' +
        (ro ? '' : '<div class="vdo-na"><button type="button" data-done="' + esc(n.id) + '" data-to="' + (n.done ? '0' : '1') + '">' + (n.done ? 'Reopen' : 'Mark done') + '</button>' + (can || (em && n.em === em) ? '<button type="button" data-del="' + esc(n.id) + '">Delete</button>' : '') + '</div>') + '</li>').join('')
        : '<li class="vdo-empty" style="box-shadow:none;padding:0">' + (ro ? 'No comments yet.' : 'No comments yet. Play the video, pause where something should change, and write it above.') + '</li>';
    };
    const load = async () => {
      const k = size, w = $('[data-wait]'); w.hidden = false; w.textContent = 'Loading the video…'; vd.removeAttribute('src'); vd.load();
      try { if (!urls[k]) urls[k] = URL.createObjectURL(await vidBlob(v.f[k])); if (k !== size) return; const at = vd.currentTime || 0; vd.src = urls[k]; vd.currentTime = at; w.hidden = true; }
      catch (er) { w.textContent = er.gdAuth ? 'Sign in with Google to play this video.' : 'The video could not be read from the ad set’s Drive folder.'; }
    };
    const call = async body => {
      st('Saving…', false);
      try { const r = await api('rsvideo', { id }, Object.assign({ by, vid: v.id, em }, body)); rs = r.rs; v = vidList(rs).find(x => x.id === vid) || v; changed = true; st(''); draw(); push(); return true; }
      catch (er) { st(er.message || String(er)); return false; }
    };
    const tick = () => { tl.firstElementChild.style.width = Math.min(100, vd.currentTime / dur() * 100) + '%'; const at = $('[data-at]'); if (at) at.textContent = 'Comment at ' + vidT(vd.currentTime); };
    vd.addEventListener('timeupdate', tick); vd.addEventListener('seeked', tick); vd.addEventListener('loadedmetadata', draw);
    const close = () => { try { vd.pause(); } catch (e) {} Object.keys(urls).forEach(k => URL.revokeObjectURL(urls[k])); el.remove(); if (changed && after) after(rs); };
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    tl.addEventListener('click', e => { if (e.target.closest('button')) return; const r = tl.getBoundingClientRect(); vd.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur(); });
    if (!ro) $('.vdo-new').addEventListener('submit', async e => {
      e.preventDefault(); const text = ta.value.trim(); if (!text) { st('Write the comment first.'); ta.focus(); return; }
      try { vd.pause(); } catch (er) {}
      if (await call({ act: 'note', t: vd.currentTime || 0, text })) ta.value = '';
    });
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.dataset.x) return close();
      if (b.dataset.size) { size = b.dataset.size; draw(); return load(); }
      if (b.dataset.seek != null) { vd.currentTime = +b.dataset.seek; try { vd.pause(); } catch (er) {} return; }
      if (ro) return;
      if (b.dataset.done) return void call({ act: 'notedone', nid: b.dataset.done, done: b.dataset.to === '1' });
      if (b.dataset.del) { if (window.confirm('Delete this comment?')) call({ act: 'noterm', nid: b.dataset.del }); return; }
      if (b.dataset.vdl) {
        const k = b.dataset.vdl, was = b.textContent; b.disabled = true; b.textContent = 'Preparing…';
        try {
          // BOTH SIZES AT ONCE (2026-11-23, by request): one zip of the Reel and the Square
          const both = k === 'both', blob = both ? StudioBase.prototype.zip.call(StudioBase.prototype, await Promise.all(['9x16', '1x1'].map(async z => ({ name: dsSafe(v.title) + '_' + z + '.mp4', data: new Uint8Array(await (await vidBlob(v.f[z])).arrayBuffer()) }))))
            : await vidBlob(v.f[k]);
          const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = dsSafe(v.title) + (both ? '.zip' : '_' + k + '.mp4');
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
          if (isPm) api('rsvideo', { id }, { by, vid: v.id, act: 'dl', size: k }).then(() => { changed = true; }).catch(() => {});
        } catch (er) { st('That file could not be read from Drive.'); }
        b.disabled = false; b.textContent = was; return;
      }
      if (b.dataset.proj) {
        // the project file travels Drive -> this page -> the Video Studio's local server, which asks
        // before it replaces what is open there
        const was = b.textContent; b.disabled = true; b.textContent = 'Preparing…';
        try {
          st('Reading the project from the ad set’s Drive folder…', false);
          const pb = await (await dsFetch('/drive/v3/files/' + v.proj + '?alt=media&supportsAllDrives=true')).blob();
          st('Sending it to the Video Studio (' + Math.max(1, Math.round(pb.size / 1048576)) + ' MB)…', false);
          let r = null;
          try { r = await fetch(CASV_AT() + '/api/outbox/back?id=' + (v.casv || 'p' + Date.now().toString(36)) + '&title=' + encodeURIComponent(v.title), { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: pb }); } catch (er) {}
          if (!r || !r.ok) st('The Video Studio is not running on this computer. Start it, then press Open in Video Studio again.');
          else { lsSet('provident-casv-seen', '1'); st('The project is waiting in the Video Studio on this computer. Switch to it and press Open it.', false); }
        } catch (er) { st(er.gdAuth ? 'Sign in with Google to read the project.' : 'The project could not be read from the ad set’s Drive folder.'); }
        b.disabled = false; b.textContent = was; return;
      }
      if (b.dataset.rep) { const was = v; close(); return vidAdd(id, rs, by, after, was); }
      if (b.dataset.rm && window.confirm(VID_RM_Q(v))) { if (await call({ act: 'rm' })) close(); }
    });
    draw(); load(); push();
    setTimeout(() => { const x = $('.vdo-x'); if (x) x.focus(); }, 0);
  }
  // LIKENESS ON STATUS (2026-11-25): the pairs are worked out off the page's own read (d.proj: each
  // design's summary and preview) once per change, then the page is drawn again
  AV.simOf = function (d) {
    if (!d || !d.rs || !d.proj || d.part) return this._sim && d && this._sim.id === d.id ? this._sim.res : null;
    const key = d.id + ':' + Object.keys(d.proj).sort().map(k => { const p = d.proj[k] || {}, t = p.thumb || ''; return k + JSON.stringify((p.sum || {}).sim || '') + t.length + t.slice(-24); }).join('|') + JSON.stringify((d.rs.items || []).map(x => [x.sid, x.aud, x.market, x.lang, x.phase]));
    if (this._sim && this._sim.key === key) return this._sim.res;
    const was = this._sim && this._sim.id === d.id ? this._sim.res : null;
    this._sim = { key, id: d.id, res: was };
    simPairs(d.rs, d.proj).then(res => {
      if (!this._sim || this._sim.key !== key) return;
      this._sim.res = res;
      if (this.det && this.det.id === d.id && this.el && document.body.contains(this.el)) this.draw();
    }).catch(() => {});
    return was;
  };
  // A card's Variety row: how many genuinely different designs it holds, then each pair over the
  // line, opening to both previews and what to change. Nothing until there are two designs to compare.
  AV.simRow = function (sim, rs, proj, tab, g) {
    const vr = sim && g.market && sim.groups[tab + '|' + g.market + '|' + g.root];
    if (!vr || !vr.pairs.length) return '';
    const own = vr.items.length, k = simDistinct(vr), bad = vr.pairs.filter(p => p.n >= SIM_LINE);
    const head = own > 1 ? (k === own ? own + ' distinct designs' : k + ' distinct of ' + own + ' designs') : '1 design';
    const fix = p => { const w = p.why.join(' '), ch = [];
      if (/photo/.test(w)) ch.push('the photo'); if (/layout|looks/.test(w)) ch.push('the layout'); if (/angle|headline/.test(w)) ch.push('the angle');
      return ch.length ? ' Change ' + ch.join(', ').replace(/, ([^,]*)$/, ' or $1') + ' of one of them.' : ''; };
    const th = it => '<span class="rvd-vpi">' + ((proj[it.sid] || {}).thumb ? '<img src="' + esc(proj[it.sid].thumb) + '" alt="">' : '') + '<s>' + esc(simName(rs, it)) + (phOf(rs, it) !== tab ? ' · ' + esc(phN(phOf(rs, it))) : '') + '</s></span>';
    const rows = bad.map(p => '<details class="rvd-vp"><summary><b>' + p.n + '%</b>' + esc(simName(rs, p.a, p.b) + ' and ' + simName(rs, p.b, p.a)) + ' look alike</summary>' +
      '<div class="rvd-vpb"><span class="rvd-vpt">' + th(p.a) + th(p.b) + '</span><p>' + esc((p.why.length ? p.why.join(', ').replace(/^./, c => c.toUpperCase()) + '. ' : '') +
        'Meta shows ads over ' + SIM_LINE + '% alike to the same people, so one of them buys no new reach.' + fix(p)) + '</p></div></details>').join('');
    // within the card, then against the phase before (a refresh that looks like what it refreshes)
    const bIn = bad.filter(p => !p.cross).length, bX = bad.length - bIn, prevPh = bX ? phN(phOf(rs, bad.find(p => p.cross).b)) : '';
    const tail = !bad.length ? ' · none over ' + SIM_LINE + '% alike'
      : (bIn ? ' · ' + bIn + (bIn === 1 ? ' pair' : ' pairs') + ' over ' + SIM_LINE + '% alike' : '') + (bX ? ' · ' + bX + (bX === 1 ? ' match' : ' matches') + ' with ' + prevPh : '');
    return '<div class="rvd-vr"' + (bad.length ? ' data-bad="1"' : '') + '><p class="rvd-vrh" title="Likeness: our estimate of how alike the designs that run together are, from their preview, photo, layout and message. Meta treats ads over ' + SIM_LINE + '% alike as one.">' +
      '<i></i><b>Variety</b><s>' + esc(head + tail) + '</s></p>' + rows + '</div>';
  };
  AV.detHtml = function () {
    const d = this.det, back = '<button type="button" class="p-ghost rva-back" data-a="back">' + ico('back') + 'All campaigns</button>';
    if (!d) return back + '<p class="rva-wait">Reading the ad set…</p>';
    if (d.auth) return back + '<div class="rva-sign"><span><b>This ad set is stored on Google Drive.</b><s>Sign in with your Provident Google account to open it. Your account needs access to the ad set’s folder.</s></span><button type="button" class="p-btn" data-a="gsign">Sign in with Google</button></div>';
    const ro = viewOnly();
    if (d.error || d.gone) return back + '<p class="rva-err" role="alert">' + esc(d.error || (isDs(d.id) ? 'This ad set’s Ad set.json was not found in Google Drive, or your account has no access to its folder.' : 'This ad set has no record on the share store.')) + '</p>' + (ro ? '' : '<button type="button" class="rva-rm" data-a="rm">' + ico('del') + 'Remove from this list</button>');
    const rs = d.rs || {}, name = rs.name || 'Ad set';
    const drv = rs.drive || '', url = /^https?:\/\//.test(drv), proj = d.proj || {}, live = d.live || {};
    if (isOpen(rs)) return back + this.ticketHtml(d);
    // PHASES: a tab per package (Teaser, Launch, Ad Fatigue 01…); everything below the title is the
    // tab's own. Opens on the latest phase that has projects.
    const phs = phList(rs), allAuds = rsAuds(rs), tabs = this.phTabs || (this.phTabs = {});
    const used = phs.filter(k => allAuds.some(a => a.phase === k));
    const tab = phs.indexOf(tabs[d.id]) >= 0 ? tabs[d.id] : (used[used.length - 1] || phs[0]);
    this.curTab = tab;
    const auds = allAuds.filter(a => a.phase === tab), all = rsOverall(auds);
    const log = (d.log || []).concat((d.plog || []).filter(e => (e.changes || []).some(c => c.kind !== 'note')).map(e => Object.assign({}, e, { changes: (e.changes || []).map(c => Object.assign({}, c, { page: e.page + (c.page ? ' · ' + c.page : '') })) })))
      .sort((a, b) => b.at - a.at);
    const sizes = []; Object.keys(proj).forEach(s => ((proj[s].sum || {}).sizes || []).forEach(z => { if (sizes.indexOf(z) < 0) sizes.push(z); }));
    // REDESIGNED 2026-10-29. One header card says what the campaign is and where it stands (the
    // four steps as counts, the audiences still waiting); the audiences are the main column, a
    // row each; the links, details, brief and Drive location sit in a narrow column beside them.
    // Translation counts only the audiences that have an Arabic version (2026-11-03): an English-only
    // campaign read "Translation 1/1" with nothing ever translated
    // THE DESIGNS' ANIMATED BADGES (sid → true): the read's own map, and any project summary that has one
    const anM = Object.assign({}, d.anim || {}); Object.keys(proj).forEach(s => { if ((proj[s].sum || {}).anim) anM[s] = true; });
    // ALSO DELIVERS, COUNTED BY ITSELF (2026-12-04, by request: "shouldnt it be included here? then it
    // auto updates what deliverables are ready on this adset?"): under the four steps, Animated —
    // every started design's Animated version, English and Arabic where Arabic applies, off its
    // Animated badge or a hand mark for one animated outside PDS — and the campaign's one MVP video,
    // English only, done once the MVP video section holds a video. These replace the tick boxes
    // under each design ("Also to deliver", 27 Nov).
    const anC = auds.reduce((z, a) => { dlRows(rs, a, anM).filter(r => r.k === 'anim').forEach(r => r.cells.forEach(c => { if (!c.na) { z.n++; if (c.on) z.on++; } })); return z; }, { on: 0, n: 0 });
    const vOn = dlVid(rs) ? 1 : 0;
    const dlLi = (l, on, n, tip) => '<li data-i="3"' + (n && on === n ? ' data-done="1"' : '') + ' title="' + esc(tip) + '"><span><i></i>' + esc(l) + '</span><b>' + on + '<s>/' + n + '</s></b><em><s style="width:' + (n ? Math.round(on / n * 100) : 0) + '%"></s></em></li>';
    const alsoDl = auds.length ? '<div class="rvd-also"><span class="rvd-alk">Also delivers</span><ol class="rvd-steps">' +
      (anC.n ? dlLi('Animated', anC.on, anC.n, 'Each started design’s Animated version, in English and in Arabic where it has Arabic. Counted from its Animated badge; one animated outside PDS is marked from its ⋯ menu.') : '') +
      dlLi('MVP video · English', vOn, 1, 'One for the whole campaign, in English only. Counted once a video is in the MVP video section below.') + '</ol></div>' : '';
    const need = i => i === 2 ? auds.filter(a => !a.engOnly) : auds;
    const cnt = i => need(i).filter(a => a.steps[i].s === 'done').length;
    const cur = all.ready ? 4 : STEP_LABELS.findIndex((l, i) => cnt(i) < need(i).length);
    const steps = '<ol class="rvd-steps">' + STEP_LABELS.map((l, i) => { const n = need(i).length;
      return '<li data-i="' + i + '"' + (i === cur ? ' data-cur="1"' : '') + (n && cnt(i) === n ? ' data-done="1"' : '') + '>' +
      '<span><i></i>' + esc(l) + '</span><b>' + (auds.length && !n ? '<s>Not needed</s>' : cnt(i) + '<s>/' + n + '</s>') + '</b><em><s style="width:' + (n ? Math.round(cnt(i) / n * 100) : 0) + '%"></s></em></li>'; }).join('') + '</ol>' + alsoDl;
    const lr = accRole(), pmV = lr === 'pm' || lr === 'ct';
    // the tab already names the phase: a chip says only market · audience (· design · look)
    const audName = a => [a.market, a.aud].filter(Boolean).join(' · ') || 'Project';
    const waiting = auds.filter(a => !a.done);
    const lv = all.ready ? rsLive(rs) : null;
    const nowLine = lv ? '<p class="rvd-now" data-s="ready"><i></i>Launched ' + esc(dayS(lv.at)) + ' by ' + esc(lv.by) + '.</p>'
      : all.ready ? '<p class="rvd-now" data-s="ready"><i></i>Package ready since ' + esc(dayS(all.at)) + ' — performance marketing can download it.</p>'
      : !auds.length ? '<p class="rvd-now"><i></i>' + (rsCellsIn(rs, tab).length ? 'Nothing started' + (phs.length > 1 ? ' in ' + esc(phN(tab)) : '') + ' yet' + (ro ? '.' : ' — start each audience below.') : ro ? 'No projects yet.' : 'No projects yet — add the first one.') + '</p>'
        : '<p class="rvd-now"><span class="rvd-wk">Waiting on</span>' + waiting.map(a => { const i = a.steps.indexOf(a.now);
          const tip = esc(a.now.label + ' — ' + a.now.sub), in_ = '<i></i>' + esc(audName(a)) + '<s>' + esc(a.now.sub) + '</s>';
          return pmV ? '<span class="rvd-wc" data-i="' + i + '" title="' + tip + '">' + in_ + '</span>'
            : '<button type="button" class="rvd-wc" data-a="jump" data-k="' + esc(a.key) + '" data-i="' + i + '" title="' + tip + ' · shows it below">' + in_ + '</button>'; }).join('') + '</p>';
    const changed = modOf({ rs, mod: d.mod });
    const meta = [rs.by ? 'Created ' + dayS(rs.created) + ' by ' + rs.by : 'Created ' + dayS(rs.created), changed ? 'changed ' + ago(changed) : ''].filter(Boolean).join(' · ');
    const mk = [...new Set((rs.items || []).map(x => x.market).filter(Boolean))].join(', '), nP = (rs.items || []).length;
    const fx = [mk, nP ? nP + (nP === 1 ? ' project' : ' projects') + ' across ' + allAuds.length + (allAuds.length === 1 ? ' audience' : ' audiences') : '', sizes.join(', ')].filter(Boolean).join(' · ');
    const head = '<header class="rvd-h"><div class="rvd-hb">' +
      '<span class="rvd-th">' + (d.thumb ? '<img src="' + esc(d.thumb) + '" alt="">' : '') + '</span>' +
      '<div class="rvd-ht"><span class="rvd-k">' + esc(PRODUCT_NAME[rs.product] || 'Ad set') + brandHtml(d.brands) + '</span>' +
      '<h2>' + esc(name) + '</h2><p>' + pillHtml(all.ready, lv ? 'Launched' : '') + '<span>' + esc(meta) + '</span></p>' + (fx ? '<p class="rvd-fx">' + esc(fx) + '</p>' : '') + '</div>' +
      '<div class="rvd-ha">' + (() => {
        let r = null; try { r = window.providentAccess && window.providentAccess.now().role; } catch (e) {}
        const tk = rs.tok || {};
        if (r === 'ct' && tk.ct) return '<a class="p-btn" href="' + esc(rsLink(tk.ct)) + '" target="_blank" rel="noopener" title="Opens the words of every project beside its images, to check and approve">' + ico('ct') + (rsMine(rs) ? 'Check the copy' : 'Open the copy') + '</a>';
        if (r === 'pm' && tk.pm) return '<a class="p-btn" href="' + esc(rsLink(tk.pm)) + '" target="_blank" rel="noopener" title="Every project’s images, always the latest; download each audience when it is done">' + ico('pm') + 'Open the package</a>';
        return '';
      })() +
      (ro ? '<span class="rvd-ro" title="Your role follows ad sets: their designs, steps and activity. Nothing here can be changed or downloaded.">' + EYE + 'View only</span>'
        : (url ? '<a class="p-ghost" href="' + esc(drv) + '" target="_blank" rel="noopener">' + ico('ext') + 'Drive folder</a>' : '') +
      '<button type="button" class="p-ghost rvd-ic" data-a="settings" title="Ad set settings — name, product, deadline, brief, markets, audiences and Arabic" aria-label="Ad set settings">' + PICO.tune.replace('<svg', '<svg class="rva-i"') + '<span class="rvd-icl">Settings</span></button>') + '</div></div>' +
      '</header>';
    // THE PHASE (2026-11-16): its tabs, the four steps and what waits lead the column they govern
    const sent = this.sentNote && (rs.items || []).some(x => x.sid === this.sentNote.sid) ? '<p class="rvd-sent" tabindex="-1" role="' + (this.sentNote.bad ? 'alert' : 'status') + '"' + (this.sentNote.bad ? ' data-bad="1"' : '') + '><i></i><span>' + esc(this.sentNote.t) + '</span>' +
      (() => { const ui = this.sentNote.at && (rs.items || []).find(x => x.sid === this.sentNote.sid); return ui && canUndo(ui) && ui.undo.at === this.sentNote.at && !ro ? '<button type="button" class="rvd-undo" data-a="undo" data-sid="' + esc(ui.sid) + '" data-at="' + ui.undo.at + '">Undo</button>' : ''; })() +
      '<button type="button" class="rvd-sentx" data-a="sentx" aria-label="Dismiss">' + ico('x') + '</button></p>' : '';
    // THE STEP COUNTS ARE BACK (2026-11-30, by request: "Yes, bring them back" after they left in
    // 9545064): Design · ENG copy check · Translation · Done for this phase, between the tabs and Waiting on
    const phase = '<section class="rvd-phc" aria-label="' + esc(phN(tab)) + '">' + this.phTabsHtml(d, rs, phs, tab, allAuds) + (auds.length ? steps : '') + nowLine + sent + '</section>';
    // AUDIENCES: one row each — who, where it stands, then a tile per language
    // A TILE SAYS WHO HAS IT (2026-11-21, /impeccable critique): the task it was sent to and the person
    // A HAND-OFF'S NOTE (2026-11-21, by request) under the tile's state, until the next step moves it
    const itNote = it => it.note && it.note.t ? '<q class="rvd-nt" title="' + esc('Note from ' + (it.note.by || 'the sender') + ': ' + it.note.t) + '">' + esc(it.note.t) + '</q>' : '';
    const itState = it => { const tk = taskOf(it), w = it.to ? ' · with ' + (it.to.email === myEmail() ? 'you' : toName(it)) : '';
      return tk ? (tk === 'done' ? 'Done' : TASK_L[tk] + w) : !it.design ? 'In design' + w : it.copy ? 'Copy approved' : it.design ? (it.lang === 'ARB' ? 'Translation check' : 'Copy check') + w : 'In design' + w; };
    const cells = rsCellsIn(rs, tab);
    // (a view-only role sees a slot nothing fills yet as a plain "Not made yet", never a way to start it)
    const roSlot = (lab, why) => '<div class="rva-lt" data-empty="1"><span class="rva-lt-th"></span><span class="rva-lt-t"><b>' + lab + '</b><s>' + (why || 'Not made yet') + '</s></span></div>';
    // UPLOAD A DESIGN MADE OUTSIDE CAS (2026-12-04, by request): beside every Start, the other way to
    // fill the slot — the finished images, uploaded (extAdd)
    const ph = (market, aud, lang) => ro ? roSlot(lang === 'ARB' ? 'Arabic' : 'English') : '<div class="rvd-phw"><button type="button" class="rvd-ph" data-a="startcell" data-cell="' + esc(market + '|' + aud + '|' + lang + '|' + tab) + '" title="Opens a new window on the Ad set tab, where you paste the copy">' +
      '<span class="rvd-phi">' + ico('add') + '</span><span class="rva-lt-t"><b>Start the ' + (lang === 'ARB' ? 'Arabic' : 'English') + '</b><s>' + (rs.brand === 'mixed' && lang !== 'ARB' ? (isUb(aud) ? 'Unbranded' : 'Branded') + ' · ' : '') + 'New window · paste the copy</s></span>' + ico('ext') + '</button>' +
      '<button type="button" class="rvd-up" data-a="extadd" data-cell="' + esc(market + '|' + aud + '|' + lang + '|' + tab) + '" title="Upload a design made outside CAS: its finished images, one per shape" aria-label="' + esc('Upload a design made outside CAS for ' + [market, aud, lang === 'ARB' ? 'Arabic' : 'English'].join(' · ')) + '">' + EXT_UP + '<span>Upload</span></button></div>';
    // A DESIGN ANIMATED OUTSIDE PDS (2026-12-04): its hand mark (rs.dl[audience]['anim-ENG'/'anim-ARB'])
    // shows the same Animated badge, and the ⋯ menu sets or clears it; a design with a video behind
    // it in CAS has the badge already and no such item
    const anHand = (a, it) => { const t = (((rs.dl || {})[a.key]) || {})['anim-' + (it.lang === 'ARB' ? 'ARB' : 'ENG')]; return t || null; };
    const anBadge = (a, it, pj) => (pj.sum || {}).anim ? '<em class="rvd-anim" title="' + (it.ext ? 'It has an animated MP4 for the 1:1 and 9:16' : 'This design plays a video behind it on the 1:1 and 9:16') + '">' + PLAY_I + 'Animated</em>'
      : anHand(a, it) ? '<em class="rvd-anim" title="' + esc('Animated outside PDS · marked by ' + (anHand(a, it).by || 'someone')) + '">' + PLAY_I + 'Animated</em>' : '';
    const anMark = (a, it, pj) => !canDl || (pj.sum || {}).anim ? '' : '<button type="button" data-a="dltick" data-dl="anim-' + (it.lang === 'ARB' ? 'ARB' : 'ENG') + '" data-dlk="' + esc(a.key) + '" aria-pressed="' + !!anHand(a, it) + '" title="' + (anHand(a, it) ? 'Takes away the Animated mark' : 'For an Animated version made outside PDS: counts it as delivered') + '">' + (anHand(a, it) ? 'Not animated' : 'Mark as animated') + '</button>';
    const tile = (a, it, lang) => {
      const cl = !it && cells.find(c => c.market === a.market && c.aud === a.aud);
      // START THE ARABIC once the English exists (2026-11-05, by request): the English project opens
      // in a new window and a copy of its design becomes the Arabic — the Arabic layout on and the
      // words through Google Translate — the same as its own Make the Arabic (`startub` → rsNext)
      if (cl && lang === 'Arabic' && arbIn(cl, tab) && !a.engOnly && a.eng && !ro) return '<button type="button" class="rvd-ph" data-a="startub" data-sid="' + esc(a.eng.sid) + '" data-cell="' + esc(a.market + '|' + a.aud + '|ARB|' + tab) + '" title="Opens the English project in a new window and saves a copy of its design as the Arabic, laid out right to left, its words through Google Translate">' +
        '<span class="rvd-phi">' + ico('add') + '</span><span class="rva-lt-t"><b>Start the Arabic</b><s>Copies the English · Arabic layout · Google Translate</s></span>' + ico('ext') + '</button>';
      if (cl && (lang === 'English' || (arbIn(cl, tab) && !a.engOnly))) return ph(a.market, a.aud, lang === 'Arabic' ? 'ARB' : 'ENG');
      if (!it) return '<div class="rva-lt" data-empty="1"><span class="rva-lt-th"></span><span class="rva-lt-t"><b>' + lang + '</b><s>' + (lang === 'Arabic' ? (a.phOff ? 'Not needed in ' + esc(phN(tab)) : a.engOnly ? 'Not needed for this audience' : 'Not made yet') : 'Not made yet') + '</s></span></div>';
      const pj = proj[it.sid] || {}, dead = live[it.sid] === false;
      // view only: the same tile, as a picture and its state — not a button, no way into the studio, no menu
      if (ro) return '<div class="rva-lt"' + (it.copy ? ' data-ok="1"' : '') + '><span class="rva-pj rva-pj-ro">' +
        '<span class="rva-lt-th">' + (pj.thumb ? '<img src="' + esc(pj.thumb) + '" alt="">' : '') + '</span>' +
        '<span class="rva-lt-t"><b>' + lang + '</b><s>' + esc((pj.sum || {}).campaign || (d.part ? '' : 'Untitled')) + '</s><u><i></i>' + itState(it) + '</u>' + itNote(it) +
        (it.ext ? EXT_TAG : '') + anBadge(a, it, pj) + '</span></span></div>';
      return '<div class="rva-lt"' + (it.copy ? ' data-ok="1"' : '') + (this.edit === it.sid ? ' data-ed="1"' : '') + '><button type="button" class="rva-pj" data-a="' + (it.ext ? 'extopen' : 'proj') + '" data-sid="' + esc(it.sid) + '"' + (dead ? ' disabled title="This project has expired; the record is kept"' : it.ext ? ' title="See or replace the files of this design made outside CAS"' : ' title="Open in the studio"') + '>' +
        '<span class="rva-lt-th">' + (pj.thumb ? '<img src="' + esc(pj.thumb) + '" alt="">' : '') + '</span>' +
        '<span class="rva-lt-t"><b>' + lang + '</b><s>' + esc((pj.sum || {}).campaign || (d.part ? '' : 'Untitled')) + '</s><u><i></i>' + itState(it) + '</u>' + itNote(it) +
        (it.ext ? EXT_TAG : '') + anBadge(a, it, pj) + '</span>' + (it.ext ? '' : ico('ext')) + '</button>' +
        (this.edit === it.sid ? this.relabHtml(it, rs)
          : '<details class="rvd-mn" name="rvd-mn"><summary title="Change its audience, mark it approved, or remove it" aria-label="' + esc('Actions for ' + itemLabel(it)) + '">' + MORE + '</summary><span class="rvd-mnl"><button type="button" data-a="relab" data-sid="' + esc(it.sid) + '">' + (it.market && it.aud ? 'Change audience' : 'Set its audience') + '</button>' +
            (it.copy ? '' : '<button type="button" data-a="approve" data-sid="' + esc(it.sid) + '" data-lab="' + esc(itemLabel(it)) + '" title="For an ad already signed off outside the review: marks it approved without the content team">Already approved</button>') + anMark(a, it, pj) +
            '<span class="rvd-mnd" role="separator"></span><button type="button" class="rva-dng" data-a="rmproj" data-sid="' + esc(it.sid) + '" data-lab="' + esc(itemLabel(it)) + '">Remove</button></span></details>') +
        // SEND TO… IN VIEW (2026-11-21, second critique): the step that moves the work on is a button on
        // the tile, not the first line of its ⋯ menu beside Remove
        ((rs.tok || {}).dd && this.edit !== it.sid && !dead ? '<button type="button" class="rvd-snd" data-a="sendto" data-sid="' + esc(it.sid) + '" aria-label="' + esc(usualTask(it) ? usualLabel(it, usualTask(it)) + ' · ' + itemLabel(it) : 'Send ' + itemLabel(it) + ' to…') + '" title="' + esc(usualTask(it) ? usualLabel(it, usualTask(it)) : 'Send to…') + '">' + PICO.go.replace('<svg', '<svg aria-hidden="true"') + '<span>' + esc(usualLabel(it, usualTask(it))) + '</span></button>' : '') + '</div>';
    };
    // A MIXED AD SET: every branded audience can also run unbranded. Until it does, the card ends
    // on one placeholder that copies its English design (in a new window) onto the unbranded look
    const ubTile = a => {
      if (rs.brand !== 'mixed' || !a.market || isUb(a.aud) || auds.some(x => x.market === a.market && x.aud === a.aud + UB)) return '';
      if (ro) return roSlot('Unbranded').replace('class="rva-lt"', 'class="rva-lt rvd-ub"');
      if (!a.eng) return '<div class="rva-lt rvd-ub" data-empty="1"><span class="rva-lt-th"></span><span class="rva-lt-t"><b>Unbranded</b><s>Start the English first — the unbranded version is a copy of its design</s></span></div>';
      return '<button type="button" class="rvd-ph rvd-ub" data-a="startub" data-sid="' + esc(a.eng.sid) + '" data-cell="' + esc(a.market + '|' + a.aud + UB + '|ENG|' + tab) + '" title="Opens the English project in a new window and saves a copy of its design, on the unbranded look, as ' + esc(a.market + ' · ' + a.aud + UB) + '">' +
        '<span class="rvd-phi">' + ico('add') + '</span><span class="rva-lt-t"><b>Start the unbranded</b><s>Copies this English design onto the unbranded look · its own copy, check and Arabic</s></span>' + ico('ext') + '</button>';
    };
    // THE STRUCTURE, DRAWN AS IT IS (2026-11-16, /impeccable): audience › design › look › language.
    // One card per market · audience, in the plan's order whether started or not. Inside it a block
    // per design ("Design 1", "Design 2"…); inside a design one ROW per look (Branded, and Unbranded
    // in a mixed ad set), each with its own four steps at the left and its English and Arabic in two
    // fixed columns. A slot nothing fills yet is dashed and says how it starts, so Start the Arabic
    // and Start the unbranded read as empty places in the grid, not as finished designs.
    // A LOOK'S HEAD (2026-11-16, by request: "why did you cramp all the text here"): two lines, not
    // five — the look's name with its four segments beside it, then the step and who it is with
    const stage = a => ({ i: a.done ? 3 : a.steps.indexOf(a.now), step: a.done ? 'Done' : a.now.label, sub: esc(a.done ? 'Ready to run · ' + dayS(a.at) : a.now.sub), seg: segHtml(a.steps) });
    const stage0 = sub => ({ i: 0, step: 'Not started', sub, seg: segHtml(STEP_LABELS.map(l => ({ label: l, s: 'pend' }))) });
    const noArb = c => '<div class="rva-lt" data-empty="1"><span class="rva-lt-th"></span><span class="rva-lt-t"><b>Arabic</b><s>' + (c.arb ? 'Not needed in ' + esc(phN(tab)) : 'Not needed for this audience') + '</s></span></div>';
    // a: this look's projects in this phase · c: its planned cell · base: the branded part of the same design
    // THE TICK BOXES UNDER EACH DESIGN ("Also to deliver", 2026-11-27) WENT ON 2026-12-04: Animated is
    // counted off each design's badge and the MVP video once for the campaign, in the phase strip's
    // Also delivers row. A design animated outside PDS is marked from its tile's ⋯ menu (anMark).
    const canDl = !!(rs.tok && rs.tok.dd) && !ro && !pmV;
    const lookRow = (market, aud, a, c, base, lab) => {
      let st, tiles;
      if (a) { const extra = a.items.filter(it => it !== a.eng && it !== a.arb);
        st = stage(a); tiles = tile(a, a.eng, 'English') + tile(a, a.arb, 'Arabic') + extra.map(it => tile(a, it, it.lang === 'ARB' ? 'Arabic' : 'English')).join(''); }
      else if (rs.brand === 'mixed' && isUb(aud) && base && base.eng) { st = stage0('A copy of the branded English'); tiles = ubTile(base); }
      else if (c) { st = stage0(phs.length > 1 ? 'No ' + esc(phN(tab)) + ' project yet' : 'Planned in Ad set settings'); tiles = ph(market, aud, 'ENG') + (arbIn(c, tab) ? ph(market, aud, 'ARB') : noArb(c)); }
      else { st = stage0('After the branded English'); tiles = ubTile({ market, aud: ubBase(aud), eng: null }); }
      const head = '<div class="rvd-lkh" data-i="' + st.i + '"><span class="rvd-lkl">' + (lab ? '<b class="rvd-lkn">' + lab + '</b>' : '<b class="rvd-lkn"><i></i>' + esc(st.step) + '</b>') + '</span>' +
        '<span class="rvd-lkm" title="' + (lab ? esc(st.step) + ' — ' : '') + st.sub + '">' + (lab ? '<i></i><b>' + esc(st.step) + '</b> · ' : '') + st.sub + '</span></div>';
      return '<div class="rvd-lk"' + (a ? ' data-k="' + esc(a.key) + '"' : '') + '>' + head + '<div class="rvd-lkc">' + tiles + '</div></div>';
    };
    const groups = [];
    const grp = (market, aud, key) => { const k = market ? market + '|' + audRoot(aud) : 'p:' + key; let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, market, root: market ? audRoot(aud) : '', ds: [], solo: null }); return g; };
    const look = (g, aud) => { const n = dsgOf(aud), u = isUb(aud) ? 'u' : 'b'; let ds = g.ds.find(x => x.n === n); if (!ds) g.ds.push(ds = { n }); return ds[u] || (ds[u] = { aud }); };
    cells.forEach(c => { look(grp(c.market, c.aud), c.aud).c = c; });
    auds.forEach(a => { const g = grp(a.market, a.aud, a.key); if (a.market) look(g, a.aud).a = a; else g.solo = a; });
    const canDz = isDs(d.id) && !ro;
    const sim = this.simOf(d);
    const partsOf = g => g.solo ? [g.solo] : g.ds.flatMap(x => [x.b, x.u]).filter(x => x && x.a).map(x => x.a);
    const tot = { on: 0, n: 0 };
    const audRows = groups.map(g => {
      const parts = partsOf(g), dn = parts.filter(a => a.done).length;
      // k of n ready: every deliverable of every design in this audience; a planned design nobody
      // has started still owes its whole minimum (Static and Animated: 2 in English only, 4 with
      // Arabic). The campaign's one MVP video is counted once, in the section's total, not here.
      const cnt = parts.reduce((z, a) => { const c = dlCount(dlRows(rs, a, anM)); return { on: z.on + c.on, n: z.n + c.n }; }, { on: 0, n: 0 });
      g.ds.forEach(x => { if (x.b && !x.b.a && x.b.c) cnt.n += arbIn(x.b.c, tab) ? 4 : 2; });
      tot.on += cnt.on; tot.n += cnt.n;
      const rdy = cnt.n ? '<b>' + cnt.on + ' of ' + cnt.n + '</b> ready' : '';
      const sum = !parts.length ? 'Not started' : dn === parts.length ? 'Done' : parts.length > 1 ? dn + ' of ' + parts.length + ' done' : '';
      const li = '<li class="rvd-au"' + (parts.length && dn === parts.length ? ' data-done="1"' : '') + (parts.length ? '' : ' data-plan="1"') + '>';
      if (g.solo) return li + '<div class="rvd-auh"><h4 class="rvd-aun"><b>' + esc(audRoot(g.solo.aud) || g.solo.label) + '</b></h4></div><div class="rvd-dzb">' + lookRow('', g.solo.aud, g.solo, null, null, '') + '</div></li>';
      g.ds.sort((x, y) => x.n - y.n);
      // WHAT IS NOT STARTED STEPS BACK (2026-11-27, branch home/streamline): once an audience has
      // work in it, a design or an unbranded look nobody has started is not drawn as an empty row
      // among the real ones; they wait together under one quiet line at the audience's foot. An
      // audience with nothing started keeps its Start tiles in view: starting it is the action.
      const later = [];
      const body = g.ds.map(x => { const b = x.b, u = x.u, two = rs.brand === 'mixed' || !!u, bOn = !!(b && b.a), uOn = !!(u && u.a), any = parts.length > 0;
        const hd = '<h5 class="rvd-dzh">Design ' + x.n + '</h5>';
        const bRow = b ? lookRow(g.market, b.aud, b.a, b.c, null, two ? 'Branded' : '') : '';
        const uRow = u ? lookRow(g.market, u.aud, u.a, u.c, b && b.a, 'Unbranded') : two ? lookRow(g.market, b.aud + UB, null, null, b.a, 'Unbranded') : '';
        if (any && !bOn && !uOn) { later.push('<div class="rvd-dzb">' + hd + bRow + uRow + '</div>'); return ''; }
        if (any && uRow && !uOn) { later.push('<div class="rvd-dzb">' + hd + uRow + '</div>'); return '<div class="rvd-dzb">' + hd + bRow + '</div>'; }
        // nothing started in this audience: an unbranded row that can only say "start the English first" is left out
        if (!any && uRow && !(u && u.c)) return '<div class="rvd-dzb">' + hd + bRow + '</div>';
        return '<div class="rvd-dzb">' + hd + bRow + uRow + '</div>'; }).join('') +
        (later.length ? '<details class="rvd-ns"' + ((this.nsOpen || {})[g.k] ? ' open' : '') + ' data-ns="' + esc(g.k) + '"><summary>' + later.length + ' not started yet</summary>' + later.join('') + '</details>' : '');
      const nx = g.root + DSG + (Math.max(...g.ds.map(x => x.n)) + 1);
      const add = canDz ? '<div class="rvd-dza"><button type="button" class="rvd-dz" data-a="startcell" data-cell="' + esc(g.market + '|' + nx + '|ENG|' + tab) + '" title="' + esc('Another design for ' + g.market + ' · ' + g.root + ': ' + nx + ', a new project in a new window, with its own copy check and Arabic') + '">' + ico('add') + 'Add a design</button></div>' : '';
      // an empty market whose audience another market has already designed: copy those designs in
      // (or one still missing designs another market has: a copy cut short, a design added there since)
      const dsrc = canDz ? dupFrom(rs, tab, [g.market], g.root) : '', dleft = dsrc ? dupJobs(rs, tab, dsrc, [g.market], g.root).length : 0;
      const dup = dleft ? '<button type="button" class="p-ghost rvd-dup" data-a="dupmkt" data-from="' + esc(dsrc) + '" data-to="' + esc(g.market) + '" data-root="' + esc(g.root) + '" data-ph="' + esc(tab) + '" title="' + esc((parts.length ? dleft + ' ' + dsrc + ' · ' + g.root + ' project' + (dleft === 1 ? ' is' : 's are') + ' not in ' + g.market + ' yet. Copies ' + (dleft === 1 ? 'it' : 'them') : 'Copies every ' + dsrc + ' · ' + g.root + ' design') + ', with pictures and video background, as its own projects') + '">' + ico('copy') + (parts.length ? 'Copy the rest from ' : 'Copy from ') + esc(dsrc) + '</button>' : '';
      return li + '<div class="rvd-auh"><h4 class="rvd-aun"><s>' + esc(g.market) + '</s><b>' + esc(g.root) + '</b></h4>' +
        '<span class="rvd-aur">' + dup + '<span class="rvd-ausm">' + (g.ds.length > 1 ? g.ds.length + ' designs' + (rdy || sum ? ' · ' : '') : '') + (rdy || sum) + '</span></span></div>' + this.simRow(sim, rs, proj, tab, g) + body + add + '</li>';
    }).join('');
    const nNew = groups.filter(g => !partsOf(g).length).length;
    if (tot.n) { tot.n++; tot.on += vOn; }
    const audiences = '<section class="rvd-sec"><h3>' + (phs.length > 1 ? esc(phN(tab)) + ' audiences' : 'Audiences') + ' <s>' + groups.length + (tot.n ? ' · ' + tot.on + ' of ' + tot.n + ' deliverables ready' : nNew ? ' · ' + nNew + ' not started' : '') + '</s>' + (ro ? '' : '<button type="button" class="p-ghost rvd-add" data-a="addopen">' + ico('add') + 'Add a project</button>') + '</h3>' +
      (groups.length ? '<p class="rvd-need">Each design delivers a Static in English' + (cells.some(c => arbIn(c, tab)) || auds.some(a => !a.engOnly) ? ' and Arabic' : '') + ', and an Animated version. The campaign delivers one MVP video, in English. The counts above update by themselves.</p>' : '') + '<ul class="rvd-auds">' + (audRows || '<li class="shl-empty">' + (ro ? 'No projects yet.' : 'No projects yet. Add the first one.') + '</li>') + '</ul></section>';
    // ACTIVITY, COMPRESSED (2026-11-16, by request): a row per entry under its day, a filter by kind
    // (Progress · Projects · Edits · Video and downloads, each only when it has entries), and the
    // latest six until Show all. A project's own edits are one line, their words behind Show changes.
    const actOf = e => { const c = e.changes || [], t = String((c[0] || {}).text || '');
      if (c.some(x => x.kind !== 'step' && x.kind !== 'note') || !c.length) return 'edit';
      if (/^(Downloaded|Commented on the video|Removed the video)/.test(t)) return 'file';
      if (/^(Added|Removed|Moved|Changed |Filed the ticket|Picked up|Launched|Shared)/.test(t)) return 'proj';
      return 'prog'; };
    const ACTS = [['all', 'All'], ['prog', 'Progress'], ['proj', 'Projects'], ['edit', 'Edits'], ['file', 'Video and downloads']];
    const actN = k => k === 'all' ? log.length : log.filter(e => actOf(e) === k).length;
    const aCat = ACTS.some(([k]) => k === this.actCat && actN(k)) ? this.actCat : 'all';
    const aList = aCat === 'all' ? log : log.filter(e => actOf(e) === aCat), aCap = this.actAll ? 300 : 3;
    const dayOf = ms => { const x = new Date(ms), n = new Date(), y = new Date(n - 864e5), same = (a, b) => a.toDateString() === b.toDateString();
      return same(x, n) ? 'Today' : same(x, y) ? 'Yesterday' : x.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }); };
    const hm = ms => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const cap1 = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
    const actRow = e => { const c = e.changes || [], k = actOf(e), c0 = c[0] || {};
      const what = k === 'edit' ? (c.length === 1 ? cap1(line(c0, true)) : c.length + ' changes') : c.map(x => x.text || '').filter(Boolean).join(' · ');
      const where = String(c0.page || '') || (k === 'edit' ? '' : String(c0.label || ''));
      return '<li class="act-r" data-c="' + k + '"><span class="shl-av">' + avIn(e.by, (e.by || '?').trim().charAt(0).toUpperCase()) + '</span>' +
        '<div class="act-t"><p><b>' + esc(e.by || 'Someone') + '</b> ' + esc(what) + '</p>' + (where ? '<p class="act-w">' + esc(where) + '</p>' : '') +
        (k === 'edit' ? '<details class="act-d"><summary>Show ' + (c.length === 1 ? 'the change' : 'the changes') + '</summary><ol class="shl-list rva-log">' + logEntryHtml(e, { max: 20 }) + '</ol></details>' : '') +
        '</div><time datetime="' + new Date(e.at).toISOString() + '" title="' + esc(new Date(e.at).toLocaleString()) + '">' + esc(hm(e.at)) + '</time></li>'; };
    let aDay = '';
    const actRows = aList.slice(0, aCap).map(e => { const dd = dayOf(e.at), h = dd !== aDay ? '<li class="act-day">' + esc(dd) + '</li>' : ''; aDay = dd; return h + actRow(e); }).join('');
    const actChips = log.length > 1 ? '<div class="act-f" role="group" aria-label="Show activity of one kind">' + ACTS.filter(([k]) => actN(k)).map(([k, l]) =>
      '<button type="button" data-a="actcat" data-c="' + k + '" aria-pressed="' + (k === aCat) + '">' + l + '<s>' + actN(k) + '</s></button>').join('') + '</div>' : '';
    const activity = '<section class="rvd-sec rvd-act"><h3>Activity <s>' + (d.part ? '' : log.length) + '</s></h3>' + actChips + '<ol class="act-l">' +
      (actRows || '<li class="shl-empty">' + (d.part ? 'Reading…' : 'Nothing yet.') + '</li>') + '</ol>' +
      (aList.length > 3 ? '<button type="button" class="act-m" data-a="actmore" aria-expanded="' + !!this.actAll + '">' + (this.actAll ? 'Show the latest 3' : 'Show all ' + aList.length) + '</button>' : '') + '</section>';
    // THE SIDE: the team links (copy, the URL in its tooltip), then the reference details
    const LSHORT = { dd: 'This page, with every project', ct: 'Approves the copy and the translation', pm: 'Downloads each finished audience' };
    const LSAY = { ct: 'Content Review', pm: 'AdSet Overview' };
    // the designer's link opens the whole ad set: only designers (and the admin) are given it
    const rows = !lr || lr === 'designer' || lr === 'admin' ? LINK_ROWS : LINK_ROWS.filter(([r]) => r !== 'dd');
    const links = '<section class="rvd-card"><h3>Team links</h3><ul class="rvd-lks">' + rows.map(([r, who, what]) => {
      const link = rsLink((rs.tok || {})[r] || '');
      // COPY PASTES READY TO SEND (2026-11-05, by request): the content team's and performance
      // marketing's links go out as "Content Review: <link>" / "AdSet Overview: <link>"; each also
      // opens in a new tab, to see the ad set as that team does
      const say = LSAY[r] ? LSAY[r] + ': ' + link : link;
      return '<li title="' + esc(what) + '"><span class="rvd-lki">' + ico(r) + '</span><span class="rvd-lkt"><b>' + who + '</b><s>' + LSHORT[r] + '</s></span><span class="rvd-lka">' +
        (LSAY[r] ? '<a class="p-ghost rvd-op" href="' + esc(link) + '" target="_blank" rel="noopener" title="Opens the ' + esc(who.toLowerCase()) + ' view in a new tab" aria-label="Open the ' + esc(who.toLowerCase()) + ' view">' + ico('ext') + '</a>' : '') +
        '<button type="button" class="p-ghost rvd-cp" data-copy="' + esc(say) + '" title="' + esc(say) + '" aria-label="Copy the ' + who.toLowerCase() + ' link">' + ico('copy') + '<span>Copy</span></button></span></li>';
    }).join('') + '</ul></section>';
    // PERFORMANCE MARKETING'S DETAILS (2026-11-04, by request): no audiences and no team links —
    // the package itself is behind Open the package
    // and the content team's (same day): their copy check is behind Check the copy
    // ACCESS (2026-11-16): who asked for a view of this ad set that isn't their role's (linkGate),
    // and who has been let in; allowed here, for this ad set only
    const rqs = rs.areq || [], grs = Object.keys(rs.grant || {}).flatMap(r => (rs.grant[r] || []).map(em => ({ em, role: r })));
    const rName = r => { const A = window.providentAccess; return A && A.roleName ? A.roleName(r) : r; };
    const access = pmV || !(rqs.length || grs.length) ? '' : '<section class="rvd-card rvd-acc"><h3>Access' + (rqs.length ? ' <s>' + rqs.length + ' waiting</s>' : '') + '</h3><ul class="rvd-acl">' +
      rqs.map(q => '<li><span class="rvd-acn"><b>' + esc(q.name || q.em) + '</b><s>Asks for the ' + esc(LINK_WHO[q.role] || q.role) + ' view' + (q.have ? ' · ' + esc(rName(q.have)) : '') + ' · ' + esc(ago(q.at)) + '</s></span>' +
        '<span class="rvd-acb"><button type="button" class="p-btn" data-a="grant" data-g="allow" data-em="' + esc(q.em) + '" data-r="' + esc(q.role) + '">Allow</button>' +
        '<button type="button" class="p-ghost" data-a="grant" data-g="decline" data-em="' + esc(q.em) + '" data-r="' + esc(q.role) + '">Decline</button></span></li>').join('') +
      grs.map(g => '<li><span class="rvd-acn"><b>' + esc(g.em) + '</b><s>Can open the ' + esc(LINK_WHO[g.role] || g.role) + ' view</s></span>' +
        '<span class="rvd-acb"><button type="button" class="p-ghost" data-a="grant" data-g="revoke" data-em="' + esc(g.em) + '" data-r="' + esc(g.role) + '">Remove</button></span></li>').join('') + '</ul></section>';
    if (ro) return back + '<div class="rvd">' + head + '<div class="rvd-cols"><div class="rvd-main">' + phase + audiences +
      vidSecHtml(rs, false).replace('<div class="rvd-aut">', '<div class="rvd-au vdo-card"><div class="rvd-lkc">').replace(/<\/section>$/, '</div></section>') + activity + '</div>' +
      '<aside class="rvd-side">' + briefHtml(rs.ticket, false, true).replace('rva-card rva-brief', 'rvd-card rva-brief') + '</aside></div></div>';
    const side = '<aside class="rvd-side">' + (pmV ? '' : access) +
      (pmV ? briefHtml(rs.ticket).replace('rva-card rva-brief', 'rvd-card rva-brief') : '') +
      // REMOVE AND DELETE, FOLDED AWAY (2026-11-21, /impeccable critique): they sat right under the
      // Drive location's Save; now they wait behind one quiet summary, the delete last
      '<details class="rvd-out"><summary>Drive location, remove or delete</summary><div><label class="rva-drv"><span class="rva-vh">Google Drive location</span><input class="p-in" value="' + esc(drv) + '" placeholder="Folder link or path"><button type="button" class="p-ghost" data-a="drive">Save</button></label><button type="button" class="rva-rm" data-a="rm">' + ico('del') + 'Remove from this list</button>' +
      '<button type="button" class="rva-rm rva-dng" data-a="delset">' + ico('del') + 'Delete for everyone</button></div></details>' +
      '</aside>';
    // PERFORMANCE MARKETING AND THE CONTENT TEAM SEE THE DESIGNS (2026-11-23, by request: "on PM view,
    // have all the designs here as just preview names and thumbnails and animated if they are"): the
    // phase's projects as a grid of previews — name, language, Animated — and nothing to press
    const gal = !pmV ? '' : (() => {
      const its = []; auds.forEach(a => [a.eng, a.arb].concat(a.items.filter(it => it !== a.eng && it !== a.arb)).forEach(it => { if (it && its.every(x => x.it !== it)) its.push({ a, it }); }));
      if (!its.length) return '';
      const nAn = its.filter(x => ((proj[x.it.sid] || {}).sum || {}).anim || (d.anim || {})[x.it.sid]).length;
      return '<section class="rvd-card rvd-gal" aria-label="Designs"><h3>Designs <s>' + its.length + (nAn ? ' · ' + nAn + ' animated' : '') + '</s></h3><ul>' + its.map(({ a, it }) => {
        const pj = proj[it.sid] || {}, an = !!(pj.sum || {}).anim || !!(d.anim || {})[it.sid], ar = it.lang === 'ARB';
        return '<li><span class="rvd-gth">' + (pj.thumb ? '<img src="' + esc(pj.thumb) + '" alt="" loading="lazy">' : '') + '</span>' +
          '<b>' + esc(audName(a)) + '</b><span class="rvd-gk"><i title="' + (ar ? 'Arabic' : 'English') + '">' + (ar ? 'AR' : 'EN') + '</i>' +
          (an ? '<em class="rvd-anim" title="This design plays a video behind it on the 1:1 and 9:16">' + PLAY_I + 'Animated</em>' : '<i title="Still images only">Static</i>') + '</span></li>';
      }).join('') + '</ul></section>';
    })();
    // ONE COLUMN when the side has nothing but the fold (no team links any more, no access request)
    const one = !pmV && !access;
    return back + '<div class="rvd">' + head + '<div class="rvd-cols"' + (one ? ' data-one="1"' : '') + '><div class="rvd-main">' + (pmV ? '' : briefHtml(rs.ticket, true).replace('rva-card rva-brief', 'rvd-card rva-brief rvd-bf')) + phase + (pmV ? gal : audiences) + vidSecHtml(rs, true).replace('<div class="rvd-aut">', '<div class="rvd-au vdo-card"><div class="rvd-lkc">').replace(/<\/section>$/, '</div></section>') + activity + (one ? side.replace('<aside class="rvd-side">', '<div class="rvd-side">').replace(/<\/aside>$/, '</div>') : '') + '</div>' + (one ? '' : side) + '</div></div>' +
      (this.addOpen ? this.addHtml(proj) : '');
  };
  // AN OPEN TICKET: what was asked for, and one action — pick it up.
  AV.ticketHtml = function (d) {
    const rs = d.rs || {}, tk = rs.ticket || {}, cells = planCells(planOf(rs)), ro = viewOnly(), url = !ro && /^https?:\/\//.test(rs.drive || '');
    const facts = [rs.product ? PRODUCT_NAME[rs.product] : '', tk.deadline ? 'Due ' + dueLabel(tk.deadline) : '', 'Filed ' + dayS(tk.at || rs.created) + (tk.by ? ' by ' + tk.by : '')].filter(Boolean);
    const tiles = cells.map(c => '<li class="rva-tkt"><s>' + esc(c.market) + '</s><b>' + esc(c.aud) + '</b><span>' + (c.arb ? 'EN · AR' : 'EN') + '</span></li>').join('');
    return '<header class="rva-dh"><span class="rva-th rva-th-l rva-th-t">' + ico('ticket', 'rva-ti') + '</span>' +
      '<div class="rva-dt"><span class="rv-k">Open ticket</span><h2>' + esc(rs.name || 'Campaign') + '</h2>' +
      '<div class="rva-st"><span class="rv-pill" data-s="open">' + (tk.to ? 'Waiting for ' + esc(tk.to.email === myEmail() ? 'you' : firstName(tk.to.name, tk.to.email)) : 'Waiting for a designer') + '</span><span>' + facts.map(esc).join(' · ') + '</span></div></div>' +
      '<div class="rva-da">' + (url ? '<a class="p-ghost rva-a" href="' + esc(rs.drive) + '" target="_blank" rel="noopener">' + ico('ext') + 'Drive folder</a>' : '') +
      (ro ? '<span class="rvd-ro" title="Your role follows ad sets. Nothing here can be changed or downloaded.">' + EYE + 'View only</span>'
        : '<button type="button" class="p-ghost rva-a" data-a="addopen" title="Pick up the ticket with a design that already exists: a project saved in the studio, or a project folder on this computer">' + ico('add') + 'Use an existing design</button>' +
      '<button type="button" class="p-btn" data-a="pick" title="Opens the campaign’s first audience in a new project, ready to design">' + ico('go') + '<span>Pick up</span></button>') + '</div></header>' +
      '<div class="rva-det rva-tk">' +
      (briefHtml(tk, true, ro) || '<section class="rva-card"><h3>Brief</h3><p class="rva-sub">No brief or files were filed with this ticket.</p></section>') +
      '<section class="rva-card"><h3>Audiences <s>' + cells.length + '</s></h3><ul class="rva-tks">' + (tiles || '<li class="shl-empty">None chosen — the designer sets them up.</li>') + '</ul></section>' +
      (ro ? '</div>' : '<div class="rva-tools"><button type="button" class="p-ghost rva-tl" data-a="settings" title="Name, product, deadline, brief, markets, audiences and Arabic">' + PICO.tune.replace('<svg', '<svg class="rva-i"') + 'Ticket settings</button>' +
      '<span class="rva-tools-r"><button type="button" class="rva-rm" data-a="rm">' + ico('del') + 'Remove from this list</button>' +
      '<button type="button" class="rva-rm rva-dng" data-a="delset">' + ico('del') + 'Delete the ticket</button></span></div></div>') +
      (this.addOpen && !ro ? this.addHtml({}, true) : '');
  };
  // a project's market, audience and language, edited in place
  AV.relabHtml = function (it, rs) {
    const opt = (v, l, on) => '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(l) + '</option>';
    // a mixed ad set (or an unbranded project) also lists each audience's unbranded version, so
    // moving an unbranded project keeps it unbranded
    const base0 = ((rs.broad || []).length || isBroad(it.aud) ? [BROAD] : []).concat(AUDS[rs.product] || ['Family', 'Investor', 'Hybrid']), its = (rs.items || []).filter(x => x.aud);
    const dz = [...new Set(its.map(x => ubBase(x.aud)).filter(a => dsgOf(a) > 1))];
    const root = audRoot(it.aud || base0[0]), nx = root + DSG + (Math.max(1, ...its.filter(x => x.market === it.market && audRoot(x.aud) === root).map(x => dsgOf(x.aud))) + 1);
    const base = base0.concat(dz, dz.indexOf(nx) < 0 ? [nx] : []).sort((x, y) => audOrd(base0, x) - audOrd(base0, y));
    const auds = rs.brand === 'mixed' || isUb(it.aud) ? base.flatMap(a => [a, a + UB]) : base;
    // the other Drive ad sets on this computer's list that can still take a design
    const phs = phList(rs), phJ = r => JSON.stringify(phList(r).map(k => [k, phN(k)]));
    const sets = isDs(this.sel) ? (this.items || []).filter(x => x.id !== this.sel && isDs(x.id) && x.id[0] === 'R' && x.rs && !x.rs.deleted && !isPost(x.rs) && x.rs.folder) : [];
    return '<span class="rva-rl" data-sid="' + esc(it.sid) + '" data-ph="' + esc(phOf(rs, it)) + '">' +
      '<select class="p-in" data-f="market" aria-label="Market">' + MARKETS.map(m => opt(m, m, m === (it.market || MARKETS[0]))).join('') + '</select>' +
      '<select class="p-in" data-f="aud" aria-label="Audience">' + auds.map(a => opt(a, a, a === it.aud)).join('') + '</select>' +
      '<select class="p-in" data-f="lang" aria-label="Language">' + opt('ENG', 'English', it.lang !== 'ARB') + opt('ARB', 'Arabic', it.lang === 'ARB') + '</select>' +
      // ANOTHER AD SET (2026-11-11, by request): the project moves there — its Drive folder too.
      // Each option carries its phases, so picking one lists them in the phase field.
      // its PHASE (2026-11-11): a project filed in the wrong phase moves to another one here
      (sets.length ? '<select class="p-in" data-f="dd" aria-label="Ad set" title="Move the project to another ad set: it leaves this one, and its Drive folder moves into the other ad set’s folder">' +
        '<option value="" data-ph="' + esc(phJ(rs)) + '">This ad set</option>' + sets.map(x => '<option value="' + esc(x.id) + '" data-ph="' + esc(phJ(x.rs)) + '">' + esc('Move to ' + (x.rs.name || 'Ad set')) + '</option>').join('') + '</select>' : '') +
      '<select class="p-in" data-f="ph" aria-label="Phase" title="The phase the project is in"' + (phs.length > 1 ? '' : ' hidden') + '>' + phs.map(k => opt(k, phN(k), k === phOf(rs, it))).join('') + '</select>' +
      '<button type="button" class="p-btn p-sm" data-a="relabsave" data-sid="' + esc(it.sid) + '">Save</button><button type="button" class="p-ghost p-sm" data-a="relabx">Cancel</button></span>';
  };
  // Add a project: this computer's saved Campaign projects that are not in the ad set yet. The
  // one picked opens in a new tab, which asks for its market, audience and language.
  // On an open ticket (tk) it is USE AN EXISTING DESIGN (2026-11-06, by request): the same list,
  // and a project folder on this computer (joinFile); either picks up the ticket.
  AV.addHtml = function (proj, tk) {
    const have = new Set(Object.keys(proj || {}).map(k => ((proj[k] || {}).sum || {}).pid).filter(Boolean));
    let rec = [];
    try { rec = (this.eng && this.eng.savedRecents ? this.eng.savedRecents() : []).filter(r => r && r.pid && !have.has(r.pid)); } catch (e) {}
    const when = t => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
    return '<div class="rva-mod" data-a="addx"><div class="rva-mod-in" role="dialog" aria-modal="true" aria-labelledby="rva-mod-t">' +
      '<div class="rva-mod-h"><h3 id="rva-mod-t">' + (tk ? 'Use an existing design' : 'Add a project') + '</h3><button type="button" class="rva-mod-x" data-a="addx" aria-label="Close">' + ico('x') + '</button></div>' +
      '<p class="rva-sub">' + (tk ? 'Pick up the ticket with a design you already have: a project saved in the studio, or a project folder on this computer. It opens in a new tab, where you choose its market, audience and language.'
        : 'Another audience, market or the Arabic version, from the projects saved on this computer. It opens in a new tab, where you choose its market, audience and language.') + '</p>' +
      (tk ? '<button type="button" class="p-ghost rva-addf" data-a="addfile">' + PICO.folder.replace('<svg', '<svg class="rva-i"') + 'Open a project folder…</button>' : '') +
      (rec.length ? '<ul class="rva-addl">' + rec.slice(0, 12).map(r => '<li><span class="rva-th">' + (r.thumbs && r.thumbs[0] ? '<img src="' + esc(r.thumbs[0]) + '" alt="">' : '') + '</span>' +
        '<span class="rva-addn"><b>' + esc(r.name || 'Untitled') + '</b><s>Saved ' + esc(when(r.ts)) + '</s></span>' +
        '<button type="button" class="p-ghost p-sm" data-a="addproj" data-pid="' + esc(r.pid) + '">Add</button></li>').join('') + '</ul>'
        : '<p class="rva-m rva-mod-e">' + (tk ? 'No saved Campaign projects on this computer. Open a project folder instead.' : 'No other saved Campaign projects on this computer. Save the project first, or open it and use Share › Ad set review.') + '</p>') +
      '</div></div>';
  };

  // ---------- shared AD SETS (CAS) ----------
  // CAS shares the Ad sets VIEW rather than one project: every project in the folder (its words
  // and its photos, so Edit text can re-render) and a ~1600px JPEG preview of each exported
  // image. Whoever opens the link gets the same viewer, built on a stand-in folder (the shape
  // Drive and dropped folders already use), so the scan, Edit text and Download all run as
  // they do on any folder. An edit writes the project and the re-rendered previews back to the
  // link; the Changes panel says who changed what. The link never touches anyone's own folder.
  //
  // The shared state is { kind:'adsets', root, projs:[{id, path, fname, app, v, st, photos:[slot],
  // files:[{id, path}]}] }; the store's picture map holds 'p<n>-<slot>' (a photo's record) and
  // 'f<n>' (a preview, {u: jpeg data URL}).
  const ADSETS = 'provident-ad-sets', AS_KEY = 'provident-share:adsets', PREV = 1600, PHOTO = 2000;
  function goCas(id, p) {
    const ws = window.providentWorkspace;
    StudioBase.reloading = true;
    location.href = encodeURIComponent(StudioBase.SESSIONS['provident-ad-studio'].file) + (ws ? '?ws=' + encodeURIComponent(ws) : '') + '#share=' + id + (p ? '&p=' + p : '');
  }
  const toBlob = d => d instanceof Blob ? d : new Blob([d && d.buffer ? d : new Uint8Array(d || [])]);
  const readUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  async function shrink(blob) {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, PREV / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', .86));
    return { u: await readUrl(out) };
  }
  // SPEED: a project's photos are stored at export grade (up to 3840px, 3-5 MB each), which is
  // nearly all of what a link uploads. The shared view only ever draws them into 1600px previews,
  // so a raster photo goes up at PHOTO px as WebP (alpha kept, so a cut-out stays a cut-out).
  // Its crop is relative, so the smaller copy frames the same way. An SVG and a photo already
  // small enough go as they are.
  async function slim(rec) {
    if (!rec || !rec.u || !/^data:image\/(png|jpe?g|webp)/i.test(rec.u)) return rec;
    let bmp;
    try { bmp = await createImageBitmap(await (await fetch(rec.u)).blob()); } catch (e) { return rec; }
    const k = Math.min(1, PHOTO / Math.max(bmp.width, bmp.height));
    if (k === 1 && rec.u.length < 700000) { bmp.close && bmp.close(); return rec; }
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    const b = await new Promise(r => c.toBlob(r, 'image/webp', .82));
    if (!b) return rec;
    const u = await readUrl(b);
    return u.length < rec.u.length ? Object.assign({}, rec, { u }) : rec;
  }
  const jpgName = n => n.replace(/\.(png|jpe?g|webp)$/i, '') + '.jpg';
  const AdSets = {
    cur: null,
    // ---- making a link, from the Ad sets bar ----
    async create(shell) {
      if (this.cur && shell._asSrc && shell._asSrc.share === this.cur) { this.cur.copy(); return; }
      const a = shell._as;
      const projs = [], seen = new Set();
      (a && a.mains || []).forEach(m => m.auds.forEach(au => (au.projs || []).forEach(p => { if (!seen.has(p)) { seen.add(p); projs.push(p); } })));
      if (!projs.length) { window.alert('There are no ad sets in this folder to share yet.'); return; }
      const dlg = nameDialog({ title: 'Share these ad sets', btn: 'Make the link',
        lead: 'Anyone with the link can see every audience and variant here and change the words in Edit text, and the Changes panel shows who changed what. ' +
          'The link carries previews of the images (about 1600px), not the full-size files. Anyone who has it can edit — share it only with people who should.',
        note: 'Your name is shown beside every change you make.' });
      const name = await dlg.name();
      if (!name) return;
      if (!StudioBase.shareWho()) lsSet(NAME_KEY, name);
      try {
        dlg.busy('Reading the projects…');
        const data = { kind: 'adsets', root: a.root || 'Ad sets', projs: [] }, recs = {}, hs = {};
        let fi = 0;
        for (let i = 0; i < projs.length; i++) {
          const p = projs[i], full = p.jsonH.getFull ? await p.jsonH.getFull() : await p.jsonH.getFile();
          const doc = JSON.parse(await full.text());
          const pid = 'p' + i, photos = [];
          Object.keys(doc.images || {}).forEach(sl => { if (doc.images[sl] && doc.images[sl].u) { photos.push(sl); recs[pid + '-' + sl] = doc.images[sl]; } });
          const files = [];
          for (const o of (p.outs || [])) {
            if (/eventbrite/.test(o.job)) continue;
            const id = 'f' + (fi++);
            files.push({ id, path: o.name.replace(/[^/]+$/, jpgName) }); hs[id] = o.h;
          }
          data.projs.push({ id: pid, path: p.path, fname: p.fname, app: doc.app || 'provident-ad-studio', v: doc.v, st: doc.state || {}, photos, files });
        }
        const pub = JSON.parse(JSON.stringify(data));
        const r = await api('create', {}, { app: ADSETS, name: data.root, by: name, state: pub });
        // Every picture is slimmed first and keyed by its content, so a photo several projects
        // share (the same background, QR or icon) goes up ONCE even while uploads run in parallel.
        const map = {}, ups = {}, jobs = [];
        Object.keys(recs).forEach(sl => jobs.push({ sl, rec: recs[sl] }));
        data.projs.forEach(pp => pp.files.forEach(f => jobs.push({ sl: f.id, h: hs[f.id] })));
        let k = 0, sent = 0;
        const say = () => dlg.busy('Uploading · ' + k + ' of ' + jobs.length + (sent ? ' · ' + (sent / 1048576).toFixed(1) + ' MB' : '') + '…', jobs.length ? k / jobs.length : undefined);
        await pool(jobs, 6, async j => {
          const rec = j.rec ? await slim(j.rec) : await shrink(await j.h.getFile());
          const txt = JSON.stringify(rec), h = fnv(txt);
          if (!ups[h]) { ups[h] = putRec(r.id, j.sl, rec); sent += txt.length; }
          map[j.sl] = await ups[h];
          k++; say();
        });
        await api('save', { id: r.id }, { base: r.rev, state: pub, by: name, imgs: map });
        const link = StudioBase.linkBase() + '/' + encodeURIComponent(StudioBase.SESSIONS['provident-ad-studio'].file) + '#share=' + r.id;
        const copied = await copyText(link);
        dlg.done(link, copied);
        const d = await api('get', { id: r.id });
        this.start(shell, r.id, d, true);
      } catch (e) { dlg.fail(e.message || String(e), 'Close'); }
    },
    // ---- opening one ----
    async join(shell, id, d) {
      const meta = d.meta || {}, n = ((d.state || {}).projs || []).length;
      const dlg = nameDialog({ title: 'Open shared ad sets', btn: 'Open', auto: true,
        lead: '<b>' + esc(meta.name || 'Ad sets') + '</b> · shared by ' + esc(meta.by || 'someone') + ' · ' + n + (n === 1 ? ' project' : ' projects') +
          '. You can look through every audience and variant and change the words in Edit text; the Changes panel shows who changed what.',
        note: 'Your name is shown beside every change you make.' });
      const name = await dlg.name();
      if (!name) return;
      if (!StudioBase.shareWho()) lsSet(NAME_KEY, name);
      dlg.close();
      this.start(shell, id, d, false);
    },
    async resume(shell, id) {
      try { this.start(shell, id, await api('get', { id }), false); }
      catch (e) { ssSet(AS_KEY, null); }
    },
    start(shell, id, d, open) {
      if (this.cur) this.cur.stop(true);
      const c = this.cur = new AsShare(shell, id, d);
      ssSet(AS_KEY, { id, pid: (shell.eng && shell.eng.state && shell.eng.state.pid) || '' });
      c.view();
      if (open || lsGet('provident-share-open') === '1') c.shPanel(true);
    }
  };
  window.providentAdSetsShare = AdSets;

  function AsShare(shell, id, d) {
    this.shell = shell; this.id = id;
    this.data = d.state; this.base = JSON.parse(JSON.stringify(d.state)); this.rev = d.rev;
    this.imgs = d.imgs || {}; this.n = d.n || 0; this.from = d.from || 0; this.log = d.log || [];
    this.cache = {}; this.pend = {}; this.pimg = {}; this.busy = false; this.err = ''; this.burst = null;
    this.seen = +lsGet('provident-share-seen:' + id) || Date.now();
    this.dir = this.build();
    injectCss();
    this.ui = buildUi(this);
    this.ui.root.querySelector('.shl-pill span').textContent = 'Changes';
    document.documentElement.classList.add('shl-on', 'shl-as');
    this.tick = setInterval(() => this.onTick(), 1000);
    this.poll = setInterval(() => this.shPoll(), POLL);
    this.clock = setInterval(() => this.shRender(), 30000);
    this.onVis = () => { if (!document.hidden) this.shPoll(); };
    document.addEventListener('visibilitychange', this.onVis);
    this.ui.status('ok');
    this.shRender();
  }
  const AP = AsShare.prototype;
  AP.link = function () { return StudioBase.linkBase() + '/' + encodeURIComponent(StudioBase.SESSIONS['provident-ad-studio'].file) + '#share=' + this.id; };
  AP.view = function () { this.shell.asView({ kind: 'share', handle: this.dir, name: this.data.root, share: this }); };
  AP.here = function () { const sh = this.shell; return !!(sh.state.adSetsOpen && sh._asSrc && sh._asSrc.share === this); };
  AP.onTick = function () {
    const here = this.here(), r = this.ui.root;
    r.classList.toggle('away', !here);
    document.documentElement.classList.toggle('shl-open', here && r.classList.contains('open'));
    const queued = Object.keys(this.pend).length || Object.keys(this.pimg).length;
    if (queued && !this.busy && Date.now() - this.lastW > 1500) this.save();
    this.ui.status(this.busy || queued ? 'saving' : (this.err ? 'error' : 'ok'), this.err || undefined);
  };
  // the stand-in folder: reads this.data live, so a pull is seen by the next scan
  AP.build = function () {
    const me = this, dirs = { name: this.data.root, kids: {} };
    const node = path => { let n = dirs; (path ? path.split('/') : []).forEach(seg => { n = n.kids[seg] || (n.kids[seg] = { name: seg, kids: {} }); }); return n; };
    const findP = pid => (me.data.projs || []).find(p => p.id === pid);
    (this.data.projs || []).forEach(p => {
      const pn = node(p.path);
      pn.json = p.id;
      p.files.forEach(f => { const parts = f.path.split('/'), nm = parts.pop(); const n2 = node((p.path ? p.path + '/' : '') + parts.join('/')); (n2.files || (n2.files = {}))[nm] = [p.id, f.id]; });
    });
    const writer = done => {
      const parts = [];
      return { write: async x => { parts.push(x && x.data !== undefined ? x.data : x); }, close: async () => done(new Blob(parts.map(toBlob))) };
    };
    const jsonH = (pid, nm) => ({ kind: 'file', name: nm, modified: 1,
      getFile: async () => { const p = findP(pid); return new File([JSON.stringify({ app: p.app, v: p.v, state: p.st })], nm, { type: 'application/json' }); },
      getFull: async () => {
        const p = findP(pid), images = {};
        await pool(p.photos, 3, async sl => { const r = await me.rec(p.id + '-' + sl); if (r) images[sl] = r; });
        return new File([JSON.stringify({ app: p.app, v: p.v, state: p.st, images })], nm, { type: 'application/json' });
      },
      createWritable: async () => writer(async b => { const doc = JSON.parse(await b.text()); me.onJson(pid, doc.state); }) });
    const imgH = (pid, fid, nm) => ({ kind: 'file', name: nm, modified: 1,
      getFile: async () => {
        // a preview written here but not yet uploaded is the current one
        const r = me.pimg[fid] || await me.rec(fid);
        const b = r && r.u ? await (await fetch(r.u)).blob() : new Blob([], { type: 'image/jpeg' });
        return new File([b], nm, { type: 'image/jpeg' });
      },
      createWritable: async () => writer(async b => me.onImage(fid, await shrink(b))) });
    const dh = n => ({ kind: 'directory', name: n.name,
      queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      async *entries() {
        for (const k of Object.keys(n.kids)) yield [k, dh(n.kids[k])];
        if (n.json) { const p = findP(n.json); yield [p.fname, jsonH(p.id, p.fname)]; }
        for (const k of Object.keys(n.files || {})) yield [k, imgH(n.files[k][0], n.files[k][1], k)];
      },
      async getDirectoryHandle(x) { if (!n.kids[x]) { const e = new Error('Not found'); e.name = 'NotFoundError'; throw e; } return dh(n.kids[x]); } });
    return dh(dirs);
  };
  AP.rec = async function (sl) {
    const e = this.imgs[sl]; if (!e) return null;
    if (this.cache[e.h]) return this.cache[e.h];
    const r = await fetchRec(this.id, e);
    if (r) this.cache[e.h] = r;
    return r;
  };
  // An edit lands in the shared data AT ONCE. It used to wait in `pend` until the upload, so a
  // rescan in between (switching to Images, another audience, someone else's change) read the
  // old words back into Edit text, and the next keystroke saved over the edit.
  AP.onJson = function (pid, st) {
    const p = (this.data.projs || []).find(x => x.id === pid); if (!p) return;
    p.st = st; this.pend[pid] = true; this.lastW = Date.now();
  };
  AP.onImage = function (fid, rec) { this.pimg[fid] = rec; this.lastW = Date.now(); };
  AP.words = function (p, st) {
    const out = {}, C = window.CampaignStudio || (this.shell.eng && this.shell.eng.constructor);
    try {
      const flat = C.copyFlat(C.copySnap(st, 'draft'));
      Object.keys(flat).forEach(k => { out[k] = flat[k]; });
    } catch (e) {}
    return out;
  };
  // edits within BURST of each other are one log entry, as on a project link
  AP.burstOf = function (ch) {
    const now = Date.now();
    if (!this.burst || now - this.burst.t > BURST) this.burst = { id: Math.random().toString(36).slice(2, 12), t: now, map: {}, order: [] };
    const B = this.burst; B.t = now;
    ch.forEach(c => {
      const k = [c.kind === 'note' ? 'd' : 'w', c.page || '', c.label || '', c.kind === 'note' ? c.text : ''].join('|');
      const o = B.map[k];
      if (!o) { B.map[k] = Object.assign({}, c); B.order.push(k); }
      else if ('now' in c) { o.now = c.now; o.kind = o.was ? (c.now ? 'changed' : 'removed') : 'added'; }
    });
    return { id: B.id, list: B.order.map(k => B.map[k]).filter(c => !(('was' in c) && c.was === c.now)) };
  };
  AP.label = function (p) { const segs = p.path ? p.path.split('/') : []; return segs.length >= 2 ? segs.slice(1).join(' / ') : p.fname.replace(/\.adstudio\.json$/i, ''); };
  AP.save = async function () {
    if (this.busy) return;
    this.busy = true;
    const by = StudioBase.shareName() || 'Someone';
    try {
      // Nothing is taken off the queue until the store has it: a failed save used to drop the
      // edit for good. The words are read against the last state the store confirmed.
      const pids = Object.keys(this.pend), pimg = Object.assign({}, this.pimg);
      const ch = [];
      pids.forEach(pid => {
        const p = (this.data.projs || []).find(x => x.id === pid); if (!p) return;
        const bp = (this.base.projs || []).find(x => x.id === pid);
        const A = this.words(p, bp ? bp.st : {}), B = this.words(p, p.st), who = this.label(p);
        Object.keys(B).forEach(k => { const x = A[k], y = B[k]; if (!x || x.value !== y.value)
          ch.push({ kind: x && x.value ? (y.value ? 'changed' : 'removed') : 'added', page: who + (y.page ? ' · ' + y.page : ''), label: y.label, was: x ? x.value : '', now: y.value }); });
        Object.keys(A).forEach(k => { if (!B[k] && A[k].value) ch.push({ kind: 'removed', page: who, label: A[k].label, was: A[k].value, now: '' }); });
      });
      const map = {};
      for (const fid of Object.keys(pimg)) {
        this.ui.status('saving', 'Uploading the new previews…');
        map[fid] = await putRec(this.id, fid, pimg[fid]);
        this.cache[map[fid].h] = pimg[fid];
      }
      const burst = this.burstOf(ch.length ? ch : [{ kind: 'note', page: '', text: 'Updated the images' }]);
      for (let tries = 0; tries < 4; tries++) {
        try {
          const sent = JSON.parse(JSON.stringify(this.data));
          const r = await api('save', { id: this.id }, { base: this.rev, state: sent, by, burst: burst.id, changes: burst.list, imgs: map });
          this.rev = r.rev; this.base = sent;
          Object.keys(map).forEach(k => { this.imgs[k] = map[k]; if (this.pimg[k] === pimg[k]) delete this.pimg[k]; });
          // a project edited again while this one uploaded stays queued
          pids.forEach(pid => {
            const a = (this.data.projs || []).find(x => x.id === pid), b = (sent.projs || []).find(x => x.id === pid);
            if (!a || !b || canon(a.st) === canon(b.st)) delete this.pend[pid];
          });
          this.err = '';
          await this.shPull(true);
          return;
        } catch (e) {
          if (!e.stale) throw e;
          const d = await api('sync', { id: this.id, from: Math.max(0, this.n - 1) });
          this.data = merge3(this.base, this.data, d.state); this.base = d.state; this.rev = d.rev;
          Object.assign(this.imgs, d.imgs || {});
        }
      }
      throw new Error('Could not save — others kept saving at the same moment. It will try again.');
    } catch (e) {
      this.err = e.message || String(e);
      this.lastW = Date.now() + 8000;
    } finally { this.busy = false; }
  };
  AP.shPoll = async function (force) {
    if (this.polling || this.busy || (!force && document.hidden)) return;
    this.polling = true;
    try {
      const r = await api('rev', { id: this.id });
      if (r.rev !== this.rev) await this.shPull();
      else if (r.n !== this.n) await this.shPull(true);
    } catch (e) { if (/expired|never made/.test(e.message || '')) this.err = e.message; }
    finally { this.polling = false; }
  };
  AP.shPull = async function (logOnly) {
    const d = await api('sync', { id: this.id, from: Math.max(0, this.n - 1) });
    const keep = this.log.slice(0, Math.max(0, d.from - this.from));
    this.log = keep.concat(d.log || []); this.n = d.n;
    if (this.log.length > 300) { this.from += this.log.length - 300; this.log = this.log.slice(-300); }
    if (!logOnly && d.rev !== this.rev) {
      this.data = merge3(this.base, this.data, d.state); this.base = d.state; this.rev = d.rev;
      this.imgs = d.imgs || {};
      this.rescan();
    }
    this.shRender();
  };
  // someone else's change: the viewer reads the folder again, unless this person is mid-edit
  AP.rescan = function () {
    const sh = this.shell, ae = sh._ae, a = document.activeElement;
    if (!this.here()) return;
    if ((ae && (ae.dirty || ae.saving)) || (a && a.closest && a.closest('.as-ov') && /^(INPUT|TEXTAREA)$/.test(a.tagName))) { this.again = true; setTimeout(() => { if (this.again) { this.again = false; this.rescan(); } }, 4000); return; }
    sh.asScan();
  };
  // the panel's three hooks (buildUi calls them)
  AP.shPanel = function (open) {
    if (!this.here()) { this.view(); open = true; }
    open = open == null ? !this.ui.root.classList.contains('open') : !!open;
    this.ui.root.classList.toggle('open', open);
    document.documentElement.classList.toggle('shl-open', open && this.here());
    lsSet('provident-share-open', open ? '1' : '0');
    if (open) { this.seen = Date.now(); lsSet('provident-share-seen:' + this.id, String(this.seen)); }
    this.shRender();
  };
  AP.shRender = function () {
    const me = StudioBase.shareName(), open = this.ui.root.classList.contains('open');
    const unseen = this.log.filter(e => e.at > this.seen && e.by !== me).length;
    this.ui.set({ link: this.link(), me, people: new Set(this.log.map(e => e.by).filter(Boolean)).size, unseen: open ? 0 : unseen, log: this.log.slice().reverse() });
    this.ui.root.querySelector('.shl-sub').textContent = 'Shared ad sets · ' + this.data.root;
  };
  AP.copy = async function () { const ok = await copyText(this.link()); this.ui.flash(ok ? 'Link copied' : 'Select the link in the panel and copy it'); this.shPanel(true); };
  AP.shareStop = function () { this.stop(); if (this.here()) this.shell.asUseSource(); };
  AP.stop = function (keep) {
    clearInterval(this.tick); clearInterval(this.poll); clearInterval(this.clock);
    document.removeEventListener('visibilitychange', this.onVis);
    this.ui.root.remove();
    document.documentElement.classList.remove('shl-on', 'shl-open', 'shl-as');
    if (AdSets.cur === this) AdSets.cur = null;
    if (!keep) ssSet(AS_KEY, null);
  };

  // ---------- the DOM: name dialog and the Changes panel ----------
  // Plain DOM outside the studio's React tree, so one copy serves both documents and React
  // never reconciles it. Styled with the chrome's own tokens.
  function nameDialog(o) {
    const el = document.createElement('div');
    el.className = 'shl-dlg';
    // o.steps: a dialog whose job is to LOAD something says so as a short list of steps, each
    // done, running (with its own count and bar) or waiting — not as one changing status line.
    const steps = o.steps ? '<ol class="sho-steps">' + o.steps.map((t, i) => '<li data-s="' + (i ? 'wait' : 'run') + '"><i aria-hidden="true"></i><b>' + esc(t) + '</b><s></s><span class="sho-pg"><u></u></span></li>').join('') + '</ol>' : '';
    el.innerHTML = '<div class="shl-dlg-c' + (o.steps ? ' sho' : '') + '" role="dialog" aria-modal="true" aria-labelledby="shl-dlg-t">' +
      (o.kicker ? '<div class="sho-h"><span class="sho-mk" data-app="' + esc(o.app || '') + '" aria-hidden="true"><i></i><i></i><i></i></span><div class="sho-ht"><p class="sho-k">' + esc(o.kicker) + '</p><h2 id="shl-dlg-t">' + esc(o.title) + '</h2></div></div>'
        : '<h2 id="shl-dlg-t">' + esc(o.title) + '</h2>') + '<p class="shl-lead"></p>' + steps +
      '<label class="shl-fld"><span>Your name</span><input class="p-in" maxlength="60" autocomplete="name" placeholder="e.g. Sara"></label><p class="shl-who" hidden></p>' +
      '<p class="shl-note"></p><p class="shl-st" aria-live="polite"></p>' +
      '<div class="shl-link" hidden><input class="p-in" readonly><button class="p-ghost shl-cp">Copy</button></div>' +
      '<div class="shl-acts"><button class="p-ghost shl-x">Cancel</button><button class="p-btn shl-go"></button></div></div>';
    document.body.appendChild(el);
    const $ = s => el.querySelector(s), inp = $('.shl-fld input'), go = $('.shl-go'), x = $('.shl-x');
    $('.shl-lead').innerHTML = o.lead || ''; $('.shl-note').textContent = o.note || ''; go.textContent = o.btn;
    inp.value = StudioBase.shareName();
    let res, autoGo = false;
    const p = new Promise(r => { res = r; });
    const close = v => { el.remove(); res(v); };
    // Signed in with Google: the account IS the name — no field. "Not you?" switches account
    // (a click, so Google's popup is allowed). With no account but sign-in available, Google is
    // offered beside the field, so the name is asked at most once on a computer.
    const D = window.providentDrive, fld = $('.shl-fld'), who = $('.shl-who');
    const showWho = () => {
      const w = StudioBase.shareWho();
      fld.hidden = !!w;
      who.hidden = !w && !dsOn();
      who.innerHTML = w ? 'Signed in as <b>' + esc(w.name) + '</b> · ' + esc(w.email) + ' <button type="button" class="shl-notme">Not you?</button>'
        : '<button type="button" class="p-ghost shl-gin">Sign in with Google instead</button><s>Your name then comes from your Google account, on every link.</s>';
      return w;
    };
    who.onclick = async e => {
      const b = e.target.closest('button'); if (!b || !D) return;
      try {
        if (b.classList.contains('shl-notme')) D.signOut();
        await D.signIn();
        $('.shl-st').textContent = ''; $('.shl-st').classList.remove('bad');
      } catch (er) { $('.shl-st').textContent = er.message || String(er); $('.shl-st').classList.add('bad'); }
      if (!StudioBase.shareWho() && D.valid && D.valid()) await D.whoFetch();
      if (showWho()) { $('.shl-note').textContent = ''; if (o.auto && autoGo) res(StudioBase.shareName()); }
      else if (!$('.shl-st').textContent) $('.shl-st').textContent = 'Signed in, but Google did not say which account — type your name, or try again.';
    };
    // No account known yet: load Google's script now, so the click's popup opens at once (a
    // script fetched after the click can outlast the click's permission to open a popup) — and
    // if a token is already here, ask Google whose it is without waiting for a click at all.
    if (D && !StudioBase.shareWho() && dsOn()) {
      D.load().catch(() => {});
      if (D.valid && D.valid()) D.whoFetch().then(() => {
        if (!el.isConnected || !showWho()) return;
        $('.shl-note').textContent = '';
        if (o.auto && autoGo) res(StudioBase.shareName());
      });
    }
    const submit = () => {
      if (StudioBase.shareWho()) { res(StudioBase.shareName()); return; }
      const v = inp.value.replace(/\s+/g, ' ').trim(); if (!v) { inp.focus(); $('.shl-st').textContent = 'Add your name so others know who made a change.'; return; } res(v);
    };
    go.onclick = submit; x.onclick = () => close('');
    inp.onkeydown = e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') close(''); };
    el.onkeydown = e => { if (e.key === 'Escape') close(''); };
    const api2 = {
      // an opening dialog with a known account goes straight on: there is nothing to ask
      name: () => { autoGo = true; if (o.auto && StudioBase.shareWho()) res(StudioBase.shareName()); return p; },
      busy: (t, pr) => { if (!o.steps) { $('.shl-st').textContent = t; stBar(el, pr); } el.querySelector('.shl-dlg-c').setAttribute('data-busy', ''); go.disabled = true; inp.disabled = true; fld.hidden = true; who.hidden = true; },
      // a step list: steps before n are done, n runs with its detail and its fraction (p 0..1)
      step: (n, detail, p, idle) => {
        el.querySelectorAll('.sho-steps li').forEach((li, i) => {
          li.setAttribute('data-s', i < n ? 'done' : i === n ? (idle ? 'next' : 'run') : 'wait');
          if (i === n) { li.querySelector('s').textContent = detail || ''; const u = li.querySelector('u'); li.toggleAttribute('data-pg', typeof p === 'number'); if (typeof p === 'number') u.style.width = Math.max(3, Math.min(100, p * 100)).toFixed(1) + '%'; }
          else if (i < n) li.querySelector('s').textContent = '';
        });
      },
      gone: () => !el.isConnected,
      ready: r => { stBar(el, null); el.querySelector('.shl-dlg-c').removeAttribute('data-busy'); if (r.title) $('h2').textContent = r.title; if (r.kicker && $('.sho-k')) $('.sho-k').textContent = r.kicker; $('.shl-lead').innerHTML = r.lead; $('.shl-note').textContent = StudioBase.shareWho() ? '' : (r.note || ''); $('.shl-st').textContent = ''; go.disabled = false; inp.disabled = false; if (!showWho()) setTimeout(() => inp.focus(), 30); },
      fail: (t, btn) => { stBar(el, null); el.querySelector('.shl-dlg-c').removeAttribute('data-busy'); el.querySelectorAll('.sho-steps li[data-s="run"]').forEach(li => { li.setAttribute('data-s', 'bad'); li.querySelector('s').textContent = ''; }); $('.shl-st').textContent = t; $('.shl-st').classList.add('bad'); go.textContent = btn || 'Close'; go.disabled = false; go.onclick = () => close(''); x.hidden = true; },
      done: (link, copied) => {
        stBar(el, null);
        $('.shl-fld').hidden = true; $('.shl-note').textContent = '';
        $('.shl-lead').innerHTML = 'The link is ready' + (copied ? ' and copied' : '') + '. Send it to the people who should edit. Their name comes from their Google sign-in, or they type it once.';
        $('.shl-st').textContent = ''; const L = $('.shl-link'); L.hidden = false; L.querySelector('input').value = link;
        L.querySelector('.shl-cp').onclick = async () => { L.querySelector('.shl-cp').textContent = (await copyText(link)) ? 'Copied' : 'Select it'; L.querySelector('input').select(); };
        x.hidden = true; go.textContent = 'Done'; go.disabled = false; go.onclick = () => el.remove();
      },
      links: list => {
        $('.shl-fld').hidden = true; $('.shl-note').textContent = ''; $('.shl-st').textContent = '';
        $('.shl-lead').innerHTML = 'The review is ready. Everyone finds it in the app, under <b>My work</b>; each person is named by their Google sign-in.';
        const box = document.createElement('div'); box.className = 'rv-lks shl-lks';
        box.innerHTML = linkRows();
        box.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; const ok = await copyText(b.dataset.copy); b.textContent = ok ? 'Copied' : 'Select it'; });
        $('.shl-acts').before(box); el.querySelector('.shl-dlg-c').classList.add('shl-wide');
        x.hidden = true; go.textContent = 'Done'; go.disabled = false; go.onclick = () => el.remove();
      },
      close: () => el.remove(),
    };
    if (showWho()) $('.shl-note').textContent = '';
    if (o.busy) api2.busy(o.lead); else if (!StudioBase.shareWho()) setTimeout(() => inp.focus(), 30);
    return api2;
  }
  const ICON = {
    hist: 'M480-120q-138 0-240.5-91.5T122-440h82q14 104 92.5 172T480-200q117 0 198.5-81.5T760-480q0-117-81.5-198.5T480-760q-69 0-129 32t-101 88h110v80H120v-240h80v94q51-64 124.5-99T480-840q75 0 140.5 28.5t114 77q48.5 48.5 77 114T840-480q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-120Zm112-192L440-464v-216h80v184l128 128-56 56Z',
    x: 'M256-200 200-256l224-224-224-224 56-56 224 224 224-224 56 56-224 224 224 224-56 56-224-224-224 224Z',
    link: 'M440-280H280q-83 0-141.5-58.5T80-480q0-83 58.5-141.5T280-680h160v80H280q-50 0-85 35t-35 85q0 50 35 85t85 35h160v80ZM320-440v-80h320v80H320Zm200 160v-80h160q50 0 85-35t35-85q0-50-35-85t-85-35H520v-80h160q83 0 141.5 58.5T880-480q0 83-58.5 141.5T680-280H520Z'
  };
  const svg = d => '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="' + d + '"/></svg>';
  function buildUi(eng) {
    const root = document.createElement('div');
    root.className = 'shl';
    root.innerHTML =
      '<button class="shl-pill" type="button" aria-label="Changes on the shared link">' + svg(ICON.hist) + '<span>Changes</span><b class="shl-n" hidden></b><i class="shl-dot"></i></button>' +
      '<aside class="shl-panel" aria-label="Changes">' +
        '<header><div><h2>Changes</h2><p class="shl-sub"></p></div><button class="shl-close" type="button" aria-label="Close">' + svg(ICON.x) + '</button></header>' +
        '<section class="rv" hidden><div class="rv-main"></div><details class="rv-dd" hidden><summary>The app’s address and Drive location</summary><div class="rv-lks"></div>' +
          '<label class="rv-drv"><span>Google Drive location</span><span class="rv-drv-r"><input class="p-in" placeholder="Paste the project’s Drive folder link or path"><button type="button" class="p-ghost" data-drv="1">Save</button></span></label></details></section>' +
        '<div class="shl-share"><input class="p-in" readonly aria-label="Edit link"><button class="p-ghost" type="button">' + svg(ICON.link) + 'Copy link</button></div>' +
        '<div class="shl-ph" hidden><p></p><button class="p-ghost" type="button">Restore from a saved file…</button></div>' +
        '<p class="shl-me"></p><p class="shl-state" aria-live="polite"></p>' +
        '<ol class="shl-list"></ol>' +
        '<footer><button class="shl-leave" type="button">Stop following this link on this tab</button></footer>' +
      '</aside><div class="shl-toast" aria-live="polite"></div>';
    document.body.appendChild(root);
    const $ = s => root.querySelector(s);
    $('.shl-pill').onclick = () => eng.shPanel();
    // the review section's buttons
    root.addEventListener('click', async e => {
      const b = e.target.closest && e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.dataset.act && eng.rvStep) eng.rvStep(b.dataset.act);
      if (b.dataset.next && eng.rsNext) eng.rsNext(b.dataset.next);
      if (b.dataset.copy) { const ok = await copyText(b.dataset.copy); b.textContent = ok ? 'Copied' : 'Select it'; setTimeout(() => { b.textContent = 'Copy'; }, 1600); }
      if (b.dataset.ntf && window.Notification) { try { await Notification.requestPermission(); } catch (er) {} if (eng.rvRender) eng.rvRender(); else if (eng.panelRender) eng.panelRender(true); }
      if (b.dataset.drv && eng.rvDrive) eng.rvDrive(root.querySelector('.rv-drv input').value.trim());
    });
    $('.shl-close').onclick = () => eng.shPanel(false);
    $('.shl-ph button').onclick = () => { if (eng.shRestoreFile) eng.shRestoreFile(); };
    $('.shl-share button').onclick = async () => { const ok = await copyText($('.shl-share input').value); ui.flash(ok ? 'Link copied' : 'Select the link and copy it'); };
    $('.shl-me').onclick = async e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.who) {
        const D = window.providentDrive;
        D.signOut();
        try { await D.signIn(); } catch (er) { ui.flash(er.message || 'Could not sign in'); }
        if (eng.shRender) eng.shRender(); else if (eng.rvRender) eng.rvRender();
        return;
      }
      const v = (window.prompt('Your name, shown beside your changes:', StudioBase.shareName()) || '').replace(/\s+/g, ' ').trim();
      if (v) { lsSet(NAME_KEY, v); eng.shRender(); }
    };
    $('.shl-leave').onclick = () => {
      if (window.confirm('Stop following the link? The project stays open here, but your changes will no longer reach the link, and theirs will not reach you — on this computer, until you open the link again.')) { eng._shLeave = true; eng.shareStop(); }
    };
    let lastTop = '', toastT = 0;
    const ui = {
      root,
      status(kind, msg) {
        root.dataset.st = kind;
        $('.shl-state').textContent = kind === 'saving' ? (msg || 'Saving your changes…') : kind === 'error' ? (msg || 'Not saved yet')
          : kind === 'view' ? 'View only' : 'Saved';
        $('.shl-state').className = 'shl-state ' + kind;
      },
      flash(t, ms) { const el = $('.shl-toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms || 3200); },
      set(v) {
        $('.shl-share input').value = v.link; $('.shl-share button').title = v.link;
        // in an ad set the link to hand out is the ad set's designer link, not this project's own
        $('.shl-share button').lastChild.textContent = v.linkKind === 'dd' ? 'Copy designer link' : 'Copy edit link';
        const ph = $('.shl-ph'), pn = Math.max(v.pv || 0, v.gone || 0);
        ph.hidden = !pn;
        if (pn) ph.querySelector('p').innerHTML = '<b>' + pn + ' full-size photo' + (pn > 1 ? 's have' : ' has') + ' expired.</b> '
          + ((v.pv || 0) ? 'The canvas shows ' + (pn > 1 ? 'previews' : 'a preview') + '. ' : '')
          + 'Photos are kept 60 days after the link was last opened. Pick the project’s saved .json (in its Source folder) to put them back for everyone.';
        $('.shl-sub').textContent = v.people > 1 ? v.people + ' people have edited' : 'Shared edit link';
        { const w = StudioBase.shareWho();
          const nm = String(v.me || 'Someone'), ini = nm.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?';
          $('.shl-me').innerHTML = '<span class="shl-av" aria-hidden="true">' + avIn(nm, ini, w && w.email) + '</span><b title="' + esc('Editing as ' + nm + (w ? ' · ' + w.email : '')) + '">' + esc(nm) + '</b>'
            + (w ? '<button type="button" data-who="1">Not you?</button>' : '<button type="button">Change</button>'); }
        const n = $('.shl-n'); n.hidden = !v.unseen; n.textContent = v.unseen > 9 ? '9+' : String(v.unseen);
        const top = v.log[0];
        const key = top ? top.rev + ':' + top.at + ':' + (top.changes || []).length : '';
        if (key && lastTop && key !== lastTop && top.by !== v.me) {
          const c = (top.changes || [])[0];
          ui.flash(top.by + ' ' + (c ? line(c, true) : 'made a change'));
        }
        lastTop = key;
        $('.shl-list').innerHTML = v.log.length ? v.log.map((e, i, l) => logEntryHtml(e, { mine: e.by === v.me, cont: logCont(l[i - 1], e) })).join('') : '<li class="shl-empty">No changes yet. Edits made by anyone on the link show up here.</li>';
      }
    };
    return ui;
  }
  // ONE renderer for an activity entry, read by the Changes panel and the ad set page. Lines are
  // grouped under the place they happened (the page or audience, named once instead of on every
  // line); a field edit is the field's name over its old and new words; a step is a marked line;
  // design, photo and housekeeping notes are italic footnotes, because they say THAT something
  // changed rather than what it says now.
  const logCont = (prev, e) => !!prev && prev.by === e.by && Math.abs(prev.at - e.at) < 6 * 3600e3;
  function logEntryHtml(e, opt) {
    opt = opt || {};
    const max = opt.max || 12, all = e.changes || [], ch = all.slice(0, max);
    const groups = [];
    ch.forEach(c => {
      let page = String(c.page || ''), label = String(c.label || '');
      if (page && (label === page || label.indexOf(page + ' · ') === 0)) label = label.slice(page.length).replace(/^ · /, '');
      let parts = label ? label.split(' · ') : [];
      if (c.kind === 'design' && !label && page) { parts = page.split(' · '); page = ''; }   // the variant is the subject, its project the place
      const field = parts.length ? parts.pop() : '';
      const where = [page].concat(parts).filter(Boolean).join(' · ');
      let g = groups[groups.length - 1];
      if (!g || g.where !== where) groups.push(g = { where, items: [] });
      g.items.push({ c, field });
    });
    const item = ({ c, field }) => {
      if (c.kind === 'step') {
        const back = /back|reopen|in progress/i.test(c.text || '');
        return '<li class="lg-s" data-back="' + (back ? '1' : '') + '"><i aria-hidden="true"></i>' + esc(c.text || '') + '</li>';
      }
      if (c.kind === 'changed' || c.kind === 'added' || c.kind === 'removed') {
        const verb = c.kind === 'changed' ? 'edited' : c.kind === 'added' ? 'added' : 'cleared';
        return '<li class="lg-c"><span class="lg-f">' + esc(field || 'Text') + ' <em>' + verb + '</em></span><span class="lg-v">' +
          (c.was ? '<del>' + esc(clip(c.was, 120)) + '</del>' : '') + (c.now ? '<ins>' + esc(clip(c.now, 120)) + '</ins>' : '') + '</span></li>';
      }
      const what = c.kind === 'photo' ? (field || 'Photo') + ' ' + String(c.text || 'changed').toLowerCase()
        : c.kind === 'design' ? (field ? field + ' · design changed' : (c.text || 'Changed the design')) : (c.text || 'Changed');
      return '<li class="lg-n">' + esc(what) + '</li>';
    };
    const who = esc(e.by || 'Someone');
    return '<li class="lg"' + (opt.cont ? ' data-cont="1"' : '') + '><div class="lg-h"><span class="shl-av">' + avIn(e.by, (e.by || '?').trim().charAt(0).toUpperCase()) + '</span>' +
      '<span class="lg-who">' + who + (opt.mine ? '<s> · you</s>' : '') + '</span><time>' + esc(ago(e.at)) + '</time></div>' +
      groups.map(g => '<div class="lg-g">' + (g.where ? '<div class="lg-p">' + esc(g.where) + '</div>' : '') + '<ul>' + g.items.map(item).join('') + '</ul></div>').join('') +
      (all.length > max ? '<p class="lg-more">and ' + (all.length - max) + ' more</p>' : '') + '</li>';
  }
  function line(c, plain) {
    const where = [c.page, c.label].filter(Boolean).join(' · ');
    if (c.kind === 'step' && !plain) return (c.page ? '<b>' + esc(c.page) + '</b> ' : '') + '<span class="shl-step">' + esc(c.text || '') + '</span>';
    if (plain) {
      if (c.kind === 'changed' || c.kind === 'added' || c.kind === 'removed') return (c.kind === 'removed' ? 'cleared ' : 'changed ') + (c.label || 'a field');
      return (c.text || 'changed').toLowerCase() + (where ? ' ' + where : '');
    }
    const w = where ? '<b>' + esc(where) + '</b>' : '';
    if (c.kind === 'changed') return w + '<q class="was">' + esc(clip(c.was, 90)) + '</q><q>' + esc(clip(c.now, 90)) + '</q>';
    if (c.kind === 'added') return w + ' <em>added</em><q>' + esc(clip(c.now, 90)) + '</q>';
    if (c.kind === 'removed') return w + ' <em>cleared</em><q class="was">' + esc(clip(c.was, 90)) + '</q>';
    if (c.kind === 'photo') return w + ' <em>' + esc((c.text || 'changed').toLowerCase()) + '</em>';
    return (c.page ? '<b>' + esc(c.page) + '</b> ' : '') + '<em>' + esc(c.text || 'changed') + '</em>';
  }

  let cssDone = false;
  function injectCss() {
    if (cssDone) return; cssDone = true;
    const s = document.createElement('style');
    s.id = 'shl-css';
    s.textContent = `
.shl-pill{position:fixed;right:16px;bottom:16px;z-index:157;display:flex;align-items:center;gap:8px;height:40px;padding:0 16px 0 13px;border:none;border-radius:9999px;
  background:var(--ps-card);color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-line);font:600 14px/1 var(--ps-font);letter-spacing:.16px;cursor:pointer}
.shl-pill:hover{background:var(--ps-fill-h)}
.nyv{position:fixed;inset:0;z-index:4200;display:grid;place-items:center;padding:24px 16px;background:var(--ps-app);overflow:auto}
.nyv-c{width:min(520px,100%);display:flex;flex-direction:column;gap:16px}
.nyv-k{margin:0;font:500 12px/1.2 var(--ps-font);letter-spacing:.08em;text-transform:uppercase;color:var(--ps-ink-2)}
.nyv h1{margin:0;font:400 32px/1.2 var(--ps-font);color:var(--ps-ink);outline:none}
.nyv-l{margin:0;font:400 16px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.nyv-l b{font-weight:500;color:var(--ps-ink)}
.nyv-a{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.nyv-a>*{display:inline-flex;align-items:center;justify-content:center;height:40px;margin:0;box-sizing:border-box}
.nyv-a a{text-decoration:none}
.nyv-s{margin:0;min-height:1.4em;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.shl-pill:focus-visible,.shl button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.shl-pill svg{width:18px;height:18px;fill:currentColor}
.shl-n{min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:9999px;background:var(--ps-primary);color:var(--ps-primary-i);font:600 11px/20px var(--ps-font);text-align:center}
.shl-dot{width:8px;height:8px;border-radius:50%;background:var(--ps-good)}
.shl[data-st="saving"] .shl-dot{background:var(--ps-dim)}
.shl[data-st="error"] .shl-dot{background:var(--ps-bad)}
.shl.open .shl-pill{display:none}
.shl-panel{position:fixed;top:56px;right:0;bottom:0;z-index:158;width:340px;max-width:100vw;box-sizing:border-box;display:none;flex-direction:column;
  background:var(--ps-card);color:var(--ps-ink);box-shadow:inset 1px 0 0 var(--ps-line);font-family:var(--ps-font)}
.shl.open .shl-panel{display:flex}
.shl-panel header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:18px 16px 10px}
.shl-panel h2{margin:0;font:600 18px/1.33 var(--ps-font);letter-spacing:-.01em}
.shl-sub{margin:2px 0 0;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-dim)}
.shl-close{width:36px;height:36px;display:grid;place-items:center;border:none;border-radius:9999px;background:transparent;color:var(--ps-ink-2);cursor:pointer;flex:none}
.shl-close:hover{background:var(--ps-fill)}
.shl-close svg{width:20px;height:20px;fill:currentColor}
.shl-share{display:flex;gap:8px;padding:0 16px}
.shl-share .p-in{flex:1;min-width:0;height:36px;font-size:12.5px;color:var(--ps-ink-2)}
.shl-share .p-ghost{display:flex;align-items:center;gap:6px;flex:none;height:36px}
.shl-share svg{width:16px;height:16px;fill:currentColor}
html.rv-pm .shl-pill,html.rv-pm .shl-panel{display:none!important}
.rva-pjw{display:flex;flex-direction:column;gap:6px;min-width:0}
.rva-pja{display:flex;gap:6px;flex-wrap:wrap}
.rva-dng{color:var(--ps-bad)!important}
.rva-rl{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.rva-rl .p-in{height:32px;width:auto;min-width:0;flex:1 1 90px;font-size:13px;padding:0 8px}
.rva-addf{display:inline-flex;align-items:center;gap:8px;height:40px;margin:0 0 6px}
.rva-addf .rva-i{width:18px;height:18px;fill:currentColor}
.rva-addl{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
.rva-addl li{display:flex;align-items:center;gap:12px;padding:8px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-hair)}
.rva-addl .rva-th{width:44px;height:44px;flex:none}
.rva-addn{flex:1;min-width:0;display:flex;flex-direction:column}
.rva-addn b{font:500 14px/1.3 var(--ps-font);color:var(--ps-ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rva-addn s{text-decoration:none;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.shl-ph{margin:12px 16px 0;padding:12px 14px;border-radius:12px;background:var(--ps-fill);box-shadow:inset 0 0 0 1px var(--ps-hair)}
.shl-ph p{margin:0 0 10px;font:400 12.5px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.shl-ph p b{font-weight:600;color:var(--ps-ink)}
.shl-ph button{white-space:nowrap}
.shl-me{margin:10px 16px 0;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.shl-who{margin:4px 0 0;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2);display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}
.shl-who[hidden]{display:none}
.shl-who b{font-weight:500;color:var(--ps-ink)}
.shl-who s{text-decoration:none;flex:1 0 100%;font-size:12px;color:var(--ps-dim)}
.shl-notme{border:none;background:none;padding:0;color:var(--ps-link);font:inherit;text-decoration:underline;cursor:pointer}
.shl-me b{font-weight:600;color:var(--ps-ink)}
.shl-me button{border:none;background:none;padding:0;color:var(--ps-link);font:inherit;text-decoration:underline;cursor:pointer}
.shl-state{margin:4px 16px 12px;font:400 12px/1.4 var(--ps-font);color:var(--ps-dim)}
.shl-state.error{color:var(--ps-bad)}
.shl-list{list-style:none;margin:0;padding:4px 16px 16px;overflow:auto;flex:1;box-shadow:inset 0 1px 0 var(--ps-hair)}
.shl-list>li{padding:14px 0;box-shadow:inset 0 -1px 0 var(--ps-hair)}
.shl-who{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.shl-av{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--ps-fill-h);color:var(--ps-ink);font:600 11.5px/1 var(--ps-font);flex:none}
.shl-who b{font:600 13.5px/1.3 var(--ps-font)}
.shl-who b s{text-decoration:none;font-weight:400;color:var(--ps-dim)}
.shl-who time{margin-left:auto;font:400 11.5px/1.3 var(--ps-font);color:var(--ps-dim);white-space:nowrap}
.shl-list ul{list-style:none;margin:0;padding:0 0 0 32px;display:flex;flex-direction:column;gap:6px}
.shl-list ul li{font:400 12.5px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.shl-list ul li b{font-weight:600;color:var(--ps-ink)}
.shl-list em{font-style:normal;color:var(--ps-ink-2)}
.shl-list q{display:block;quotes:none;margin-top:2px;color:var(--ps-ink);overflow-wrap:anywhere}
.shl-list q::before,.shl-list q::after{content:none}
.shl-list q.was{color:var(--ps-dim);text-decoration:line-through}
.shl-more,.shl-empty{color:var(--ps-dim)}
.shl-empty{padding:18px 0;font:400 12.5px/1.5 var(--ps-font)}
.shl-panel footer{padding:10px 16px 14px;box-shadow:inset 0 1px 0 var(--ps-hair)}
.shl-leave{border:none;background:none;padding:0;color:var(--ps-dim);font:400 12px/1.4 var(--ps-font);text-decoration:underline;cursor:pointer}
.shl-toast{position:fixed;right:16px;bottom:68px;z-index:159;max-width:320px;padding:10px 14px;border-radius:12px;background:var(--ps-ink);color:var(--ps-app);
  font:500 12.5px/1.4 var(--ps-font);opacity:0;transform:translateY(4px);pointer-events:none;transition:opacity .15s,transform .15s}
.shl-toast.on{opacity:1;transform:none}
.shl.open .shl-toast{right:356px}
html.shl-on .p-rail,html.shl-on .gd-askwrap{padding-bottom:72px}
.shl[hidden]{display:none}
/* Shared ad sets: the panel sits over the Ad sets window and the window makes room for it.
   Away from that view (the window closed, another folder open) only the pill stays, and
   pressing it goes back to the shared ad sets. */
html.shl-as .shl-pill{z-index:210}html.shl-as .shl-panel{z-index:211;top:0}html.shl-as .shl-toast{z-index:212}
.shl.away .shl-panel{display:none}.shl.away .shl-pill{display:flex}
@media (min-width:761px){html.shl-as.shl-open .as-ov{right:340px}}
/* An open panel takes its width from the workspace instead of covering the rail beside it. */
@media (min-width:761px){html.shl-open .p-body{margin-right:340px}html.shl-open .gd:not([data-mode="editor"]),html.shl-open .cw{right:340px}
  html.shl-open .p-panelbar{right:340px}html.shl-open .p-rail-c[data-open],html.shl-open .p-rail-r[data-open],html.shl-open .gd[data-mode="editor"] .gd-in-zone[data-open]{right:340px}}
.shl-dlg{position:fixed;inset:0;z-index:400;display:grid;place-items:center;padding:16px;background:rgba(10,11,13,.55)}
.ds-sign{position:fixed;left:16px;bottom:16px;z-index:240;display:flex;align-items:center;gap:12px;max-width:min(560px,calc(100% - 32px));box-sizing:border-box;padding:12px 12px 12px 16px;border-radius:16px;background:var(--ps-card);color:var(--ps-ink);box-shadow:0 0 0 1px var(--ps-line);font:400 13px/1.45 var(--ps-font)}
.ds-sign .p-btn{flex:0 0 auto;white-space:nowrap}
.rsd-hint{display:block;margin-top:6px;color:var(--ps-ink-2);font:italic 400 12px/1.45 var(--ps-font)}
.shl-dlg-c{width:min(460px,100%);box-sizing:border-box;padding:24px;border-radius:16px;background:var(--ps-card);color:var(--ps-ink);box-shadow:0 0 0 1px var(--ps-line);font-family:var(--ps-font)}
.shl-dlg h2{margin:0 0 8px;font:600 20px/1.3 var(--ps-font);letter-spacing:-.01em}
.shl-lead{margin:0 0 16px;font:400 14px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.shl-lead b{color:var(--ps-ink);font-weight:600}
.shl-fld{display:flex;flex-direction:column;gap:6px;font:500 13px/1.3 var(--ps-font)}
.shl-fld[hidden],.shl-link[hidden]{display:none}
.shl-fld .p-in,.shl-link .p-in{width:100%;box-sizing:border-box;height:42px;font-size:15px}
.shl-note{margin:8px 0 0;font:400 12px/1.4 var(--ps-font);color:var(--ps-dim)}
.shl-st{margin:10px 0 0;min-height:1.4em;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.shl-st.bad{color:var(--ps-bad)}
.rnx-row{display:grid;grid-template-columns:1fr auto;gap:4px 16px;align-items:center;padding:14px 0;border-top:1px solid var(--ps-hair)}
.rnx-row b{grid-column:1;font:500 14px/1.4 var(--ps-font);color:var(--ps-ink)}
.rnx-st{grid-column:1;font:400 13px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rnx-st.bad{color:var(--ps-bad)}
.rnx-act{grid-column:2;grid-row:1/span 2;display:flex;gap:8px}
.rnx-act:empty{display:none}
.rnx-row + .shl-acts{border-top:1px solid var(--ps-hair);padding-top:16px;margin-top:0}
@media (max-width:520px){.rnx-row{grid-template-columns:1fr}.rnx-act{grid-column:1;grid-row:auto}}
.shl-pg{position:relative;height:6px;margin:8px 0 0;border-radius:9999px;background:var(--ps-fill);overflow:hidden}
.shl-pg i{position:absolute;inset:0 auto 0 0;overflow:hidden;width:4%;border-radius:inherit;background:var(--ps-link);transition:width .4s var(--ps-ease,ease)}
.shl-pg[data-run] i{width:30%;animation:shl-pg 1.2s ease-in-out infinite}
.shl-pg:not([data-run]) i::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);transform:translateX(-100%);animation:shl-sh 1.4s ease-in-out infinite}
@keyframes shl-sh{to{transform:translateX(100%)}}
@keyframes shl-pg{from{left:-30%}to{left:100%}}
@media (prefers-reduced-motion:reduce){.shl-pg i{transition:none}.shl-pg i::after{display:none}.shl-pg[data-run] i{animation:none;width:100%;opacity:.45}}
.shl-link{display:flex;gap:8px;margin-top:4px}
.shl-link .p-in{font-size:13px;color:var(--ps-ink-2)}
.shl-link .p-ghost{flex:none;height:42px}
.shl-acts{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
.shl-acts button[hidden]{display:none}
.cvg-run[hidden]{display:none}
.cvg-steps{margin:0 0 12px;padding-left:20px;font:400 14px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.cvg-steps li + li{margin-top:4px}
.cvg-steps b{color:var(--ps-ink);font-weight:600}
.cvg-line{display:flex;align-items:center;gap:8px;padding:8px 8px 8px 12px;border-radius:10px;background:var(--ps-hair);box-shadow:inset 0 0 0 1px var(--ps-line)}
.cvg-line code{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12px/1.4 var(--ps-font);color:var(--ps-ink)}
.cvg-line .p-ghost{flex:0 0 auto;height:30px;padding:0 12px}
@media (max-width:760px){.shl-panel{width:100vw;top:92px}.shl.open .shl-toast{right:16px}}
@media (prefers-reduced-motion:reduce){.shl-toast{transition:none}}
/* ---- REVIEWS: the stepper, the review panel section, the roles' locks, performance
   marketing's header and the designer's archive. ---- */
.rv-st{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr))}
.rv-st li{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:0 6px;text-align:center;min-width:0}
.rv-st li+li::before{content:'';position:absolute;top:8px;right:calc(50% + 15px);left:calc(-50% + 15px);border-top:2px dashed var(--ps-line)}
.rv-st li[data-s="done"]+li::before{border-top-style:solid;border-top-color:var(--ps-link)}
.rv-dot{flex:none;width:18px;height:18px;margin-bottom:6px;box-sizing:border-box;border-radius:50%;display:grid;place-items:center;background:var(--ps-card);box-shadow:inset 0 0 0 2px var(--ps-line)}
.rv-st [data-s="done"] .rv-dot{background:var(--ps-link);box-shadow:0 0 0 4px color-mix(in srgb,var(--ps-link) 18%,transparent)}
.rv-dot svg{width:12px;height:12px;fill:var(--ps-card)}
.rv-st [data-s="cur"] .rv-dot{box-shadow:inset 0 0 0 2px var(--ps-link),0 0 0 4px color-mix(in srgb,var(--ps-link) 14%,transparent)}
.rv-st b{font:600 13.5px/1.3 var(--ps-font);color:var(--ps-ink)}
.rv-st [data-s="pend"] b{color:var(--ps-ink-2)}
.rv-st s{text-decoration:none;font:400 12px/1.35 var(--ps-font);color:var(--ps-dim)}
.rv-st-c{grid-template-columns:1fr;gap:0}
.rv-st-c li{display:grid;grid-template-columns:18px minmax(0,1fr);column-gap:10px;align-items:start;padding:0 0 12px;text-align:left}
.rv-st-c li:last-child{padding-bottom:0}
.rv-st-c li+li::before{display:none}
.rv-st-c li:not(:last-child)::after{content:'';position:absolute;left:8px;top:22px;bottom:2px;border-left:2px dashed var(--ps-line)}
.rv-st-c li[data-s="done"]:not(:last-child)::after{border-left-style:solid;border-left-color:var(--ps-link)}
.rv-st-c .rv-dot{grid-row:span 2;margin:0}
.rv-st-c b{font-size:12.5px}.rv-st-c s{font-size:11.5px}
.rv-pill{flex:none;display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:9999px;background:var(--ps-fill);color:var(--ps-ink-2);font:600 12px/1 var(--ps-font);white-space:nowrap}
.rv-pill::before{content:'';width:7px;height:7px;border-radius:50%;background:var(--ps-dim)}
.rv-pill[data-s="ready"]{background:var(--ps-good-q);color:var(--ps-ink)}   /* green ink on its own wash is 4.0–4.4:1 (2026-11-25 critique): the dot and wash carry the green, the words stay ink */
.rv-pill[data-s="ready"]::before{background:var(--ps-good)}
.rv{display:flex;flex-direction:column;gap:12px;padding:2px 16px 16px;box-shadow:inset 0 -1px 0 var(--ps-hair)}
.rv[hidden],.rv-dd[hidden]{display:none}
.rv-main{display:flex;flex-direction:column;gap:14px}
.shl-other{margin-right:auto;padding:0;border:none;background:none;color:var(--ps-ink-2);font:500 13px/1 var(--ps-font);cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--ps-line)}
.shl-other:hover{color:var(--ps-ink)}
.rv-todo{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rv-todo p{margin:0;font:400 12.5px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rv-todo ul{list-style:none;margin:2px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
.rv-todo li{display:flex;align-items:center;justify-content:space-between;gap:10px}
.rv-todo li>span{display:flex;flex-direction:column;min-width:0}
.rv-todo li b{font:500 13px/1.35 var(--ps-font);color:var(--ps-ink)}
.rv-todo li s{text-decoration:none;font:400 12px/1.35 var(--ps-font);color:var(--ps-dim)}
.rv-todo li .p-ghost{height:30px;padding:0 12px;font-size:12.5px;white-space:nowrap;flex:none}
/* the home page's campaign setup — hierarchy: figure + title, three fields, the plan as tiles */
.rsp{display:flex;flex-direction:column;margin:0 0 40px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);font-family:var(--ps-font);color:var(--ps-ink);max-width:1240px;overflow:hidden}
.rsp-h{display:flex;align-items:center;gap:28px;padding:24px 28px;background:var(--ps-card-h);border-bottom:1px solid var(--ps-hair)}
.rsp-fig{flex:none;display:block;width:150px;aspect-ratio:400/320;
  --hairline-plate:var(--ps-fill);--hairline-hi:var(--ps-ink);--hairline-edge:var(--ps-ink-2);--hairline-mid:var(--ps-ink-2);--hairline-lo:var(--ps-dim);--hairline-stroke:1}
.rsp:hover .rsp-fig{--hairline-hi:var(--ps-link)}
.rsp-fig svg{display:block;width:100%;height:100%}
.rsp-ht{min-width:0}
.rsp-k{display:block;font:500 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rsp-h h2{margin:4px 0 6px;font:500 26px/1.15 var(--ps-font);letter-spacing:-.015em;color:var(--ps-ink)}
.rsp-h p{margin:0;font:400 14px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.rsp-body{display:flex;flex-direction:column;gap:24px;padding:24px 28px}
.rsp-q{display:grid;grid-template-columns:minmax(200px,1.2fr) auto minmax(200px,1.2fr);gap:16px;align-items:end}
.rsp-f{display:flex;flex-direction:column;gap:8px;min-width:0}
.rsp-f>span,.rsp-ph b,.rsp-g>span{font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.rsp-f .p-in{width:100%;box-sizing:border-box;height:42px;font-size:15px}
.rsp-prod{display:flex;height:42px;box-sizing:border-box}
.rsp-prod button{white-space:nowrap;padding:0 16px}
.rsp-plan{display:flex;flex-direction:column;gap:12px}
.rsp-ph{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px}
.rsp-ph b,.rsp-n,.rsp-mt{white-space:nowrap}
.rsp-n{font:400 13px/1.2 var(--ps-font);color:var(--ps-dim)}
.rsp-mt{display:inline-flex;align-items:center;gap:6px;height:32px;margin-left:auto;padding:0 8px 0 10px;border:none;border-radius:9999px;background:none;color:var(--ps-ink);font:500 13px/1 var(--ps-font);cursor:pointer}
.rsp-mt:hover{background:var(--ps-fill)}
.rsp-mt svg{width:18px;height:18px;fill:currentColor;flex:none}
.rsp-mt svg:last-child{transition:transform var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-mt[aria-expanded="true"] svg:last-child{transform:rotate(180deg)}
.rsp-more{display:flex;flex-wrap:wrap;gap:16px 32px;padding:16px;border-radius:12px;background:var(--ps-fill)}
.rsp-more[hidden]{display:none}
.rsp-g{display:flex;flex-direction:column;gap:8px}
.rsp-tg{display:flex;gap:8px;flex-wrap:wrap}
.rsp-t{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px;border:none;border-radius:9999px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-ink-2);font:500 13px/1 var(--ps-font);cursor:pointer}
.rsp-t:hover{color:var(--ps-ink)}
.rsp-t[aria-pressed="true"]{background:var(--ps-accent);color:var(--ps-accent-i);box-shadow:none;padding-left:10px}
.rsp-t svg{width:16px;height:16px;fill:currentColor}
.rsp-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:10px}
.rsp-tile{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 14px 14px 16px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rsp-tt{display:flex;flex-direction:column;gap:3px;min-width:0}
.rsp-tt s{text-decoration:none;font:400 12px/1.2 var(--ps-font);color:var(--ps-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rsp-tt b{font:500 16px/1.2 var(--ps-font);color:var(--ps-ink)}
.rsp-lg{display:flex;gap:4px;flex:none}
.rsp-l{display:inline-grid;place-items:center;width:32px;height:26px;padding:0;border:none;border-radius:7px;background:var(--ps-fill);color:var(--ps-ink-2);font:600 11px/1 var(--ps-font);letter-spacing:.04em}
.rsp-ar{background:none;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-dim);cursor:pointer}
.rsp-ar:hover{color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-ink-2)}
/* AR on is a MARK, so it takes the link ink: the resting navy tint all but vanishes on a dark card */
.rsp-ar[aria-pressed="true"]{background:var(--ps-link);color:var(--ps-app);box-shadow:none}
.rsp-ft{display:flex;align-items:center;gap:16px;padding:16px 28px;border-top:1px solid var(--ps-hair)}
.rsp-st{flex:1;margin:0;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2);min-width:0}
.rsp-st.bad{color:var(--ps-bad)}
.rsp-blank{height:42px;padding:0 6px;border:none;background:none;color:var(--ps-ink-2);font:500 14px/1 var(--ps-font);cursor:pointer;text-decoration:underline;text-decoration-color:var(--ps-line);text-underline-offset:4px}
.rsp-blank:hover{color:var(--ps-ink);text-decoration-color:currentColor}
.rsp-go{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 18px 0 22px;white-space:nowrap}
.rsp-go svg{width:18px;height:18px;fill:currentColor}
.rsp button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
@media (max-width:900px){.rsp-q{grid-template-columns:1fr 1fr}.rsp-q .rsp-f:first-child{grid-column:1/-1}}
@media (max-width:600px){.rsp-h{padding:20px;gap:18px}.rsp-fig{width:96px}.rsp-h h2{font-size:21px}.rsp-body{padding:20px}.rsp-q{grid-template-columns:1fr}.rsp-ft{padding:14px 20px;flex-wrap:wrap}.rsp-st{flex-basis:100%;order:3}.rsp-go{flex:1;justify-content:center}.rsp-tiles{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.rsp-mt svg:last-child{transition:none}}
.rv-h{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.rv-h>div{display:flex;flex-direction:column;gap:2px;min-width:0}
.rv-k{font:500 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rv-h b{font:600 15px/1.3 var(--ps-font);color:var(--ps-ink);overflow-wrap:anywhere}
.rv-lead,.rv-since{margin:0;font:400 12.5px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.rv-since{color:var(--ps-ink)}
.rv-acts{display:flex;flex-wrap:wrap;gap:8px}
.rv-acts button{height:36px}
.rv-acts .p-btn{flex:1 1 auto}
.rv-ntf{align-self:flex-start;border:none;background:none;padding:0;color:var(--ps-link);font:500 12.5px/1.4 var(--ps-font);text-decoration:underline;cursor:pointer}
.rv-dd{border-radius:10px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rv-dd summary{padding:10px 12px;font:600 13px/1.3 var(--ps-font);color:var(--ps-ink);cursor:pointer}
.rv-dd[open] summary{box-shadow:inset 0 -1px 0 var(--ps-hair)}
.rv-dd .rv-lks{padding:12px}
.rv-lks{display:flex;flex-direction:column;gap:14px}
.rv-lk{display:flex;flex-direction:column;gap:6px;min-width:0}
.rv-lk-t{display:flex;flex-direction:column;gap:1px}
.rv-lk-t b{font:600 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.rv-lk-t s{text-decoration:none;font:400 12px/1.4 var(--ps-font);color:var(--ps-dim)}
.rv-lk-r{display:flex;gap:8px}
.rv-lk-r .p-in{flex:1;min-width:0;height:36px;font-size:12.5px;color:var(--ps-ink-2)}
.rv-lk-r .p-ghost{flex:none;height:36px}
.rv-drv{display:flex;flex-direction:column;gap:6px;padding:0 12px 12px;font:500 12.5px/1.3 var(--ps-font);color:var(--ps-ink)}
.rv-drv-r{display:flex;gap:8px}.rv-drv .p-in{flex:1;min-width:0;height:36px;font-size:12.5px}.rv-drv .p-ghost{flex:none;height:36px}
.shl-step{font-weight:600;color:var(--ps-ink)}
.shl[data-role="ct"] .shl-leave,.shl[data-role="pm"] .shl-leave{display:none}
.shl-dlg-c.shl-wide{width:min(580px,100%)}
.shl-lks{margin:4px 0 0}
/* the content team: the Copy view and nothing else — no studio switcher, project, folder,
   save, Design, Preview or Share. Undo, Redo and the theme stay. */
html[data-rv-role="ct"] .p-top>.p-seg:not(.p-seg-mode),html[data-rv-role="ct"] .p-top>.p-vr,html[data-rv-role="ct"] .p-top>.p-tgrp:not(.p-tgrp-h),
html[data-rv-role="ct"] .p-seg-mode,html[data-rv-role="ct"] .p-prev,html[data-rv-role="ct"] .p-share{display:none!important}
/* performance marketing and the content team: the Ad sets window (Images for one, Edit text for
   the other) with nothing to choose, switch, share or close; the review panel over it */
html.rv-pm .as-ov{top:var(--rvh,150px)}
html.rv-as:not(.rv-pm) .as-mode,html.rv-as .as-srcgrp>.p-ghost:not(.as-ico),html.rv-as .as-share,html.rv-as .as-bar-sep,html.rv-as .as-x{display:none!important}
html.rv-pm .as-dl{display:none!important}
html.rs-on .as-srcgrp>.p-ghost:not(.as-ico),html.rs-on .as-share,html.rs-on .as-bar-sep{display:none!important}
html.rs-on .shl-pill{z-index:210}html.rs-on .shl-panel{z-index:211;top:0}html.rs-on .shl-toast{z-index:212}
.rvh{position:fixed;top:0;left:0;right:0;z-index:205;background:var(--ps-card);color:var(--ps-ink);box-shadow:inset 0 -1px 0 var(--ps-line);font-family:var(--ps-font)}
.rvh-in{padding:12px 24px;display:flex;align-items:center;gap:16px 32px}

.rvh-t{flex:0 1 auto;display:flex;flex-direction:column;gap:2px;min-width:0;max-width:340px}
.rvh-k{font:500 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvh-t b{overflow:hidden;font:600 17px/1.25 var(--ps-font);letter-spacing:-.01em;white-space:nowrap;text-overflow:ellipsis}
.rvh-d{display:flex;gap:24px;margin:0}
.rvh-d div{display:flex;flex-direction:column;gap:2px}
.rvh-d dt{font:500 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvh-d dd{margin:0;font:600 14px/1.3 var(--ps-font);white-space:nowrap}
.rvh-d dd s{text-decoration:none;font-weight:400;color:var(--ps-ink-2)}
.rvh-dl{height:36px}
.rvh-note{margin:0;font:400 12.5px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.rvh-note button{border:none;background:none;padding:0;color:var(--ps-link);font:inherit;text-decoration:underline;cursor:pointer}
@media (min-width:761px){html.rs-on.shl-open .as-ov,html.rv-pm.shl-open .rvh{right:340px}}
.rvh-st{flex:1 1 auto;min-width:0;list-style:none;margin:0;padding:0;display:flex;align-items:center}
.rvh-st li{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:8px}
.rvh-st li:last-child{flex:0 0 auto}
.rvh-st li:not(:last-child)::after{content:'';flex:1;min-width:16px;margin:0 6px 0 4px;border-top:2px dashed var(--ps-line)}
.rvh-st li[data-s="done"]:not(:last-child)::after{border-top-style:solid;border-top-color:var(--ps-link)}
.rvh-st i{flex:none;width:16px;height:16px;box-sizing:border-box;border-radius:50%;display:grid;place-items:center;background:var(--ps-card);box-shadow:inset 0 0 0 2px var(--ps-line)}
.rvh-st [data-s="done"] i{background:var(--ps-link);box-shadow:none}
.rvh-st [data-s="cur"] i{box-shadow:inset 0 0 0 2px var(--ps-link),0 0 0 3px color-mix(in srgb,var(--ps-link) 16%,transparent)}
.rvh-st i svg{width:11px;height:11px;fill:var(--ps-card)}
.rvh-st b{flex:none;font:500 13px/1.3 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap}
.rvh-st [data-s="cur"] b{font-weight:600;color:var(--ps-ink)}
.rvh-a{flex:none;display:flex;gap:8px}
.rvh-a button,.rvh-df button{height:36px;white-space:nowrap}
.rvh-dlg{width:min(720px,calc(100vw - 32px));max-height:calc(100vh - 64px);padding:0;border:none;border-radius:16px;background:var(--ps-card);color:var(--ps-ink);box-shadow:0 0 0 1px var(--ps-line);font-family:var(--ps-font)}
.rvh-dlg[open]{display:flex;flex-direction:column}
.rvh-dlg::backdrop{background:rgba(0,0,0,.45)}
.rvh-dh{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:20px 20px 0 24px}
.rvh-dh h2{margin:2px 0 0;font:600 20px/1.25 var(--ps-font);letter-spacing:-.01em;overflow-wrap:anywhere}
.rvh-x{flex:none;width:36px;height:36px;padding:0;font-size:20px;line-height:1}
.rvh-db{flex:1;overflow:auto;padding:16px 24px 8px;display:flex;flex-direction:column;gap:28px}
.rvh-dm{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;font:400 13px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvh-db h3{margin:0 0 16px;font:600 15px/1.3 var(--ps-font)}
.rvh-db h3 s{margin-left:4px;text-decoration:none;font-weight:400;color:var(--ps-dim)}
.rvh-al{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.rvh-al>li{padding:16px;border-radius:12px;background:var(--ps-fill)}
.rvh-al>li[data-s="done"]{background:var(--ps-good-q)}
.rvh-ah{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.rvh-ah b{font:600 14px/1.3 var(--ps-font)}
.rvh-ah button{height:32px}
.rvh-now{font:500 12px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvh-al .rv-dot{background:var(--ps-fill)}
.rvh-none{margin:0;font:400 13px/1.5 var(--ps-font);color:var(--ps-dim)}
.rvh-df{display:flex;justify-content:flex-end;padding:16px 24px 20px;box-shadow:inset 0 1px 0 var(--ps-hair)}
@media (max-width:1000px){.rvh-st li{flex:1 1 auto}.rvh-st b{display:none}.rvh-st [data-s="cur"] b{display:block}}
@media (max-width:760px){.rvh-in{flex-wrap:wrap;padding:12px 16px}.rvh-t{flex:1 1 100%;max-width:none}.rvh-st{flex:1 1 100%;order:3}.rvh-a{flex:1 1 100%}.rvh-a button{flex:1}}
/* the ad set review in the panel */
.rs-cur{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:10px;background:var(--ps-fill)}
.rs-cur b{font:600 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.rs-auds{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.rs-a{display:flex;flex-direction:column;gap:6px;padding:12px 0;box-shadow:inset 0 -1px 0 var(--ps-hair)}
.rs-a:first-child{padding-top:0}.rs-a:last-child{padding-bottom:0;box-shadow:none}
.rs-a.rs-on .rs-ah b{color:var(--ps-link)}
.rs-ah{display:flex;align-items:center;justify-content:space-between;gap:8px}
.rs-ah b{font:600 13.5px/1.3 var(--ps-font);color:var(--ps-ink);overflow-wrap:anywhere}
.rs-mini{display:flex;align-items:center;gap:4px}
.rs-mini i{width:22px;height:4px;border-radius:2px;background:var(--ps-line)}
.rs-mini i[data-s="done"]{background:var(--ps-link)}
.rs-mini i[data-s="cur"]{background:color-mix(in srgb,var(--ps-link) 45%,var(--ps-line))}
.rs-mini s{margin-left:6px;text-decoration:none;font:400 12px/1.35 var(--ps-font);color:var(--ps-dim);min-width:0}
.rs-its{display:flex;flex-direction:column;gap:6px}
.rs-it{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
.rs-it>span{flex:none;width:34px;font:600 11.5px/1 var(--ps-font);color:var(--ps-ink-2)}
.rs-it button,.rs-it a{height:30px;padding:0 12px;font-size:12.5px;text-decoration:none;display:inline-flex;align-items:center}
.rs-wait{text-decoration:none;font:400 12px/1.35 var(--ps-font);color:var(--ps-dim)}
.rs-eo{display:flex;align-items:center;gap:6px;font:400 12px/1.35 var(--ps-font);color:var(--ps-ink-2)}
.rvh-auds{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.rvh-auds li{display:flex;align-items:center;gap:10px;padding:6px 6px 6px 12px;border-radius:10px;background:var(--ps-fill)}
.rvh-auds li[data-s="done"]{background:var(--ps-good-q)}
.rvh-auds b{font:600 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvh-auds s{text-decoration:none;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvh-auds button{height:30px;padding:0 12px;font-size:12.5px}
.rvh-auds li:not([data-s="done"]){padding-right:12px}
.rsd{display:flex;flex-direction:column;gap:12px}
.rsd[hidden],.rsd-new[hidden],.rsd-add[hidden]{display:none}
.rsd-new{display:flex;flex-direction:column;gap:12px}
.rsd-mode{display:flex}.rsd-mode button{flex:1}
.rsd-prod{display:flex;width:100%}.rsd-prod button{flex:1}
.rsd-cap{margin:4px 0 -4px;font:600 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.rsd-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.rsd select.p-in{height:36px}
.rva-aus{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.rva-au{display:flex;flex-direction:column;gap:14px;padding:18px 0;box-shadow:inset 0 -1px 0 var(--ps-hair)}
.rva-au:first-child{padding-top:0}.rva-au:last-child{padding-bottom:0;box-shadow:none}
.rva-au-h{display:flex;align-items:center;justify-content:space-between;gap:10px}
.rva-au-h b{font:600 14.5px/1.3 var(--ps-font)}
.rva-au-p{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rva-pj{display:inline-flex;align-items:center;gap:10px;padding:6px 10px 6px 6px;border:none;border-radius:12px;background:var(--ps-fill);color:var(--ps-ink);font:inherit;text-align:left;cursor:pointer}
.rva-pj:hover{box-shadow:0 0 0 2px var(--ps-link)}
.rva-pj:disabled{opacity:.5;cursor:default;box-shadow:none}
.rva-pj .rva-th{width:40px;height:40px;border-radius:8px}
.rva-pj>span:nth-child(2){display:flex;flex-direction:column;gap:1px;min-width:0}
.rva-pj b{font:600 12.5px/1.3 var(--ps-font)}.rva-pj s{max-width:160px;overflow:hidden;text-decoration:none;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap;text-overflow:ellipsis}
.rva-pj .rva-i{width:16px;height:16px;color:var(--ps-dim)}
/* the designer's archive */
.rva{max-width:1240px;margin-inline:auto;display:flex;flex-direction:column;gap:20px;font-family:var(--ps-font);color:var(--ps-ink)}
.rva-bar{display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px}
.rva-bar[hidden]{display:none}
.rva-gd{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding:12px 16px;border-radius:14px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair)}
.rva-gd[hidden]{display:none}
.rva-gd-t{display:flex;align-items:center;gap:12px;min-width:0;flex:1 1 280px}
.rva-gd-t>i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--ps-dim)}
.rva-gd[data-s="ok"] .rva-gd-t>i{background:var(--ps-good)}
.rva-gd[data-s="exp"] .rva-gd-t>i{background:var(--ps-warn)}
.rva-gd[data-s="busy"] .rva-gd-t>i{background:var(--ps-link);animation:rvaGdP 1s ease-in-out infinite alternate}
@keyframes rvaGdP{to{opacity:.3}}
@media (prefers-reduced-motion:reduce){.rva-gd[data-s="busy"] .rva-gd-t>i{animation:none}}
.rva-gd-t>span{display:flex;flex-direction:column;gap:2px;min-width:0}
.rva-gd-k{font:500 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-gd-t s{text-decoration:none;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-ink-2);overflow-wrap:anywhere}
.rva-gd-t s b{font-weight:500;color:var(--ps-ink)}
.rva-gd-a{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rva-gd-a .p-ghost,.rva-gd-a .p-btn{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px;white-space:nowrap}
.rva-gd-a svg{width:16px;height:16px;fill:currentColor}
.rva-gd-sw{border:none;background:none;padding:0 4px;font:400 12.5px/1 var(--ps-font);color:var(--ps-link);text-decoration:underline;cursor:pointer}
.rva-gd-sw:disabled,.rva-gd-a button:disabled{opacity:.5;cursor:default}
.rva-hl{display:flex;flex-direction:column;gap:14px;padding:18px 20px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair)}
.rva-hl[hidden]{display:none}
.rva-sx-h{display:flex;align-items:center;justify-content:space-between;gap:12px}
.rva-sx-h>b{font:500 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-sx-ts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.rva-sx-t{display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:12px;background:var(--ps-fill)}
.rva-sx-t b{font:400 28px/1.1 var(--ps-font);color:var(--ps-ink);font-variant-numeric:tabular-nums}
.rva-sx-t b i{font-style:normal;font-size:16px;color:var(--ps-dim)}
.rva-sx-t span{font:500 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-sx-t s{text-decoration:none;font:400 12px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rva-sx-bar{display:flex;gap:2px;height:8px;border-radius:9999px;overflow:hidden;background:var(--ps-fill)}
.rva-sx-bar i{display:block;height:100%}
.rva-sx-bar i[data-i="0"],.rva-sx-lg li[data-i="0"] i{background:var(--ps-dim)}
.rva-sx-bar i[data-i="1"],.rva-sx-lg li[data-i="1"] i{background:var(--ps-warn)}
.rva-sx-bar i[data-i="2"],.rva-sx-lg li[data-i="2"] i{background:var(--ps-link)}
.rva-sx-bar i[data-i="3"],.rva-sx-lg li[data-i="3"] i{background:var(--ps-good)}
.rva-sx-lg{display:flex;flex-wrap:wrap;gap:6px 18px;margin:-6px 0 0;padding:0;list-style:none;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rva-sx-lg li{display:flex;align-items:center;gap:6px}
.rva-sx-lg i{width:8px;height:8px;border-radius:50%}
.rva-sx-lg b{font-weight:500;color:var(--ps-ink);font-variant-numeric:tabular-nums}
.rva-sx-wt{display:flex;gap:12px;flex-wrap:wrap;font:400 12.5px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rva-sx-wt>span{flex:none;color:var(--ps-dim);padding-top:1px}
.rva-sx-wt ul{flex:1 1 300px;margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:2px}
.rva-sx-wt b{font-weight:500;color:var(--ps-ink)}
.rva-sx-wt s{text-decoration:none;color:var(--ps-ink-2);margin-left:6px}
.rva-sx-more{color:var(--ps-dim)}
.rva-sx-w{margin:0;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-dim);font-style:italic}
.rva-hl-up{display:flex;align-items:center;gap:8px;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap}
.rva-bar p{flex:1 1 300px;margin:0;font:400 13.5px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rva-add{flex:1 1 360px;display:flex;gap:8px}
.rva-add .p-in{flex:1;min-width:0;height:36px}
.rva-wait,.rva-err{margin:0;font:400 13.5px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rva-sign{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:16px 20px;margin:0 0 20px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair)}
body:has(.rva-sign) .ds-sign{display:none}
.rva-sign>span{flex:1 1 280px;display:flex;flex-direction:column;gap:2px}
.rva-sign b{font:500 14px/1.4 var(--ps-font);color:var(--ps-ink)}
.rva-sign s{text-decoration:none;font:400 13px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rva-err{color:var(--ps-bad)}
.rva-g h3,.rva-sec h3{margin:0 0 12px;font:600 15px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-g h3 s,.rva-sec h3 s{margin-left:4px;text-decoration:none;font-weight:400;color:var(--ps-dim)}
.rva-g+.rva-g{margin-top:28px}
.rva-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}
.rva-c{display:flex;align-items:center;gap:14px;padding:12px;border:none;border-radius:16px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line);color:var(--ps-ink);font:inherit;text-align:left;cursor:pointer}
.rva-c:hover{box-shadow:0 0 0 2px var(--ps-link)}
.rva-c:focus-visible,.rva button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rva-th{flex:none;width:72px;height:72px;overflow:hidden;border-radius:10px;background:var(--ps-fill)}
.rva-th img{display:block;width:100%;height:100%;object-fit:cover}
.rva-ct{flex:1;display:flex;flex-direction:column;gap:6px;min-width:0}
.rva-n{display:flex;align-items:center;justify-content:space-between;gap:8px}
.rva-n b{overflow:hidden;font:600 14.5px/1.3 var(--ps-font);white-space:nowrap;text-overflow:ellipsis}
.rva-mini{display:flex;flex-wrap:wrap;gap:4px 12px;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rva-mini span{display:inline-flex;align-items:center;gap:5px}
.rva-mini i{width:8px;height:8px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--ps-line)}
.rva-mini [data-s="done"] i{background:var(--ps-link);box-shadow:none}
.rva-mini [data-s="cur"] i{box-shadow:inset 0 0 0 1.5px var(--ps-link)}
.rva-m{font:400 12px/1.35 var(--ps-font);color:var(--ps-dim)}
.rva-i{width:18px;height:18px;flex:none;fill:currentColor}
.rva-back{display:inline-flex;align-items:center;gap:6px;height:32px;margin-bottom:20px;padding:0 14px 0 10px}
.rva-dh{display:flex;align-items:center;flex-wrap:wrap;gap:16px 20px;max-width:1240px;margin-bottom:24px}
.rva-th-l{width:88px;height:88px;border-radius:12px;box-shadow:0 0 0 1px var(--ps-hair)}
.rva-dt{flex:1 1 300px;display:flex;flex-direction:column;gap:6px;min-width:0}
.rva-dt h2{margin:0;font:600 26px/1.2 var(--ps-font);letter-spacing:-.01em;overflow-wrap:anywhere}
.rva-st{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;font:400 13px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rva-da{display:flex;flex-wrap:wrap;gap:8px}
.rva-da .p-btn,.rva-da .rva-a{display:inline-flex;align-items:center;gap:8px;height:40px;text-decoration:none}
.rva-cols{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;align-items:start;max-width:1240px}
.rva-main,.rva-side{display:flex;flex-direction:column;gap:20px;min-width:0}
.rva-card{padding:20px;border-radius:16px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line)}
.rva-card h3{margin:0 0 16px;font:600 15px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-card h3 s{margin-left:4px;text-decoration:none;font-weight:400;color:var(--ps-dim)}
.rva-sub{margin:-10px 0 14px;font:400 12.5px/1.45 var(--ps-font);color:var(--ps-dim)}
.rva-next{margin:20px 0 0;padding:12px 14px;border-radius:10px;background:var(--ps-fill);font:500 13px/1.45 var(--ps-font);color:var(--ps-ink)}
.rva-next[data-s="ready"]{background:var(--ps-good-q)}
.rva-since{margin:10px 0 0;font:400 12.5px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.rva-lks{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.rva-lk{display:flex;align-items:center;gap:14px;padding:14px 0;box-shadow:inset 0 -1px 0 var(--ps-hair)}
.rva-lk:first-child{padding-top:0}.rva-lk:last-child{padding-bottom:0;box-shadow:none}
.rva-lk-i{flex:none;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--ps-fill);color:var(--ps-ink-2)}
.rva-lk-t{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.rva-lk-t b{font:600 13.5px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-lk-t s{text-decoration:none;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rva-lk-t code{margin-top:2px;overflow:hidden;font:400 11.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--ps-dim);white-space:nowrap;text-overflow:ellipsis}
.rva-cp{flex:none;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px 0 12px}
.rva-cp .rva-i{width:16px;height:16px}
.rva-cp[data-done="1"]{color:var(--ps-good)}
.rva-log{flex:none;padding:0;overflow:visible;box-shadow:none}
.rva-log>li:first-child{padding-top:0}.rva-log>li:last-child{padding-bottom:0;box-shadow:none}
.rva-dl{display:flex;flex-direction:column;margin:0}
.rva-dl div{display:flex;flex-direction:column;gap:4px;padding:12px 0;box-shadow:inset 0 -1px 0 var(--ps-hair)}
.rva-dl div:first-child{padding-top:0}.rva-dl div:last-child{padding-bottom:0;box-shadow:none}
.rva-dl dt{font:500 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rva-dl dd{margin:0;font:400 13.5px/1.45 var(--ps-font);color:var(--ps-ink);overflow-wrap:anywhere}
.rva-chips{display:flex;flex-wrap:wrap;gap:6px}
.rva-chips span{padding:3px 9px;border-radius:9999px;background:var(--ps-fill);font:500 12px/1.4 var(--ps-font);color:var(--ps-ink)}
.rva-live{display:inline-flex;align-items:center;gap:7px}
.rva-live::before{content:'';width:7px;height:7px;border-radius:50%;background:var(--ps-good)}
.rva-drv{display:flex;gap:8px}
.rva-drv .p-in{flex:1;min-width:0;height:36px}.rva-drv .p-ghost{flex:none;height:36px}
.rva-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.rva-rm{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;border:none;background:none;padding:4px 2px;color:var(--ps-dim);font:500 12.5px/1.4 var(--ps-font);cursor:pointer}
.rva-rm .rva-i{width:16px;height:16px}
.rva-rm:hover{color:var(--ps-bad)}
@media (max-width:1100px){.rva-cols{grid-template-columns:1fr}}
@media (max-width:760px){.rva-grid{grid-template-columns:1fr}.rva-dt h2{font-size:21px}.rva-th-l{width:64px;height:64px}.rva-da{width:100%;flex-direction:column-reverse}.rva-da .p-btn,.rva-da .rva-a{justify-content:center;white-space:nowrap}.rva-card{padding:16px}.rva-cp span{display:none}.rva-cp{padding:0 10px}}
/* TYPE HIERARCHY for the review surfaces (2026-10-27, by request: "too text heavy… too many
   bold… introduce muted colours… don't use bold"). One layer over everything above, so it wins
   by order: nothing here is 600 any more. Titles and names are Medium 500 in ink; everything
   else is Regular 400, and the colour carries the rank — ink for what you read, ink-2 for what
   explains it, dim for dates, counts and metadata. Size steps down with importance. */
.shl-panel h2,.shl-dlg h2,.rvh-dh h2,.rva-dt h2{font-weight:500}
.rvh-t b{font-weight:500}
.rva-g h3,.rva-sec h3,.rva-card h3,.rvh-db h3,.rsd-cap{font:500 14px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rva-card h3 s,.rvh-db h3 s,.rva-g h3 s{color:var(--ps-dim)}
.shl-who b,.shl-av,.rv-h b,.rv-lk-t b,.rva-lk-t b,.rvh-ah b,.rva-au-h b,.rva-n b,.rs-ah b,.rs-cur b,.rvh-auds b,.rv-dd summary{font-weight:500}
.shl-who b{font-size:13px;color:var(--ps-ink)}
.shl-who b s{color:var(--ps-dim)}
.shl-av{color:var(--ps-ink-2)}
.shl-who time{color:var(--ps-dim)}
.shl-list ul li{color:var(--ps-ink-2)}
.shl-list ul li b{font-weight:400;color:var(--ps-ink)}
.shl-list em{color:var(--ps-dim)}
.shl-step{font-weight:400;color:var(--ps-ink)}
.shl-list ul li b:has(+ .shl-step){color:var(--ps-dim)}
.shl-ph p b,.shl-me b,.shl-lead b{font-weight:500}
.rv-st b{font:500 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.rv-st [data-s="pend"] b{color:var(--ps-ink-2);font-weight:400}
.rv-st s{color:var(--ps-dim)}
.rvh-st [data-s="cur"] b{font-weight:500}
.rvh-d dd{font-weight:400}
.rv-pill{font-weight:500}
.rs-it>span,.rva-pj b{font-weight:500}
.rva-pj b{color:var(--ps-ink)}
.rva-pj s,.rvh-now,.rva-lk-t s,.rv-lk-t s{color:var(--ps-dim)}
.rvh-ah{margin-bottom:12px}
.rva-dl dt{font-weight:400}
.rva-chips span{font-weight:400;color:var(--ps-ink-2)}
.rva .p-btn,.rva .p-ghost,.rvh button,.rvh-dlg button,.shl-panel button,.shl-dlg button,.rva-rm{font-weight:500}
.rv-st b,.rvh-st [data-s="cur"] b{font-weight:400}
.rv-st [data-s="done"] b{color:var(--ps-ink-2)}
.rv-st [data-s="pend"] b{color:var(--ps-dim)}
.rva-next,.rvh-now{font-weight:400;color:var(--ps-ink-2)}
.rv-k,.rvh-k{font-weight:400;color:var(--ps-dim)}
.shl-av,.rv-pill{font-weight:400}
.rva-au-h b,.rvh-ah b,.rs-ah b{color:var(--ps-ink)}

/* ACTIVITY (2026-10-27): designed rather than listed. An entry is a person and a time, then
   one group per place. Medium 500 is the person only; the place is a small dim kicker; a field
   is ink with its verb in italic; the old words are italic, dim and struck, the new words sit
   under them on a hairline rule; design and photo notes are italic footnotes. The bundled face
   has no italic, so the browser slants it. */
.shl-list>li.lg{padding:16px 0}
.shl-list .lg-h{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.shl-list .lg-h .shl-av{width:26px;height:26px;font:500 11.5px/1 var(--ps-font);color:var(--ps-ink-2);background:var(--ps-fill)}
.shl-list .lg-who{font:500 13.5px/1.3 var(--ps-font);color:var(--ps-ink)}
.shl-list .lg-who s{text-decoration:none;font-weight:400;font-style:italic;color:var(--ps-dim)}
.shl-list .lg-h time{margin-left:auto;font:400 12px/1.3 var(--ps-font);color:var(--ps-dim);white-space:nowrap;font-variant-numeric:tabular-nums}
.shl-list .lg-g{margin-left:36px}
.shl-list .lg-g+.lg-g{margin-top:12px}
.shl-list .lg-p{margin-bottom:6px;font:400 11.5px/1.35 var(--ps-font);color:var(--ps-dim);letter-spacing:.01em}
.shl-list .lg-g ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.shl-list .lg-c{display:flex;flex-direction:column;gap:6px}
.shl-list .lg-f{font:400 13px/1.35 var(--ps-font);color:var(--ps-ink)}
.shl-list .lg-f em,.shl-list .lg-n{font-style:italic;color:var(--ps-dim)}
.shl-list .lg-v{display:flex;flex-direction:column;gap:3px;padding:2px 0 2px 12px;box-shadow:inset 2px 0 0 var(--ps-line);overflow-wrap:anywhere}
.shl-list .lg-v del{font:italic 400 12.5px/1.45 var(--ps-font);color:var(--ps-dim);text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--ps-dim) 60%,transparent)}
.shl-list .lg-v ins{font:400 13px/1.45 var(--ps-font);color:var(--ps-ink);text-decoration:none}
.shl-list .lg-n{font:italic 400 12.5px/1.45 var(--ps-font)}
.shl-list .lg-s{display:flex;align-items:center;gap:8px;font:400 13px/1.35 var(--ps-font);color:var(--ps-ink)}
.shl-list .lg-s i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--ps-good)}
.shl-list .lg-s[data-back="1"] i{background:none;box-shadow:inset 0 0 0 1.5px var(--ps-dim)}
.shl-list .lg-s[data-back="1"]{color:var(--ps-ink-2)}
.shl-list .lg-more{margin:10px 0 0 36px;font:italic 400 12px/1.4 var(--ps-font);color:var(--ps-dim)}
.shl-empty{font-style:italic}

/* the same person again, within six hours: one name for the run, each entry keeps its time */
.shl-list>li.lg[data-cont]{padding-top:4px}
.shl-list>li.lg:has(+ li.lg[data-cont]){box-shadow:none;padding-bottom:6px}
.shl-list .lg[data-cont] .lg-h{margin-bottom:6px}
.shl-list .lg[data-cont] .shl-av,.shl-list .lg[data-cont] .lg-who{visibility:hidden}
.shl-list .lg[data-cont] .lg-h{height:16px}

/* footnotes in the panel: italic and quiet, their one action stays upright in the link colour */
.rv-lead{font-style:italic;color:var(--ps-dim)}
.rv-lead a{font-style:normal;font-weight:500;color:var(--ps-link);text-decoration:none;white-space:nowrap}
.rv-lead a:hover{text-decoration:underline;text-underline-offset:2px}
.rv-ntf{font-style:italic;font-weight:400;text-decoration:none}
.shl-me{font-style:italic;color:var(--ps-dim)}
.shl-me b{font-style:normal;font-weight:500;color:var(--ps-ink)}
.shl-me button{font-style:normal}
.shl-state{font-style:italic}
/* ---- Review links, redesigned: one number leads, steps as columns, cards say what is next ---- */
.rva-bar{justify-content:flex-end}
.rva-add{position:relative;flex:0 1 420px;display:flex;align-items:center;gap:8px}
.rva-add-i{position:absolute;left:12px;width:18px;height:18px;fill:var(--ps-dim);pointer-events:none}
.rva-add .p-in{height:38px;padding-left:38px}
.rva{container-type:inline-size}
/* the setup widget's shape: a header band, then the body */
.rva-hl{flex-direction:column;align-items:stretch;gap:0;padding:0;overflow:hidden;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rvo-h{display:flex;align-items:center;gap:28px;padding:24px 28px;background:var(--ps-card-h)}
.rvo-ht{flex:1;min-width:0;display:flex;align-items:center;gap:16px}
.rvo-t{flex:1;min-width:0}
.rvo-t h2{margin:4px 0 6px;font:500 26px/1.15 var(--ps-font);letter-spacing:-.015em;color:var(--ps-ink)}
.rvo-t p{margin:0;font:400 14px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.rvo-in{display:flex;flex-direction:column;gap:14px;padding:24px 28px;border-top:1px solid var(--ps-hair)}
.rvo-in[hidden]{display:none}
.rvo-in .rvo-steps{padding:0;border:none}
.rvo-fig{flex:none;display:block;width:150px;aspect-ratio:400/320;
  --hairline-plate:var(--ps-fill);--hairline-hi:var(--ps-ink);--hairline-edge:var(--ps-ink-2);--hairline-mid:var(--ps-ink-2);--hairline-lo:var(--ps-dim);--hairline-stroke:1}
.rva-hl:hover .rvo-fig{--hairline-hi:var(--ps-link)}
.rvo-fig svg{display:block;width:100%;height:100%}
@container (max-width:700px){.rvo-h{flex-direction:column;align-items:flex-start;padding:20px;gap:12px}.rvo-fig{width:96px}.rvo-ht{align-self:stretch;flex-direction:column;align-items:flex-start;gap:8px}.rvo-t{flex:none}.rvo-t h2{font-size:21px}.rvo-in{padding:20px}.rvo-steps{grid-template-columns:repeat(2,1fr);row-gap:18px}}
.rvo-top{display:flex;align-items:flex-end;gap:32px;flex-wrap:wrap}
.rvo-hero{display:flex;flex-direction:column;gap:4px;margin-right:auto}
.rvo-k{font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.rvo-hero b{font:400 48px/1 var(--ps-font);letter-spacing:-.02em;color:var(--ps-ink);font-variant-numeric:tabular-nums}
.rvo-hero b i{margin-left:10px;font:400 18px/1 var(--ps-font);font-style:normal;color:var(--ps-dim);letter-spacing:0}
.rvo-stats{display:flex;gap:28px;margin:0;padding:0 0 4px}
.rvo-stats div{display:flex;flex-direction:column-reverse;gap:4px}
.rvo-stats dd{margin:0;font:500 22px/1 var(--ps-font);color:var(--ps-ink);font-variant-numeric:tabular-nums}
.rvo-stats dt{font:400 12.5px/1.2 var(--ps-font);color:var(--ps-dim)}
.rvo-up{display:flex;align-items:center;gap:4px;padding-bottom:2px;font:400 12.5px/1 var(--ps-font);color:var(--ps-dim);white-space:nowrap}
.rvo-re{display:grid;place-items:center;width:32px;height:32px;padding:0;border:none;border-radius:9999px;background:none;color:var(--ps-ink-2);cursor:pointer}
.rvo-re:hover{background:var(--ps-fill);color:var(--ps-ink)}
.rvo-re-i{width:18px;height:18px;fill:currentColor}
.rvo-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0;padding:20px 0 0;list-style:none;border-top:1px solid var(--ps-hair)}
.rvo-steps li{display:flex;flex-direction:column;gap:8px;min-width:0}
.rvo-steps span{display:flex;align-items:center;gap:7px;font:500 12.5px/1.2 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rvo-steps span i{flex:none;width:8px;height:8px;border-radius:50%}
.rvo-steps b{font:400 26px/1 var(--ps-font);color:var(--ps-ink);font-variant-numeric:tabular-nums}
.rvo-steps [data-zero] b{color:var(--ps-dim)}
.rvo-steps em{display:block;height:4px;border-radius:9999px;background:var(--ps-fill);overflow:hidden}
.rvo-steps em s{display:block;height:100%;border-radius:inherit;text-decoration:none}
.rvo-steps [data-i="0"] i,.rvo-steps [data-i="0"] s,.rva-now[data-i="0"] i{background:var(--ps-dim)}
.rvo-steps [data-i="1"] i,.rvo-steps [data-i="1"] s,.rva-now[data-i="1"] i{background:var(--ps-warn)}
.rvo-steps [data-i="2"] i,.rvo-steps [data-i="2"] s,.rva-now[data-i="2"] i{background:var(--ps-link)}
.rvo-steps [data-i="3"] i,.rvo-steps [data-i="3"] s,.rva-now[data-i="3"] i{background:var(--ps-good)}
.rva-g h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;font:500 14px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rva-g h3 s{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 7px;box-sizing:border-box;margin:0;border-radius:9999px;background:var(--ps-fill);font:500 12px/1 var(--ps-font);color:var(--ps-ink-2);text-decoration:none}
.rva-grid{grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:12px}
.rva-c{align-items:stretch;gap:16px;padding:14px 12px 14px 14px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rva-c:hover{box-shadow:inset 0 0 0 1px var(--ps-ink-2)}
.rva-c:hover .rva-go{color:var(--ps-ink);transform:translateX(2px)}
.rva-th{width:95px;height:95px;border-radius:10px;align-self:center}
.rva-br{display:inline-flex;align-items:center;gap:5px;margin-right:8px;padding:1px 8px;border-radius:9999px;font-size:11.5px;font-weight:500;font-style:normal;color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rva-br::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--ps-ink-2)}
.rva-br[data-k="provident"]::before{background:#F3793C}
/* STATUS AS A BOARD (2026-10-29). A column per step, each campaign in the column of the step it is
   waiting on; the overview above is only its summary line. Columns are quiet wells, cards are
   the one raised surface, and colour is spent only on the step dots. */
.rva-hl .rvo-h{padding:16px 22px;gap:18px}
.rva-hl .rvo-fig{width:84px}
.rva-hl .rvo-t h2{font-size:21px;margin:2px 0 4px}
.rva-hl .rvo-t p{font-size:13px}
.rvb{display:grid;grid-template-columns:repeat(5,minmax(200px,1fr));gap:10px;overflow-x:auto;padding-bottom:6px;scroll-snap-type:x proximity}
.rvb-col{display:flex;flex-direction:column;gap:10px;min-width:0;padding:10px;border-radius:16px;background:var(--ps-fill);scroll-snap-align:start}
.rvb-col header{display:grid;grid-template-columns:auto 1fr auto;align-items:center;column-gap:8px;padding:6px 6px 4px}
.rvb-col header i{width:8px;height:8px;border-radius:50%;background:var(--ps-dim)}
.rvb-col[data-k="o"] header i{background:var(--ps-ink)}
.rvb-col[data-k="1"] header i{background:var(--ps-warn)}
.rvb-col[data-k="2"] header i{background:var(--ps-link)}
.rvb-col[data-k="3"] header i{background:var(--ps-good)}
.rvb-col h3{margin:0;font:500 14px/1.2 var(--ps-font);color:var(--ps-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rvb-col header s{text-decoration:none;font:500 13px/1 var(--ps-font);color:var(--ps-ink-2);font-variant-numeric:tabular-nums}
.rvb-col header p{grid-column:2/-1;margin:3px 0 0;font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvb-list{display:flex;flex-direction:column;gap:8px}
.rvb-empty{padding:18px 8px;border-radius:12px;outline:1px dashed var(--ps-line);outline-offset:-1px;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-dim);text-align:center}
.rvb-c{display:flex;flex-direction:column;align-items:stretch;gap:10px;width:100%;margin:0;padding:14px;border:none;border-radius:12px;background:var(--ps-card);box-shadow:none;color:var(--ps-ink);font:inherit;text-align:left;cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease),transform var(--ps-motion,.15s) var(--ps-ease,ease)}
.rvb-c:hover{background:var(--ps-card-h);transform:translateY(-1px)}
.rvb-c[data-me]{box-shadow:inset 0 0 0 1.5px var(--ps-link)}
.rvb-you{align-self:flex-start;font:500 12px/1 var(--ps-font);padding:5px 9px;border-radius:9999px;background:var(--ps-accent);color:var(--ps-accent-i)}
.rvb-c:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvb-h{display:flex;align-items:flex-start;gap:10px;min-width:0}
.rvb-h b{font:500 15px/1.3 var(--ps-font);letter-spacing:-.005em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rvb-th{flex:none;width:40px;height:40px;border-radius:8px;overflow:hidden;background:var(--ps-fill)}
.rvb-th img{display:block;width:100%;height:100%;object-fit:cover}
.rvb-auds{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}
.rvb-auds li{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvb-auds li>span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rvb-auds b{flex:none;display:inline-flex;align-items:center;gap:5px;font:500 12px/1 var(--ps-font);color:var(--ps-ink)}
.rvb-auds b i{width:6px;height:6px;border-radius:50%;background:var(--ps-dim)}
.rvb-auds b[data-i="1"] i{background:var(--ps-warn)}
.rvb-auds b[data-i="2"] i{background:var(--ps-link)}
.rvb-auds b[data-i="3"] i{background:var(--ps-good)}
.rvb-more{color:var(--ps-dim)!important}
.rvb-due{align-self:flex-start;display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 9px;border-radius:9999px;background:var(--ps-fill);font:500 12px/1 var(--ps-font);color:var(--ps-ink)}
.rvb-due[data-s="soon"]{background:var(--ps-warn-q,var(--ps-fill));color:var(--ps-ink)}
.rvb-due[data-s="late"]{background:var(--ps-bad-q,var(--ps-fill));color:var(--ps-bad)}
.rvb-di{width:14px;height:14px;fill:currentColor}
.rvb-aud{font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvb-m{display:flex;flex-wrap:wrap;align-items:center;gap:4px 0;padding-top:8px;border-top:1px solid var(--ps-hair);font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvb-m .rva-br{font-size:11px}
.rvb-miss{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:14px 0 0;font:400 13px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rvb-mi{width:16px;height:16px;fill:var(--ps-bad)}
.rvb-miss button{padding:0;border:none;background:none;font:500 13px/1.5 var(--ps-font);color:var(--ps-ink);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
@container (max-width:760px){.rvb{grid-template-columns:1fr;overflow:visible}.rvb-col:has(.rvb-empty){padding-bottom:6px}.rvb-col:has(.rvb-empty) .rvb-list{display:none}}
@container (min-width:761px) and (max-width:1100px){.rvb{grid-template-columns:repeat(5,minmax(220px,1fr))}}
@media (prefers-reduced-motion:reduce){.rvb-c{transition:none}.rvb-c:hover{transform:none}}
/* ONE HEADER (2026-10-29): summary + New ticket on top, Drive and the link field as a footer row */
.rva-hl{gap:0;overflow:hidden}
.rva-hl .rvo-h{display:flex;align-items:center;gap:20px;padding:18px 22px;background:none}
.rva-hl .rvo-fig{width:72px}
.rva-hl .rvo-ht{flex:1;min-width:0}
.rva-hl .rvo-t h2{margin:0 0 6px;font:500 22px/1.2 var(--ps-font);letter-spacing:-.012em}
.rva-hl .rvo-t p{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;margin:0;font:400 13.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rva-hl .rvo-up{padding:0;gap:2px;font-size:12.5px}
.rva-hl .rvo-re{width:28px;height:28px}
.rva-hl .rvo-re-i{width:16px;height:16px}
.rva-hl .rva-bar{flex:none;gap:8px}
.rva-hl .rva-new{height:40px;padding:0 18px 0 14px}
.rva-hl .rvo-in{padding:0 22px 14px;border-top:none}
.rva-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 20px;padding:10px 14px 10px 22px;border-top:1px solid var(--ps-hair);background:var(--ps-card-h)}
.rva-foot .rva-gd{flex:1 1 320px;padding:0;border-radius:0;background:none;box-shadow:none;gap:8px 14px;justify-content:flex-start}
.rva-foot .rva-gd-t{flex:0 1 auto;gap:10px}
.rva-foot .rva-gd-t>span{flex-direction:row;flex-wrap:wrap;align-items:baseline;gap:2px 8px}
.rva-foot .rva-gd-k{font-size:13px}
.rva-foot .rva-gd-t s{font-size:13px}
.rva-foot .rva-gd-a{gap:4px}
.rva-gd-b{height:30px;padding:0 12px;border:none;border-radius:9999px;background:none;color:var(--ps-ink);font:500 13px/1 var(--ps-font);cursor:pointer;white-space:nowrap}
.rva-gd-b:hover{background:var(--ps-fill)}
.rva-gd-b.rva-gd-go{background:var(--ps-primary);color:var(--ps-primary-i)}
.rva-gd-b.rva-gd-go:hover{background:var(--ps-primary-h,var(--ps-primary))}
.rva-foot .rva-gd-sw{font-size:12.5px;color:var(--ps-ink-2)}
.rva-foot .rva-add{flex:0 1 340px}
.rva-foot .rva-add .p-in{height:34px;background:var(--ps-card)}
.rva-foot .rva-add .p-ghost{height:34px}
.rva-hl[data-mode="det"] .rvo-h,.rva-hl[data-mode="det"] .rvo-in,.rva-hl[data-mode="det"] .rva-add{display:none}
.rva-hl[data-mode="det"] .rva-foot{border-top:none}
.rva-hl[data-mode="det"]:has(.rva-gd[hidden]){display:none}
@container (max-width:700px){.rva-hl .rvo-h{flex-direction:row;align-items:center;flex-wrap:wrap;padding:16px}.rva-hl .rvo-fig{width:56px}.rva-hl .rvo-ht{flex:1 1 200px}.rva-hl .rva-bar{flex:1 1 100%}.rva-hl .rva-new{width:100%;justify-content:center}.rva-foot{padding:12px 16px}.rva-foot .rva-add{flex:1 1 100%}}


.rva-br[data-k="mixed"]::before{background:none;box-shadow:inset 0 0 0 1.5px #F3793C}
.rva-ct{gap:8px;justify-content:center}
.rva-n b{font:500 16px/1.25 var(--ps-font);color:var(--ps-ink)}
.rva-now{display:flex;align-items:center;gap:7px;min-width:0;font:400 13px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rva-now i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--ps-dim)}
.rva-now b{flex:none;font-weight:500;color:var(--ps-ink)}
.rva-now b::after{content:'·';margin-left:7px;color:var(--ps-dim);font-weight:400}
.rva-now b:last-child::after{content:none}
.rva-now u{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;text-decoration:none}
.rva-now s{flex:none;padding:2px 6px;border-radius:9999px;background:var(--ps-fill);font:500 11px/1 var(--ps-font);color:var(--ps-ink-2);text-decoration:none}
.rva-segs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;max-width:220px}
.rva-segs i{height:4px;border-radius:9999px;background:var(--ps-fill-h)}
.rva-segs i[data-s="done"]{background:var(--ps-link)}
.rva-segs i[data-s="cur"]{box-shadow:inset 0 0 0 1px var(--ps-link)}   /* no gradient fills in the chrome */
.rva-c[data-ready] .rva-segs i{background:var(--ps-good)}
.rva-m{font:400 12.5px/1.3 var(--ps-font);color:var(--ps-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rva-n b{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.rva-go{flex:none;align-self:center;width:20px;height:20px;fill:currentColor;color:var(--ps-dim);transition:transform var(--ps-motion,.15s) var(--ps-ease,ease)}
@media (max-width:760px){.rvo-top{gap:20px}.rvo-hero{flex-basis:100%}.rvo-hero b{font-size:40px}.rvo-steps{grid-template-columns:repeat(2,1fr);row-gap:18px}.rva-add{flex-basis:100%}.rva-grid{grid-template-columns:minmax(0,1fr)}.rva-c{min-width:0}.rva-th{width:76px;height:76px}}
@media (prefers-reduced-motion:reduce){.rva-go{transition:none}}
/* THE AD SET PAGE, REORDERED (2026-10-27, by request): header, then its controls (Add a
   project opens a pop-up; Remove / Delete sit quietly at the right), Progress edge to edge,
   the three team links side by side, Audiences beside Details + Google Drive, Activity last. */
.rva-dh{max-width:none;margin-bottom:0}
.rva-tools{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;margin:14px 0 24px;padding:10px 0 0;box-shadow:inset 0 1px 0 var(--ps-hair)}
.rva-tl{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px 0 10px}
.rva-tl .rva-i{width:18px;height:18px}
.rva-tools-r{display:flex;flex-wrap:wrap;gap:4px 18px}
.rva-tools .rva-rm{align-self:center}
.rva-det{display:flex;flex-direction:column;gap:20px;min-width:0}
.rva-det .rva-cols{max-width:none}
/* Activity sits under Audiences, at its width, with Details + Google Drive beside both. */
.rva-det .rva-cols{grid-template-areas:'au side' 'act side'}
.rva-det .rva-auc{grid-area:au}.rva-det .rva-side{grid-area:side}.rva-det .rva-actc{grid-area:act}
@media (max-width:1100px){.rva-det .rva-cols{grid-template-areas:'au' 'side' 'act'}}
.rva-prog{padding:24px 28px}
.rva-ph{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px 24px;margin-bottom:22px}
.rva-ph h3{margin:0!important}
.rva-ph .rva-next{margin:0;padding:6px 12px;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.rva-ph .rva-next[data-s="ready"]{color:var(--ps-ink)}
.rva-prog .rv-st b{font-size:14px}
.rva-lnk h3{display:flex;align-items:baseline;gap:10px;margin:0 0 12px;font:500 14px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rva-lnk h3 s{text-decoration:none;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-dim)}
.rva-det .rva-lks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.rva-det .rva-lk{flex-direction:column;align-items:stretch;gap:8px;padding:16px!important;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)!important}
.rva-lk-h{display:flex;align-items:center;gap:10px}
.rva-lk-h b{font:500 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-det .rva-lk-i{width:32px;height:32px;border-radius:9px}
.rva-det .rva-lk-i .rva-i{width:18px;height:18px}
.rva-det .rva-lk>s{flex:1;text-decoration:none;font:400 12.5px/1.45 var(--ps-font);color:var(--ps-dim)}
.rva-lk-r{display:flex;align-items:center;gap:8px;padding:4px 4px 4px 12px;border-radius:10px;background:var(--ps-fill)}
.rva-lk-r code{flex:1;min-width:0;overflow:hidden;font:400 11.5px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--ps-ink-2);white-space:nowrap;text-overflow:ellipsis}
.rva-lk-r .rva-cp{height:32px}
.rva-det .rva-aus{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(460px,100%),1fr));gap:14px}
.rva-det .rva-au{gap:16px;padding:16px!important;border-radius:14px;background:var(--ps-fill);box-shadow:none!important}
.rva-det .rva-au[data-done]{box-shadow:inset 0 0 0 1px var(--ps-good)!important}
.rva-au-n{display:flex;flex-direction:column;gap:2px;min-width:0}
.rva-au-n s{text-decoration:none;font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rva-au-n b{font:500 16px/1.25 var(--ps-font);color:var(--ps-ink)}
.rva-au .rv-st b{font-size:12px}.rva-au .rv-st s{font-size:11px}
.rva-au .rv-dot{background:var(--ps-fill)}
.rva-det .rva-au .rv-pill[data-s="ready"]{color:var(--ps-ink)}   /* the green wash sits on the card's fill here, where green ink drops under 4.5 */
.rva-det .rva-au-p{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:start}
.rva-lt{display:flex;flex-direction:column;gap:6px;min-width:0}
.rva-lt .rva-pj{width:100%;display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rva-lt .rva-pj:hover:not(:disabled){box-shadow:inset 0 0 0 2px var(--ps-link)}
.rva-lt-th{flex:none;width:44px;height:55px;border-radius:8px;overflow:hidden;background:var(--ps-fill-h)}
.rva-lt-th img{width:100%;height:100%;object-fit:cover;display:block}
.rva-lt-t{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.rva-lt-t b{font:500 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-lt-t s{overflow:hidden;text-decoration:none;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap;text-overflow:ellipsis;max-width:none}
.rva-lt-t u{display:inline-flex;align-items:center;gap:5px;text-decoration:none;font:400 11.5px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvd-anim{display:inline-flex;align-items:center;gap:4px;align-self:flex-start;margin-top:4px;padding:2px 8px 2px 6px;border-radius:var(--ps-pill);background:var(--ps-fill);color:var(--ps-ink);font:500 11px/1.4 var(--ps-font);font-style:normal}
.rvd-anim svg{width:12px;height:12px;fill:currentColor}
.rvd-gal ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:16px}
.rvd-gal li{display:flex;flex-direction:column;gap:6px;min-width:0}
.rvd-gth{display:block;aspect-ratio:1;border-radius:10px;overflow:hidden;background:var(--ps-fill-h)}
.rvd-gth img{width:100%;height:100%;object-fit:cover;display:block}
.rvd-gal li>b{font:400 13px/1.3 var(--ps-font);color:var(--ps-ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rvd-gk{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.rvd-gk i,.rvd-gk .rvd-anim{margin:0;font:500 11px/1.4 var(--ps-font);font-style:normal;padding:2px 8px;border-radius:var(--ps-pill);background:var(--ps-fill);color:var(--ps-ink-2)}
.rvd-gk .rvd-anim{color:var(--ps-ink);padding-left:6px}
.rva-lt-t u i{width:6px;height:6px;border-radius:50%;background:var(--ps-warn)}
.rva-lt[data-ok] .rva-lt-t u i{background:var(--ps-good)}
.rva-lt .rva-pj>.rva-i{flex:none;width:16px;height:16px;fill:currentColor;color:var(--ps-dim)}
.rva-lt[data-empty]{flex-direction:row;align-items:center;gap:10px;padding:8px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rva-lt[data-empty] .rva-lt-th{background:none;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rva-lt[data-empty] .rva-lt-t s{white-space:normal;color:var(--ps-dim)}
.rva-lt .rva-pja{gap:4px 12px;padding:0 4px}
.rva-lkb{border:none;background:none;padding:2px 0;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2);cursor:pointer}
.rva-lkb:hover{color:var(--ps-ink);text-decoration:underline}
.rva-lt .rva-rl{display:flex;flex-wrap:wrap;gap:6px}
.rva-lt .rva-rl select.p-in{flex:1 1 90px;height:32px}
.rva-mod{position:fixed;inset:0;z-index:300;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.5)}
.rva-mod-in{width:min(520px,100%);max-height:min(640px,calc(100vh - 32px));overflow:auto;padding:20px 22px 22px;box-sizing:border-box;border-radius:16px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line)}
.rva-mod-h{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.rva-mod-h h3{margin:0;font:500 17px/1.3 var(--ps-font);color:var(--ps-ink)}
.rva-mod-x{display:grid;place-items:center;width:32px;height:32px;border:none;border-radius:50%;background:none;color:var(--ps-ink-2);cursor:pointer}
.rva-mod-x:hover{background:var(--ps-fill)}
.rva-mod-x .rva-i{width:20px;height:20px}
.rva-mod .rva-sub{margin:0 0 14px}
.rva-mod-e{white-space:normal}
@media (max-width:1100px){.rva-det .rva-lks{grid-template-columns:minmax(0,1fr)}}
@media (max-width:760px){.rva-prog{padding:18px 16px}.rva-prog .rv-st b{font-size:12px}.rva-det .rva-aus{grid-template-columns:minmax(0,1fr)}.rva-det .rva-au-p{grid-template-columns:minmax(0,1fr)}.rva-tools-r{width:100%;justify-content:flex-start}}
/* REVIEW PANEL AND DETAILS WINDOW, REFINED (2026-10-28): one thing per tier. The ad set's
   name is the panel's title; where it stands is ONE line (step n of 4, the step, four
   segments); explanations live in an "i" or a step's tooltip. No step carries a sub-line. */
.rv-i{flex:none;display:inline-grid;place-items:center;width:16px;height:16px;border-radius:50%;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-dim);font:italic 500 10.5px/1 Georgia,serif;cursor:help}
.rv-i:hover,.rv-i:focus-visible{color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-ink-2);outline:none}
.rv-seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;width:100%}
.rv-seg i{height:4px;border-radius:2px;background:var(--ps-line)}
.rv-seg i[data-s="done"]{background:var(--ps-link)}
.rv-seg i[data-s="cur"]{background:color-mix(in srgb,var(--ps-link) 40%,var(--ps-line))}
.rv-now{display:flex;flex-direction:column;gap:6px}
.rv-now .rv-k{font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rv-now-t{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.rv-now-t b{font:500 20px/1.25 var(--ps-font);letter-spacing:-.01em;color:var(--ps-ink)}
.rv-now[data-s="done"] .rv-now-t b{color:var(--ps-good)}
.rv-main{gap:20px}
.rv{gap:16px;padding:4px 16px 20px}
.rs-cur{gap:10px;padding:14px;border-radius:12px}
.rs-cur .rv-k{font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rs-cur-t{display:flex;align-items:center;gap:8px}
.rs-cur-t b{font:500 15px/1.3 var(--ps-font);color:var(--ps-ink)}
.rs-cur .rv-acts .p-btn{flex:1 1 100%;height:40px}
.rs-sec{display:flex;flex-direction:column;gap:10px}
.rs-h{margin:0;font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rs-h s{margin-left:4px;text-decoration:none}
.rs-a{gap:8px;padding:14px 0}
.rs-ah{cursor:default}
.rs-ah b{font-size:14px}
.rs-st{flex:none;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap}
.rs-st[data-s="done"]{color:var(--ps-good)}
.rs-a .rv-seg{max-width:120px}
.rs-a.rs-on .rs-ah b{color:var(--ps-ink)}
.rs-a.rs-on .rs-ah b::before{content:'';display:inline-block;width:6px;height:6px;margin:0 7px 2px 0;border-radius:50%;background:var(--ps-link)}
.rs-its{gap:8px;margin-top:2px}
.rs-it>span{width:30px;font:400 11.5px/1 var(--ps-font);color:var(--ps-dim)}
.rv-sum{margin:0;display:flex;align-items:center;justify-content:space-between;gap:12px;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rv-sum a{color:var(--ps-link);text-decoration:none;font-weight:500}
.rv-sum a:hover{text-decoration:underline}
.rv-ntf{font:400 12.5px/1.4 var(--ps-font);text-decoration:none;color:var(--ps-link)}
.rv-ntf:hover{text-decoration:underline}
.shl-share{padding:12px 16px 0}
.shl-share .p-in{display:none}
.shl-share .p-ghost{flex:1;justify-content:center;height:38px}
.shl-me{display:flex;align-items:center;gap:8px;margin:12px 16px 0;font-style:normal}
.shl-me .shl-av{width:24px;height:24px;flex:none;border-radius:50%;display:grid;place-items:center;background:var(--ps-fill);color:var(--ps-ink-2);font:500 10.5px/1 var(--ps-font)}
.shl-me b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 13px/1.3 var(--ps-font);color:var(--ps-ink)}
.shl-me button{flex:none;margin-left:auto;font:400 12px/1.3 var(--ps-font);color:var(--ps-dim);text-decoration:none}
.shl-me button:hover{color:var(--ps-ink);text-decoration:underline}
.shl-state{margin:2px 16px 12px 48px;font-style:normal}
/* the details window */
.rvh-dh{align-items:center;padding:22px 20px 18px 24px;box-shadow:inset 0 -1px 0 var(--ps-hair)}
.rvh-dh h2{margin:0;font:500 22px/1.25 var(--ps-font)}
.rvh-sub{margin:4px 0 0;font:400 13px/1.4 var(--ps-font);color:var(--ps-dim)}
.rvh-dhr{flex:none;display:flex;align-items:center;gap:12px}
.rvh-db{padding:22px 24px 12px;gap:24px}
.rvh-ov .rv-now{max-width:420px}
.rvh-db h3{margin:0 0 12px;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvh-al{gap:10px}
.rvh-al>li{padding:18px 20px 20px;background:var(--ps-fill)}
.rvh-al>li[data-s="done"]{background:var(--ps-good-q)}
.rvh-ah{align-items:flex-start;margin-bottom:20px}
.rvh-ah>div{display:flex;flex-direction:column;gap:3px;min-width:0}
.rvh-ah b{font:500 16px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvh-ah s{text-decoration:none;font:400 12.5px/1.35 var(--ps-font);color:var(--ps-ink-2)}
.rvh-ah .rs-st{padding-top:3px}
.rv-st-b li{cursor:default}
.rv-st-b b{font:400 13px/1.3 var(--ps-font)}
.rv-st-b [data-s="cur"] b{font-weight:500;color:var(--ps-ink)}
.rv-st-b [data-s="done"] b{color:var(--ps-ink-2)}
.rv-st-b [data-s="pend"] b{color:var(--ps-dim)}
.rvh-al .rv-dot{background:var(--ps-fill)}
.rvh-al>li[data-s="done"] .rv-dot{background:var(--ps-link)}
.rvh-df{padding:14px 24px 18px}
@media (max-width:560px){.rvh-dh{flex-wrap:wrap}.rvh-al>li{padding:16px}.rv-st-b b{font-size:11.5px}}
/* PERFORMANCE MARKETING'S WINDOW (2026-10-29). The ad set's name is the window's title; the
   status and the package actions sit at the right of its top bar; the pane opens on a strip for
   the audience on screen; the tiles grow to fill the row, so the ads are what you look at. */
html.rv-pm .as-ov{top:0}
html.rv-pm .as-role{display:none}
.rvh-host,.rvh-bar{display:none}
html.rv-pm .rvh-host{display:block;padding-top:20px}
html.rv-pm .rvh-bar{display:contents}
body>.rvh,body>.rvp{display:none}
.rvh{display:flex;align-items:center;gap:8px;flex:none}
html.rv-pm .rvh,html.rv-pm.shl-open .rvh{position:static;inset:auto;z-index:auto;background:none;box-shadow:none}
.rvh .rv-pill{margin-right:8px}
.rvh button,.rvp button{display:inline-flex;align-items:center;gap:8px;height:36px;white-space:nowrap;font:500 14px/1 var(--ps-font);letter-spacing:.16px}
.rvh .p-btn,.rvp .p-btn{padding:0 18px 0 14px;background:var(--ps-primary);color:var(--ps-primary-i)}
.rvh .p-btn:hover:not(:disabled),.rvp .p-btn:hover:not(:disabled){background:var(--ps-primary-h)}
.rvh .mk-g,.rvp .mk-g{width:17px;height:17px;flex:none;fill:currentColor}
.rvh button:disabled,.rvp button:disabled{opacity:.45;cursor:default}
/* the strip */
.rvp-one{display:flex;align-items:center;gap:16px 20px;padding:14px 16px 14px 18px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair)}
.rvp-ic{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;box-sizing:border-box;box-shadow:inset 0 0 0 2px var(--ps-line)}
[data-s="done"]>.rvp-ic,[data-s="done"] .rvp-ic{background:var(--ps-good);box-shadow:none}
.rvp-ic .mk-g{width:18px;height:18px;fill:var(--ps-app)}
[data-s="prog"] .rvp-ic::after{content:'';width:8px;height:8px;border-radius:50%;background:var(--ps-warn)}
.rvp-t{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}
.rvp-t b,.rvp-go b{font:500 15px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvp-t s,.rvp-go s{text-decoration:none;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2);white-space:pre-wrap}
.rvp .rv-seg{flex:none;width:132px}
.rvp-all{border-radius:14px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line);overflow:hidden}
.rvp-ah{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 18px;background:var(--ps-card-h);box-shadow:inset 0 -1px 0 var(--ps-line)}
.rvp-ah b{font:500 15px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvp-all ul{list-style:none;margin:0;padding:0}
.rvp-all li{display:flex;align-items:center;gap:16px 20px;padding:10px 16px 10px 10px}
.rvp-all li+li{box-shadow:inset 0 1px 0 var(--ps-hair)}
.rvp-go{flex:1 1 auto;min-width:0;display:flex!important;align-items:center;gap:14px;height:auto!important;padding:6px 8px;border:none;border-radius:10px;background:none;text-align:left;cursor:pointer;color:inherit}
.rvp-go:hover{background:var(--ps-fill)}
.rvp-go span{display:flex;flex-direction:column;gap:2px;min-width:0}
.rvp-all .rvp-ic{width:26px;height:26px}
.rvp-all .rvp-ic .mk-g{width:16px;height:16px}
.rvp-dl{flex:none}
/* a review link's audiences say whether they are ready: a green dot, or amber while in progress */
html.rv-as .as-nav-a[data-st]{position:relative;padding-right:30px}
html.rv-as .as-nav-a[data-st]:not([data-bad])::after{content:'';position:absolute;top:50%;right:12px;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:var(--ps-warn)}
html.rv-as .as-nav-a[data-st="done"]:not([data-bad])::after{background:var(--ps-good)}
/* the ads fill the row: four sizes side by side (1 + .75 + .5625 + the 1.91:1 at .5766 of the
   height) is 3.414 heights plus three gaps, capped so a row never outgrows the window */
html.rv-pm .as-pane{container-type:inline-size}
html.rv-pm .as-vrow{--as-h:clamp(200px,calc((100cqw - 100px) / 3.414),min(58vh,440px))}
html.rv-pm .as-vrow-h b{font-size:17px}
html.rv-pm .as-t figcaption b{font-size:13.5px}
@media (max-width:760px){
  html.rv-pm .as-bar .rvh{order:5;flex:1 1 100%;flex-wrap:wrap}
  .rvh .p-btn{flex:1 1 auto;justify-content:center}
  .rvp-one{flex-wrap:wrap}.rvp-one .rvp-t{flex:1 1 calc(100% - 50px)}.rvp-one .rv-seg{order:3}.rvp-one .rvp-dl{order:4;margin-left:auto}
  .rvp-all li{flex-wrap:wrap}.rvp .rv-seg{width:100px}
  html.rv-pm .as-vrow{--as-h:clamp(150px,calc((100cqw - 40px) / 2),46vh)}
}
/* THE CONTENT TEAM'S WINDOW (2026-10-29). PM's shape: the ad set's name is the title, the
   top bar counts what is left to check and opens the Activity panel, and the pane opens on a
   strip saying what to do with the project on screen, with its approve button. */
html[data-rv-role="ct"] .as-role{display:none}
html[data-rv-role="ct"] .rvh-host{display:block;padding-top:20px}
html[data-rv-role="ct"] .rvh-bar{display:contents}
html[data-rv-role="ct"] .rvh,html[data-rv-role="ct"].shl-open .rvh{position:static;inset:auto;z-index:auto;background:none;box-shadow:none}
html[data-rv-role="ct"] .shl-pill{display:none!important}
html[data-rv-role="ct"] .as-dl:not(.as-proj){display:none!important}
.rv-pill[data-s="wait"]{background:var(--ps-fill);color:var(--ps-ink-2)}
.rv-pill[data-s="prog"]::before{background:var(--ps-warn)}
.rvh-act{position:relative}
.rvh-act[aria-expanded="true"]{background:var(--ps-fill-h)}
.rvh-n{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:9999px;background:var(--ps-primary);color:var(--ps-primary-i);font:500 11px/1 var(--ps-font)}
[data-s="wait"] .rvp-ic{box-shadow:inset 0 0 0 2px var(--ps-line)}
[data-s="wait"] .rvp-ic::after{content:'';width:12px;height:2px;border-radius:2px;background:var(--ps-dim)}
.rvp-nx .mk-g{order:2}
.rvp-ap,.rvp-nx{flex:none}
.rvp-ah{flex-wrap:wrap}
.rvp-ah s{text-decoration:none;font:400 13px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvp-all li[data-s="prog"] .rvp-go b{font-weight:500}
html.rv-as .as-nav-a[data-st="wait"]:not([data-bad])::after{background:none;box-shadow:inset 0 0 0 1.5px var(--ps-dim)}
html[data-rv-role="ct"] .as-nav-a[data-st="prog"] s{color:var(--ps-ink)}
@media (max-width:760px){
  html[data-rv-role="ct"] .as-bar .rvh{order:5;flex:1 1 100%;flex-wrap:wrap}
  .rvp-one .rvp-nx{order:5;flex:1 1 100%;justify-content:center}
}
/* ══ TICKETS, STATUS AND THE AD SET TAB (2026-10-28) ══ one weight per tier: a 500 title, ink-2
   labels, dim facts; every explanation is a tooltip. */
.rsp-i{display:inline-grid;place-items:center;width:15px;height:15px;margin-left:4px;border-radius:50%;background:var(--ps-fill);color:var(--ps-ink-2);font:600 10px/1 var(--ps-font);font-style:normal;cursor:help;vertical-align:1px}
.rsp-fw{max-width:none}
.rsp-raw{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:16px}
.rsp-raw textarea.p-in{width:100%;box-sizing:border-box;min-height:118px;height:auto;padding:12px 14px;font-size:14.5px;line-height:1.5;resize:vertical}
.rsp-files{display:flex;flex-wrap:wrap;align-content:flex-start;gap:8px;min-height:118px;padding:10px;box-sizing:border-box;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rsp-add{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px 0 10px;border-radius:9999px;background:var(--ps-fill);color:var(--ps-ink);font:500 13px/1 var(--ps-font);cursor:pointer}
.rsp-add:hover{background:var(--ps-fill-h)}
.rsp-add:focus-within{outline:2px solid var(--ps-ink);outline-offset:2px}
.rsp-add svg,.rsp-fc svg,.rsp-tk svg,.rsp-lnk svg{width:18px;height:18px;fill:currentColor;flex:none}
.rsp-fc{display:inline-flex;align-items:center;gap:6px;max-width:100%;height:34px;padding:0 4px 0 10px;border-radius:9999px;background:var(--ps-card-h);box-shadow:inset 0 0 0 1px var(--ps-hair);color:var(--ps-ink-2)}
.rsp-fc b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12.5px/1 var(--ps-font);color:var(--ps-ink)}
.rsp-fc button{display:grid;place-items:center;width:26px;height:26px;padding:0;border:none;border-radius:50%;background:none;color:var(--ps-dim);cursor:pointer}
.rsp-fc button:hover{background:var(--ps-fill);color:var(--ps-ink)}
.rsp-fc button svg{width:16px;height:16px}
.rsp-tk{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 18px 0 14px;white-space:nowrap}
.rsp-ft{position:relative;flex-wrap:wrap}
.rsp-pg{position:absolute;left:0;right:0;top:0;height:2px;margin:0;border-radius:0}
.rsp-done{display:flex;align-items:center;gap:16px}
.rsp-ok{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:var(--ps-good-q);color:var(--ps-good)}
.rsp-ok svg{width:24px;height:24px;fill:currentColor}
.rsp-done div{display:flex;flex-direction:column;gap:2px;min-width:0}
.rsp-done b{font:500 20px/1.25 var(--ps-font);color:var(--ps-ink)}
.rsp-done s{text-decoration:none;font:400 13.5px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.rsp-lnk{display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:12px;background:var(--ps-fill)}
.rsp-lnk code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12.5px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--ps-ink-2)}
.rsp-lnk .p-ghost{display:inline-flex;align-items:center;gap:6px;flex:none}
@media (max-width:760px){.rsp-raw{grid-template-columns:1fr}.rsp-files{min-height:0}.rsp-tk{flex:1;justify-content:center}}
/* Status */
.rva-new{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 18px 0 12px;margin-right:auto;white-space:nowrap}
.rva-new svg{width:18px;height:18px;fill:currentColor}
.rva-th-t{display:grid;place-items:center;background:var(--ps-fill)}
.rva-ti{width:30px;height:30px;fill:var(--ps-ink-2)}
.rva-th-l.rva-th-t .rva-ti{width:44px;height:44px}
.rva-now[data-i="o"] i{background:var(--ps-link)}
.rva-c[data-open] .rva-now b{color:var(--ps-ink)}
.rv-pill[data-s="open"]{background:var(--ps-accent);color:var(--ps-accent-i)}
.rv-pill[data-s="open"]::before{background:var(--ps-link)}
.rva-brief .rva-bt{margin:0 0 12px}
.rva-bt summary{cursor:pointer;font:400 14px/1.45 var(--ps-font);color:var(--ps-ink);list-style:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rva-bt summary::-webkit-details-marker{display:none}
.rva-bt[open] summary{display:none}
.rva-bt p{margin:0;max-height:320px;overflow:auto;white-space:pre-wrap;font:400 14px/1.55 var(--ps-font);color:var(--ps-ink)}
.rva-fls{display:flex;flex-wrap:wrap;gap:8px}
.rva-fl{display:inline-flex;align-items:center;gap:6px;max-width:100%;height:34px;padding:0 12px 0 10px;border-radius:9999px;background:var(--ps-fill);color:var(--ps-ink);text-decoration:none;font:400 12.5px/1 var(--ps-font)}
.rva-fl:hover{background:var(--ps-fill-h)}
.rva-fl span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rva-fi{width:18px;height:18px;flex:none;fill:var(--ps-ink-2)}
.rva-tk{display:flex;flex-direction:column;gap:16px;max-width:1240px}
.rva-dh + .rva-tk{margin-top:28px}   /* the open ticket: room between its header and the brief (a later rule zeroes .rva-dh's margin) */
.rva-tks{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:10px}
.rva-tkt{display:flex;flex-direction:column;gap:3px;padding:14px 16px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rva-tkt s{text-decoration:none;font:400 12px/1.2 var(--ps-font);color:var(--ps-dim)}
.rva-tkt b{font:500 16px/1.2 var(--ps-font);color:var(--ps-ink)}
.rva-tkt span{margin-top:6px;font:600 11px/1 var(--ps-font);letter-spacing:.04em;color:var(--ps-ink-2)}
.rva-da .p-btn{display:inline-flex;align-items:center;gap:8px}
.rva-da .p-btn svg{width:18px;height:18px;fill:currentColor}
/* a campaign project's Changes pill and panel step aside: the Ad set tab carries both */
.shl[data-camp] .shl-pill,.shl[data-camp] .shl-panel{display:none!important}
/* the Ad set tab */
.adt{display:flex;flex-direction:column;gap:20px;padding:24px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);font-family:var(--ps-font)}
.adt-h{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:16px 24px}
.adt-ht{display:flex;flex-direction:column;gap:4px;min-width:0}
.adt-k{font:400 12.5px/1.3 var(--ps-font);color:var(--ps-dim)}
.adt-h h2{margin:0;font:500 24px/1.2 var(--ps-font);letter-spacing:-.01em;color:var(--ps-ink)}
.adt-h h2 s{margin-left:6px;text-decoration:none;font-weight:400;color:var(--ps-ink-2)}
.adt-now{display:flex;align-items:center;gap:8px;margin:4px 0 0;font:400 13.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.adt-rc{margin:4px 0 0 16px;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-dim)}
.adt-undo{margin:0 0 0 4px;padding:0 2px;border:0;background:none;font:500 12.5px/1.4 var(--ps-font);color:var(--ps-ink);text-decoration:underline;text-underline-offset:2px;cursor:pointer}
.adt-undo:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px;border-radius:4px}
.adt-nt{margin:4px 0 0 16px;max-width:60ch;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.adt-nt q{quotes:'“' '”'}
.adt-now i{width:8px;height:8px;border-radius:50%;background:var(--ps-warn);flex:none}
.adt-now[data-s="done"] i{background:var(--ps-good)}
.adt-acts{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.adt-go,.adt-ov{display:inline-flex;align-items:center;gap:8px;height:40px;white-space:nowrap}
.adt-go{padding:0 16px 0 20px}
.adt-go svg,.adt-ov svg,.adt-none .p-btn svg{width:18px;height:18px;fill:currentColor;flex:none}
.adt-none .p-btn{display:inline-flex;align-items:center;gap:8px;height:40px;flex-direction:row-reverse;padding:0 16px 0 20px}
.adt-q{height:40px;padding:0 10px;border:none;background:none;color:var(--ps-ink-2);font:500 14px/1 var(--ps-font);cursor:pointer;text-decoration:underline;text-decoration-color:var(--ps-line);text-underline-offset:4px}
.adt-q:hover{color:var(--ps-ink);text-decoration-color:currentColor}
.adt-q:disabled{opacity:.45;cursor:default}
.adt-lead{margin:0;font:400 13.5px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.adt .rv-st-b b{font-size:12.5px}
.adt-card{display:block;margin-top:16px;padding:20px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);font-family:var(--ps-font)}
[data-adt="bot"]>.rva-card{margin-top:16px}
.adt-ch{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.adt-card h3,[data-adt] .rva-card h3{margin:0;font:500 14px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.adt-card h3 s{margin-left:4px;text-decoration:none;color:var(--ps-dim)}
.adt-ed{position:relative}
.adt-ed summary{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px 0 10px;border-radius:9999px;cursor:pointer;list-style:none;color:var(--ps-ink);font:500 13px/1 var(--ps-font)}
.adt-ed summary::-webkit-details-marker{display:none}
.adt-ed summary:hover{background:var(--ps-fill)}
.adt-ed summary svg{width:18px;height:18px;fill:currentColor}
.adt-ed[open] .rsp-more{position:absolute;right:0;top:38px;z-index:5;min-width:320px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.adt-aus{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}
.adt-au{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px 10px;padding:14px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--ps-line)}
.adt-au[data-me]{box-shadow:inset 0 0 0 2px var(--ps-link)}
.adt-au-t{display:flex;flex-direction:column;gap:2px;min-width:0}
.adt-au-t s{text-decoration:none;font:400 12px/1.2 var(--ps-font);color:var(--ps-dim)}
.adt-au-t b{font:500 15px/1.2 var(--ps-font);color:var(--ps-ink)}
.adt-au .rsp-ar{grid-column:2;grid-row:1}
.adt-au-s{grid-column:1/-1;font:400 12.5px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.adt-au[data-me] .adt-au-s{color:var(--ps-ink)}
.adt-au .rv-seg{grid-column:1/-1}
.rv-seg-e{display:block;height:4px;border-radius:9999px;background:var(--ps-fill)}
.adt-log{max-height:420px;overflow:auto;margin:0;padding:0}
.adt-lk{padding:0}
.adt-lk>summary{margin:0;padding:18px 20px;cursor:pointer;list-style:none}
.adt-lk>summary::-webkit-details-marker{display:none}
.adt-lk>summary svg{width:20px;height:20px;fill:var(--ps-ink-2);transition:transform var(--ps-motion,.15s) var(--ps-ease,ease)}
.adt-lk[open]>summary svg{transform:rotate(180deg)}
.adt-lk .rv-lks{padding:0 20px 16px}
.adt-drv{display:inline-flex;align-items:center;gap:6px;margin:0 20px 18px;color:var(--ps-link);font:500 13px/1 var(--ps-font);text-decoration:none}
.adt-drv svg{width:18px;height:18px;fill:currentColor}
.adt button:focus-visible,.adt-card button:focus-visible,.adt-card summary:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
@media (max-width:760px){.adt{padding:18px}.adt-h h2{font-size:21px}.adt-acts{width:100%}.adt-go{flex:1;justify-content:center}}
/* AD SET SETTINGS (2026-10-29): the setup form again, in a dialog, for a campaign that exists */
.shl-dlg-c.rss{width:min(680px,100%);max-height:calc(100vh - 32px);overflow:auto;display:flex;flex-direction:column;gap:16px}
.rss .shl-lead{margin:-8px 0 0}
.rss-q{display:grid;grid-template-columns:minmax(0,1.4fr) auto minmax(0,1fr);gap:16px;align-items:end}
.rss textarea.p-in{height:auto;min-height:84px;padding:10px 12px;resize:vertical;font:400 14px/1.5 var(--ps-font)}
.rss-plan{display:flex;flex-direction:column;gap:12px}
.rss-ph{display:flex;align-items:baseline;gap:8px}
.rss-ph b{font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.rss-ph .rsp-n{font:400 12px/1.2 var(--ps-font);color:var(--ps-dim)}
.rss .rsp-more{padding:14px}
.rss-has{font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rss .rsp-tile{flex-wrap:wrap;align-content:flex-start}
.rss-arpd{flex:1 1 100%;padding-top:10px;border-top:1px solid var(--ps-hair)}
.rss-arpd>summary{list-style:none;cursor:pointer;font:500 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rss-arpd>summary::-webkit-details-marker{display:none}
.rss-arpd>summary:hover{color:var(--ps-ink)}
.rss-arpd>summary:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rss-arp{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding-top:8px}
.rss-arp>span{font:500 12px/1 var(--ps-font);color:var(--ps-ink-2);margin-right:2px}
.rss-arp .rsp-t{height:28px;padding:0 10px;font-size:12px}
.rss-arp .rsp-t[aria-pressed="true"]{padding-left:7px}
.rss-arp .rsp-t svg{width:14px;height:14px}
.rss-br{flex:1 1 100%}
.rss-br button{height:28px;font-size:12px}
.rss .shl-st{margin:0;min-height:0}
.rss .shl-st:empty{display:none}
.rss .shl-acts{margin-top:0;align-items:center}
.shl-dlg-c.rss{padding-bottom:0}
.rss-tabs{align-self:flex-start}
.rss-pane{display:flex;flex-direction:column;gap:16px}
.rss > *,.rss-pane > *{flex-shrink:0}
.rss-q .rss-help{margin:0;grid-column:1/-1}
.rss-pane[hidden]{display:none}
.rss-help{margin:-6px 0 0;max-width:62ch;font:400 13px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.rss-help b{font-weight:500;color:var(--ps-ink)}
.rss-phs .rss-help{margin:2px 0 0}
.rss-foot{position:sticky;bottom:0;z-index:1;display:flex;flex-direction:column;gap:10px;margin:auto -24px 0;padding:16px 24px 20px;background:var(--ps-card);box-shadow:0 -1px 0 var(--ps-hair)}
.rss-ask{margin-right:auto;font:500 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.rss .shl-acts{flex-wrap:wrap}
.rss .rss-dis{color:var(--ps-bad)}
.rss .rsp-l{height:32px;width:40px}
.rss .rss-pc button{width:30px;height:30px}
.rss .rss-pc button[data-reach]{width:auto;height:30px}
.rss-arp .rsp-t{height:32px}
.rss button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.adt-set{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px 0 10px;border:none;border-radius:9999px;background:none;cursor:pointer;color:var(--ps-ink);font:500 13px/1 var(--ps-font)}
.adt-set:hover{background:var(--ps-fill)}
.adt-set svg{width:18px;height:18px;fill:currentColor}
@media (max-width:640px){.rss-q{grid-template-columns:1fr}}
/* THE BRIEF SHEET (2026-10-29): the setup form without a card. Overrides the .rsp rules above. */
.rsp2{background:none;box-shadow:none;border-radius:0;margin:0;overflow:visible;max-width:none}
.rsp2 .rsp-body{padding:14px 0 0;gap:26px}
.rsp-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.rsp-namew{display:block}
.rsp-name{display:block;width:100%;box-sizing:border-box;margin:0;padding:2px 0 12px;border:none;border-bottom:1px solid var(--ps-line);border-radius:0;background:none;color:var(--ps-ink);font:400 clamp(30px,3.4vw,46px)/1.12 var(--ps-font);letter-spacing:-.028em;outline:none;transition:border-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-name::placeholder{color:var(--ps-dim)}
.rsp-name:hover{border-bottom-color:var(--ps-ink-2)}
.rsp-name:focus{border-bottom-color:var(--ps-ink)}
.rsp2 .rsp-q{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.rsp2 .rsp-fp{flex:none}
.rsp2 .rsp-prod{height:40px}
.rsp-chip{display:inline-flex;align-items:center;gap:8px;height:40px;box-sizing:border-box;padding:0 14px 0 12px;border-radius:9999px;background:var(--ps-fill);color:var(--ps-ink-2);cursor:text;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-chip:hover{background:var(--ps-fill-h)}
.rsp-chip:focus-within{outline:2px solid var(--ps-ink);outline-offset:2px}
.rsp-chip svg{width:18px;height:18px;fill:currentColor;flex:none}
.rsp-chip input{min-width:0;height:100%;padding:0;border:none;background:none;outline:none;color:var(--ps-ink);font:400 14px/1 var(--ps-font)}
.rsp-chip input::placeholder{color:var(--ps-dim)}
.rsp-dlt{font:500 13px/1 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap}
.rsp-dl input{width:122px}
.rsp-dl input::-webkit-calendar-picker-indicator{opacity:.6;cursor:pointer}
:root:not([data-theme="light"]) .rsp-dl input{color-scheme:dark}
.rsp-fo{flex:1 1 280px;min-width:0}
.rsp-fo input{flex:1}
.rsp2 .rsp-raw{display:block}
.rsp-bl{display:block;margin:0 0 10px;font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.rsp-sheet{border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);overflow:hidden;transition:box-shadow var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-sheet:focus-within{box-shadow:inset 0 0 0 1px var(--ps-ink-2)}
.rsp-sheet textarea{display:block;width:100%;box-sizing:border-box;min-height:200px;margin:0;padding:18px 20px;border:none;background:none;outline:none;resize:vertical;color:var(--ps-ink);font:400 16px/1.6 var(--ps-font)}
.rsp-sheet textarea::placeholder{color:var(--ps-dim)}
.rsp2 .rsp-files{min-height:0;padding:10px 12px;border-radius:0;box-shadow:none;border-top:1px solid var(--ps-hair);background:var(--ps-card-h)}
.rsp2 .rsp-add{background:none;color:var(--ps-ink-2)}
.rsp2 .rsp-add:hover{background:var(--ps-fill);color:var(--ps-ink)}
.rsp2 .rsp-ph b{font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.rsp2 .rsp-tiles{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
.rsp2 .rsp-ft{justify-content:flex-start;gap:12px;padding:6px 0 0;border-top:none}
.rsp2 .rsp-go{height:48px;padding:0 22px 0 26px;font-size:15px}
.rsp2 .rsp-tk{height:48px}
.rsp2 .rsp-st{flex:1 1 220px;min-width:0}
.rsp2 .rsp-pg{top:-6px}
@media (max-width:600px){.rsp2 .rsp-fo{flex-basis:100%}.rsp2 .rsp-ft{flex-wrap:wrap}.rsp2 .rsp-go{flex:1 1 100%;justify-content:center}.rsp2 .rsp-tk{flex:1 1 100%;justify-content:center}.rsp2 .rsp-st{flex-basis:100%;order:3}.rsp2 .rsp-tiles{grid-template-columns:1fr}.rsp-sheet textarea{min-height:150px}}
@media (prefers-reduced-motion:reduce){.rsp-name,.rsp-chip,.rsp-sheet{transition:none}}
/* WHO IT'S FOR, AUDIENCE CARDS (2026-10-29). One card per audience; its markets are currency
   coins, its Arabic version one switch. An audience with no market is a quiet, dashed card. */
.rsp-plan3{gap:14px;padding-bottom:22px}
.rsp-auds{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
.rsp-ac{display:flex;flex-direction:column;gap:18px;padding:20px;border-radius:16px;background:var(--ps-card-h);box-shadow:inset 0 0 0 1px var(--ps-line);transition:box-shadow var(--ps-motion,.15s) var(--ps-ease,ease),background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-ac[data-on]{box-shadow:none}
.rsp-ac:not([data-on]){background:none;box-shadow:none;outline:1px dashed var(--ps-line);outline-offset:-1px}
.rsp-ach{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.rsp-ach b{display:block;font:500 22px/1.15 var(--ps-font);letter-spacing:-.01em;color:var(--ps-ink)}
.rsp-ach s{display:block;margin-top:4px;text-decoration:none;font:400 13px/1.3 var(--ps-font);color:var(--ps-dim)}
.rsp-ac:not([data-on]) .rsp-ach b{color:var(--ps-ink-2)}
.rsp-aci{width:24px;height:24px;flex:none;fill:var(--ps-ink-2)}
.rsp-ac:not([data-on]) .rsp-aci{fill:var(--ps-dim)}
.rsp-coins{display:flex;gap:8px}
/* CURRENCY TILES: the currency is the label you scan, the market sits under it. Chosen is a solid
   ink tile, the rest a hairline — no rings, no blue. */
.rsp-coin{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;height:64px;margin:0;padding:0 12px;border:none;border-radius:12px;background:none;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-ink-2);text-align:left;cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease),color var(--ps-motion,.15s) var(--ps-ease,ease),transform var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-coin b{font:500 20px/1 var(--ps-font);letter-spacing:-.01em}
.rsp-coin s{max-width:100%;text-decoration:none;font:400 12px/1.2 var(--ps-font);color:var(--ps-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rsp-coin:hover{background:var(--ps-fill);color:var(--ps-ink)}
.rsp-coin:active{transform:scale(.98)}
.rsp-coin[aria-pressed="true"]{background:var(--ps-ink);color:var(--ps-app);box-shadow:none}
.rsp-coin[aria-pressed="true"] s{color:var(--ps-app)}
.rsp-coin[aria-pressed="true"]:hover{background:var(--ps-ink-2)}
.rsp-acf{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:14px;border-top:1px solid var(--ps-hair)}
.rsp-acf>span{font:400 13px/1.35 var(--ps-font);color:var(--ps-ink-2);min-width:0}
.rsp-sw{display:inline-flex;align-items:center;gap:10px;flex:none;margin:0;padding:4px 4px 4px 10px;border:none;border-radius:9999px;background:none;color:var(--ps-ink);font:500 13px/1 var(--ps-font);cursor:pointer}
.rsp-sw:hover:not(:disabled){background:var(--ps-fill)}
.rsp-sw:disabled{color:var(--ps-dim);cursor:default}
.rsp-sw i{position:relative;width:36px;height:20px;border-radius:10px;background:var(--ps-fill-dis);transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-sw i:after{content:"";position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:var(--ps-ink-2);transition:transform var(--ps-motion,.15s) var(--ps-ease,ease),background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rsp-sw i{box-shadow:inset 0 0 0 1px var(--ps-line)}
.rsp-sw[aria-checked="true"] i{background:var(--ps-link);box-shadow:none}
.rsp-sw[aria-checked="true"] i:after{transform:translateX(16px);background:var(--ps-app)}
.rsp-plan3 button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:3px}
@media (max-width:600px){.rsp-auds{grid-template-columns:1fr}.rsp-ac{padding:16px;gap:14px}.rsp-coin{height:58px;padding:0 10px}}
@media (prefers-reduced-motion:reduce){.rsp-ac,.rsp-coin,.rsp-sw i,.rsp-sw i:after{transition:none}}
/* THE AD SET PAGE (2026-10-29; its structure redrawn 2026-11-16). Campaign, then phase, then audience,
   design, look and language, each inside the one before: a header card for the campaign; in the
   main column the phase card (tabs, the four steps, what waits) over one card per audience, whose
   designs are blocks and whose looks are rows of two language cells. Links and reference beside.
   audiences as the main column, and a narrow column of links and reference beside them. */
.rvd{display:flex;flex-direction:column;gap:28px;max-width:1280px;min-width:0;container-type:inline-size}
.rvd-h{border-radius:20px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line);overflow:hidden}
.rvd-hb{display:flex;align-items:center;gap:24px;padding:24px 28px;background:var(--ps-card-h)}
.rvd-th{flex:none;width:104px;height:104px;border-radius:14px;overflow:hidden;background:var(--ps-fill);box-shadow:0 0 0 1px var(--ps-hair)}
.rvd-th img{display:block;width:100%;height:100%;object-fit:cover}
.rvd-ht{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.rvd-k{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font:500 12.5px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvd-ht h2{margin:0;font:500 30px/1.15 var(--ps-font);letter-spacing:-.01em;color:var(--ps-ink);overflow-wrap:anywhere}
.rvd-ht p{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;margin:0;font:400 13px/1.4 var(--ps-font);color:var(--ps-dim)}
.rvd-ha{flex:none;display:flex;align-items:center;flex-wrap:wrap;justify-content:flex-end;gap:8px;max-width:440px}
.rvd-ha .p-btn,.rvd-ha .p-ghost{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 16px;white-space:nowrap;text-decoration:none}
.rvd-ha .rva-i{width:17px;height:17px;fill:currentColor}
.rvd-ha .rvd-ic{width:36px;padding:0;justify-content:center}
.rvd-ht p.rvd-fx{color:var(--ps-ink-2);max-width:62ch}
.rvd-phc{padding:12px 24px 20px;border-radius:16px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line)}
.rvd-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px;margin:0;padding:0;list-style:none}
.rvd-steps li{display:flex;flex-direction:column;gap:8px;min-width:0}
.rvd-steps span{display:flex;align-items:center;gap:8px;font:400 13px/1.2 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rvd-steps span i{flex:none;width:8px;height:8px;border-radius:50%}
.rvd-steps b{font:400 22px/1 var(--ps-font);color:var(--ps-dim);font-variant-numeric:tabular-nums}
.rvd-steps b s{text-decoration:none;font-size:13.5px;color:var(--ps-dim)}
.rvd-steps [data-done] b,.rvd-steps [data-cur] b{color:var(--ps-ink)}
.rvd-steps [data-cur] span{color:var(--ps-ink);font-weight:500}
.rvd-steps em{display:block;height:4px;border-radius:9999px;background:var(--ps-fill);overflow:hidden}
.rvd-steps em s{display:block;height:100%;border-radius:inherit;text-decoration:none}
.rvd-also{display:grid;gap:10px;margin-top:18px;padding-top:16px;border-top:1px solid var(--ps-line)}
.rvd-alk{font:500 11.5px/1 var(--ps-font);letter-spacing:.08em;text-transform:uppercase;color:var(--ps-ink-2)}
.rvd-steps [data-i="0"] i,.rvd-steps [data-i="0"] em s,.rvd-wc[data-i="0"] i,.rvd-lkh[data-i="0"] :is(.rvd-lkn,.rvd-lkm)>i{background:var(--ps-dim)}
.rvd-steps [data-i="1"] i,.rvd-steps [data-i="1"] em s,.rvd-wc[data-i="1"] i,.rvd-lkh[data-i="1"] :is(.rvd-lkn,.rvd-lkm)>i{background:var(--ps-warn)}
.rvd-steps [data-i="2"] i,.rvd-steps [data-i="2"] em s,.rvd-wc[data-i="2"] i,.rvd-lkh[data-i="2"] :is(.rvd-lkn,.rvd-lkm)>i{background:var(--ps-link)}
.rvd-steps [data-i="3"] i,.rvd-steps [data-i="3"] em s,.rvd-wc[data-i="3"] i,.rvd-lkh[data-i="3"] :is(.rvd-lkn,.rvd-lkm)>i{background:var(--ps-good)}
.rvd-now{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:18px 0 0;padding:16px 0 0;border-top:1px solid var(--ps-hair);font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rvd-sent{display:flex;align-items:center;gap:8px;margin:12px 0 0;padding:10px 14px;border-radius:12px;background:var(--ps-fill);font:500 13.5px/1.4 var(--ps-font);color:var(--ps-ink)}
.rvd-sent i{width:8px;height:8px;flex:none;border-radius:50%;background:var(--ps-good)}
.rvd-sent[data-bad] i{background:var(--ps-bad)}
.rvd-sent span{flex:1 1 auto;min-width:0}
.rvd-undo{flex:none;margin:-4px -6px -4px 0;padding:4px 10px;border:0;border-radius:9999px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);font:500 13px/1.3 var(--ps-font);color:var(--ps-ink);cursor:pointer}
.rvd-undo:hover{background:var(--ps-fill-h)}
.rvd-undo:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-undo[disabled]{opacity:.6;cursor:default}
.rvd-nt{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:4px 0 0;font:400 12px/1.4 var(--ps-font);font-style:normal;color:var(--ps-ink-2);quotes:'“' '”'}
.rvd-sent:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-snd{flex:1 1 100%;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:36px;margin:0 8px 8px;padding:0 14px;border:none;border-radius:9999px;background:var(--ps-fill);color:var(--ps-ink);font:600 13.5px/1 var(--ps-font);cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rvd-snd:hover:not(:disabled){background:var(--ps-fill-h)}
.rvd-snd:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-snd:disabled{opacity:.6;cursor:default}
.rvd-snd svg{width:16px;height:16px;fill:currentColor}
.rvd-mnd{display:block;height:1px;margin:4px 6px;background:var(--ps-hair)}
@media (min-width:700px){.shl-dlg-c.rss{height:min(760px,calc(100vh - 32px))}}
.rvd-now>i{width:8px;height:8px;border-radius:50%;background:var(--ps-dim)}
.rvd-now[data-s="ready"]>i{background:var(--ps-good)}
.rvd-wk{margin-right:4px;color:var(--ps-dim)}
.rvd-wc{display:inline-flex;align-items:center;gap:8px;min-width:0;max-width:100%;height:30px;margin:0;white-space:nowrap;padding:0 12px;border:none;border-radius:9999px;background:var(--ps-fill);font:500 12.5px/1 var(--ps-font);color:var(--ps-ink)}
button.rvd-wc{cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
button.rvd-wc:hover{background:var(--ps-fill-h)}
button.rvd-wc:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-wc i{flex:none;width:7px;height:7px;border-radius:50%}
.rvd-wc s{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:none;font-weight:400;color:var(--ps-ink-2)}
.rvd-cols{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:28px;align-items:start}
.rvd-main{display:flex;flex-direction:column;gap:28px;min-width:0}
.rvd-sec h3,.rvd-card h3{display:flex;align-items:baseline;gap:6px;margin:0 0 14px;font:500 15px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvd-sec h3 s,.rvd-card h3 s{text-decoration:none;font-weight:400;color:var(--ps-dim)}
.rvd-auds{display:flex;flex-direction:column;gap:12px;margin:0;padding:0;list-style:none}
.rvd-au{border-radius:16px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line)}
.rvd-auh{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;padding:16px 20px 14px}
.rvd-aun{display:flex;flex-direction:column;gap:3px;min-width:0;margin:0;font:inherit}
.rvd-aur{display:flex;align-items:center;gap:14px;flex:none}
.rvd-dup{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 14px 0 10px;font-size:13px;white-space:nowrap}
.rvd-dup .rva-i{width:16px;height:16px;fill:currentColor}
.rvd-ausm{flex:none;padding-bottom:2px;font:400 13px/1.3 var(--ps-font);color:var(--ps-ink-2);font-variant-numeric:tabular-nums}
.rvd-aun s{text-decoration:none;font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.rvd-aun b{font:500 18px/1.25 var(--ps-font);color:var(--ps-ink);overflow-wrap:anywhere}
.rvd-vr{display:flex;flex-direction:column;gap:6px;margin:0 20px 12px;padding:10px 14px;border-radius:12px;background:var(--ps-fill)}
.rvd-vr[data-bad="1"]{background:var(--ps-warn-q)}
.rvd-vrh{display:flex;align-items:center;gap:8px;margin:0;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rvd-vrh i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--ps-good)}
.rvd-vr[data-bad="1"] .rvd-vrh i{background:var(--ps-warn)}
.rvd-vrh b{font-weight:500;color:var(--ps-ink)}
.rvd-vrh s{text-decoration:none}
.rvd-vp summary{display:flex;align-items:baseline;gap:8px;cursor:pointer;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink);list-style:none;border-radius:6px}
.rvd-vp summary::-webkit-details-marker{display:none}
.rvd-vp summary::before{content:'';flex:none;align-self:center;width:6px;height:6px;border-right:1.5px solid var(--ps-ink-2);border-bottom:1.5px solid var(--ps-ink-2);transform:rotate(-45deg);margin:0 2px 0 3px;transition:transform .15s var(--ps-ease)}
.rvd-vp[open] summary::before{transform:rotate(45deg)}
.rvd-vp summary:focus-visible{outline:2px solid var(--ps-link);outline-offset:2px}
.rvd-vp summary b{font-weight:500;font-variant-numeric:tabular-nums}
.rvd-vpb{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;padding:10px 0 4px 17px}
.rvd-vpt{display:flex;gap:8px;flex:none}
.rvd-vpi{display:flex;flex-direction:column;gap:4px;width:96px}
.rvd-vpi img{width:96px;height:96px;object-fit:cover;border-radius:8px;box-shadow:0 0 0 1px var(--ps-line)}
.rvd-vpi s{text-decoration:none;font:400 11px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvd-vpb p{flex:1 1 220px;margin:0;font:400 13px/1.5 var(--ps-font);color:var(--ps-ink)}






.rvd-lkh .rv-seg i{background:var(--ps-fill-h)}
.rvd-lkh .rv-seg i[data-s="done"]{background:var(--ps-ink-2)}
.rvd-lkh[data-i="0"] .rv-seg i[data-s="cur"]{background:var(--ps-dim)}
.rvd-lkh[data-i="1"] .rv-seg i[data-s="cur"]{background:var(--ps-warn)}
.rvd-lkh[data-i="2"] .rv-seg i[data-s="cur"]{background:var(--ps-link)}
.rvd-lkh[data-i="3"] .rv-seg i{background:var(--ps-good)}
.rvd-sec h3 .rvd-add{display:inline-flex;align-items:center;gap:6px;height:32px;margin-left:auto;padding:0 14px 0 10px;font-size:13px;flex:none;white-space:nowrap}
.rvd-sec h3 .rvd-add .rva-i{width:16px;height:16px;fill:currentColor}
.rvd-sec h3{align-items:center}
/* the Video section's grid of cards (vidSecHtml) */
.rvd-aut{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:16px;padding-top:16px;border-top:1px solid var(--ps-hair)}
/* a design: its name, then a row per look — the look and its steps at the left, English and Arabic
   in two fixed columns */
.rvd-dzb{padding:14px 20px 18px;border-top:1px solid var(--ps-hair)}
.rvd-dzh{margin:0;font:500 13.5px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvd-lk{display:grid;grid-template-columns:208px minmax(0,1fr);gap:24px;align-items:center;margin-top:14px;border-radius:12px;transition:background-color .3s var(--ps-ease,ease),box-shadow .3s var(--ps-ease,ease)}
.rvd-lk+.rvd-lk{margin-top:20px}
.rvd-lk[data-hit]{background:var(--ps-fill);box-shadow:0 0 0 8px var(--ps-fill)}
.rvd-lkh{display:flex;flex-direction:column;gap:6px;min-width:0}
.rvd-lkl{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}
.rvd-lkl .rv-seg{flex:none;width:68px;gap:3px}
.rvd-lkh :is(.rvd-lkn,.rvd-lkm)>i{flex:none;display:inline-block;width:8px;height:8px;border-radius:50%}
.rvd-lkm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font:400 13px/1.45 var(--ps-font);color:var(--ps-ink-2);overflow-wrap:anywhere}
.rvd-lkm i{margin:0 7px 1px 0;vertical-align:middle}
.rvd-lkm b{font-weight:400;color:var(--ps-ink)}
.rvd-lkn{display:inline-flex;align-items:center;gap:8px;min-width:0;font:500 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvd-lkc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;min-width:0}
/* a project: one ringed tile that opens it, its actions behind the menu at its end */
.rvd-lkc .rva-lt{position:relative;flex-direction:row;flex-wrap:wrap;align-items:center;gap:0;border-radius:12px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rvd-lkc .rva-lt .rva-pj{flex:1 1 0;width:auto;min-width:0;background:none;box-shadow:none}
.rvd-lkc .rva-lt .rva-pj:hover:not(:disabled){box-shadow:none}
.rvd-lkc .rva-lt:has(>button.rva-pj:hover:not(:disabled)){box-shadow:inset 0 0 0 2px var(--ps-link)}
.rva-pj-ro{cursor:default}
span.rva-fl,span.rva-fl:hover{background:var(--ps-fill);cursor:default}
.rvd-ro{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px 0 12px;border-radius:9999px;background:var(--ps-fill);color:var(--ps-ink-2);font:500 13px/1 var(--ps-font);white-space:nowrap;cursor:default}
.rvd-ro .rva-i{width:17px;height:17px;fill:currentColor}
.rvd-lkc .rva-lt .rva-pj:focus-visible{outline:2px solid var(--ps-ink);outline-offset:-2px}
.rvd-lkc .rva-lt[data-ed]{grid-column:1 / -1;padding-bottom:10px}
.rvd-lkc .rva-lt .rva-rl{flex:1 1 100%;padding:2px 10px 0}
/* nothing goes here (Arabic not needed, or the English comes first): words alone, no box */
.rvd-lkc .rva-lt[data-empty]{box-sizing:border-box;min-height:71px;padding:8px 12px;background:none;box-shadow:none}
.rvd-lkc .rva-lt[data-empty] .rva-lt-th{display:none}
.rvd-lkc .rva-lt[data-empty] .rva-lt-t b{font-weight:400;color:var(--ps-ink-2)}
.rvd-lkc .rvd-ub[data-empty] .rva-lt-t b{display:none}   /* its row already says Unbranded */
.rvd-mn{position:relative;flex:none;margin-right:6px}
.rvd-mn>summary{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;list-style:none;color:var(--ps-ink-2);cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rvd-mn>summary::-webkit-details-marker{display:none}
.rvd-mn>summary:hover,.rvd-mn[open]>summary{background:var(--ps-fill);color:var(--ps-ink)}
.rvd-mn>summary:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-mn>summary .rva-i{width:20px;height:20px;fill:currentColor}
.rvd-mnl{position:absolute;right:0;top:calc(100% + 4px);z-index:6;display:flex;flex-direction:column;min-width:184px;padding:6px;border-radius:12px;background:var(--ps-card-h);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rvd-mnl button{height:36px;padding:0 12px;border:none;border-radius:8px;background:none;color:var(--ps-ink);font:400 14px/1 var(--ps-font);text-align:left;white-space:nowrap;cursor:pointer}
.rvd-mnl button:hover,.rvd-mnl button:focus-visible{background:var(--ps-fill-h);outline:none}
.rvd-act{padding:20px 20px 12px;border-radius:16px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line)}
.rvd-act h3{margin-bottom:12px}
.act-f{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}
.act-f button{display:inline-flex;align-items:center;gap:6px;height:32px;margin:0;padding:0 12px;border:none;border-radius:9999px;background:none;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-ink-2);font:500 13px/1 var(--ps-font);cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.act-f button:hover{background:var(--ps-fill);color:var(--ps-ink)}
.act-f button[aria-pressed="true"]{background:var(--ps-fill-on);color:var(--ps-ink);box-shadow:none}
.act-f button s{text-decoration:none;font-weight:400;color:var(--ps-ink-2);font-variant-numeric:tabular-nums}
.act-f button:focus-visible,.act-m:focus-visible,.act-d summary:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.act-l{list-style:none;margin:0;padding:0}
.act-day{padding:16px 0 6px;font:500 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.act-r{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:12px;align-items:start;padding:8px 0}
.act-r+.act-r{box-shadow:inset 0 1px 0 var(--ps-hair)}
.act-r .shl-av{width:24px;height:24px;font-size:11px}
.act-t{min-width:0}
.act-t p{margin:0;font:400 13.5px/1.45 var(--ps-font);color:var(--ps-ink-2);overflow-wrap:anywhere}
.act-t p b{font-weight:500;color:var(--ps-ink)}
.act-t p.act-w{font-size:12.5px;color:var(--ps-ink-2)}
.act-r time{padding-top:2px;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap;font-variant-numeric:tabular-nums}
.act-d{margin-top:4px}
.act-d summary{display:inline-flex;align-items:center;min-height:28px;border-radius:6px;list-style:none;font:500 12.5px/1.3 var(--ps-font);color:var(--ps-link);cursor:pointer}
.act-d summary::-webkit-details-marker{display:none}
.act-d summary:hover{text-decoration:underline;text-underline-offset:3px}
.act-d .lg-h{display:none}
.act-d .rva-log>li{padding:4px 0 0;box-shadow:none}
.act-d .shl-list ul{padding-left:0}
.act-m{display:block;width:100%;height:40px;margin:6px 0 0;border:none;border-top:1px solid var(--ps-hair);background:none;color:var(--ps-ink-2);font:500 13px/1 var(--ps-font);cursor:pointer}
.act-m:hover{color:var(--ps-ink)}
/* the Video section: a card like an audience's, its tiles in the same cells */
.vdo-card{padding:16px 20px}
.vdo-card .rvd-lkc .rva-lt[data-empty] .rva-lt-t b{display:inline}
.rvd-side{display:flex;flex-direction:column;gap:16px;min-width:0}
.rvd-card{padding:20px;border-radius:16px;background:var(--ps-card);box-shadow:0 0 0 1px var(--ps-line)}
.rvd-lks{display:flex;flex-direction:column;margin:0;padding:0;list-style:none}
.rvd-lks li{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--ps-hair)}
.rvd-lks li:first-child{padding-top:0;border-top:none}.rvd-lks li:last-child{padding-bottom:0}
.rvd-lki{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:var(--ps-fill)}
.rvd-lki .rva-i{width:17px;height:17px;fill:var(--ps-ink-2)}
.rvd-lkt{display:flex;flex-direction:column;gap:2px;min-width:0}
.rvd-lkt b{font:500 13.5px/1.3 var(--ps-font);color:var(--ps-ink)}
.rvd-lkt s{text-decoration:none;font:400 12px/1.35 var(--ps-font);color:var(--ps-dim)}
.rvd-cp{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;white-space:nowrap}
.rvd-lka{display:inline-flex;align-items:center;gap:6px}
.rvd-op{display:inline-grid;place-items:center;width:32px;height:32px;padding:0;text-decoration:none}
.rvd-op .rva-i{width:16px;height:16px;fill:currentColor}
.rvd-cp .rva-i{width:15px;height:15px;fill:currentColor}
.rvd-out{margin:8px 0 0;padding:12px 6px 0;border-top:1px solid var(--ps-hair)}
.rvd-out summary{list-style:none;cursor:pointer;width:max-content;padding:4px 2px;border-radius:6px;font:500 12.5px/1.4 var(--ps-font);color:var(--ps-dim)}
.rvd-out summary::-webkit-details-marker{display:none}
.rvd-out summary:hover{color:var(--ps-ink)}
.rvd-out summary:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-out > div{display:flex;flex-direction:column;gap:2px;padding:8px 0 0}
.rvd-acl{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.rvd-acl li{display:flex;flex-direction:column;gap:8px}
.rvd-acn{display:flex;flex-direction:column;gap:2px;min-width:0}
.rvd-acn b{font:500 14px/1.3 var(--ps-font);color:var(--ps-ink);overflow-wrap:anywhere}
.rvd-acn s{text-decoration:none;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.rvd-acb{display:flex;flex-wrap:wrap;gap:8px}
.rvd-card .rva-sub{margin-top:-8px}
.rvd-ph{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-width:0;min-height:71px;padding:8px 12px 8px 14px;border:none;border-radius:12px;background:none;outline:1px dashed var(--ps-line);outline-offset:-1px;color:var(--ps-ink);font:inherit;text-align:left;cursor:pointer}
.rvd-ph:hover{background:var(--ps-fill)}
/* a mixed ad set's unbranded version: one placeholder across the foot of the branded card */
.rvd-ub{grid-column:1 / -1}
/* ...and once made, the second part of that card: a hairline, its own head and tiles */
.rvd-dza{display:flex;padding:8px 12px;border-top:1px solid var(--ps-hair)}
.rvd-cols[data-one]{grid-template-columns:minmax(0,1fr)}
.adt-dl{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin-top:16px;padding-top:14px;border-top:1px solid var(--ps-hair)}
.adt-dl .rvd-dl{padding-top:0}
.adt-host[data-adt="top"] .rva-brief{margin-top:16px}
.adt-dl .rvd-dlk b{font-weight:500;color:var(--ps-ink);margin-left:2px}
/* ONE DESK IN CAS (2026-11-27, /impeccable: the Ad set tab on the same sheet as the home's pages).
   One card (20px, a hairline ring), the title Regular with the campaign on the line UNDER it, a
   section heading at 600 in ink, 36px buttons, and "this project" tinted, not ringed in blue. */
.adt,.adt-card,.adt-host .rva-card{padding:20px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair)}
.adt-card.adt-lk{padding:0}
.adt-ht{gap:6px}
.adt-ht>*{order:2}
.adt-ht>h2{order:0;font:400 26px/1.15 var(--ps-font);letter-spacing:-.02em}
.adt-ht>.adt-k{order:1;font:400 13.5px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.adt-card h3,[data-adt] .rva-card h3{font:600 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.adt-go,.adt-ov,.adt-none .p-btn,.adt-q{height:36px}
.adt-au{box-shadow:inset 0 0 0 1px var(--ps-hair)}
.adt-au[data-me]{background:var(--ps-tint-1,var(--ps-fill));box-shadow:inset 0 0 0 1px var(--ps-hair)}
.rvd-dl:has(.rvd-dlc){display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.adt-dl .rvd-dl{margin-top:0}
.adt-card.adt-reply .adt-ch h3{font:600 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.shl-dlg-c.rss{box-shadow:0 0 0 1px var(--ps-hair)}
/* the Copy box's own placeholder shows the format; the paragraph and numbered list under it repeated it */
.cw-br .cw-key{display:none}
.rvd-need{margin:-4px 0 14px;font:400 13.5px/1.5 var(--ps-font);color:var(--ps-ink-2);max-width:72ch}
.rvd-dl{grid-column:1 / -1;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding-top:2px}
.rvd-dlk{margin-right:6px;font:500 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvd-dlc{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px 0 10px;border:none;border-radius:8px;background:var(--ps-fill);color:var(--ps-ink);font:400 13px/1 var(--ps-font)}
button.rvd-dlc{cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
button.rvd-dlc:hover:not(:disabled){background:var(--ps-fill-h)}
.rvd-dlc>i{width:8px;height:8px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--ps-ink-2)}
.rvd-dlc>svg{width:15px;height:15px;fill:var(--ps-good)}
.rvd-dlc[aria-pressed="true"],.rvd-dlc[data-on]{background:var(--ps-good-q)}
button.rvd-dlc[aria-pressed="true"]:hover:not(:disabled){background:var(--ps-good-q);box-shadow:inset 0 0 0 1px var(--ps-good)}
.rvd-dlc:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-dlc:disabled{opacity:.6;cursor:default}
/* TICK BOXES, NOT LABELS (2026-11-30, by request: "make these controls more obvious"). A designer's
   chip is a card-coloured button with a ring and a real check box; ticked, the box fills green. */
.rvd-dlk s{text-decoration:none;font-weight:400;color:var(--ps-dim)}
button.rvd-dlc{height:32px;padding:0 12px 0 9px;gap:8px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
button.rvd-dlc:hover:not(:disabled){background:var(--ps-fill);box-shadow:inset 0 0 0 1px var(--ps-dim)}
button.rvd-dlc>i{width:16px;height:16px;border-radius:5px;box-shadow:inset 0 0 0 1.5px var(--ps-dim)}
button.rvd-dlc:hover:not(:disabled)>i{box-shadow:inset 0 0 0 1.5px var(--ps-ink)}
button.rvd-dlc>svg{box-sizing:border-box;width:16px;height:16px;padding:1px;border-radius:5px;background:var(--ps-good);fill:var(--ps-card)}
button.rvd-dlc[aria-pressed="true"]{background:var(--ps-good-q);box-shadow:inset 0 0 0 1px transparent}
.rvd-ausm b{font-weight:500;color:var(--ps-ink)}
/* a Start tile says what it starts; how it does it is its tooltip */
.rvd-lkc .rvd-ph .rva-lt-t s{display:none}
.rvd-lkc .rvd-ph{min-height:52px}
.rvd-ns{border-top:1px solid var(--ps-hair)}
.rvd-ns>summary{list-style:none;cursor:pointer;padding:12px 20px;font:500 13px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.rvd-ns>summary::-webkit-details-marker{display:none}
.rvd-ns>summary::before{content:'+';display:inline-block;width:16px;color:var(--ps-ink-2)}
.rvd-ns[open]>summary::before{content:'−'}
.rvd-ns>summary:hover{color:var(--ps-ink)}
.rvd-ns>summary:focus-visible{outline:2px solid var(--ps-ink);outline-offset:-2px}
.rvd-dz{display:inline-flex;align-items:center;gap:6px;height:36px;margin:0;padding:0 14px 0 8px;border:none;border-radius:9999px;background:none;color:var(--ps-ink-2);font:500 13px/1 var(--ps-font);cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rvd-dz:hover{background:var(--ps-fill);color:var(--ps-ink)}
.rvd-dz:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-dz .rva-i{width:18px;height:18px;fill:currentColor}
.rvd-ph:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-phi{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rvd-phi .rva-i{width:20px;height:20px;fill:var(--ps-ink-2)}
.rvd-ph>.rva-i{flex:none;width:16px;height:16px;fill:var(--ps-dim)}
.rvd-ph .rva-lt-t s{white-space:normal}
/* Start or Upload (2026-12-04): the empty slot's two ways in, side by side */
.rvd-phw{display:flex;gap:6px;min-width:0}
.rvd-phw>.rvd-ph{flex:1 1 auto}
.rvd-up{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:64px;padding:6px 10px;border:none;border-radius:12px;background:none;outline:1px dashed var(--ps-line);outline-offset:-1px;color:var(--ps-ink-2);font:400 12px/1.2 var(--ps-font);cursor:pointer}
.rvd-up:hover{background:var(--ps-fill);color:var(--ps-ink)}
.rvd-up:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.rvd-up .rva-i{width:20px;height:20px;fill:currentColor}
.rvd-xt{display:inline-flex;align-self:flex-start;align-items:center;margin-top:4px;padding:2px 7px;border-radius:6px;background:var(--ps-fill);color:var(--ps-ink-2);font:500 11px/1.3 var(--ps-font);font-style:normal;letter-spacing:.02em}
.rvd-au[data-plan]{background:none;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rvd-card .rva-fl{box-sizing:border-box;min-width:0}
@container (max-width:1000px){.rvd-cols{grid-template-columns:minmax(0,1fr)}}
@container (max-width:760px){
  .rvd-hb{flex-wrap:wrap;gap:16px;padding:20px}.rvd-th{width:72px;height:72px}.rvd-ht{flex-basis:calc(100% - 88px)}.rvd-ht h2{font-size:23px}
  .rvd-ha{max-width:none;width:100%;justify-content:flex-start}.rvd-phc{padding:8px 16px 16px}
  .rvd-steps{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:18px}
  .rvd-auh{padding:14px 16px 12px}.rvd-dzb{padding:12px 16px 16px}.rvd-lk{grid-template-columns:minmax(0,1fr);gap:10px}.rvd-lkc,.rvd-aut{grid-template-columns:minmax(0,1fr)}.rvd-mn>summary{width:40px;height:40px}.rvd-dza{padding:6px 8px}.rvd-sec h3{flex-wrap:wrap}
}
/* OPEN A SHARED PROJECT (2026-10-30, /impeccable): the project is the title, what it is in sits
   above it as one quiet line, and loading is three steps — each done, running with its own count
   and bar, or waiting — instead of one status line under a paragraph. While it loads there is
   only Cancel (a disabled Open read as a broken button), and Cancel stops the open. */
.shl-dlg-c.sho{width:min(440px,100%);padding:24px 24px 20px}
.sho-h{display:flex;align-items:center;gap:14px;margin-bottom:12px}
.sho-mk{flex:none;position:relative;width:40px;height:40px;border-radius:9px;background:var(--ps-fill);box-shadow:inset 0 0 0 1px var(--ps-line)}
.sho-mk[data-app="ops"]{width:30px}
.sho-mk i{position:absolute;left:18%;height:3px;border-radius:2px;background:var(--ps-ink-2)}
.sho-mk i:nth-child(1){top:20%;width:30%}
.sho-mk i:nth-child(2){top:54%;width:64%;height:4px;background:var(--ps-ink)}
.sho-mk i:nth-child(3){top:70%;width:46%;height:4px;background:var(--ps-ink)}
.sho-ht{min-width:0}
.sho-k{margin:0 0 3px;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sho h2{margin:0;font:500 21px/1.25 var(--ps-font);letter-spacing:-.01em;color:var(--ps-ink);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.sho .shl-lead{margin:0 0 18px;font:400 13.5px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.sho .shl-lead:empty{display:none}
.sho .shl-lead b{font-weight:500;color:var(--ps-ink)}
.sho-steps{list-style:none;margin:0 0 4px;padding:14px 16px;border-radius:12px;background:var(--ps-fill);display:flex;flex-direction:column;gap:12px}
.sho-steps li{display:grid;grid-template-columns:20px minmax(0,1fr) auto;align-items:center;column-gap:12px;row-gap:8px}
.sho-steps li>i{position:relative;width:18px;height:18px;border-radius:50%;box-sizing:border-box;box-shadow:inset 0 0 0 1.5px var(--ps-line)}
.sho-steps b{font:400 13.5px/1.3 var(--ps-font);color:var(--ps-dim)}
.sho-steps s{text-decoration:none;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2);font-variant-numeric:tabular-nums}
.sho-steps li[data-s="run"] b{font-weight:500;color:var(--ps-ink)}
.sho-steps li[data-s="run"]>i{box-shadow:inset 0 0 0 2px var(--ps-line)}
.sho-steps li[data-s="run"]>i::after{content:'';position:absolute;inset:0;border-radius:50%;border:2px solid transparent;border-top-color:var(--ps-link);animation:sho-spin .8s linear infinite}
.sho-steps li[data-s="next"] b{color:var(--ps-ink)}
.sho-steps li[data-s="next"]>i{box-shadow:inset 0 0 0 2px var(--ps-ink-2)}
.sho-steps li[data-s="done"] b{color:var(--ps-ink-2)}
.sho-steps li[data-s="done"]>i{background:var(--ps-good);box-shadow:none}
.sho-steps li[data-s="done"]>i::after{content:'';position:absolute;left:6px;top:3.5px;width:4px;height:8px;border:solid var(--ps-app);border-width:0 2px 2px 0;transform:rotate(45deg)}
.sho-steps li[data-s="bad"] b{color:var(--ps-ink)}
.sho-steps li[data-s="bad"]>i{background:var(--ps-bad);box-shadow:none}
.sho-pg{display:none;grid-column:2/-1;height:4px;border-radius:var(--ps-pill);background:var(--ps-fill-h);overflow:hidden}
.sho-pg u{display:block;height:100%;width:3%;border-radius:inherit;background:var(--ps-link);transition:width .2s var(--ps-ease,ease)}
.sho-steps li[data-s="run"][data-pg] .sho-pg{display:block}
@keyframes sho-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.sho-steps li[data-s="run"]>i::after{animation:none;border-color:var(--ps-link) transparent transparent}}
.sho .shl-fld{margin-top:16px}
.sho .shl-st:empty,.sho .shl-note:empty{display:none}
.sho .shl-st.bad{margin-top:12px}
.sho .shl-acts{margin-top:20px}
.sho[data-busy] .shl-go{display:none}
/* PHASES (2026-10-30): a tab per package on an ad set's page, and the start phase on the setup */
.rvd-phs{display:flex;align-items:flex-end;flex-wrap:wrap;gap:4px 22px;margin:0 0 20px;padding-bottom:2px;border-bottom:1px solid var(--ps-hair)}
/* the tabs' hairline is the only line: the step counters that sat between it and Waiting on left
   on 27 Nov (9545064) and left an empty band between two lines (2026-11-30, reported) */
.rvd-phs+.rvd-now{margin-top:0;padding-top:0;border-top:none}
.rvd-pt{display:inline-flex;align-items:center;gap:8px;height:40px;margin:0 0 -1px;padding:0 2px;border:none;border-bottom:2px solid transparent;background:none;color:var(--ps-ink-2);font:500 14px/1 var(--ps-font);cursor:pointer;white-space:nowrap;transition:color var(--ps-motion,.15s) var(--ps-ease,ease),border-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.rvd-pt:hover{color:var(--ps-ink)}
.rvd-pt[aria-selected="true"]{color:var(--ps-ink);border-bottom-color:var(--ps-ink)}
.rvd-pt:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px;border-radius:4px}
.rvd-pt>i{flex:none;width:8px;height:8px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--ps-dim)}
.rvd-pt[data-s="prog"]>i{background:var(--ps-warn);box-shadow:none}
.rvd-pt[data-s="done"]>i{background:var(--ps-good);box-shadow:none}
.rvd-pt>s{text-decoration:none;font-weight:400;font-size:12.5px;color:var(--ps-dim);font-variant-numeric:tabular-nums}
.rvd-pa{position:relative;display:inline-flex}
.rvd-padd{color:var(--ps-dim);font-weight:400}
.rvd-padd svg{width:16px;height:16px;fill:currentColor}
.rvd-pm{position:absolute;left:0;top:calc(100% + 6px);z-index:5;display:flex;flex-direction:column;min-width:180px;padding:6px;border-radius:12px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rvd-pm button{height:36px;padding:0 12px;border:none;border-radius:8px;background:none;color:var(--ps-ink);font:400 14px/1 var(--ps-font);text-align:left;cursor:pointer}
.rvd-pm button:hover,.rvd-pm button:focus-visible{background:var(--ps-fill-h);outline:none}
.rvd-pmx{display:flex;gap:6px;margin:6px 0 0;padding:8px 0 0;box-shadow:inset 0 1px 0 var(--ps-hair)}
.rvd-pmx[data-only]{margin:0;padding:0;box-shadow:none}
.rvd-pmx .p-in{flex:1;min-width:150px;height:36px;font-size:13px}
.rvd-pm .rvd-pmx .p-ghost{flex:none;height:36px;padding:0 14px;font-weight:600;text-align:center;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rsp-phs input{width:auto;max-width:180px}
/* Ad set settings: each phase a pill holding its name as a field, its drop button at the end */
.rss-pc{display:inline-flex;align-items:center;height:34px;padding:0 4px 0 14px;border-radius:9999px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.rss-pc:focus-within{box-shadow:inset 0 0 0 1px var(--ps-ink)}
.rss-pn{min-width:0;max-width:220px;height:100%;padding:0;border:none;background:none;outline:none;color:var(--ps-ink);font:500 13px/1 var(--ps-font)}
.rss-pc button{display:grid;place-items:center;width:26px;height:26px;margin-left:2px;padding:0;border:none;border-radius:50%;background:none;color:var(--ps-dim);cursor:pointer}
.rss-pc button:hover{background:var(--ps-fill-h);color:var(--ps-ink)}
.rss-pc button[data-lock]{opacity:.45}
.rss-pc button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:1px}
.rss-pc button svg{width:16px;height:16px;fill:currentColor}
.rss-phs{margin:4px 0 0}
.rss-phx{display:flex;gap:8px;max-width:420px}
.rss-phx .p-in{flex:1;min-width:0;height:34px;font-size:13px}
.rss-phx .p-ghost{flex:none;height:34px}
.rss-qr{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.rss-qri{width:56px;height:56px;flex:none;object-fit:contain;border-radius:var(--ps-r-sm);background:#ffffff;box-shadow:inset 0 0 0 1px var(--ps-line)}
.rss-qrt{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1 1 180px}
.rss-qrt b{font:500 13px/1.3 var(--ps-font);color:var(--ps-ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rss-qrt s{text-decoration:none;font:400 12px/1.35 var(--ps-font);color:var(--ps-dim)}
.rss-qr .p-ghost{flex:none;height:34px}
.rss-q{grid-template-columns:repeat(2,minmax(0,1fr))}
@media (max-width:640px){.rss-q{grid-template-columns:minmax(0,1fr)}.rss-q .rsp-prod,.rss-q .rsp-brand{width:auto}}
.rss .rsp-vid{width:max-content;max-width:100%}
.rss-q .rsp-prod,.rss-q .rsp-brand{width:max-content}
.rss-pc button[data-reach]{width:auto;height:26px;margin-left:6px;padding:0 10px;border-radius:9999px;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-ink-2);font:500 12px/1 var(--ps-font)}
.rss-pc button[data-reach][aria-pressed=true]{background:var(--ps-ink);box-shadow:none;color:var(--ps-card)}
.sto{width:min(460px,100%);max-height:calc(100vh - 32px);overflow:auto}
.sto-g{margin:18px 0 0}
.sto-g + .sto-g{margin-top:16px}
.sto .shl-lead{margin:0}
.sto-g h3{margin:0 0 8px;font:600 14px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.sto-l{display:grid;gap:8px}
.sto-ask{display:grid;gap:10px;margin:-2px 0 2px;padding:14px 16px;border-radius:12px;background:var(--ps-fill)}
.sto-ask p{margin:0;font:400 14px/1.45 var(--ps-font);color:var(--ps-ink)}
.sto-ask ul{margin:0;padding:0 0 0 18px;font:400 13.5px/1.5 var(--ps-font);color:var(--ps-ink-2)}
.sto-ask[data-warn] ul li::marker{color:var(--ps-warn)}
.sto-ask div{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.sto-ask label{font:500 13.5px/1.3 var(--ps-font);color:var(--ps-ink)}
.sto-ask label s{text-decoration:none;font-weight:400;color:var(--ps-dim)}
.sto-ask textarea{display:block;box-sizing:border-box;width:100%;min-height:60px;resize:vertical;padding:10px 12px;border:0;border-radius:10px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);font:400 14px/1.45 var(--ps-font);color:var(--ps-ink)}
.sto-ask textarea::placeholder{color:var(--ps-dim)}
.sto-ask textarea:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.sto-o[aria-expanded="true"]{background:var(--ps-fill-h)}
.shl-dlg.sto-away{background:none}
.shl-dlg.sto-away > .shl-dlg-c{visibility:hidden}
.sto .shl-acts{margin-top:20px}
.sto-o{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;text-align:left;padding:12px 16px;border:none;border-radius:12px;background:none;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-ink);font:400 14px/1.3 var(--ps-font);cursor:pointer}
.sto-o b{grid-column:1;font-weight:500}
.sto-o s{grid-column:1;text-decoration:none;color:var(--ps-ink-2);font-size:13px}
.sto-o i{grid-column:2;grid-row:1/span 2;font:500 12px/1 var(--ps-font);font-style:normal;color:var(--ps-ink-2)}
.sto-o:hover:not([disabled]){background:var(--ps-fill-h)}
.sto-o:focus-visible{outline:2px solid var(--ps-ink);outline-offset:1px}
.sto-o[disabled]{cursor:default;background:var(--ps-fill);box-shadow:none}
.sto-o[disabled] b,.sto-o[disabled] s{color:var(--ps-ink-2)}
.sto-o s{line-height:1.45}
.dlv{display:grid;gap:8px}
.dlv-r{display:grid;grid-template-columns:minmax(96px,1fr) minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:center}
.dlv-h span{font:500 12px/1 var(--ps-font);letter-spacing:.06em;text-transform:uppercase;color:var(--ps-ink-2)}
.dlv-r>b{font:400 14px/1.2 var(--ps-font);color:var(--ps-ink)}
.dlv-c{display:inline-flex;align-items:center;justify-content:flex-start;gap:6px;min-width:0;height:40px;padding:0 12px;border:none;border-radius:9999px;background:none;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-ink-2);font:400 13px/1 var(--ps-font);white-space:nowrap}
button.dlv-c{cursor:pointer}
button.dlv-c:hover{background:var(--ps-fill-h)}
button.dlv-c:focus-visible{outline:2px solid var(--ps-ink);outline-offset:1px}
.dlv-c svg{flex:none;width:16px;height:16px;fill:currentColor}
.dlv-c[data-on]{color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-ink)}
.dlv-c[data-na]{box-shadow:none;padding-left:0}
.rvd-dl{display:block;margin-top:6px;font:400 12px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.shl-dlg-c.rss{overflow-x:hidden}
/* PHONE (2026-11-21, /impeccable critique of the phone view): every dialog is a sheet from the foot
   of the screen, its buttons pinned to the bottom (vvFit keeps the sheet above the keyboard); the
   send receipt is a bar over the page, above Home's tab bar (--tabbar-h), with Undo and a ×; a
   finger gets 44px targets and 16px fields (no iOS zoom) */
.rvd-sentx{display:none;place-items:center;flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:none;color:var(--ps-ink-2);cursor:pointer}
.rvd-sentx .rva-i{width:20px;height:20px;fill:currentColor}
.rvd-sentx:focus-visible{outline:2px solid var(--ps-ink);outline-offset:-2px}
.rvd-icl{display:none}
@media (max-width:640px){
  .shl-dlg{place-items:end stretch;padding:12px 0 0}
  .shl-dlg > .shl-dlg-c,.shl-dlg > .shl-dlg-c.sto,.shl-dlg > .shl-dlg-c.rss,.shl-dlg > .shl-dlg-c.shl-wide,.shl-dlg > .shl-dlg-c.sho{width:100%;max-width:none;max-height:100%;overflow-y:auto;border-radius:20px 20px 0 0;padding:20px 16px 0;box-shadow:0 -1px 0 var(--ps-line)}
  .shl-dlg > .shl-dlg-c.rss{height:auto}
  .shl-dlg > .shl-dlg-c > .shl-acts{position:sticky;bottom:0;z-index:2;flex-wrap:wrap;margin:16px -16px 0;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));background:var(--ps-card);box-shadow:0 -1px 0 var(--ps-line)}
  .shl-dlg > .shl-dlg-c > .shl-acts > button{flex:1 1 0;justify-content:center}
  .rss-foot{padding-bottom:calc(12px + env(safe-area-inset-bottom,0px)) !important}
  .shl-dlg > .shl-dlg-c.rss > .rss-foot{margin-left:-16px;margin-right:-16px;padding-left:16px;padding-right:16px}
  .rvd-sent{position:fixed;left:12px;right:12px;bottom:calc(12px + var(--tabbar-h,0px));z-index:70;margin:0;padding:4px 4px 4px 14px;background:var(--ps-card);box-shadow:0 10px 30px rgba(0,0,0,.28),inset 0 0 0 1px var(--ps-line)}
  .rvd-sentx{display:grid}
  .rvd-undo{min-height:44px;margin:0;padding:0 16px}
  .rvd-icl{display:inline}
  .rvd-ha .rvd-ic{width:auto;padding:0 14px;gap:6px}
  .rva-lt-t u{font-size:12px}
  .rva-br{font-size:12px}
  .rss .rsp-brand,.rss .rsp-vid,.rss .rsp-prod{display:flex;width:100%;max-width:100%;box-sizing:border-box}
  .rss .rsp-brand button,.rss .rsp-vid button,.rss .rsp-prod button{flex:1 1 0;min-width:0;padding:0 8px;justify-content:center}
}
@media (pointer:coarse){
  .rvd-snd,.p-btn,.p-ghost,.rvd-undo,.rss-tabs [role=tab],.rsp-prod button,.rsp-brand button,.rsp-vid button,.acx-btn,.acx-ghost{min-height:44px}
  .rsp-prod,.rss-tabs,.rsp-brand,.rsp-vid{height:auto}
  .rvd-mn>summary{width:44px;height:44px}
  .rvd-out summary{padding:12px 2px}
  .rva-bt summary{padding:12px 0}
  .rss-pc button{width:40px;height:40px}
  .rsp-l.rsp-ar{min-width:44px;min-height:44px}
  .rva-gd-sw{position:relative}
  .rva-gd-sw::after{content:"";position:absolute;inset:-15px -4px}
  .p-in,input.p-in,textarea.p-in,select.p-in,.rss input,.rss textarea,.sto-ask textarea{font-size:16px !important}
}
`;
    document.head.appendChild(s);
  }
})();
