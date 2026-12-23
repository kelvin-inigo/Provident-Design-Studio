/* post-flow.js — OPS's posts on Google Drive, their hand-offs, and the Status board (2026-10-30).
 *
 * The social media manager drafts a post in OPS and sends it to a designer, who refines it and
 * sends it to the content team, who check the copy. Four steps, in order:
 *
 *   Draft (social media manager) › Design (designer) › Copy check (content team) › Ready
 *
 * EVERY POST LIVES ON GOOGLE DRIVE, in one folder per post in the team's files folder, under
 * its template's folder (2026-11-04, by request; see FILES_ROOT and fileDest):
 *   <files>/<template folder>[/<Month Year> | /<Team>]/<post name>/
 *     <post name>_Post.json        the post: name, brief, deadline, steps, its log
 *     <post name>.smpstudio.json   the OPS project, with its review data (revision, photos, log)
 *     Assets/…                     its pictures, one file each
 *     Brief/…                      the files attached when it was started
 *     …_3x4.jpg, …_9x16.jpg        its exports
 *   Posts started before then stay in 'Organic posts' until their next export moves them.
 *   A "Just me" post has no post record and no Status entry; its exports go to
 *   <files>/<template folder>/…/<post name>/ all the same.
 * It is the CAS ad set machinery (share-link.js's Drive kit, providentDsKit) with kind 'post' and
 * one project: the project follows its file exactly as an ad set's project does — every edit is
 * saved to Drive within seconds, and everyone on the post sees it. Everyone opens the post by the
 * project's own link; which step a person may press is their signed-in role (access.js):
 * smm · designer · ct, the admin everything, and with sign-in off, anyone.
 *
 * Plain DOM outside React, like the archive: the Home sheet ([data-post-plan]) and the Status
 * board ([data-post-status]). The top bar's flow is OPS markup reading postVals().
 */
(function () {
  'use strict';
  // OPS, and the site's home page (index.html, <html data-acc-home>), which mounts the Status
  // board's post page and reads the Feed with no studio behind it (ONE HOME, 2026-11-02)
  if (!/Organic Studio/.test(decodeURIComponent(location.pathname)) && !document.documentElement.hasAttribute('data-acc-home')) return;
  const K = window.providentDsKit;
  // StudioBase is a top-level class: a global binding, not a window property
  if (!K || typeof StudioBase === 'undefined') return;
  const SP = StudioBase.prototype;
  const { api, dsList, dsQuery, dsFolder, dsCreate, dsRead, dsWrite, dsPutRec, dsRand, dsSafe, dsJson, dsGate, dsOn, dsLog, dsPub, dsWho, DS_FOLDER, IS, esc, ago, clip, busyDlg, askNotify, injectCss, pool, lsGet, lsSet, ssSet, isDs, avIn } = K;

  // the studio's icons: Material Symbols Rounded at wght300, the same paths the archive uses
  const ADD_D = 'M450-450H250q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q237.25-510 250-510h200v-200q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63Q510-722.75 510-710v200h200q12.75 0 21.37 8.63 8.63 8.63 8.63 21.38 0 12.76-8.63 21.37Q722.75-450 710-450H510v200q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63Q450-237.25 450-250v-200Z';
  const ico = k => k === 'add' ? '<svg class="pf-i" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + ADD_D + '"/></svg>' : (K.PICO[k] || '').replace('<svg ', '<svg class="pf-i" ');
  const POST_TAIL = '_Post.json', POST_DIR = 'Organic posts';
  // the team's shared Drive folder that holds 'Offplan 2025' and 'Offplan 2026'; 'Organic posts'
  // is made beside them the first time a post is started. localStorage['provident-posts-root']
  // (a folder link or id) points somewhere else on one computer.
  const POSTS_PARENT = '1FD5dl42YxKi6h8hlHvTwaMT__Nt545WO';
  // 'Organic posts' itself, as it was made (2026-10-30). Found by name only when it can be
  // listed: someone who can open it but not search its parent (the content team, shared on the
  // folder alone) would otherwise find no posts at all (2026-11-04).
  const POSTS_ROOT = '1p_-Bn9KeO2tC-tElUgho_EPMSuUvRaja';
  // EVERY OPS EXPORT GOES TO GOOGLE DRIVE (2026-10-30, by request), into the team's files folder,
  // by template: Weekly Listings/<Month Year>/, Top Agents/<Team>/, Reel Thumbnail/, and a folder
  // named for each other template. localStorage['provident-ops-files-root'] (a link or id)
  // points one computer somewhere else.
  const FILES_ROOT = '1TaY-j8lW84J-JdrdZAyZwnJOuU9ozOyw';
  const TPL_DIR = { weekly: 'Weekly Listings', agents: 'Top Agents', agentsolo: 'Top Agents', rcover: 'Reel Thumbnail',
    listed: 'Just Listed & Sold', review: 'Google Reviews', award: 'Awards', carousel: 'Carousel' };
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // the folders under FILES_ROOT this project's exports go in
  function fileDest(st) {
    const top = TPL_DIR[st.tpl] || 'Other posts', sl = st.slides || [];
    if (st.tpl === 'weekly') {
      const made = new Date(st.made || Date.now()), mi = MONTHS.indexOf(st.month || '');
      let yr = made.getFullYear();
      // a December post made in January belongs to the year before
      if (mi >= 0 && mi - made.getMonth() > 6) yr--;
      return [top, (mi >= 0 ? MONTHS[mi] : MONTHS[made.getMonth()]) + ' ' + yr];
    }
    if (st.tpl === 'agents' || st.tpl === 'agentsolo') {
      const f = ((st.tpl === 'agents' ? sl.find(x => x.kind === 'tacover') : sl[0]) || {}).f || {};
      // a post just started has no slides yet: it waits in Top Agents until an export names the team
      return String(f.team || '').trim() ? [top, String(f.team).trim()] : sl.length ? [top, 'No team'] : [top];
    }
    return [top];
  }
  const filesRoot = () => { const D0 = D(); return (D0 && D0.id && D0.id(lsGet('provident-ops-files-root'))) || FILES_ROOT; };
  // the folder at the end of a path under the files folder, made where missing
  async function destDir(path) {
    let dir = filesRoot();
    for (const seg of path) dir = await dsFolder(dir, dsSafe(seg));
    return dir;
  }
  // A post's folder follows its template's path: a weekly post whose month changed, a Top Agents post
  // whose team was filled in, a post from 'Organic posts' — the first export moves it (its files keep
  // their ids, so every link to the post still opens it). Resolves the folder's id either way.
  async function placePost(rs, path) {
    const to = await destDir(path);
    try {
      const par = (await K.dsMeta(rs.folder)).parents || [];
      if (par.indexOf(to) < 0) await K.dsFetch('/drive/v3/files/' + rs.folder + '?addParents=' + to + (par.length ? '&removeParents=' + par.join(',') : '') + '&supportsAllDrives=true', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    } catch (e) { console.warn('[post] could not move the post folder', e); }
    return rs.folder;
  }
  const FLOW = 'provident-postflow';
  const LIST = 'provident-posts', HIDE = 'provident-posts-hidden', CACHE = 'provident-posts-list', PLAN = 'provident-postplan', PICK = 'provident-postpick';
  const STEPS = [
    { t: 'Draft', who: 'Social media manager', wait: 'With the social media manager', roles: ['smm', 'designer'] },
    { t: 'Design', who: 'Designer', wait: 'With the designer', roles: ['designer'] },
    { t: 'Copy check', who: 'Content team', wait: 'With the content team', roles: ['ct'] },
    { t: 'Ready', who: 'Ready to publish', wait: 'Ready to publish', roles: ['designer', 'ct', 'smm'] }
  ];
  const FIELD = ['draft', 'design', 'copy'];
  const isPost = rs => !!(rs && rs.kind === 'post');
  const D = () => window.providentDrive;
  // THE COPY CHECK INSIDE THE POST'S PAGE (2026-11-04, by request): the home frames OPS with
  // cc=1 in its address; there OPS shows the copy check alone, with no top bar or editor
  const EMBED = /[?&]cc=1(&|$)/.test(location.search);
  if (EMBED) {
    document.documentElement.setAttribute('data-cc-embed', '');
    // THE FRAME NEVER LEAVES FOR THE HOME (2026-11-04): OPS with nothing open goes to the home's
    // Projects, which in the frame drew the whole home inside the post's page. In the frame that
    // means the post has no design to check yet, and it says so in place.
    StudioBase.goHome = function () {
      if (document.getElementById('cc-none')) return;
      const el = document.createElement('div'); el.id = 'cc-none'; el.setAttribute('role', 'status');
      el.innerHTML = '<b>No design to check yet</b><span>The designer has not put a design on this post. When they send it to the copy check, its words and pages show here.</span>';
      (document.body || document.documentElement).appendChild(el);
    };
  }
  const role = () => { try { const n = window.providentAccess && window.providentAccess.now(); return n && n.role; } catch (e) { return null; } };
  const may = k => { const r = role(); return !r || r === 'admin' || STEPS[k].roles.indexOf(r) >= 0; };
  const fidOf = tok => { tok = String(tok || ''); return tok[0] === 'R' ? tok.slice(tok.indexOf('.') + 1) : ''; };
  const projLink = sid => StudioBase.linkBase() + '/' + encodeURIComponent(StudioBase.SESSIONS['provident-smp-studio'] ? StudioBase.SESSIONS['provident-smp-studio'].file : 'Provident Organic Studio.dc.html') + '#share=' + sid;
  const day = t => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
  const dueDay = d => d ? new Date(d + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
  const overdue = d => d && new Date(d + 'T23:59') < new Date();

  // where a post stands: 0 Draft · 1 Design · 2 Copy check · 3 Ready
  function stage(rs) {
    const it = (rs && rs.items || [])[0] || null;
    const k = !it || !it.draft ? 0 : !it.design ? 1 : !it.copy ? 2 : 3;
    return { k, it, none: !it };
  }
  // what the signed-in person can press at this step: the move on, and the move back
  function acts(rs) {
    const { k, it } = stage(rs);
    if (!it) return { go: null, back: null };
    const go = [{ act: 'draft-done', label: 'Send to designer', tip: 'The draft is ready: the designer refines it and makes the final design' },
      { act: 'design-done', label: 'Send to copy check', tip: 'Design done: the content team checks the copy' },
      { act: 'copy-done', label: 'Approve copy', tip: 'The copy is right: the post is ready and goes to the social media manager to download' }][k] || null;
    const back = [null, { act: 'draft-open', label: 'Back to draft', tip: 'Sends it back to the social media manager' },
      { act: 'design-open', label: 'Back to design', tip: 'Sends it back to the designer with what to change' },
      { act: 'copy-open', label: 'Reopen copy check', tip: 'Takes it out of Ready, back to the content team' }][k];
    const backOk = back && (may(k) || (k === 2 && role() === 'designer'));
    // the social media manager designs too (guided and All controls): at Draft or Design they may
    // send it straight to the content team, skipping the designer
    const alt = role() === 'smm' && (k === 0 || k === 1) ? { act: 'design-done', label: 'Send to copy check', tip: 'Skips the designer: the content team checks the copy' } : null;
    // THE SOCIAL MEDIA MANAGER MAY FINISH IT ALONE (2026-10-30): from any step before Ready, straight
    // to Ready to publish, with no designer and no copy check. The log says who marked it.
    // A DESIGNER MAY FINISH IT WITHOUT THE COPY CHECK (2026-11-04, by request): Send to SMM marks it
    // ready and hands it to a social media manager (access.js picks who) to download
    const fin = role() === 'smm' && k < 3 ? { act: 'approved', label: 'Mark as done', tip: 'Skips the designer and the copy check: the post goes straight to Ready to publish' }
      : (role() === 'designer' || role() === 'admin') && k === 1 ? { act: 'approved', label: 'Send to SMM', tip: 'Skips the copy check: the post is ready and goes to the social media manager to download' } : null;
    return { go: go && may(k) ? go : null, back: backOk ? back : null, alt, fin };
  }
  // WHO IT IS WITH (2026-10-30): the person the last hand-off named (it.to), else the team
  const myEm = () => { try { const n = window.providentAccess && window.providentAccess.now(); if (n && n.email) return n.email; } catch (e) {} const w = StudioBase.shareWho && StudioBase.shareWho(); return w && w.email ? String(w.email).toLowerCase() : ''; };
  // first names on every hand-off, as share-link.js toName (2026-11-23)
  const toWho = it => it && it.to ? (it.to.email && it.to.email === myEm() ? 'you' : (String(it.to.name || '').trim().split(/\s+/)[0] || String(it.to.email || '').split('@')[0])) : '';
  // a ready post names the social media manager it went to
  const waitOf = (rs, k) => { const it = stage(rs).it; return k === 3 && it && it.to ? 'With ' + toWho(it) + ' to download' : k > 0 && k < 3 && it && it.to ? 'With ' + toWho(it) : STEPS[k].wait; };
  // the landing page's queue (StudioBase.inboxSave): every post, judged for the signed-in person
  function inboxOps(items) {
    const VERB = ['Finish the draft', 'Design it', 'Check the copy'], file = 'Provident%20Organic%20Studio.dc.html';
    const rows = (items || []).filter(x => x.rs).map(x => {
      const rs = x.rs, st = stage(rs), it = st.it || {}, t = rs.ticket || {};
      let last = null; ['draft', 'design', 'copy'].forEach(f => { const v = it[f]; if (v && v.at && (!last || v.at > last.at)) last = v; });
      return {
        // posted (the social media manager's Posted): closed, and the home drops it
        studio: 'ops', id: x.id, name: rs.name || 'Post', mine: !!waitingOnMe(rs) && !rs.posted, ready: st.k === 3 && !rs.posted, open: false,
        dl: st.k === 3 && rs.folder ? x.id : '', live: rs.posted ? rs.posted.at || 1 : 0,
        step: rs.posted ? 'Posted' : STEPS[st.k].t, sub: rs.posted ? 'Posted by ' + rs.posted.by : waitOf(rs, st.k),
        segs: segs(st.k).map(z => z.s === 'todo' ? 'pend' : z.s), steps: STEPS.map(z => z.t),
        verb: VERB[st.k] || 'Open the post', due: t.deadline || '', note: !rs.posted && it.note && waitingOnMe(rs) ? { t: it.note.t, by: first(it.note.by) } : null, from: last ? last.by : it.by || rs.by || '',
        at: Math.max(x.mod || 0, rs.created || 0, last ? last.at : 0),
        thumb: x.thumb || '', ratio: .75, href: file + (it.sid ? '#share=' + encodeURIComponent(it.sid) : '#view=rev')
      };
    });
    StudioBase.inboxSave('ops', rows, { email: myEm(), role: role(), name: StudioBase.shareName ? StudioBase.shareName() : '' });
  }
  // the step body for a hand-off: who sent it, and the person it goes to (null: cancelled)
  async function stepBody(rs, act, sid) {
    const it = ((rs && rs.items) || []).find(x => x.sid === sid) || stage(rs).it;
    if (act === 'approved' && !window.confirm(role() === 'smm' ? 'Mark this post done?\n\nIt skips the designer and the copy check and goes straight to Ready to publish. The log says you marked it.'
      : 'Send this post to the social media manager?\n\nIt skips the copy check: the post is ready to download and publish. The log says you sent it.')) return null;
    const ho = window.providentHandOff ? await window.providentHandOff(rs, it, act, { note: true, ret: true }) : {};
    if (!ho) return null;
    return Object.assign({ act, p: sid, by: StudioBase.shareName() || 'Someone' }, ho);
  }
  const segs = k => STEPS.map((s, i) => ({ s: i < k || k === 3 ? 'done' : i === k ? 'cur' : 'todo', t: s.t + ' · ' + s.who }));

  // ── this computer's list of posts (the board also finds every post in the posts folder) ──
  const Posts = {
    list() { try { const a = JSON.parse(lsGet(LIST) || '[]'); return Array.isArray(a) ? a.filter(x => x && /^R[\w-]+\.[\w-]{20,}$/.test(x.id || '')) : []; } catch (e) { return []; } },
    hidden() { try { const a = JSON.parse(lsGet(HIDE) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
    add(rs, force) {
      const id = rs && rs.tok && rs.tok.dd; if (!id) return;
      if (force) lsSet(HIDE, JSON.stringify(this.hidden().filter(x => x !== id))); else if (this.hidden().indexOf(id) >= 0) return;
      const a = this.list(), o = a.find(x => x.id === id);
      if (o) o.name = rs.name || o.name; else a.unshift({ id, name: rs.name || '', at: Date.now() });
      lsSet(LIST, JSON.stringify(a.slice(0, 300)));
    },
    drop(id) { lsSet(LIST, JSON.stringify(this.list().filter(x => x.id !== id))); lsSet(HIDE, JSON.stringify([id].concat(this.hidden()).slice(0, 400))); }
  };
  window.providentPosts = Posts;

  // ── Drive ───────────────────────────────────────────────────────────────────────────────
  async function postsRoot(make) {
    const D0 = D(), own = D0.id(lsGet('provident-posts-root'));
    if (own) return own;
    const had = lsGet('provident-posts-root-id');
    if (had) return had;
    const f = (await dsList(POSTS_PARENT, POST_DIR)).find(x => x.mimeType === DS_FOLDER);
    if (f) { lsSet('provident-posts-root-id', f.id); return f.id; }
    if (POSTS_ROOT) return POSTS_ROOT;
    if (!make) return null;
    const id = await dsFolder(POSTS_PARENT, POST_DIR);
    lsSet('provident-posts-root-id', id);
    return id;
  }
  // Every folder a post can be in: under the files folder its template's folder, a month or team
  // folder, then the post's own (three levels), and the old 'Organic posts' one level down. Assets/
  // and Brief/ are inside a post, never a post.
  async function postDirs() {
    let old = null; try { old = await postsRoot(false); } catch (e) {}
    const out = [], seen = new Set();
    let level = [filesRoot()].concat(old ? [old] : []);
    for (let depth = 0; depth < 3 && level.length; depth++) {
      const next = [];
      for (let i = 0; i < level.length; i += 30) {
        const par = level.slice(i, i + 30).map(id => "'" + id + "' in parents").join(' or ');
        (await dsQuery('(' + par + ") and trashed=false and mimeType='" + DS_FOLDER + "'")).forEach(f => {
          if (seen.has(f.id) || /^(Assets|Brief)$/.test(f.name || '')) return;
          seen.add(f.id); out.push(f.id); next.push(f.id);
        });
      }
      level = next;
    }
    return out;
  }
  // every post on Drive, put on this computer's list (once a minute at most)
  let findAt = 0, findRun = null;
  function discover(force) {
    const D0 = D();
    if (!dsOn() || !D0 || !(D0.valid && D0.valid())) return Promise.resolve(false);
    if (findRun) return findRun;
    if (!force && Date.now() - findAt < 60000) return Promise.resolve(false);
    findRun = (async () => {
      try {
        const dirs = await postDirs();
        const known = new Set(Posts.list().map(x => fidOf(x.id)).concat(Posts.hidden().map(fidOf)));
        const found = [];
        for (let i = 0; i < dirs.length; i += 30) {
          const par = dirs.slice(i, i + 30).map(id => "'" + id + "' in parents").join(' or ');
          found.push(...(await dsQuery('(' + par + ") and trashed=false and name contains '" + POST_TAIL + "'")));
        }
        await pool(found.filter(f => !known.has(f.id)), 6, async f => {
          try { const rs = await dsRead(f.id, false, true); if (isPost(rs) && !rs.deleted && !rs.pending && rs.tok) Posts.add(rs); } catch (e) {}
        });
        findAt = Date.now();
        return true;
      } catch (e) { return false; } finally { findRun = null; }
    })();
    return findRun;
  }
  // a new post: its folder, its record, the brief's files
  async function makePost(plan, files, busy) {
    const by = dsWho(plan.by), now = Date.now(), path = fileDest(plan.st || { tpl: plan.tpl, made: now, slides: [] });
    busy('Opening ' + path.join(' › ') + ' on Google Drive…', .04);
    const root = await destDir(path);
    const kids = (await dsList(root)).filter(x => x.mimeType === DS_FOLDER).map(x => x.name);
    const base = dsSafe(plan.name || 'Post'); let nm = base, n = 2; while (kids.indexOf(nm) >= 0) nm = base + ' (' + (n++) + ')';
    const folder = await dsFolder(root, nm);
    const rs = { app: 'provident-post', kind: 'post', name: String(plan.name || 'Post').trim().slice(0, 120), created: now, by, folder,
      drive: 'https://drive.google.com/drive/folders/' + folder, tpl: plan.tpl || '', items: [], hist: [{ act: 'ticket', by, at: now }], log: [],
      ticket: { brief: String(plan.brief || '').slice(0, 60000), deadline: plan.deadline || '', by, at: now, files: [] } };
    // NOT ON STATUS UNTIL SAVED (2026-11-11, by request): a post made by picking its template is
    // pending — kept off Status and Home — until the person saves it or takes a step (postSaved)
    if (plan.pending) rs.pending = now;
    busy('Saving the post…', .12);
    const f = await dsCreate(folder, dsSafe(rs.name) + POST_TAIL, dsJson(rs));
    rs.rid = f.id; rs.tok = { dd: 'R' + dsRand(10) + '.' + f.id };
    const list = Array.from(files || []);
    if (list.length) {
      const bf = await dsFolder(folder, 'Brief');
      for (let i = 0; i < list.length; i++) {
        busy('Saving files · ' + (i + 1) + ' of ' + list.length + '…', .15 + .7 * i / list.length);
        const x = await dsCreate(bf, list[i].name, list[i]);
        rs.ticket.files.push({ id: x.id, name: list[i].name, type: list[i].type || '', size: list[i].size || 0 });
      }
    }
    dsLog(rs, by, [{ kind: 'step', page: 'Post', text: 'Started the post' }]);
    await dsWrite(f.id, rs);
    Posts.add(rs, true);
    return rs;
  }
  // the open project becomes the post's design: its file and pictures in the post's folder, and
  // this tab follows it from then on
  async function addProject(eng, tok, dlg) {
    const fid = fidOf(tok), rs = await dsRead(fid, true);
    if (!isPost(rs) || rs.deleted) throw new Error('This post is not on Google Drive any more.');
    if ((rs.items || []).length) throw new Error('“' + (rs.name || 'This post') + '” already has its design. Open it from Status.');
    await eng.ensurePid();
    const by = dsWho(StudioBase.shareName()), now = Date.now(), app = eng.shApp(), st = eng.shPub(), name = rs.name || eng.shName(st);
    dlg.busy('Saving the design into “' + name + '”…', .08);
    const doc = { app, state: st, images: {}, review: { meta: { app, name, by, created: now }, rev: 1, imgs: {}, rid: fid,
      log: [{ by, at: now, burst: '', changes: [{ kind: 'note', text: 'Started the design' }], rev: 1 }] } };
    const f = await dsCreate(rs.folder, dsSafe(name) + '.smpstudio.json', dsJson(doc));
    const sid = 'D' + f.id, C = IS(), map = {}, imgs = {};
    const pics = eng.shSlots().filter(sl => { const r = C.getRec(sl); return r && r.u; });
    for (let k = 0; k < pics.length; k++) {
      dlg.busy('Saving pictures · ' + (k + 1) + ' of ' + pics.length + '…', .15 + .7 * k / pics.length);
      const e = await dsPutRec(sid, pics[k], C.getRec(pics[k])); map[pics[k]] = e; imgs[pics[k]] = e.h;
    }
    let rev = 1;
    if (pics.length) rev = (await api('save', { id: sid }, { base: 1, by, imgs: map })).rev;
    dlg.busy('Finishing…', .92);
    // a designer starting a post has no draft to hand over: it opens at Design
    const r0 = role(), item = { sid, added: now, by, draft: r0 === 'designer' ? { by, at: now } : null, design: null, copy: null };
    rs.items = [item];
    rs.hist = (rs.hist || []).concat({ act: 'add', by, at: now, sid }).slice(-400);
    dsLog(rs, by, [{ kind: 'step', page: 'Post', text: 'Started the design' }]);
    try { const th = await eng.postThumb(); if (th) { rs.thumb = th; } } catch (e) {}
    await dsWrite(fid, rs);
    try { const d = await dsRead(f.id, true); d.review.sum = eng.postSum(st); if (rs.thumb) { d.review.thumb = rs.thumb; d.review.thumbAt = Date.now(); } await dsWrite(f.id, d); } catch (e) {}
    ssSet(eng.shKey(), { id: sid, rev, n: 0, pid: eng.state.pid, imgs, name, role: 'dd', rs: dsPub(rs, 'dd') });
    ssSet(eng.shKey('-base'), st);
    ssSet(eng.shKey('-log'), null);
    eng.shareStart(false);
    if (eng._sh) eng._sh.savedAt = Date.now();   // its pages are drawn once it has settled (postPagesTick)
    Posts.add(rs, true);
    return rs;
  }

  // ── the studio's side ───────────────────────────────────────────────────────────────────
  SP.postSum = function (st) {
    st = st || this.state;
    return { name: this.shName(st), tpl: st.tpl || '', slides: (st.slides || []).length, updated: Date.now(), pid: st.pid || '' };
  };
  SP.postThumb = async function (st, own) {
    try {
      st = st || this.state;
      const C = this.constructor, sz = C.mainSize ? C.mainSize(st) : 'ft';
      const a = await this.loadAssets(st, own);
      const cv = this.renderOpsToCanvas(this.buildOps(st, 0, sz, a), .16);
      const u = cv.toDataURL('image/webp', .8);
      return /^data:image\/webp/.test(u) && u.length < 110000 ? u : undefined;
    } catch (e) { return undefined; }
  };
  // EVERY PAGE, AS A PICTURE (2026-12-23, by request: the post's page on Home shows the whole post).
  // The same render the export uses, at .6 (648 px wide). With `own` (Home drawing an older post in a
  // hidden OPS) the photos come from there and not from this computer's own project.
  SP.postPics = async function (st, own) {
    st = st || this.state;
    const C = this.constructor, sz = C.mainSize ? C.mainSize(st) : 'ft', sc = StudioBase.sidecar;
    await Promise.all(['100 92px', '300 35px', '500 24px'].map(f => { try { return document.fonts.load(f + ' "Google Sans Flex"').catch(() => null); } catch (e) { return null; } }));
    let p; if (own) StudioBase.sidecar = () => Promise.resolve(own);
    try { p = this.loadAssets(st, sz); } finally { StudioBase.sidecar = sc; }   // loadAssets asks for the photos before its first await
    const a = await p, pics = []; let w = 3, h = 4;
    for (let i = 0; i < (st.slides || []).length; i++) {
      const cv = this.renderOpsToCanvas(this.buildOps(st, i, sz, a), .6); w = cv.width; h = cv.height;
      let u = cv.toDataURL('image/webp', .82); if (!/^data:image\/webp/.test(u)) u = cv.toDataURL('image/jpeg', .85);
      pics.push(u);
      await new Promise(r => setTimeout(r));   // the editor stays responsive between pages
    }
    return pics.length ? { pics, w, h } : null;
  };
  // SAVED when the post goes on a step (share-link.js rvStep) and once the editor has been quiet for
  // 15 s after a save: never while someone types, and never twice for the same design
  SP.postPagesSave = async function () {
    const S = this._sh; if (!S || !isPost(S.rs) || S.pgBusy || S.pgRev === S.rev) return;
    const rev = S.rev; S.pgBusy = true; S.pgAt = S.savedAt;
    try { const p = await this.postPics(); if (p && this._sh === S && S.rev === rev && !S.pending) { await api('pages', { id: S.id }, Object.assign({}, p, { rev, rid: S.rs.rid })); S.pgRev = rev; } }
    catch (e) { console.warn('[post] pages', e); }
    S.pgBusy = false;
  };
  SP.postPagesTick = function () {
    const S = this._sh;
    if (S && isPost(S.rs) && S.savedAt && S.pgAt !== S.savedAt && !S.pgBusy && !S.busy && Date.now() - S.savedAt > 15000) this.postPagesSave();
  };
  SP.postRs = function () { const S = this._sh; return S && isPost(S.rs) ? S.rs : null; };
  // THE CONTENT TEAM'S COPY CHECK (2026-11-04, by request): a post at Copy check, opened by the
  // content team, is the guided run with the words only (OPS gdPlan reads this) — every line of
  // copy page by page beside its preview, and Approve copy on the last page.
  // A post opens by its link, which skips the sign-in gate, so role() is empty there; the access
  // check still learns quietly which copy this person checks (now().copy: 'en' | 'ar').
  const isCt = () => { if (role() === 'ct') return true; try { const n = window.providentAccess && window.providentAccess.now(); return !!(n && n.copy); } catch (e) { return false; } };
  SP.postCopyMode = function () { const rs = this.postRs(); return !!rs && stage(rs).k === 2 && isCt(); };
  // the copy check's status strip, in CAS's content-team words (share-link ctState)
  SP.postCcBanner = function () {
    const rs = this.postRs(), st = rs && stage(rs), it = st && st.it; if (!it) return null;
    if (it.copy) return { dot: 'done', title: 'Copy approved', sub: 'Approved by ' + it.copy.by + ' \u00b7 ' + day(it.copy.at) + '. Reopen it to change the words again.' };
    const to = it.to ? (it.to.email === myEm() ? 'you' : (it.to.name || String(it.to.email || '').split('@')[0])) : '';
    return { dot: 'prog', title: 'Check the copy', sub: (it.design ? 'Sent by ' + it.design.by + (to ? ' to ' + to : '') + ' \u00b7 ' + day(it.design.at) + '. ' : '') + 'Change the words below \u2014 the pages follow as you type \u2014 then approve.' };
  };
  // …and it opens there, on its first page, once per post, wherever the designer left the project
  SP.postCopyLand = function () {
    const id = this.postRs() && this._sh.id;
    if (!id || this._ccLanded === id || !this.postCopyMode()) return;
    this._ccLanded = id;
    setTimeout(() => this.upd(x => { x.screen = 'guide'; x.gdStep = 0; x.gdAsk = 0; x.activeSi = 0; return x; }), 0);
  };
  // THE CONTENT TEAM NEVER HAS THE OPS EDITOR (2026-11-04, by request): outside the post page's
  // frame, OPS sends them to the post's page on the home (or to Status), where the copy check is
  // A CONTENT HUB POST IS THE EXCEPTION (2026-11-09, by request: Status's hub card opens the post
  // in OPS for the content team too). It has no post page on the home, and its copy is checked on
  // the hub, so OPS keeps it: while the #hubopen link is being fetched (StudioBase.hubAt), across
  // the reload that loads it (sessionStorage provident-hub-open), and once it is open (hubCardId).
  const hubPost = eng => {
    if (eng.state && eng.state.hubCardId) return true;
    if (StudioBase.hubAt && Date.now() - StudioBase.hubAt < 130000) return true;
    try { return Date.now() - (+sessionStorage.getItem('provident-hub-open') || 0) < 30000; } catch (e) { return false; }
  };
  SP.postCtGate = function () {
    if (EMBED || this._ctGone || !isCt() || hubPost(this)) return;
    this._ctGone = true;
    const rs = this.postRs(), tok = rs && rs.tok && rs.tok.dd;
    this.markSaved && this.markSaved();
    setTimeout(() => StudioBase.goHome(tok ? 'item/ops/' + encodeURIComponent(tok) : 'status'), 0);
  };
  SP.postAfterStep = function () {
    this.forceUpdate(); Status.poke();
    // the copy check is done once they approve (or send it back): the post's page shows Status
    if (EMBED && this._ccLanded && !this.postCopyMode()) {
      this.markSaved && this.markSaved();
      try { const T = window.parent; if (T && T !== window) { if (T.providentPostStatus) T.providentPostStatus.poke(); T.location.hash = '#/status'; } } catch (e) {}
    }
  };
  // the top bar's flow: where the post stands, and the one thing the signed-in person does next
  SP.postVals = function () {
    this.postCtGate();
    const rs = this.postRs(), scr = this.state.screen, work = scr === 'editor' || scr === 'guide';
    if (!work || !dsOn()) return { pfOn: undefined };
    if (!rs) {
      const S = this._sh;
      if (S) return { pfOn: undefined };   // following a plain edit link
      const smm = role() === 'smm';
      // the social media manager's way on from Just you: Send to designer saves it to Drive, puts
      // it on Status and hands the draft to a designer to approve (2026-11-06, by request)
      const send = smm || !role() || role() === 'admin';
      if (this.state.solo) return { pfOn: '1', pfState: 'solo', pfSegs: [], pfStep: 'Just you', pfWhere: 'Exports go to Drive · ' + fileDest(this.state).join('/'),
        pfTip: 'Only you work on this post and it is not on Status. Click to hand it on after all: it is saved to Google Drive and put on Status.',
        pfGo: () => { if (window.confirm('Hand this post on?\n\nIt is saved to Google Drive and put on Status, where the designer and the content team pick it up.')) { this.upd(x => { delete x.solo; return x; }); this.postToDrive(false); } },
        pfFlowOn: send ? '1' : undefined, pfFlowLabel: 'Send to designer', pfFlowTip: 'Saves the post to Google Drive and puts it on Status, where a designer approves it',
        pfFlow: () => { if (this._pfBusy) return; this.upd(x => { delete x.solo; return x; }); this.postToDrive(true); } };
      return { pfOn: '1', pfState: 'none', pfSegs: segs(-1).map(g => ({ s: 'todo', t: g.t })), pfStep: 'Not on Drive', pfWhere: 'Save it to Google Drive to hand it off',
        pfTip: 'This post is only on this computer. Saving it to Drive puts it on Status, where the designer and the content team pick it up.', pfGo: () => this.postToDrive(false),
        pfFlowOn: '1', pfFlowLabel: smm ? 'Send to designer' : 'Save to Drive', pfFlowTip: smm ? 'Saves the post to Google Drive and sends the draft to a designer' : 'Saves the post to Google Drive, where everyone on it can open it',
        pfFlow: () => this.postToDrive(smm) };
    }
    const st = stage(rs), a = acts(rs), busy = this._rvBusy, it0 = st.it;
    this.postCopyLand();
    return {
      pfOn: '1', pfState: st.k === 2 ? 'ct' : st.k === 3 ? 'done' : 'k' + st.k, pfSegs: segs(st.k), pfStep: STEPS[st.k].t,
      pfWhere: rs.pending ? 'Not on Status until you save it' : st.k === 3 && !(it0 && it0.to) ? (rs.name || '') : waitOf(rs, st.k) + (rs.ticket && rs.ticket.deadline ? ' · due ' + dueDay(rs.ticket.deadline) : ''),
      pfTip: (rs.name || 'Post') + ' — ' + waitOf(rs, st.k) + '. Opens the post’s panel: its steps, who did what, and its Drive folder.',
      pfGo: () => this.shPanel(true),
      pfFlowOn: a.go ? '1' : undefined, pfFlowLabel: busy ? 'Saving…' : a.go ? a.go.label : '', pfFlowTip: a.go ? a.go.tip : '',
      pfFlow: () => { if (a.go && !this._rvBusy) this.rvStep(a.go.act); },
      pfFinOn: a.fin ? '1' : undefined, pfFinTip: a.fin ? a.fin.tip : '', pfFinLabel: a.fin ? a.fin.label : '',
      pfFin: () => { if (a.fin && !this._rvBusy) this.rvStep(a.fin.act); }
    };
  };
  // the Changes panel's post section: the step, its buttons, the links
  SP.postPanel = function () {
    const rs = this.postRs(); if (!rs) return '';
    const st = stage(rs), a = acts(rs), it = st.it, busy = this._rvBusy;
    const who = FIELD.map((f, i) => it && it[f] ? '<li><b>' + esc(STEPS[i].t) + '</b><span>' + esc(it[f].by) + ' · ' + esc(ago(it[f].at)) + '</span></li>' : '').join('');
    const btn = (x, cls) => x ? '<button type="button" class="' + cls + '" data-act="' + x.act + '" title="' + esc(x.tip) + '"' + (busy ? ' disabled' : '') + '>' + (busy === x.act ? 'Saving…' : esc(x.label)) + '</button>' : '';
    return '<div class="pf-now"><span class="pf-k">Step ' + Math.min(st.k + 1, 4) + ' of 4</span><b>' + esc(STEPS[st.k].t) + '</b>' +
      '<span class="pf-segs">' + segs(st.k).map(g => '<i data-s="' + g.s + '" title="' + esc(g.t) + '"></i>').join('') + '</span>' +
      '<p class="pf-w">' + esc(waitOf(rs, st.k)) + (rs.ticket && rs.ticket.deadline ? ' · due ' + esc(dueDay(rs.ticket.deadline)) : '') + '</p></div>' +
      (a.go || a.back || a.alt || a.fin ? '<div class="rv-acts">' + btn(a.go, 'p-btn') + btn(a.alt, a.go ? 'p-ghost' : 'p-btn') + btn(a.fin, a.go || a.alt ? 'p-ghost' : 'p-btn') + btn(a.back, 'p-ghost') + '</div>' : '') +
      (who ? '<ul class="pf-who">' + who + '</ul>' : '') +
      (rs.ticket && rs.ticket.brief ? '<details class="pf-brief"><summary>Brief</summary><p>' + esc(rs.ticket.brief) + '</p></details>' : '') +
      '<p class="pf-links"><button type="button" class="pf-a" data-post-go="' + esc((rs.tok || {}).dd || '') + '">Open on Status</button>' +
      (rs.drive ? '<a class="pf-a" href="' + esc(rs.drive) + '" target="_blank" rel="noopener">Drive folder</a>' : '') + '</p>' +
      (window.Notification && Notification.permission === 'default' ? '<button type="button" class="rv-ntf" data-ntf="1" title="A Chrome notification when the post moves on">Notify me when it moves on</button>' : '');
  };
  // a post that is only on this computer goes to Drive (and on, for the social media manager)
  SP.postToDrive = async function (send) {
    if (this._pfBusy) return;
    if (!(await dsGate('Save the post to Google Drive'))) return;
    const dlg = busyDlg(send ? 'Send to designer' : 'Save to Google Drive', 'The post gets its own folder in “' + fileDest(this.state).join(' › ') + '” on Google Drive. Everyone on it opens the same file, and every change is saved there.');
    this._pfBusy = true;
    try {
      const plan = { name: this.shName(), tpl: this.state.tpl, st: this.state, by: StudioBase.shareName() || 'Someone' };
      const rs = await makePost(plan, [], dlg.busy);
      await addProject(this, rs.tok.dd, dlg);
      if (send) { await new Promise(r => setTimeout(r, 300)); await this.rvStep('draft-done'); }
      dlg.close();
      askNotify();
    } catch (e) { dlg.fail(e.message || String(e)); }
    finally { this._pfBusy = false; this.forceUpdate(); }
  };
  // after a template was picked for a post started on Home: the new project joins it
  SP.postPickCheck = async function () {
    let g = null; try { g = JSON.parse(lsGet(PICK) || 'null'); } catch (e) {}
    if (!g || !g.tok || Date.now() - (g.at || 0) > 300000) return;
    const scr = this.state.screen;
    if (scr === 'splash' || scr === 'pick') { setTimeout(() => this.postPickCheck(), 400); return; }
    try { localStorage.removeItem(PICK); } catch (e) {}
    if (this._sh) return;
    if (!(await dsGate('Start the post'))) return;
    const dlg = busyDlg('Starting the post', 'Saving the design into the post’s folder on Google Drive.');
    try { await addProject(this, g.tok, dlg); dlg.close(); this.forceUpdate(); }
    catch (e) { dlg.fail(e.message || String(e)); }
  };
  // every export also goes up to the team's files folder on Drive, in its template's folder. A
  // file another project put there under the same name is never replaced: this one gets " (2)".
  // THE SOURCE FOLDER CAN BE THE POST'S OWN DRIVE FOLDER (2026-12-07, a Top Agents export landed
  // twice): Google Drive for desktop syncs the folder to the Mac, so the export's local write
  // reaches Drive by itself, and this upload then made a second file of the same name beside it
  // (Finder shows it as "… (1).png"). When the Source folder carries the post folder's name, the
  // renders the sync has brought up since the export began are left to it; only what has not
  // arrived after ~30 s is uploaded here. `t0` is when the export's own write began.
  async function syncedBySource(eng, dir, pics, t0, say) {
    const f = eng.folderApi && eng.folderApi();
    if (!f || !f.handle || !f.name) return new Set();
    let dn = '';
    try { dn = (await K.dsMeta(dir)).name || ''; } catch (e) { return new Set(); }
    const norm = t => String(t || '').normalize('NFC').trim().toLowerCase();
    if (!dn || norm(dn) !== norm(f.name)) return new Set();
    const want = new Set(pics.map(p => String(p.name).split('/').pop())), got = new Set();
    say('waiting for Google Drive for desktop to sync "' + f.name + '"');
    // a recorded video takes the sync longer than a picture: up to two minutes before it is uploaded here
    const tries = pics.some(p => /\.(mp4|webm)$/i.test(p.name)) ? 48 : 12;
    for (let i = 0; i < tries && got.size < want.size; i++) {
      if (i) await new Promise(r => setTimeout(r, 2500));
      try { (await dsList(dir)).forEach(x => { if (want.has(x.name) && Date.parse(x.modifiedTime || '') >= t0 - 5000) got.add(x.name); }); } catch (e) { break; }
    }
    return got;
  }
  async function exportsUp(eng, files, t0) {
    if (!dsOn() || !files || !files.length) return;
    let pics = files.filter(f => /\.(jpe?g|png|svg|pdf|webp|mp4|webm)$/i.test(String(f.name || '')) && !/(^|\/)Assets\//.test(String(f.name || '')));
    if (!pics.length) return;
    const say = t => { const s0 = eng.state.exportStatus || ''; eng.setState({ exportStatus: s0 + (s0 ? ' · ' : '') + t }); };
    const D0 = D();
    if (!(D0 && D0.valid && D0.valid())) { let ok = false; try { ok = !!(await D0.ensure()); } catch (e) {} if (!ok) { say('not saved to Google Drive: sign in to Google first'); return; } }
    try {
      // into the post's own folder (moved to its template's path first), or for a post that is
      // only on this computer, a folder named for it in the same place
      const st = eng.state, rs = eng.postRs && eng.postRs(), path = fileDest(st);
      const where = path.concat(rs ? (rs.name || 'Post') : (eng.shName ? eng.shName() : eng.projName()) || 'Post');
      const dir = rs && rs.folder ? await placePost(rs, path) : await destDir(where);
      const synced = t0 ? await syncedBySource(eng, dir, pics, t0, say) : new Set();
      if (synced.size) {
        pics = pics.filter(f => !synced.has(String(f.name).split('/').pop()));
        if (!pics.length) { say('on Google Drive through the synced Source folder'); return; }
      }
      const have = await dsList(dir), key = 'provident-ops-out:' + (st.pid || 'x');
      let mine = {}; try { mine = JSON.parse(lsGet(key) || '{}') || {}; } catch (e) {}
      const taken = new Set(have.map(x => x.name));
      await pool(pics, 3, async f => {
        let name = String(f.name).split('/').pop();
        const ext = name.split('.').pop().toLowerCase(), type = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', pdf: 'application/pdf', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm' }[ext] || '',
          blob = f.data instanceof Blob ? f.data : new Blob([f.data || ''], { type });
        const was = mine[name], old = was && have.find(x => x.id === was);
        if (old) { await K.dsFetch('/upload/drive/v3/files/' + old.id + '?uploadType=media&supportsAllDrives=true', { method: 'PATCH', headers: { 'Content-Type': blob.type || 'application/octet-stream' }, body: blob }); return; }
        const want = name, stem = name.replace(/\.[^.]+$/, ''), dot = name.slice(stem.length);
        for (let n = 2; taken.has(name); n++) name = stem + ' (' + n + ')' + dot;
        taken.add(name);
        // an animated page is created empty and then sent as media: too big for a multipart body
        const vid = /^video\//.test(type), x = await dsCreate(dir, name, vid ? new Blob([], { type }) : blob);
        if (vid) await K.dsFetch('/upload/drive/v3/files/' + x.id + '?uploadType=media&supportsAllDrives=true', { method: 'PATCH', headers: { 'Content-Type': type }, body: blob });
        mine[want] = x.id;
      });
      lsSet(key, JSON.stringify(mine));
      say('also on Google Drive in ' + where.join('/'));
    } catch (e) { say('not uploaded to Drive: ' + (e.message || e)); }
  }
  // once per engine: the template pick and the export learn about posts
  SP.postInit = function () {
    const proto = Object.getPrototypeOf(this);
    if (!proto._pfWrapped) {
      proto._pfWrapped = true;
      const pick = proto.pickTpl, deliver = proto.deliver;
      proto.pickTpl = async function (t) {
        if (!dsOn() || role() === 'pm') return pick.call(this, t);
        // a post started earlier is waiting for its template (Start the design): no second post
        let g = null; try { g = JSON.parse(lsGet(PICK) || 'null'); } catch (e) {}
        if (g && g.tok && Date.now() - (g.at || 0) < 300000) return pick.call(this, t);
        // JUST ME: finished here, never put on Status (its exports still go to Drive). A REEL
        // THUMBNAIL always starts this way (2026-11-06, by request): it stays with the social media
        // manager unless they send it to a designer for approval from the top bar.
        if (Plan.draft().flow === 'solo' || t === 'rcover') { if (!this.confirmDiscard()) return; Plan.clear(); return pick.call(this, t, { solo: true }); }
        if (!this.confirmDiscard()) return;
        // NO EMPTY DRAFTS ON DRIVE (2026-11-04, by request): a template picked with no name, brief or
        // files opens on this computer only ("Not on Drive"); Send to designer / Save to Drive puts
        // it on Drive under the project's own name. Every look at a template made an "Untitled post".
        const d = Plan.draft();
        if (!String(d.name || '').trim() && !String(d.brief || '').trim() && !Plan.files.length) { Plan.clear(); return pick.call(this, t); }
        if (!(await dsGate('Start the post on Google Drive'))) return;
        const name = String(d.name || '').trim() || 'Untitled post · ' + day(Date.now());
        const dlg = busyDlg('Starting “' + name + '”', 'The post gets its own folder on Google Drive. Pick up where you left off from Status, on any computer.');
        try {
          const rs = await makePost({ name, brief: d.brief, deadline: d.deadline, tpl: t, by: StudioBase.shareName() || 'Someone', pending: true }, Plan.files, dlg.busy);
          lsSet(PICK, JSON.stringify({ tok: rs.tok.dd, at: Date.now() }));
          Plan.clear();
          dlg.close();
        } catch (e) { dlg.fail(e.message || String(e)); return; }
        this.markSaved && this.markSaved();
        return pick.call(this, t);
      };
      // Save puts a pending post on Status
      const rec = proto.recordSaved;
      if (rec) proto.recordSaved = async function () { const r = await rec.apply(this, arguments); try { await this.postSaved(); } catch (e) {} return r; };
      proto.deliver = async function (files, name, opt) {
        const t0 = Date.now(), r = await deliver.call(this, files, name, opt);
        if (r !== false && !this._ep) await exportsUp(this, files, t0);
        return r;
      };
    }
    this.postPickCheck();
    // CLOSING A POST THAT WAS NEVER SAVED (2026-11-11, by request): the browser asks first; leaving
    // anyway keeps it off Status for good (it stays pending; its Drive folder is left as it is)
    if (!this._pfLeave) {
      this._pfLeave = e => { const rs = this.postRs(); if (StudioBase.reloading || !rs || !rs.pending) return undefined; e.preventDefault(); e.returnValue = 'This post is not saved yet. Save it to put it on Status.'; return e.returnValue; };
      window.addEventListener('beforeunload', this._pfLeave);
    }
  };
  // the person saved (or stepped): a pending post goes on Status
  SP.postSaved = async function () {
    const rs = this.postRs(), S = this._sh;
    if (!rs || !rs.pending || this._pfSaving) return;
    this._pfSaving = true;
    try {
      const r = await api('rsset', { id: (rs.tok && rs.tok.dd) || S.id }, { by: StudioBase.shareName() || 'Someone', pending: false });
      if (r && r.rs) S.rs = Object.assign({}, S.rs, r.rs); else delete rs.pending;
      if (S.rs) delete S.rs.pending;
      Posts.add(S.rs, true);
      this.forceUpdate();
    } finally { this._pfSaving = false; }
  };

  // ── Home, door two: Start a post ─────────────────────────────────────────────────────────
  // Three steps in order: name it (and when it is due), the brief, then a template — the
  // template gallery under this sheet is the third step, and picking one makes the post.
  const Plan = {
    files: [],
    draft() { let d = null; try { d = JSON.parse(lsGet(PLAN) || 'null'); } catch (e) {} return Object.assign({ name: '', deadline: '', brief: '', flow: lsGet(FLOW) || 'team' }, d || {}); },
    set(k, v) { const d = this.draft(); d[k] = v; lsSet(PLAN, JSON.stringify(d)); if (k === 'flow') lsSet(FLOW, v); },
    clear() { lsSet(PLAN, ''); this.files = []; document.querySelectorAll('div[data-post-plan]').forEach(el => { if (el._pp) el._pp.draw(); }); },
    mount(eng) { document.querySelectorAll('div[data-post-plan]').forEach(el => { if (!el._pp) el._pp = new PlanView(el, eng); }); }
  };
  function PlanView(el, eng) {
    this.el = el; this.eng = eng;
    el.addEventListener('input', e => { const f = e.target.dataset.f; if (f) Plan.set(f, e.target.value); });
    el.addEventListener('change', e => {
      if (e.target.type === 'file') { Plan.files = Plan.files.concat(Array.from(e.target.files || [])).slice(0, 20); e.target.value = ''; this.draw(); }
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-pp]'); if (!b) return;
      if (b.dataset.pp === 'attach') el.querySelector('input[type=file]').click();
      if (b.dataset.pp === 'rm') { Plan.files.splice(+b.dataset.i, 1); this.draw(); }
      if (b.dataset.pp === 'flow') { Plan.set('flow', b.dataset.v); this.draw(); }
    });
    this.draw();
    setTimeout(() => { const n = el.querySelector('.pp3-name'); if (n && !n.value && document.activeElement === document.body) n.focus({ preventScroll: true }); }, 0);
  }
  // START A POST IS CAS'S BRIEF SHEET (2026-10-30, /impeccable): no numbered steps. The post's NAME
  // is the page's headline, the due date sits on one quiet line under it, the BRIEF is the one big
  // surface with the files attached to its foot, and the templates below are the last move.
  const kb = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  PlanView.prototype.draw = function () {
    const d = Plan.draft(), on = dsOn(), solo = on && d.flow === 'solo';
    const fl = (v, t, sub, tip) => '<button type="button" role="radio" aria-checked="' + (d.flow === v) + '" data-pp="flow" data-v="' + v + '"' + (d.flow === v ? ' data-on="1"' : '') + ' title="' + esc(tip) + '"><b>' + t + '</b><span>' + sub + '</span></button>';
    this.el.innerHTML =
      '<section class="pp3" aria-label="New post">' +
        '<label class="pp3-namew"><span class="pf-sr">Post name</span>' +
          '<input class="pp3-name" data-f="name" maxlength="120" placeholder="Name the post" autocomplete="off" spellcheck="false" value="' + esc(d.name) + '"></label>' +
        '<div class="pp3-q">' +
          '<label class="pp3-chip pp3-due" title="When the post should go out">' + ico('event') + '<span class="pp3-cht">Due</span><input type="date" data-f="deadline" value="' + esc(d.deadline) + '"></label>' +
          (on ? '<span class="pp3-chip pp3-where" title="Exports go to the team\u2019s files folder on Google Drive, by template: Weekly Listings by month, Top Agents by team, Reel Thumbnail">' + ico('folder') + '<span>Exports saved to Google Drive</span></span>' : '') +
        '</div>' +
        (on ? '<div class="pp3-flow" role="radiogroup" aria-label="Who works on it">' +
          fl('solo', 'Just me', 'Finish it here', 'You make it and export it. It is not put on Status and nobody else is asked.') +
          fl('team', 'Hand it on', 'Draft, design, copy check', 'It goes on Status: the designer refines it and the content team checks the copy.') + '</div>' : '') +
        '<div class="pp3-raw">' +
          '<label class="pp3-bl" for="pp3-brief">Brief <small>Optional</small></label>' +
          '<div class="pp3-sheet">' +
            '<textarea id="pp3-brief" data-f="brief" rows="6" placeholder="What the post is for, the key message, anything the designer should know">' + esc(d.brief) + '</textarea>' +
            '<div class="pp3-files"><button type="button" class="pp3-add" data-pp="attach" title="Renders, logos, brochures. Saved into the post’s Brief/ folder for the designer.">' + ico('attach') + '<span>Attach files</span></button><input type="file" multiple hidden>' +
              Plan.files.map((f, i) => '<span class="pp3-fc" title="' + esc(f.name + ' · ' + kb(f.size || 0)) + '"><b>' + esc(f.name) + '</b><button type="button" data-pp="rm" data-i="' + i + '" aria-label="Remove ' + esc(f.name) + '">' + ico('x') + '</button></span>').join('') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pp3-th"><b>Pick a template</b><span>' + (solo ? 'Picking one opens the post. Only you work on it, and its exports go to Google Drive.' : on ? 'Picking one opens the post. With a name or a brief it is saved to Google Drive now; without, it stays on this computer until you send it to a designer. A reel thumbnail stays with you until you send it.' : 'Picking one opens the post.') + '</span></div>' +
      '</section>';
  };

  // ── the posts, read once for Home and Status alike ──────────────────────────────────────
  const Feed = {
    items: null, at: 0, busy: false, sign: false, err: '', subs: new Set(),
    on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
    // THE SOCIAL MEDIA MANAGER'S FILES (2026-11-04, by request): a ready post's images, read from its
    // Drive folder (exportsUp puts every export there). files() lists them, blob() reads one,
    // download() saves one file as it is, or all of them as one zip
    async files(id) {
      const x = (this.cached() || []).find(y => y.id === id), rs = x && x.rs;
      if (!rs || !rs.folder) throw new Error('This post has no folder on Google Drive.');
      return { rs, files: (await K.dsList(rs.folder)).filter(f => /\.(jpe?g|png|pdf|webp|svg|mp4|webm)$/i.test(f.name || '')).sort((a, b) => a.name.localeCompare(b.name)) };
    },
    async blob(fid) { return (await K.dsFetch('/drive/v3/files/' + fid + '?alt=media&supportsAllDrives=true')).blob(); },
    async download(id, fid) {
      const { rs, files } = await this.files(id), pics = fid ? files.filter(f => f.id === fid) : files;
      if (!pics.length) throw new Error('Nothing has been exported for this post yet. The designer’s export puts the images in its Drive folder.');
      const got = await Promise.all(pics.map(async f => ({ name: f.name, data: new Uint8Array(await (await this.blob(f.id)).arrayBuffer()) })));
      const one = got.length === 1, blob = one ? new Blob([got[0].data], { type: pics[0].mimeType || 'application/octet-stream' }) : StudioBase.prototype.zip.call(StudioBase.prototype, got);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = one ? got[0].name : K.dsSafe(rs.name || 'Post') + '.zip';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      return got.length;
    },
    emit() { this.subs.forEach(fn => { try { fn(); } catch (e) {} }); },
    cached() { if (this.items) return this.items; try { const c = JSON.parse(lsGet(CACHE) || 'null'); if (c && Array.isArray(c.items)) { this.items = c.items; this.at = c.at || 0; } } catch (e) {} return this.items; },
    async load(quiet) {
      if (this.run) return this.run;
      this.run = (async () => {
        const D0 = D();
        if (!dsOn()) { this.err = 'Google Drive is not set up on this site.'; this.emit(); return; }
        if (!(D0 && D0.valid && D0.valid())) { let ok = false; try { ok = !!(await D0.ensure()); } catch (e) {} if (!ok) { this.sign = true; this.emit(); return; } }
        this.sign = false; this.busy = true; this.emit();
        try {
          if (quiet) K.dsFlush();
          await discover(!quiet);
          const ids = Posts.list().map(x => x.id), out = [];
          for (let i = 0; i < ids.length; i += 40) out.push(...((await api('rsinfo', { ids: ids.slice(i, i + 40).join(',') })).items || []));
          this.items = out.filter(x => !x.gone && isPost(x.rs) && !x.rs.pending);
          this.err = '';
          try { lsSet(CACHE, JSON.stringify({ at: Date.now(), items: this.items.map(x => Object.assign({}, x, { log: undefined, plog: undefined, proj: undefined })) })); } catch (e) {}
          try { inboxOps(this.items); } catch (e) {}
        } catch (e) { if (e.gdAuth) this.sign = true; else this.err = e.message || String(e); }
        this.busy = false; this.at = Date.now(); this.emit();
        Status.views.forEach(v => { try { if (v.eng.host) v.eng.host.forceUpdate(); } catch (e) {} });
        document.querySelectorAll('div[data-post-home]').forEach(el => { try { if (el._ph && el._ph.eng.host) el._ph.eng.host.forceUpdate(); } catch (e) {} });
      })();
      try { return await this.run; } finally { this.run = null; }
    }
  };
  function openProject(eng, sid) {
    if (eng._sh && eng._sh.id === sid) { eng.upd(x => { x.screen = 'editor'; return x; }); return; }
    if (eng.confirmDiscard && !eng.confirmDiscard()) return;
    eng.markSaved && eng.markSaved();
    eng.shareOpenLink(sid);
  }
  function startDesign(eng, tok) {
    if (eng.confirmDiscard && !eng.confirmDiscard()) return;
    lsSet(PICK, JSON.stringify({ tok, at: Date.now() }));
    eng.upd(x => { x.screen = 'pick'; return x; });
  }
  // newest urgency first: overdue, then due soonest, then the latest change
  const urgency = x => { const t = (x.rs.ticket || {}).deadline; return t ? new Date(t + 'T12:00').getTime() : 9e15; };
  const byUrgency = (a, b) => urgency(a) - urgency(b) || Math.max(b.mod || 0, b.rs.created || 0) - Math.max(a.mod || 0, a.rs.created || 0);

  // ── Home, door one: My turn ─────────────────────────────────────────────────────────────
  // The posts waiting on the signed-in person as full rows — their render, where they stand,
  // who handed them over, when they are due — each with its one step as a button, so the work
  // moves on without opening it. Then the posts other people have, and the ones ready to go.
  let autoDoor = false;
  const Home = { mount(eng) { document.querySelectorAll('div[data-post-home]').forEach(el => { if (!el._ph) el._ph = new HomeView(el, eng); else el._ph.draw(); }); } };
  function HomeView(el, eng) {
    this.el = el; this.eng = eng;
    el.addEventListener('click', e => this.click(e));
    el.addEventListener('keydown', e => {
      const t = e.target.closest('[role=tab]'); if (!t || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      const tabs = [...el.querySelectorAll('[role=tab]')], i = tabs.indexOf(t), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      if (n) { n.click(); setTimeout(() => { const f = el.querySelector('[role=tab][aria-selected=true]'); if (f) f.focus(); }, 30); }
    });
    this.off = Feed.on(() => { if (!document.body.contains(el)) { this.off(); return; } this.draw(); this.door(); });
    Feed.cached();
    this.draw();
    if (!Feed.at || Date.now() - Feed.at > 30000) Feed.load(true);
    this.door();
    this.t = setInterval(() => { if (!document.body.contains(el)) { clearInterval(this.t); this.off(); return; } if (document.visibilityState === 'visible') Feed.load(true); }, 45000);
  }
  const view = eng => ((eng.host && eng.host.state.splashView) || 'all');
  const canStartNow = () => { const r = role(); return r !== 'ct' && r !== 'pm'; };
  // An empty queue is not a room to land in: someone who can start a post, with nothing
  // waiting on them, opens on Start a post — once per visit, and never after they chose.
  HomeView.prototype.door = function () {
    if (autoDoor || !Feed.items || Feed.busy && !Feed.at) return;
    const r = role(); if (!r || r === 'admin') { autoDoor = true; return; }
    autoDoor = true;
    if (view(this.eng) === 'all' && canStartNow() && !Feed.items.some(x => this.mineOf(x))) { try { this.eng.host.setState({ splashView: 'new' }); } catch (e) {} }
  };
  // a post on me: my step's button is live — or I started it and no design exists yet
  HomeView.prototype.mineOf = function (x) {
    const st = stage(x.rs), me = StudioBase.shareName();
    if (st.none) return canStartNow() && (!role() || x.rs.by === me);
    return waitingOnMe(x.rs);
  };
  function fromLine(rs) {
    const st = stage(rs), it = st.it, me = StudioBase.shareName(), who = n => (n && n === me ? 'you' : n || 'someone');
    if (st.none) return 'No design yet · started by ' + who(rs.by) + ' ' + ago(rs.created || 0);
    const prev = st.k > 0 && it && it[FIELD[st.k - 1]];
    if (prev && prev.by === me && st.k === 1) return 'Started by you · ' + ago(prev.at);
    if (prev) return (st.k === 3 ? 'Approved by ' : 'From ') + who(prev.by) + ' · ' + ago(prev.at);
    return 'Started by ' + who(it.by || rs.by) + ' · ' + ago(it.added || rs.created || 0);
  }
  function dueHtml(rs, k) {
    const t = (rs.ticket || {}).deadline; if (!t) return '';
    const late = overdue(t) && k < 3, d = new Date(t + 'T00:00'), today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.round((d - today) / 864e5);
    const w = late ? (days === -1 ? 'Due yesterday' : 'Overdue · ' + dueDay(t)) : days === 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : days < 7 && days > 0 ? 'Due ' + d.toLocaleDateString(undefined, { weekday: 'long' }) : 'Due ' + dueDay(t);
    return '<span class="ph-due"' + (late ? ' data-late' : days <= 1 && k < 3 ? ' data-soon' : '') + '>' + esc(w) + '</span>';
  }
  HomeView.prototype.row = function (x, mine) {
    const rs = x.rs, st = stage(rs), a = acts(rs), it = st.it, sid = it && it.sid, busy = this.busyId === x.id;
    const segsH = '<span class="ph-segs" data-k="' + (st.none ? 'draft' : STEP_DOT[st.k]) + '" aria-hidden="true">' + segs(st.none ? -1 : st.k).map(g => '<i data-s="' + (st.none ? 'todo' : g.s) + '"></i>').join('') + '</span>';
    const step = st.none ? 'Draft' : STEPS[st.k].t;
    let act = '';
    if (mine && st.none) act = '<button type="button" class="p-btn ph-go" data-ph="design" data-id="' + esc(x.id) + '">Start the design</button>';
    else if (mine && a.go) act = '<button type="button" class="p-btn ph-go" data-ph="step" data-act="' + a.go.act + '" data-sid="' + esc(sid) + '" data-id="' + esc(x.id) + '" title="' + esc(a.go.tip) + '"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Sending…' : esc(a.go.label)) + '</button>';
    const open = sid && role() !== 'pm' ? '<button type="button" class="p-ghost ph-open" data-ph="open" data-sid="' + esc(sid) + '">Open</button>' : '';
    return '<li class="ph-r"' + (mine ? ' data-me' : '') + (busy ? ' data-busy' : '') + ' data-id="' + esc(x.id) + '">' +
      '<button type="button" class="ph-th" data-ph="' + (sid && role() !== 'pm' ? 'open' : 'card') + '" data-sid="' + esc(sid || '') + '" data-id="' + esc(x.id) + '" aria-label="Open ' + esc(rs.name || 'post') + '">' + (x.thumb ? '<img src="' + esc(x.thumb) + '" alt="">' : '<i aria-hidden="true"></i>') + '</button>' +
      '<div class="ph-t"><b>' + esc(rs.name || 'Post') + '</b>' +
        '<span class="ph-st">' + segsH + '<span class="ph-sn">' + esc(step) + '</span><span class="ph-fr">' + esc(mine || st.none || st.k === 3 ? fromLine(rs) : waitOf(rs, st.k) + ' · ' + fromLine(rs).replace(/^From /, 'from ').replace(/^Started by /, 'started by ')) + '</span></span></div>' +
      dueHtml(rs, st.k) +
      '<div class="ph-a">' + act + open + '</div></li>';
  };
  HomeView.prototype.draw = function () {
    const v = view(this.eng), r = role(), start = canStartNow();
    const items = (Feed.items || []).slice().sort(byUrgency);
    const mine = items.filter(x => this.mineOf(x)), rest = items.filter(x => !this.mineOf(x)), ready = rest.filter(x => stage(x.rs).k === 3 && !stage(x.rs).none), going = rest.filter(x => ready.indexOf(x) < 0);
    const meta = v === 'all' && dsOn() && Feed.items ? '<p class="ph-meta"><span>' + (Feed.busy ? 'Reading Google Drive…' : Feed.at ? 'Updated ' + esc(ago(Feed.at)) : '') + '</span><button type="button" class="pf-a" data-ph="refresh">Refresh</button><button type="button" class="pf-a" data-ph="status">Open Status</button></p>' : '';
    // with one door there is no switch: the Drive line joins the first section's heading row
    let h = !start ? '' : '<div class="ph-bar">' + (start ? '<div class="ph-sw" role="tablist" aria-label="Home">' +
      '<button type="button" role="tab" data-ph="door" data-v="all" aria-selected="' + (v === 'all') + '"' + (v === 'all' ? ' data-on' : '') + '>My turn</button>' +
      '<button type="button" role="tab" data-ph="door" data-v="new" aria-selected="' + (v === 'new') + '"' + (v === 'new' ? ' data-on' : '') + '>' + ico('add') + 'Start a post</button></div>' : '') + meta + '</div>';
    // ONE HOME (2026-11-02): My turn is the home page's, so Start a post has no switch above it
    if (v !== 'all') { this.set(''); return; }
    h += '<div class="ph-room">';
    if (!dsOn()) h += '<div class="ph-empty"><b>Posts are kept on Google Drive</b><span>Google sign-in is not set up on this copy of the studio, so there is no queue here. Start a post from a template, or open one from Recent.</span></div>';
    else if (Feed.sign) h += '<div class="ph-empty"><b>Sign in to see your posts</b><span>They are saved in Google Drive. Sign in once with your Provident Google account — this computer remembers it.</span><button type="button" class="p-btn" data-ph="sign">Sign in with Google</button></div>';
    else if (Feed.err && !Feed.items) h += '<div class="ph-empty"><b>Couldn’t read the posts</b><span>' + esc(Feed.err) + '</span><button type="button" class="p-ghost" data-ph="refresh">Try again</button></div>';
    else if (!Feed.items) h += '<ul class="ph-list ph-load" aria-label="Loading">' + '<li></li>'.repeat(3) + '</ul>';
    else {
      // the admin sees everything as In progress — unless something was handed to them by name
      const meName = r && (r !== 'admin' || mine.length > 0);
      if (meName) {
        h += '<section class="ph-g" aria-labelledby="ph-g1"><h3 id="ph-g1">Waiting on you' + (mine.length ? '<s>' + mine.length + '</s>' : '') + '</h3>';
        h += mine.length ? '<ul class="ph-list">' + mine.map(x => this.row(x, true)).join('') + '</ul>'
          : '<div class="ph-clear">' + ico('tick') + '<div><b>You’re clear</b><span>' + (going.length ? going.length + (going.length === 1 ? ' post is' : ' posts are') + ' with others right now.' : 'No post is waiting on anyone.') + '</span></div>' +
            (start ? '<button type="button" class="p-btn" data-ph="door" data-v="new">Start a post</button>' : '') + '</div>';
        h += '</section>';
      }
      const others = meName ? going : going.concat(mine.filter(x => going.indexOf(x) < 0 && ready.indexOf(x) < 0));
      if (others.length) h += '<section class="ph-g ph-q" aria-labelledby="ph-g2"><h3 id="ph-g2">' + (meName ? 'With others' : 'In progress') + '<s>' + others.length + '</s></h3><ul class="ph-list">' + others.slice(0, 8).map(x => this.row(x, !meName && !!acts(x.rs).go)).join('') + '</ul>' +
        (others.length > 8 ? '<button type="button" class="pf-a ph-more" data-ph="status">All ' + others.length + ' on Status</button>' : '') + '</section>';
      if (ready.length) h += '<section class="ph-g ph-q" aria-labelledby="ph-g3"><h3 id="ph-g3">Ready to publish<s>' + ready.length + '</s></h3><ul class="ph-list">' + ready.slice(0, 4).map(x => this.row(x, false)).join('') + '</ul>' +
        (ready.length > 4 ? '<button type="button" class="pf-a ph-more" data-ph="status">All ' + ready.length + ' on Status</button>' : '') + '</section>';
      if (!items.length && !meName) h += '<div class="ph-empty"><b>No posts yet</b><span>Start one: name it, add a brief, pick a template. It is saved to Google Drive and shows here.</span>' + (start ? '<button type="button" class="p-btn" data-ph="door" data-v="new">Start a post</button>' : '') + '</div>';
    }
    h += '</div>';
    if (!start && meta) h = h.replace('</h3>', meta + '</h3>');
    this.set(h);
  };
  // redraw without losing the focused control
  HomeView.prototype.set = function (h) {
    if (this._h === h) return; this._h = h;
    const f = document.activeElement && this.el.contains(document.activeElement) ? document.activeElement : null;
    const key = f && (f.dataset.ph + '|' + (f.dataset.v || f.dataset.sid || f.dataset.id || ''));
    this.el.innerHTML = h;
    if (key) { const n = [...this.el.querySelectorAll('[data-ph]')].find(b => (b.dataset.ph + '|' + (b.dataset.v || b.dataset.sid || b.dataset.id || '')) === key); if (n) n.focus({ preventScroll: true }); }
  };
  HomeView.prototype.click = async function (e) {
    const b = e.target.closest('[data-ph]'); if (!b) return;
    const a = b.dataset.ph, eng = this.eng;
    if (a === 'door') { autoDoor = true; eng.host.setState({ splashView: b.dataset.v }); }
    else if (a === 'open') openProject(eng, b.dataset.sid);
    else if (a === 'design') startDesign(eng, b.dataset.id);
    // HOUSEKEEPING (2026-11-03): Status and a post's page are the home's
    else if (a === 'card' || a === 'status') StudioBase.goHome(a === 'card' ? 'item/ops/' + encodeURIComponent(b.dataset.id) : 'status');
    else if (a === 'refresh') Feed.load(false);
    else if (a === 'sign') { if (await dsGate('Read your posts on Google Drive')) Feed.load(false); }
    else if (a === 'step') {
      // THE ONE AUTHORED MOMENT: the row hands itself on — it folds away from Waiting on you and
      // comes back under With others, from the same Drive read
      const sid = b.dataset.sid, row = b.closest('.ph-r');
      const x0 = (Feed.items || []).find(y => y.id === b.dataset.id), body = await stepBody(x0 && x0.rs, b.dataset.act, sid);
      if (!body) return;
      this.busyId = b.dataset.id; this.draw(); askNotify();
      try {
        await api('rsstep', { id: sid }, body);
        const live = this.el.querySelector('.ph-r[data-id="' + CSS.escape(b.dataset.id) + '"]') || row;
        if (live) { live.setAttribute('data-sent', ''); await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320)); }
        this.busyId = null;
        await Feed.load(true);
      } catch (er) { this.busyId = null; this.draw(); window.alert(er.message || String(er)); }
    }
  };

  // ── Status: the board ───────────────────────────────────────────────────────────────────
  const Status = {
    views: new Set(),
    mount(eng) { document.querySelectorAll('div[data-post-status]').forEach(el => { if (!el._ps) { el._ps = new StatusView(el, eng); this.views.add(el._ps); } else if (this.want) { const w = this.want; this.want = null; el._ps.open(w); } }); },
    poke() { this.views.forEach(v => { if (document.body.contains(v.el)) v.load(true); else this.views.delete(v); }); },
    count() { const it = Feed.cached() || []; return it.filter(x => x.rs && waitingOnMe(x.rs)).length; }
  };
  window.providentPostStatus = Status;
  window.providentPostFeed = Feed;
  //   // A DRAFT IS ITS AUTHOR'S: another social media manager, or a designer, may send one on, but it
  // is waiting only on whoever started it
  const waitingOnMe = rs => {
    const r = role(), st = stage(rs);
    // assigned: that person's alone, the admin included (the admin is on a team too)
    if (r && st.it && st.it.to && st.it.to.email && st.k < 3) return st.it.to.email === myEm() && !!acts(rs).go;
    // ready: the social media manager it was sent to (any of them when it went to nobody), to download
    if (st.k === 3) return r === 'smm' && !rs.posted && (!st.it.to || !st.it.to.email || st.it.to.email === myEm());
    if (!r || r === 'admin') return false;
    if (st.k === 0) { const me = StudioBase.shareName(), by = (st.it && st.it.by) || rs.by; if (r === 'designer' || by !== me) return false; }
    return !!acts(rs).go;
  };
  function StatusView(el, eng) {
    injectCss();
    this.el = el; this.eng = eng; this.items = null; this.err = ''; this.mine = lsGet('provident-posts-mine') === '1'; this.det = null;
    this.items = Feed.cached();
    el.addEventListener('click', e => this.click(e));
    // the post's page: the swipe, the fold, and the ⋯ menu (none of these events bubble)
    el.addEventListener('scroll', e => { if (e.target.classList && e.target.classList.contains('po-pages')) this.pageAt(e.target); }, true);
    el.addEventListener('toggle', e => { const t = e.target; if (t.dataset && t.dataset.ns === 'out') this.outOpen = t.open;
      if (t.id === 'po-menu' && e.newState === 'closed' && this.due) this.draw(); if (t.id === 'po-menu' && e.newState === 'open') { const b = t.querySelector('button'); if (b) b.focus({ preventScroll: true }); } }, true);
    el.addEventListener('beforetoggle', e => { if (e.target.id === 'po-menu' && e.newState === 'open') menuPlace(e.target); }, true);
    el.addEventListener('keydown', e => { const m = e.target.closest('#po-menu'); if (!m || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return; e.preventDefault();
      const l = [...m.querySelectorAll('button')], i = l.indexOf(document.activeElement); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); });
    const shut = () => { const m = el.querySelector('#po-menu'); if (m && m.matches(':popover-open')) m.hidePopover(); };
    window.addEventListener('scroll', shut, { passive: true }); window.addEventListener('resize', shut);
    this.off = Feed.on(() => { if (!document.body.contains(el)) { this.off(); return; } this.items = Feed.items || this.items; this.sign = Feed.sign; this.err = Feed.err; this.at = Feed.at;
      // a step taken elsewhere on the page's own Home (Posted, the files window): its full read follows
      const x = this.det && this.det.e, y = x && (this.items || []).find(z => z.id === x.id), w = z => JSON.stringify([z.rs.items, z.rs.posted || 0]);
      if (y && !this.det.busy && w(y) !== w(x)) this.open(x.id, true);
      this.draw(); });
    this.draw();
    this.load();
    this.t = setInterval(() => { if (!document.body.contains(el)) { clearInterval(this.t); return; } if (document.visibilityState === 'visible') this.load(true); }, 45000);
  }
  StatusView.prototype.load = async function (quiet) {
    if (!quiet) { this.busy = true; this.draw(); }
    await Feed.load(quiet);
    this.items = Feed.items || this.items; this.sign = Feed.sign; this.err = Feed.err; this.busy = false; this.at = Feed.at;
    if (this.det) await this.open(this.det.id, true);
    this.draw();
  };
  StatusView.prototype.open = async function (id, quiet) {
    if (!quiet) { this.entId = null; this.html = ''; this.pgAt = 0; this.outOpen = false; this.logAll = false; }
    this.det = { id, busy: !quiet, e: (this.det && this.det.id === id && this.det.e) || (this.items || []).find(x => x.id === id) || null };
    if (!quiet) this.draw();
    try { const r = await api('rsinfo', { ids: id, full: '1' }); const e = (r.items || [])[0]; if (this.det && this.det.id === id) { if (e && !e.gone) { this.det.e = e; this.det.err = ''; } else this.det.gone = true; } }
    catch (e) { if (this.det && this.det.id === id) { this.det.err = e.message || String(e); this.det.auth = !!e.gdAuth; } }
    if (this.det) this.det.busy = false;
    this.draw();
    // its pages as pictures, while its page is on show (the content team's copy check draws its own)
    const x = this.det && this.det.id === id && this.det.e;
    if (x && x.log && !this.el.closest('[hidden]') && !(isCt() && stage(x.rs).k === 2)) pagesFor(id, x, () => { if (this.det && this.det.id === id && document.body.contains(this.el)) this.draw(); });
  };
  StatusView.prototype.click = async function (ev) {
    const b = ev.target.closest('[data-ps]'); if (!b) return;
    const a = b.dataset.ps, id = b.dataset.id, mn = b.closest('#po-menu'); if (mn) mn.hidePopover();
    if (a === 'card') { this.open(id); this.el.scrollIntoView({ block: 'start' }); }
    else if (a === 'back') { this.det = null; this.draw(); }
    else if (a === 'refresh') this.load(false);
    else if (a === 'logall') { this.logAll = !this.logAll; this.draw(); const m = this.el.querySelector('.po-more'); if (m) m.focus({ preventScroll: true }); }
    else if (a === 'page') { const v = this.el.querySelector('.po-pages'), c = v && v.children; if (c) v.scrollTo({ left: c[b.dataset.i].offsetLeft - c[0].offsetLeft }); }
    else if (a === 'sign') { if (await dsGate('Read the posts on Google Drive')) this.load(false); }
    else if (a === 'mine') { this.mine = !this.mine; lsSet('provident-posts-mine', this.mine ? '1' : '0'); this.draw(); }
    else if (a === 'new') { const h = this.eng.host; if (h) h.setState({ splashView: 'all' }, () => setTimeout(() => { const n = document.querySelector('.pp3-name'); if (n) n.focus(); }, 60)); }
    else if (a === 'openp') openProject(this.eng, b.dataset.sid);
    else if (a === 'start') startDesign(this.eng, id);
    else if (a === 'step') {
      const sid = b.dataset.sid, x0 = this.det && this.det.e;
      const body = await stepBody(x0 && x0.rs, b.dataset.act, sid); if (!body) return;
      const say = this.el.querySelector('.po-what'); this.el.querySelectorAll('.po-acts > button').forEach(y => { y.disabled = true; });
      if (mn) { if (say) say.textContent = 'Saving…'; } else b.lastChild.textContent = 'Saving…';
      try { await api('rsstep', { id: sid }, body); askNotify(); await this.load(true); const n = this.el.querySelector('.po-now'); if (n) n.focus({ preventScroll: true }); }
      catch (e) { window.alert(e.message || String(e)); this.html = ''; this.draw(); }
    }
    else if (a === 'delete') {
      // ASKED ON THE PAGE (2026-11-11): the first click arms the button, the second deletes. A
      // browser that suppresses window.confirm (an embedded pane) made the button do nothing at all
      if (b.dataset.armed !== '1') {
        b.dataset.armed = '1'; b.textContent = 'Click again to delete “' + b.dataset.nm + '” for everyone';
        b.title = 'It leaves Status and Home on every computer, and its Google Drive folder goes to Drive’s trash (restorable for 30 days).';
        clearTimeout(b._arm); b._arm = setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Delete for everyone'; } }, 6000);
        return;
      }
      clearTimeout(b._arm);
      b.disabled = true; b.textContent = 'Deleting…';
      const gone = () => { Posts.drop(id); this.items = (this.items || []).filter(x => x.id !== id); this.det = null; this.draw(); Feed.load(false); };
      try { await api('rsdel', { id }); gone(); }
      catch (e) {
        // A POST ALREADY GONE (2026-11-11): deleted elsewhere, or its file no longer readable — the
        // delete found nothing, so the post only lived on in this computer's list; it leaves it
        if (e && (e.code === 404 || /not valid|not found|cannot find|any more/i.test(e.message || ''))) { gone(); return; }
        window.alert('Couldn’t delete it: ' + (e.message || String(e))); b.disabled = false; b.textContent = 'Delete for everyone';
      }
    }
    else if (a === 'remove') { if (window.confirm('Hide this post on this computer? It stays on Google Drive.')) { Posts.drop(id); this.items = (this.items || []).filter(x => x.id !== id); this.det = null; this.draw(); } }
  };
  const STEP_DOT = ['draft', 'design', 'copy', 'ready'];
  function cardHtml(x) {
    const rs = x.rs, st = stage(rs), t = rs.ticket || {}, mod = Math.max(x.mod || 0, rs.created || 0), me = waitingOnMe(rs);
    return '<button type="button" class="ps-c" data-ps="card" data-id="' + esc(x.id) + '"' + (me ? ' data-me' : '') + '>' +
      '<span class="ps-th">' + (x.thumb ? '<img src="' + esc(x.thumb) + '" alt="">' : '<i aria-hidden="true"></i>') + '</span>' +
      '<span class="ps-ct"><b>' + esc(rs.name || 'Post') + '</b>' +
        '<small>' + (st.none ? 'No design yet' : esc(waitOf(rs, st.k))) + '</small>' +
        '<span class="ps-m">' + (t.deadline ? '<span class="ps-due"' + (overdue(t.deadline) && st.k < 3 ? ' data-late' : '') + '>Due ' + esc(dueDay(t.deadline)) + '</span>' : '') +
          '<span>' + esc(mod ? 'Changed ' + ago(mod) : '') + '</span></span>' +
        (me ? '<span class="ps-you">Your turn</span>' : '') + '</span></button>';
  }
  StatusView.prototype.draw = function () {
    if (this.det) { this.drawDet(); return; }
    this.html = '';
    const items = (this.items || []).slice().sort((a, b) => Math.max(b.mod || 0, b.rs.created || 0) - Math.max(a.mod || 0, a.rs.created || 0));
    const mine = items.filter(x => waitingOnMe(x.rs)), r = role(), show = this.mine ? mine : items;
    const cols = STEPS.map((s, k) => ({ s, k, list: show.filter(x => stage(x.rs).k === k) }));
    let h = '<div class="ps">';
    h += '<div class="ps-bar"><div class="ps-sum"><b>' + items.length + (items.length === 1 ? ' post' : ' posts') + '</b>' +
      (r && r !== 'admin' ? '<span>' + mine.length + ' waiting on you</span>' : '<span>' + items.filter(x => stage(x.rs).k === 3).length + ' ready to publish</span>') + '</div>' +
      (r && r !== 'admin' ? '<div class="p-tabs ps-f" role="tablist"><button type="button" data-ps="mine"' + (!this.mine ? ' data-on' : '') + ' role="tab" aria-selected="' + !this.mine + '">All posts</button><button type="button" data-ps="mine"' + (this.mine ? ' data-on' : '') + ' role="tab" aria-selected="' + this.mine + '">Waiting on me</button></div>' : '') +
      '<span class="ps-at">' + (this.busy ? 'Reading Google Drive…' : this.at ? 'Updated ' + esc(ago(this.at)) : '') + '</span>' +
      '<button type="button" class="p-ghost ps-re" data-ps="refresh" title="Read Google Drive again">Refresh</button></div>';
    if (this.sign) h += '<div class="ps-empty"><b>Sign in to see the posts</b><span>They are saved in Google Drive. Sign in once with your Provident Google account — this computer remembers it.</span><button type="button" class="p-btn" data-ps="sign">Sign in with Google</button></div>';
    else if (this.err) h += '<div class="ps-empty"><b>Couldn’t read the posts</b><span>' + esc(this.err) + '</span><button type="button" class="p-ghost" data-ps="refresh">Try again</button></div>';
    else if (!this.items && this.busy) h += '<div class="ps-load"><i></i><i></i><i></i><i></i></div>';
    else if (!items.length) h += '<div class="ps-empty"><b>No posts yet</b><span>Start one on Home: name it, add a brief and pick a template. It is saved to Google Drive and shows up here for the designer and the content team.</span></div>';
    else h += '<div class="ps-cols">' + cols.map(c => '<section class="ps-col" data-k="' + STEP_DOT[c.k] + '"><h3><i></i>' + esc(c.s.t) + '<s>' + c.list.length + '</s><small>' + esc(c.s.who) + '</small></h3>' +
      (c.list.length ? c.list.map(cardHtml).join('') : '<p class="ps-none">' + (this.mine ? 'Nothing here for you' : 'Nothing at this step') + '</p>') + '</section>').join('') + '</div>';
    this.el.innerHTML = h + '</div>';
  };
  // ── THE POST'S PAGE (rebuilt 2026-12-23, by request, from an approved mock-up) ─────────────
  // The post itself is the largest thing on the page and stays in view; everything about it runs
  // down the left: the name alone, whose move it is with the one button that makes it, the brief,
  // what happened, and the way to remove it. Drawn in the design system's own .pds-* parts; the
  // layout (.po-*) is in design-system/skins/home.css. Only Home draws it: OPS has no Status.
  const gl = n => '<svg class="pds-ico" aria-hidden="true"><use href="#g-' + n + '"/></svg>';
  const first = n => String(n || '').trim().split(/\s+/)[0];
  const isMe = y => !!y && (y.em ? String(y.em).toLowerCase() === myEm() : !!y.by && y.by === StudioBase.shareName());
  const nameOf = y => isMe(y) ? 'You' : first(y && y.by) || 'Someone';
  const longDay = t => new Date(t).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const hm = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const daysTo = t => { const a = new Date(t), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((a - b) / 864e5); };
  // when a thing happened, as a stamp ("Yesterday, 4:07 PM") and inside a sentence ("2 days ago")
  const stamp = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 6e4), d = daysTo(t);
    return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : (d === 0 ? 'Today' : d === -1 ? 'Yesterday' : new Date(t).toLocaleDateString([], Object.assign({ day: 'numeric', month: 'short' }, new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }))) + ', ' + hm(t); };
  const since = t => { const m = Math.round((Date.now() - t) / 6e4), d = -daysTo(t);
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : d < 1 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? d + ' days ago' : 'on ' + day(t); };
  const dueOf = (v, open) => { const t = v ? new Date(v + 'T00:00') : NaN; if (isNaN(t)) return null; const n = daysTo(t);
    return { late: open && n < 0, t: (n < 0 ? 'Was due ' : 'Due ') + (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : longDay(t)) }; };
  const TPL_SAY = { listed: 'Just listed', weekly: 'Weekly listings', review: 'Google reviews', agents: 'Top agents', agentsolo: 'Top agent', award: 'Award', carousel: 'Carousel', rcover: 'Reel thumbnail' };
  const TEAM = ['Social media', 'Designer', 'Content team', 'Social media'];
  // THE MOVES THAT SKIP A STEP SAY WHAT THEY SKIP, in the ⋯ menu beside the usual one
  const saySkip = (y, k) => y.act === 'design-done' ? 'Skips the designer. The content team checks the copy.'
    : y.act === 'approved' ? (role() === 'smm' ? (k === 0 ? 'Skips the designer and the copy check.' : k === 1 ? 'Skips the rest of the design and the copy check.' : 'Skips the copy check.') + ' The post goes straight to Ready.' : 'Skips the copy check. The post is ready to download and publish.')
    : y.act === 'draft-open' ? 'Returns it to the social media manager, with a note if you want one.'
    : y.act === 'design-open' ? 'Returns it to the designer, with what to change.'
    : y.act === 'copy-open' ? 'Takes it out of Ready and back to the content team.' : y.tip;
  // one line of the activity, after the person's name: "changed the headline to “…”"
  const lc = t => (/^[A-Z][a-z’]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t).replace(' → ', ', to ');
  const didOf = e => { const c = e.changes || [], one = y => { const t = String(y.text || ''), w = y.label || y.page || '';
      if (y.kind === 'step' || y.kind === 'note' || (t && !y.label)) return lc(t);
      if (t) return lc(t) + ' ' + lc(w);
      return w ? 'changed ' + lc(w) + (y.now ? ' to “' + clip(y.now, 60) + '”' : '') : ''; };
    const l = c.map(one).filter(Boolean); return l.slice(0, 2).join(', ') + (l.length > 2 ? ' and ' + (l.length - 2) + ' more' : ''); };

  // THE PAGES OF A POST (2026-12-23): OPS keeps every page as a picture beside the post's photos
  // (share-link.js op 'pages', drawn by SP.postPics above). Read here once per change. A post whose
  // pictures are missing or older than its design is drawn right here with OPS's own engine, loaded
  // out of sight, and kept for the next person once nobody has touched the post for three minutes.
  const PAGES = {}, QUIET = 3 * 60 * 1000;   // sid → { rev, urls, a, busy, tried }
  let opsF = null, opsT = 0;
  const opsFrame = () => { clearTimeout(opsT); return opsF || (opsF = K.healFrame('Provident%20Organic%20Studio.dc.html').then(f => { if (!f) opsF = null; return f; })); };
  const opsRest = () => { clearTimeout(opsT); opsT = setTimeout(() => { const f = opsF; opsF = null; if (f) f.then(x => { if (x) x.fr.remove(); }); }, 45000); };
  async function pagesPut(P, pics, a, rev) {
    const urls = await Promise.all(pics.map(async u => URL.createObjectURL(await (await fetch(u)).blob())));
    const old = P.urls || []; P.urls = urls; P.a = a; P.rev = rev;
    setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 4000);
  }
  async function pagesFor(id, x, again) {
    const it = stage(x.rs).it, sid = it && it.sid, pr = sid && (x.proj || {})[sid]; if (!pr) return;
    const P = PAGES[sid] || (PAGES[sid] = {}); if (P.busy || P.rev === pr.rev || P.tried === pr.rev) return;
    P.busy = 'read';
    try {
      if (pr.pg) { const d = await dsRead(pr.pg, false, true); if (d && (d.pics || []).length && d.rev !== P.rev) { await pagesPut(P, d.pics, (d.w || 3) / (d.h || 4), d.rev); again(); } }
      // changed a moment ago: OPS draws them itself on the designer's side, and the next read has them
      if (P.rev === pr.rev || Date.now() - ((x.pmod || {})[sid] || 0) < 40000) return;
      P.tried = pr.rev; P.busy = 'draw'; again();
      const f = await opsFrame(); if (!f || !f.eng.postPics) return;
      const d = await dsRead(sid.slice(1), true), rv = d.review || {}, imgs = rv.imgs || {}, own = {};
      if (!d.state || !(d.state.slides || []).length) return;   // nothing designed yet
      let miss = 0;
      await pool(Object.keys(imgs), 3, async sl => { try { const r = await K.fetchRec(id, imgs[sl], sid); if (r) own[sl] = r; else miss++; } catch (e) { miss++; } });
      if (miss) { P.tried = null; return; }   // a page without its photo is not the page: try again at the next read
      const p = await f.eng.postPics(f.eng.shNorm(d.state), own); if (!p) return;
      await pagesPut(P, p.pics, p.w / p.h, rv.rev || 0); again();
      const last = Math.max(+((rv.sum || {}).updated) || 0, +(((rv.log || [])[(rv.log || []).length - 1] || {}).at) || 0);
      if (Date.now() - last > QUIET) await api('pages', { id, p: sid }, Object.assign({}, p, { rev: rv.rev || 0 }));
    } catch (e) { P.tried = null; console.warn('[post] pages', e); }
    finally { P.busy = ''; opsRest(); again(); }
  }

  const poBar = drive => '<div class="po-bar po-in" style="--i:0"><button type="button" class="po-x po-back" data-ps="back">' + gl('l') + 'All work</button>' + (drive ? '<a class="pds-btn" href="' + esc(drive) + '" target="_blank" rel="noopener">' + gl('out') + 'Drive folder</a>' : '') + '</div>';
  const poHead = (name, line) => '<header class="po-open"><h1 class="po-h1 po-in' + (name.length > 48 ? ' is-long' : '') + '" style="--i:1">' + esc(name).replace(/ ([·|–—]) /g, '\u00a0$1 ') + '</h1>' + (line ? '<p class="po-line po-in" style="--i:2">' + line + '</p>' : '') + '</header>';
  const poWrap = (h, cls) => '<div class="pds po' + (cls ? ' ' + cls : '') + '">' + h + '</div>';
  function poLoading() {
    const k = (w, h, r) => '<span class="pds-skeleton" style="width:' + w + ';height:' + h + ';border-radius:var(--pds-r-' + (r || 'sm') + ')"></span>';
    return '<div class="po-load" role="status"><span class="pds-sr">Reading the post</span>' + poBar() + '<div class="po-g"><div class="po-open">' + k('min(100%,var(--pds-rail-w))', 'var(--pds-sp-48)') + '</div><div class="po-lk">' + k('100%', 'calc(var(--pds-sp-64) * 4)', 'lg') + '</div><div class="po-art">' + k('100%', 'auto', 'md') + '</div></div></div>';
  }
  // whose move it is, in one line: who, what they do, and who sent it
  function nowOf(rs, st, me) {
    const it = st.it, k = st.k;
    if (rs.posted) return { lab: 'Where it stands', who: 'Posted', what: nameOf(rs.posted) + ' marked it posted on ' + longDay(rs.posted.at) + '. The post is closed.' };
    if (st.none) return me ? { who: 'You', what: 'Pick a template and start the design.' } : { who: first(rs.by) || 'Social media', what: 'No design yet. ' + (first(rs.by) || 'Social media') + ' started the post ' + since(rs.created || Date.now()) + '.' };
    if (me) return { who: 'You', what: ['Finish the draft, then send it to a designer.', 'Design it, then send it for the copy check.', 'Check the words, then approve them.', 'Download the pages, publish them, then press Posted.'][k] };
    const y = [null, it.draft, it.design, it.copy][k], own = k === 1 && y && Math.abs((y.at || 0) - (it.added || 0)) < 5000;   // a designer who started it sent it to nobody
    // a step sent back names who sent it back: the hand-off (it.to) is newer than the step before this one
    const bk = it.to && it.to.by && it.to.at && (!y || it.to.at - (y.at || 0) > 2000) ? it.to : null;
    const sent = bk ? ' ' + nameOf(bk) + ' sent it back ' + since(bk.at) + '.' : y && !own ? ' ' + nameOf(y) + (k === 3 ? (it.design && it.design.at === y.at ? ' marked it done ' : ' approved the copy ') : ' sent it ') + since(y.at) + '.' : '';
    if (it.to) { const w = toWho(it); return { who: w === 'you' ? 'You' : w, what: ['Finishing the draft.', 'Designing it.', 'Checking the copy.', 'Publishing it.'][k] + sent }; }
    if (k === 0) return { who: first(it.by || rs.by) || 'Social media', what: 'Finishing the draft.' };
    return { who: ['', 'A designer', 'The content team', 'Social media'][k], what: ['', 'Any designer can take it.', 'Any of them can check the copy.', 'Any of them can download and publish it.'][k] + sent };
  }
  function artHtml(x, st, can) {
    const sid = st.it && st.it.sid;
    if (!sid) return '<figure class="po-art po-in" style="--i:2" aria-label="The post">' + (can ? '<button type="button" class="po-x po-start" data-ps="start" data-id="' + esc(x.id) + '" tabindex="-1" aria-hidden="true">' + gl('plus') + 'The design shows here</button>' : '<div class="po-start">The design shows here</div>') + '</figure>';
    const pr = (x.proj || {})[sid] || {}, sum = pr.sum || {}, P = PAGES[sid] || {}, th = pr.thumb || x.thumb;
    const pics = (P.urls || []).length ? P.urls : th ? [th] : [], n = pics.length, all = Math.max(n > 1 || P.urls ? n : sum.slides || 0, n);
    const a = P.urls ? P.a : sum.tpl === 'rcover' ? 9 / 16 : 3 / 4, tall = a < .7, note = P.busy === 'draw' ? (P.urls ? 'Drawing the latest…' : all > 1 ? 'Drawing every page…' : '') : '';
    if (!n) return '<figure class="po-art po-in" style="--i:2" aria-label="The post"><div class="po-start">' + (P.busy ? 'Drawing the pages…' : 'The design shows here') + '</div></figure>';
    return '<figure class="po-art po-in' + (tall ? ' is-tall' : '') + '" style="--i:2;--a:' + (tall ? '9/16' : '3/4') + '" aria-label="The post">' +
      '<div class="po-pages' + (n < 2 ? ' is-one' : '') + '"' + (n > 1 ? ' tabindex="0" role="group" aria-label="Pages of the post, scroll to see each"' : '') + '>' + pics.map((u, i) => '<span><img src="' + esc(u) + '" alt="Page ' + (i + 1) + '" decoding="sync"></span>').join('') + '</div>' +
      (all > 1 || note ? '<div class="po-pgs' + (n > 8 ? ' is-many' : '') + '">' + (n > 1 ? '<ol>' + pics.map((u, i) => '<li><button type="button" class="po-x" data-ps="page" data-i="' + i + '" aria-label="Page ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '><img src="' + esc(u) + '" alt=""></button></li>').join('') + '</ol>' : '') +
        (all > 1 ? '<p>Page <span data-pgn>1</span> of ' + all + '</p>' : '') + (note ? '<p class="po-draw" role="status">' + note + '</p>' : '') + '</div>' : '') + '</figure>';
  }
  StatusView.prototype.detHtml = function () {
    const d = this.det, x = d.e;
    if (!x) {
      if (this.sign || d.auth) return poWrap(poBar() + poHead('Sign in to open this post', 'It is stored on Google Drive. Use your Provident Google account.') + '<p class="po-acts"><button type="button" class="pds-btn is-solid is-lg" data-ps="sign">Sign in with Google</button></p>');
      if (d.gone || d.err) return poWrap(poBar() + poHead('This post did not open', '') + '<p class="po-err" role="alert">' + esc(d.err || 'It was not found in Google Drive, or your account has no access to its folder.') + '</p><p class="po-acts"><button type="button" class="pds-btn" data-ps="refresh">Try again</button><button type="button" class="pds-btn is-quiet" data-ps="remove" data-id="' + esc(d.id) + '">Hide on this computer</button></p>');
      return poWrap(poLoading());
    }
    const rs = x.rs, st = stage(rs), it = st.it, t = rs.ticket || {}, a = acts(rs), sid = it && it.sid, k = st.k, r = role(), id = esc(x.id), S = esc(sid || '');
    // the content team never opens the OPS editor; at Copy check the page carries the check itself
    const ct = isCt(), cc = ct && k === 2 && !!sid && !rs.posted, can = !sid && !ct && r !== 'pm';
    const me = st.none ? can && rs.by === StudioBase.shareName() : !!waitingOnMe(rs) && !rs.posted, now = nowOf(rs, st, me);
    const step = y => 'data-ps="step" data-act="' + y.act + '" data-sid="' + S + '"', btn = (at, i, label, tip) => ({ at, i, label, tip });
    const open = sid && r !== 'pm' && !ct ? btn('data-ps="openp" data-sid="' + S + '"', '', 'Open in the studio', 'Opens it in OPS') : null;
    const files = k === 3 && rs.folder && !ct && r !== 'pm' ? { href: '#/files/' + encodeURIComponent(x.id), i: 'tray', label: 'Open the files', tip: 'Every page as an image, ready to download' } : null;
    // THE BUTTONS: at most one solid, only when the move is yours. The usual moves are buttons; the
    // ones that skip or undo a step wait behind ⋯, each saying what it does
    let main = [], more = [];
    if (cc) { /* Approve copy and Back to design are in the check itself */ }
    else if (can) main = [btn('data-ps="start" data-id="' + id + '"', 'plus', 'Start the design', 'Opens the templates in OPS')];
    else if (rs.posted) main = [files, open];
    else {
      const back = a.back && !rs.posted ? btn(step(a.back), '', a.back.label, saySkip(a.back, k)) : null;
      if (k === 3) {
        const smm = r === 'smm', put = btn('data-launch="' + id + '" data-op="rsposted" data-nm="' + esc(rs.name || 'this post') + '"', 'check', 'Posted', 'Closes the post, and it leaves everyone’s Home');
        main = smm ? [files, put] : [open, files];
        more = [smm && open ? Object.assign({}, open, { tip: 'Change something before it goes out.' }) : null, back];
      } else {
        main = [open, a.go ? btn(step(a.go), '', a.go.label, a.go.tip) : null];
        more = [a.alt, a.fin].map(y => y && btn(step(y), '', y.label, saySkip(y, k))).concat(back);
      }
    }
    main = main.filter(Boolean); more = more.filter(Boolean);
    if (!main.length && more.length === 1) { main = more; more = []; }
    const bt = (y, i) => { const cls = 'pds-btn' + (!i && me ? ' is-solid' : ''), in_ = (y.i ? gl(y.i) : '') + '<span>' + esc(y.label) + '</span>';
      return y.href ? '<a class="' + cls + '" href="' + y.href + '" title="' + esc(y.tip) + '">' + in_ + '</a>' : '<button type="button" class="' + cls + '" ' + y.at + ' title="' + esc(y.tip) + '">' + in_ + '</button>'; };
    const acx = main.map(bt).join('') + (more.length ? '<button type="button" class="pds-icon-btn" popovertarget="po-menu" aria-haspopup="menu" title="Other moves" aria-label="Other moves">' + gl('more') + '</button><div class="pds-menu po-menu" id="po-menu" popover role="menu" aria-label="Other moves">' +
      more.map(y => '<button type="button" class="pds-menu-item" role="menuitem" ' + y.at + '><b>' + esc(y.label) + '</b><span>' + esc(y.tip) + '</span></button>').join('') + '</div>' : '');
    // THE FOUR STEPS: who did each and when, who has it now, who comes next
    const at = rs.posted ? 4 : k, by = i => { const y = i < 3 ? it && it[FIELD[i]] : rs.posted;
      return i < at && y ? nameOf(y) + ', ' + day(y.at) : i === at ? (me ? 'With you' : it && it.to ? 'With ' + toWho(it) : i === 0 ? 'With ' + (first((it && it.by) || rs.by) || 'social media') : TEAM[i]) : TEAM[i]; };
    const note = it && it.note && it.note.t && !rs.posted ? '<p class="po-note"><q>' + esc(it.note.t) + '</q> <span>' + (it.note.by && it.note.by === StudioBase.shareName() ? 'You' : esc(first(it.note.by))) + '</span></p>' : '';
    const panel = '<section class="po-now pds-glow is-full po-in" style="--i:3" aria-label="Where it stands" tabindex="-1"><div><h2 class="po-lab">' + (now.lab || 'Waiting on') + '</h2><p class="po-who">' + esc(now.who) + '</p><p class="po-what">' + esc(now.what) + '</p>' + note + (acx ? '<div class="po-acts">' + acx + '</div>' : '') + '</div>' +
      '<ol class="po-steps" aria-label="Steps">' + STEPS.map((s, i) => { const z = i < at ? 'done' : i === at ? 'cur' : 'todo'; return '<li data-s="' + z + '" style="--n:' + i + '"' + (z === 'cur' ? ' aria-current="step"' : '') + '><i aria-hidden="true"></i><b>' + s.t + '</b><span>' + esc(by(i)) + '</span></li>'; }).join('') + '</ol></section>';
    // the line under the name: the step, what kind of post it is, when it is due
    const sum = ((x.proj || {})[sid] || {}).sum || {}, kind = TPL_SAY[sum.tpl] || '', due = rs.posted ? null : dueOf(t.deadline, k < 3);
    const line = '<span class="pds-tag' + (me ? ' is-accent' : '') + '">' + (rs.posted ? 'Posted' : STEPS[k].t) + '</span>' + (kind ? '<span>' + kind + (sum.slides > 1 ? ', ' + sum.slides + ' pages' : '') + '</span>' : '') +
      (due ? (due.late ? '<span class="po-late"><i class="pds-dot is-bad"></i>' + esc(due.t) + '</span>' : '<span>' + esc(due.t) + '</span>') : '');
    // the brief, and what happened: the post's log and its project's log both note the design's start, one line, not two
    const seen = new Set(), logs = (x.log || []).concat(x.plog || []).sort((p, q) => (q.at || 0) - (p.at || 0)).filter(e => {
      const key = (e.by || '') + '|' + ((e.changes || [])[0] || {}).text + '|' + Math.round((e.at || 0) / 10000);
      if (seen.has(key)) return false; seen.add(key); return !!didOf(e); }).slice(0, 60);
    const drive = rs.drive || (rs.folder ? 'https://drive.google.com/drive/folders/' + rs.folder : '');
    const brief = '<section class="po-sec po-in" data-sec="brief" style="--i:5"><div class="po-sech"><h2 class="po-h2">Brief</h2>' + (first(t.by || rs.by) ? '<p class="po-sub">From ' + esc(first(t.by || rs.by)) + '</p>' : '') + '</div><div>' + (t.brief ? '<p class="po-brief">' + esc(t.brief) + '</p>' : '<p class="po-none">No brief was written.</p>') +
      ((t.files || []).length ? '<ul class="po-files">' + t.files.map(f => '<li><a href="https://drive.google.com/file/d/' + esc(f.id) + '/view" target="_blank" rel="noopener">' + gl('file') + '<span>' + esc(f.name) + '</span>' + gl('out') + '</a></li>').join('') + '</ul>' : '') + '</div></section>';
    const act = '<section class="po-sec po-in" data-sec="log" style="--i:6"><div class="po-sech"><h2 class="po-h2">Activity</h2></div><div>' + (logs.length ? '<ol class="po-log">' + (this.logAll ? logs : logs.slice(0, 3)).map(e => '<li><span class="pds-avatar is-sm" aria-hidden="true">' + avIn(e.by, (e.by || '?').trim().charAt(0).toUpperCase()) + '</span><p><b>' + esc(e.by || 'Someone') + '</b> ' + esc(didOf(e)) + '</p><time datetime="' + new Date(e.at || 0).toISOString() + '" title="' + esc(new Date(e.at || 0).toLocaleString()) + '">' + esc(stamp(e.at)) + '</time></li>').join('') + '</ol>' +
      (logs.length > 3 ? '<button type="button" class="pds-btn is-sm is-quiet po-more" data-ps="logall" aria-expanded="' + !!this.logAll + '">' + (this.logAll ? 'Show the latest 3' : 'Show all ' + logs.length) + '</button>' : '') : '<p class="po-none">' + (x.log ? 'Nothing yet.' : 'Reading…') + '</p>') + '</div></section>';
    // DELETE FOR EVERYONE (2026-11-04, by request: clearing out empty "Untitled post" drafts): dsApi
    // rsdel marks the post deleted, so discover() skips it, and sends its files to Drive's trash
    const del = ['admin', 'designer', 'smm'].indexOf(r) >= 0;
    const out = '<details class="po-out" data-ns="out"' + (this.outOpen ? ' open' : '') + '><summary>' + gl('chevd') + '<span class="po-dk">' + (del ? 'Hide or delete' : 'Hide this post') + '</span><span class="po-ph">' + (drive ? 'Drive folder, ' : '') + (del ? 'hide or delete' : 'hide') + '</span></summary><div>' + (drive ? '<a class="pds-btn po-ph" href="' + esc(drive) + '" target="_blank" rel="noopener">' + gl('out') + 'Drive folder</a>' : '') +
      '<button type="button" class="pds-btn is-quiet" data-ps="remove" data-id="' + id + '" title="It stays on Google Drive and for everyone else">Hide on this computer</button>' +
      (del ? '<button type="button" class="pds-btn is-quiet is-danger" data-ps="delete" data-id="' + id + '" data-nm="' + esc(rs.name || 'this post') + '">Delete for everyone</button>' : '') + '</div></details>';
    // THE CONTENT TEAM'S COPY CHECK, IN THE PAGE (2026-11-04, by request): OPS framed with cc=1, the
    // words beside every page; Approve copy and Back to design are inside it. Every section is the
    // page's own child here, so a redraw can leave the frame alone (draw)
    if (cc) return poWrap(poBar(drive) + poHead(rs.name || 'Post', line) + panel + '<section class="po-cc" data-sid="' + S + '" aria-label="Copy check"><iframe title="Copy check" src="' + esc(projLink(sid).replace('#', '?cc=1#')) + '"></iframe></section>' + brief + act + out, 'is-check');
    return poWrap(poBar(drive) + '<div class="po-g">' + poHead(rs.name || 'Post', line) + panel + artHtml(x, st, can) + brief + act + '</div>' + out);
  };
  // the page after a redraw is the page before it: the menu, the focus, the page of the post in view
  const sigOf = b => b ? (b.getAttribute('popovertarget') || '') + '|' + JSON.stringify(b.dataset) + '|' + (b.getAttribute('href') || '') + '|' + (b.tagName === 'SUMMARY' ? 'S' : '') + '|' + (b.className === 'po-pages' ? 'P' : '') : '';
  StatusView.prototype.drawDet = function () {
    const el = this.el, menu = el.querySelector('#po-menu');
    if (menu && menu.matches(':popover-open')) { this.due = true; return; }
    this.due = false;
    const html = this.detHtml(), root = el.firstElementChild, real = !!(this.det.e || this.det.err || this.det.gone);
    if (html === this.html && root) return;
    // ONE REVEAL, when the page arrives: a redraw in its first second carries it on, a later one shows none
    if (real && this.entId !== this.det.id) { this.entId = this.det.id; this.entAt = Date.now(); }
    const ent = real ? Date.now() - this.entAt : 0;
    el.toggleAttribute('data-enter', real && ent < 1200); el.style.setProperty('--ent', -ent + 'ms');
    const f = document.activeElement, was = f && f !== el && el.contains(f) && !(f.tagName === 'IFRAME') ? sigOf(f) : '', v0 = el.querySelector('.po-pages'), at = v0 && this.html ? this.pgAt || 0 : 0;
    this.html = html;
    // the framed copy check must survive a redraw (every Drive read redraws the page): moving or
    // re-creating an iframe reloads it and loses what is being typed, so only its siblings change
    const keep = el.querySelector('.po-cc[data-sid]');
    let kept = false;
    if (keep && root && html.indexOf('class="po-cc" data-sid="' + keep.dataset.sid + '"') >= 0) {
      const t = document.createElement('div'); t.innerHTML = html;
      const nk = [...t.firstElementChild.children], ok = [...root.children];
      if (nk.length === ok.length) { nk.forEach((n, i) => { if (!n.classList.contains('po-cc') && n.outerHTML !== ok[i].outerHTML) root.replaceChild(n, ok[i]); }); kept = true; }
    }
    if (!kept) el.innerHTML = html;
    const v = el.querySelector('.po-pages');
    if (v && at && v.children[at]) { v.scrollTo({ left: v.children[at].offsetLeft - v.children[0].offsetLeft, behavior: 'instant' }); this.pageAt(v); }
    if (was) { const b = [...el.querySelectorAll('button,a,summary,.po-pages')].find(z => sigOf(z) === was) || el.querySelector('.po-now'); if (b) b.focus({ preventScroll: true }); }
  };
  // which page of the post is in view: its number and its small picture follow the swipe
  StatusView.prototype.pageAt = function (v) {
    const c = v.children; if (c.length < 2) return;
    const w = c[1].offsetLeft - c[0].offsetLeft, i = v.scrollLeft + v.clientWidth >= v.scrollWidth - 2 ? c.length - 1 : Math.min(c.length - 1, Math.round(v.scrollLeft / w));
    const n = this.el.querySelector('[data-pgn]'); this.pgAt = i;
    if (n && n.textContent !== String(i + 1)) n.textContent = i + 1;
    this.el.querySelectorAll('[data-ps="page"]').forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  };
  // the ⋯ menu lives in the top layer: put beside its button, above it near the foot of the window
  function menuPlace(m) {
    const b = m.previousElementSibling.getBoundingClientRect(); m.style.display = 'flex'; const w = m.offsetWidth, h = m.offsetHeight; m.style.display = '';
    m.style.left = Math.max(12, Math.min(b.left, innerWidth - w - 12)) + 'px';
    m.style.top = (b.bottom + 8 + h > innerHeight && b.top - h - 8 > 0 ? b.top - h - 8 : b.bottom + 8) + 'px';
  }

  // ── markup hosts mount from the shell's render ──────────────────────────────────────────
  SP.postMount = function () { setTimeout(() => { Home.mount(this); Plan.mount(this); Status.mount(this); }, 0); };
  // ONE HOME (2026-11-02): a post's page is the home page's now
  SP.postStatusOpen = function (tok) { StudioBase.goHome('item/ops/' + encodeURIComponent(tok)); };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-post-go]'); if (!b) return;
    const sh = document.querySelector('.p-shell'), fib = sh && Object.keys(sh).find(k => k.indexOf('__reactFiber') === 0);
    let n = fib && sh[fib]; while (n && !(n.stateNode && n.stateNode.logic)) n = n.return;
    const eng = n && n.stateNode.logic.active && n.stateNode.logic.active();
    if (!eng) return;
    if (eng.state.screen !== 'splash') eng.upd(x => { x.screen = 'splash'; return x; });
    eng.postStatusOpen(b.getAttribute('data-post-go'));
  });

  // ── styles ──────────────────────────────────────────────────────────────────────────────
  const css = `
.pf-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.pf-a{background:none;border:0;padding:0;font:500 13px/1.3 var(--ps-font);color:var(--ps-link);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.pf-a:hover{color:var(--ps-ink)}
.pf-k{display:block;font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
/* the panel */
.pf-now{display:grid;gap:6px;margin:0 0 14px}
.pf-now b{font:500 20px/1.2 var(--ps-font);color:var(--ps-ink)}
.pf-segs{display:flex;gap:4px}.pf-segs i{flex:1;height:4px;border-radius:9999px;background:var(--ps-line)}
.pf-segs i[data-s=done]{background:var(--ps-good)}.pf-segs i[data-s=cur]{background:var(--ps-link)}
.pf-w{margin:2px 0 0;font:400 13px/1.4 var(--ps-font);color:var(--ps-ink-2)}
.pf-who{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:6px}
.pf-who li{display:flex;justify-content:space-between;gap:12px;font:400 12.5px/1.35 var(--ps-font);color:var(--ps-ink-2)}.pf-who b{font-weight:500;color:var(--ps-ink)}
.pf-brief{margin:14px 0 0;font:400 13px/1.5 var(--ps-font)}.pf-brief summary{cursor:pointer;color:var(--ps-ink);font-weight:500}.pf-brief p{white-space:pre-wrap;color:var(--ps-ink-2);margin:6px 0 0}
.pf-links{display:flex;gap:16px;margin:14px 0 0}
/* the top bar: CAS's flow (its section 61), mirrored */
.p-flow{display:flex;align-items:center;gap:4px;height:36px;box-sizing:border-box;padding:0 3px 0 0;border-radius:var(--ps-pill);background:var(--ps-fill);flex:0 1 auto;min-width:0}
.p-flow-at{display:flex;align-items:center;gap:10px;height:36px;padding:0 12px 0 14px;border:none;border-radius:var(--ps-pill);background:none;color:var(--ps-ink);cursor:pointer;min-width:0;font-family:var(--ps-font)}
.p-flow-at:hover{background:var(--ps-fill-h)}
.p-flow-segs{display:flex;align-items:center;gap:3px;flex:none}
.p-flow-segs i{display:block;width:12px;height:4px;border-radius:9999px;background:var(--ps-line)}
.p-flow-segs i[data-s="done"]{background:var(--ps-good)}
.p-flow-segs i[data-s="cur"]{background:var(--ps-link)}
.p-flow[data-state="ct"] .p-flow-segs i[data-s="cur"]{background:var(--ps-warn)}
.p-flow-t{display:flex;align-items:baseline;gap:8px;min-width:0;white-space:nowrap}
.p-flow-t b{flex:none;font:600 13.5px/1 var(--ps-font);letter-spacing:.01em}
.p-flow-t s{text-decoration:none;font:400 12.5px/1 var(--ps-font);color:var(--ps-ink-2);overflow:hidden;text-overflow:ellipsis}
.p-flow[data-state="none"] .p-flow-t b,.p-flow[data-state="find"] .p-flow-t b{font-weight:500;color:var(--ps-ink-2)}
.p-flow[data-state="find"] .p-flow-segs::before{content:'';width:12px;height:12px;box-sizing:border-box;border-radius:50%;border:2px solid var(--ps-line);border-top-color:var(--ps-link);animation:p-flow-spin .8s linear infinite}
@keyframes p-flow-spin{to{transform:rotate(360deg)}}
.p-flow-go{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px 0 14px;border:none;border-radius:var(--ps-pill);background:var(--ps-primary);color:var(--ps-primary-i);font:600 13.5px/1 var(--ps-font);letter-spacing:.01em;white-space:nowrap;cursor:pointer;flex:none}
.p-flow-go:hover{background:var(--ps-primary-h)}
.p-flow-fin{height:30px;padding:0 12px;border:none;border-radius:var(--ps-pill);background:transparent;color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-line);font:600 13.5px/1 var(--ps-font);white-space:nowrap;cursor:pointer;flex:none}
.p-flow-fin:hover{background:var(--ps-fill)}
.p-flow-fin:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.p-flow-gi{width:16px;height:16px;fill:currentColor;flex:none}
.p-flow-at:focus-visible,.p-flow-go:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.p-flow[data-state="find"] .p-flow-segs::before{animation:none}}
@media (max-width:1599px){.p-top:has(.p-flow) > .p-seg:not(.p-seg-mode){display:none}}
@media (max-width:1360px){.p-flow-t s{display:none}}
/* the step name never clips: the flow keeps its own width, and Preview gives up its word first */
.p-flow-at{flex:none}
@media (max-width:760px){.p-flow{order:6;flex:1 1 100%;justify-content:space-between}.p-flow-go{margin-left:auto}}
.p-flow[data-state="done"] .p-flow-segs i{background:var(--ps-good)}
.p-top:has(.p-flow-go) .p-share > .p-ghost{background:transparent;color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-line)}
.p-top:has(.p-flow-go) .p-share > .p-ghost:hover,.p-top:has(.p-flow-go) .p-share > .p-ghost[data-on]{background:var(--ps-fill);color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-line)}
/* the flow takes room the delivery trio's words had: below 1720 they are icons only (each
   names itself in its title), and the step's "with whom" goes before the step name */
@media (max-width:1720px){.p-top:has(.p-flow) .p-tgrp:not(.p-tgrp-h) > .p-ghost{font-size:0;gap:0;padding:0 11px;letter-spacing:0}}
@media (max-width:1600px){.p-top:has(.p-flow) .p-flow-t s{display:none}}
.p-top .p-flow{flex:none}
/* HOME: two doors — My turn and Start a post (2026-10-30) */
.pf-i{width:18px;height:18px;fill:currentColor;flex:none}
.p-br-mn:has(div[data-post-home]) .p-br-new{display:none}
.p-br-mn:has(.pp2) .p-sec-tpl{display:none}
.p-nav2 s.p-nav2-hot{background:var(--ps-accent);color:var(--ps-accent-i)}
.ph-host{font-family:var(--ps-font);color:var(--ps-ink)}
.p-br-mn:has(.pp2) .p-grid2{margin-left:50px}
@media (max-width:760px){.p-br-mn:has(.pp2) .p-grid2{margin-left:0}}
.ph-sw{display:inline-flex;gap:4px;padding:4px;margin:0 0 28px;border-radius:9999px;background:var(--ps-fill)}
.ph-sw button{display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 20px;border:0;border-radius:9999px;background:transparent;color:var(--ps-ink-2);font:600 14px/1 var(--ps-font);letter-spacing:.16px;cursor:pointer;transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease),color var(--ps-motion,.15s) var(--ps-ease,ease)}
.ph-sw button:hover{color:var(--ps-ink);background:var(--ps-fill-h)}
.ph-sw button[data-on],.ph-sw button[data-on]:hover{background:var(--ps-accent);color:var(--ps-accent-i)}
.ph-sw button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.ph-sw s{text-decoration:none;min-width:22px;height:22px;padding:0 7px;box-sizing:border-box;border-radius:9999px;background:var(--ps-primary);color:var(--ps-primary-i);font:600 12px/22px var(--ps-font);text-align:center;font-variant-numeric:tabular-nums}
.ph-sw button[data-on] s{background:var(--ps-accent-i);color:var(--ps-accent)}
.ph-room,.pp2{animation:phIn .32s cubic-bezier(.16,1,.3,1) both}
@keyframes phIn{from{opacity:.35;transform:translateY(8px)}}
.ph-g{margin:0 0 32px}
.ph-g h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;font:600 14px/1.3 var(--ps-font);color:var(--ps-ink)}
.ph-g h3 s{text-decoration:none;font:500 12px/1 var(--ps-font);color:var(--ps-ink-2);padding:4px 8px;border-radius:9999px;background:var(--ps-fill)}
.ph-q h3{color:var(--ps-ink-2)}
.ph-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.ph-r{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;column-gap:20px;padding:12px 14px 12px 12px;border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair);transition:opacity .22s ease,transform .32s cubic-bezier(.16,1,.3,1),box-shadow var(--ps-motion,.15s) var(--ps-ease,ease)}
.ph-r:hover{box-shadow:inset 0 0 0 1px var(--ps-line)}
.ph-r[data-me]{padding:14px 16px 14px 14px}
.ph-r[data-busy]{opacity:.7}
.ph-r[data-sent]{opacity:0;transform:translateX(28px)}
.ph-th{display:block;width:48px;aspect-ratio:3/4;padding:0;border:0;border-radius:6px;overflow:hidden;background:var(--ps-fill-h);cursor:pointer}
.ph-r[data-me] .ph-th{width:72px;border-radius:8px}
.ph-th img{width:100%;height:100%;object-fit:cover;display:block}
.ph-th:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.ph-t{display:grid;gap:6px;min-width:0}
.ph-t b{font:500 15px/1.3 var(--ps-font);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ph-r[data-me] .ph-t b{font-size:18px;letter-spacing:-.005em}
.ph-st{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;min-width:0;font:400 13px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.ph-sn{font-weight:500;color:var(--ps-ink)}
.ph-fr{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ph-segs{display:inline-flex;gap:3px}
.ph-segs i{width:14px;height:4px;border-radius:9999px;background:var(--ps-line)}
.ph-segs i[data-s=done]{background:var(--ps-good)}.ph-segs i[data-s=cur]{background:var(--ps-link)}
.ph-due{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font:500 13px/1 var(--ps-font);color:var(--ps-ink-2);font-variant-numeric:tabular-nums}
.ph-due::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--ps-dim)}
.ph-due[data-soon]{color:var(--ps-ink)}.ph-due[data-soon]::before{background:var(--ps-warn)}
.ph-due[data-late]{color:var(--ps-bad)}.ph-due[data-late]::before{background:var(--ps-bad)}
.ph-a{display:flex;align-items:center;gap:8px;justify-content:flex-end}
.ph-a button{height:36px;white-space:nowrap}
.ph-clear{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:16px;padding:20px 22px;border-radius:16px;background:var(--ps-fill)}
.ph-clear>.pf-i{width:28px;height:28px;padding:8px;border-radius:50%;background:var(--ps-good);fill:var(--ps-app)}
.ph-clear b{display:block;font:500 17px/1.3 var(--ps-font)}.ph-clear span{display:block;margin-top:2px;font:400 14px/1.45 var(--ps-font);color:var(--ps-ink-2)}
.ph-empty{display:grid;justify-items:start;gap:8px;max-width:560px;padding:26px 28px;border-radius:16px;background:var(--ps-fill)}
.ph-empty b{font:500 17px/1.3 var(--ps-font)}.ph-empty span{font:400 14px/1.5 var(--ps-font);color:var(--ps-ink-2)}.ph-empty button{margin-top:6px}
.ph-load li{height:96px;border-radius:16px;background:var(--ps-fill);animation:psPulse 1.4s ease-in-out infinite}
.ph-more{margin:12px 0 0 2px}
.ph-foot{display:flex;align-items:center;gap:18px;margin:4px 0 36px;font:400 12.5px/1 var(--ps-font);color:var(--ps-dim)}
.ph-foot span{margin-right:auto}
@media (prefers-reduced-motion:reduce){.ph-room,.pp2{animation:none}.ph-r{transition:none}}
@container (max-width:760px){
  .ph-r{grid-template-columns:auto minmax(0,1fr);row-gap:10px}
  .ph-due{grid-column:2}
  .ph-a{grid-column:1/-1;justify-content:stretch}.ph-a .ph-go{flex:1}
  .ph-r[data-me] .ph-th{width:56px}
  .ph-clear{grid-template-columns:auto minmax(0,1fr)}.ph-clear>button{grid-column:1/-1}
}
.ph-host,.pp-host{container-type:inline-size}

/* review fixes: one quiet Open, step colours as on Status, the switch row's meta, one foot */
.ph-bar{display:flex;align-items:center;flex-wrap:wrap;gap:12px 24px;margin:0 0 28px}
.ph-bar .ph-sw{margin:0}
.ph-g h3 .ph-meta{margin-left:auto;font-weight:400}
.ph-meta{display:flex;align-items:center;gap:18px;margin:0 0 0 auto;font:400 12.5px/1 var(--ps-font);color:var(--ps-dim)}
.ph-r .ph-open{background:transparent;color:var(--ps-ink-2);box-shadow:none}
.ph-r .ph-open:hover{background:var(--ps-fill);color:var(--ps-ink)}
.ph-segs[data-k=copy] i[data-s=cur]{background:var(--ps-warn)}
.ph-segs[data-k=ready] i{background:var(--ps-good)}
.p-br-mn:has(div[data-post-home] .ph-room) .p-sec-l{padding:32px 0 0 !important;margin-block:0 20px;border-top:1px solid var(--ps-hair);font:600 14px/1.3 var(--ps-font);color:var(--ps-ink-2);letter-spacing:0;text-transform:none}
.p-br-mn:has(.pp2) .p-c-car{left:auto;right:9px;top:9px;bottom:auto}
@container (max-width:760px){.ph-fr{white-space:normal}.ph-meta{margin:0;width:100%}}
/* the recents at Home's foot: a strip at queue scale — render and name, nothing from the library */
.p-br-mn:has(div[data-post-home] .ph-room) .p-grid2{display:flex;flex-wrap:wrap;gap:18px 16px;grid-template-columns:none}
.p-br-mn:has(div[data-post-home] .ph-room) .p-grid2 .p-c{width:140px;gap:8px;padding:0}
.p-br-mn:has(div[data-post-home] .ph-room) .p-grid2 .p-c-p{width:72px;border-radius:8px}
.p-br-mn:has(div[data-post-home] .ph-room) .p-grid2 .p-c-n{font:500 12.5px/1.3 var(--ps-font);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:normal}
.p-br-mn:has(div[data-post-home] .ph-room) .p-grid2 :is(.p-c-m,.p-c-tags,.p-c-b,.p-c-hint,.p-c-vars){display:none}
/* door two: three steps */
.pp2{list-style:none;margin:0 0 8px;padding:0;max-width:760px;font-family:var(--ps-font);color:var(--ps-ink)}
.pp2>li{position:relative;display:grid;grid-template-columns:32px minmax(0,1fr);column-gap:18px;padding:0 0 30px}
.pp2>li:not(:last-child)::before{content:'';position:absolute;left:15.5px;top:38px;bottom:6px;width:1px;background:var(--ps-line)}
.pp2-n{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--ps-fill-h);font:600 13px/1 var(--ps-font);font-variant-numeric:tabular-nums}
.pp2>li:focus-within .pp2-n{background:var(--ps-accent);color:var(--ps-accent-i)}
.pp2 h3{margin:5px 0 12px;font:600 15px/1.3 var(--ps-font)}
.pp2 h3 small{margin-left:6px;font:400 12.5px/1 var(--ps-font);color:var(--ps-ink-2)}
.pp2-name{display:block;width:100%;box-sizing:border-box;border:0;border-bottom:1px solid var(--ps-line);background:transparent;color:var(--ps-ink);font:500 clamp(24px,2.6vw,32px)/1.2 var(--ps-font);letter-spacing:-.01em;padding:2px 0 10px;outline:none;transition:border-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.pp2-name:focus{border-bottom-color:var(--ps-ink)}
.pp2-name::placeholder{color:var(--ps-dim)}
.pp2-due{display:inline-flex;align-items:center;gap:8px;height:36px;margin-top:14px;padding:0 8px 0 12px;border-radius:9999px;box-shadow:inset 0 0 0 1px var(--ps-line);font:500 13px/1 var(--ps-font);color:var(--ps-ink-2)}
.pp2-due:focus-within{box-shadow:inset 0 0 0 1px var(--ps-ink)}
.pp2-due input{border:0;background:transparent;color:var(--ps-ink);font:400 13.5px/1 var(--ps-font);height:32px;color-scheme:light dark;outline:none}
.pp2 textarea{display:block;width:100%;box-sizing:border-box;min-height:104px;resize:vertical;border:0;border-radius:14px;background:var(--ps-fill);color:var(--ps-ink);padding:14px 16px;font:400 15px/1.5 var(--ps-font)}
.pp2 textarea::placeholder{color:var(--ps-dim)}
.pp2 textarea:focus{outline:2px solid var(--ps-ink);outline-offset:2px}
.pp2-files{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}
.pp2-att{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px 0 10px;border:0;border-radius:9999px;background:transparent;box-shadow:inset 0 0 0 1px var(--ps-line);color:var(--ps-ink);font:600 13px/1 var(--ps-font);cursor:pointer}
.pp2-att:hover{background:var(--ps-fill)}
.pp2-f{display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 4px 0 12px;border-radius:9999px;background:var(--ps-fill);font:400 12.5px/1 var(--ps-font);max-width:240px}
.pp2-f>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pp2-f button{display:grid;place-items:center;width:24px;height:24px;border:0;border-radius:50%;background:none;color:var(--ps-ink-2);cursor:pointer}
.pp2-f button:hover{background:var(--ps-fill-h);color:var(--ps-ink)}
.pp2 p{margin:0;font:400 14px/1.5 var(--ps-font);color:var(--ps-ink-2);max-width:62ch}
.pp2 button:focus-visible,.pp2 input:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
/* Status */
.ps{font-family:var(--ps-font);color:var(--ps-ink)}
.ps-bar{display:flex;align-items:center;flex-wrap:wrap;gap:12px 16px;margin:0 0 20px}
.ps-sum{display:flex;align-items:baseline;gap:10px;margin-right:auto}.ps-sum b{font:500 18px/1 var(--ps-font)}.ps-sum span{font:400 13.5px/1 var(--ps-font);color:var(--ps-ink-2)}
.ps-at{font:400 12.5px/1 var(--ps-font);color:var(--ps-dim)}
.ps-f{width:auto}
.ps-cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;align-items:start}
.ps-col{display:grid;gap:10px;padding:14px;border-radius:16px;background:var(--ps-fill);min-width:0}
.ps-col h3{margin:0 0 2px;display:grid;grid-template-columns:auto 1fr auto;align-items:center;column-gap:8px;font:600 14px/1.3 var(--ps-font)}
.ps-col h3 i{width:8px;height:8px;border-radius:50%;background:var(--ps-dim)}
.ps-col[data-k=design] h3 i{background:var(--ps-link)}.ps-col[data-k=copy] h3 i{background:var(--ps-warn)}.ps-col[data-k=ready] h3 i{background:var(--ps-good)}
.ps-col h3 s{text-decoration:none;font:500 12px/1 var(--ps-font);color:var(--ps-ink-2);padding:4px 8px;border-radius:9999px;background:var(--ps-fill-h)}
.ps-col h3 small{grid-column:2/-1;font:400 12px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.ps-c{display:grid;grid-template-columns:54px minmax(0,1fr);gap:12px;width:100%;padding:10px;border:0;border-radius:12px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair);color:var(--ps-ink);text-align:left;cursor:pointer;font-family:var(--ps-font)}
.ps-c:hover{box-shadow:inset 0 0 0 1px var(--ps-line)}
.ps-c[data-me]{box-shadow:inset 0 0 0 2px var(--ps-link)}
.ps-c:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.ps-th{display:block;width:54px;aspect-ratio:3/4;border-radius:6px;overflow:hidden;background:var(--ps-fill-h)}
.ps-th img{width:100%;height:100%;object-fit:cover;display:block}
.ps-ct{display:grid;align-content:start;gap:4px;min-width:0}
.ps-ct b{font:500 14px/1.3 var(--ps-font);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ps-ct small{font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.ps-m{display:flex;flex-wrap:wrap;gap:4px 10px;font:400 12px/1.3 var(--ps-font);color:var(--ps-dim)}
.ps-due[data-late]{color:var(--ps-bad);font-weight:500}
.ps-you{justify-self:start;margin-top:2px;padding:3px 8px;border-radius:9999px;background:var(--ps-accent);color:var(--ps-accent-i);font:600 11.5px/1 var(--ps-font)}
.ps-none{margin:4px 2px;font:400 12.5px/1.4 var(--ps-font);color:var(--ps-dim)}
.ps-empty{display:grid;justify-items:start;gap:8px;max-width:520px;padding:28px;border-radius:16px;background:var(--ps-fill)}
.ps-empty b{font:500 17px/1.3 var(--ps-font)}.ps-empty span{font:400 14px/1.5 var(--ps-font);color:var(--ps-ink-2)}.ps-empty button{margin-top:6px}
.ps-load{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.ps-load i{height:180px;border-radius:16px;background:var(--ps-fill);animation:psPulse 1.4s ease-in-out infinite}
@keyframes psPulse{50%{opacity:.5}}
@media (prefers-reduced-motion:reduce){.ps-load i{animation:none}}
@container (max-width:1000px){.ps-cols{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:560px){.ps-cols{grid-template-columns:1fr}}
[data-post-status]{container-type:inline-size}
/* performance marketing in OPS: Status only */
html[data-acc-lim] .p-br-sb .p-nav2:not(.p-nav2-rev),html[data-acc-lim] .p-br-sb .p-ws,html[data-acc-lim] .p-br-sb .p-sec-l0,html[data-acc-lim] .p-br-sb .p-sbn-sep,html[data-acc-lim] .p-br-sb .p-sbf,html[data-acc-lim] .p-br-new,html[data-acc-lim] .p-br-alt,html[data-acc-lim] .p-br-sep{display:none !important}
/* ── HOME TAKES CAS'S DESIGN (2026-10-30, /impeccable — "grab the design elements from CAS") ──
   · Start a post is CAS's brief sheet: the name is the headline, the due date one chip under it,
     the brief the one big card with its files attached to the foot, then the templates.
   · The My turn | Start a post switch is CAS's .p-tabs track (40px), not a second, bigger one.
   · A row is CAS's audience card: the lifted card fill, a hairline that firms on hover. */
.pp3{display:flex;flex-direction:column;gap:26px;max-width:none;padding:6px 0 28px;font-family:var(--ps-font);color:var(--ps-ink);animation:phIn .32s cubic-bezier(.16,1,.3,1) both}
.pp3-namew{display:block}
.pp3-name{display:block;width:100%;box-sizing:border-box;margin:0;padding:2px 0 12px;border:none;border-bottom:1px solid var(--ps-line);border-radius:0;background:none;color:var(--ps-ink);font:400 clamp(30px,3.4vw,46px)/1.12 var(--ps-font);letter-spacing:-.028em;outline:none;transition:border-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.pp3-name::placeholder{color:var(--ps-dim)}
.pp3-name:hover{border-bottom-color:var(--ps-ink-2)}
.pp3-name:focus{border-bottom-color:var(--ps-ink)}
.pp3-q{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.pp3-flow{display:grid;grid-template-columns:repeat(2,minmax(0,220px));gap:8px}
.pp3-flow button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:11px 14px;border:none;border-radius:14px;background:var(--ps-fill);color:var(--ps-ink);box-shadow:inset 0 0 0 1px var(--ps-line);cursor:pointer;text-align:left}
.pp3-flow button b{font:600 14px/1.2 var(--ps-font)}
.pp3-flow button span{font:400 12.5px/1.3 var(--ps-font);color:var(--ps-ink-2)}
.pp3-flow button:hover{background:var(--ps-fill-h)}
.pp3-flow button[data-on]{background:var(--ps-accent);color:var(--ps-accent-i);box-shadow:none}
.pp3-flow button[data-on] span{color:var(--ps-accent-i)}
.pp3-flow button:focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
@media (max-width:520px){.pp3-flow{grid-template-columns:1fr 1fr}}
.pp3-chip{display:inline-flex;align-items:center;gap:8px;height:40px;box-sizing:border-box;padding:0 14px 0 12px;border-radius:9999px;background:var(--ps-fill);color:var(--ps-ink-2);transition:background-color var(--ps-motion,.15s) var(--ps-ease,ease)}
.pp3-chip .pf-i{width:18px;height:18px}
.pp3-due{cursor:text}
.pp3-due:hover{background:var(--ps-fill-h)}
.pp3-due:focus-within{outline:2px solid var(--ps-ink);outline-offset:2px}
.pp3-cht{font:500 13px/1 var(--ps-font);color:var(--ps-ink-2);white-space:nowrap}
.pp3-due input{width:122px;height:100%;padding:0;border:none;background:none;outline:none;color:var(--ps-ink);font:400 14px/1 var(--ps-font)}
.pp3-due input::-webkit-calendar-picker-indicator{opacity:.6;cursor:pointer}
:root:not([data-theme="light"]) .pp3-due input{color-scheme:dark}
.pp3-where{background:none;box-shadow:inset 0 0 0 1px var(--ps-hair);font:400 13px/1 var(--ps-font);color:var(--ps-ink-2);min-width:0}
.pp3-where span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pp3-bl{display:block;margin:0 0 10px;font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.pp3-bl small{margin-left:6px;font:400 12.5px/1 var(--ps-font);color:var(--ps-dim)}
.pp3-sheet{border-radius:16px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line);overflow:hidden;transition:box-shadow var(--ps-motion,.15s) var(--ps-ease,ease)}
.pp3-sheet:focus-within{box-shadow:inset 0 0 0 1px var(--ps-ink-2)}
.pp3-sheet textarea{display:block;width:100%;box-sizing:border-box;min-height:200px;margin:0;padding:18px 20px;border:none;background:none;outline:none;resize:vertical;color:var(--ps-ink);font:400 16px/1.6 var(--ps-font)}
.pp3-sheet textarea::placeholder{color:var(--ps-dim)}
.pp3-files{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid var(--ps-hair);background:var(--ps-card-h)}
.pp3-add{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px 0 10px;border:none;border-radius:9999px;background:none;color:var(--ps-ink-2);font:500 13px/1 var(--ps-font);cursor:pointer}
.pp3-add:hover{background:var(--ps-fill);color:var(--ps-ink)}
.pp3-add .pf-i{width:18px;height:18px}
.pp3-fc{display:inline-flex;align-items:center;gap:6px;max-width:100%;height:34px;box-sizing:border-box;padding:0 4px 0 12px;border-radius:9999px;background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-hair)}
.pp3-fc b{min-width:0;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12.5px/1 var(--ps-font);color:var(--ps-ink)}
.pp3-fc button{display:grid;place-items:center;width:26px;height:26px;padding:0;border:none;border-radius:50%;background:none;color:var(--ps-dim);cursor:pointer}
.pp3-fc button:hover{background:var(--ps-fill);color:var(--ps-ink)}
.pp3-fc .pf-i{width:16px;height:16px}
.pp3-th{display:grid;gap:4px;margin-top:4px}
.pp3-th b{font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.pp3-th span{font:400 13px/1.45 var(--ps-font);color:var(--ps-dim);max-width:62ch}
.pp3 :focus-visible{outline:2px solid var(--ps-ink);outline-offset:2px}
.pp3-sheet textarea:focus-visible,.pp3 .pp3-name:focus-visible{outline:none}
.p-br-mn:has(.pp3) .p-sec-tpl{display:none}
.p-br-mn:has(.pp3) .p-c-car{left:auto;right:9px;top:9px;bottom:auto}
@media (max-width:600px){.pp3-where{flex-basis:100%}.pp3-sheet textarea{min-height:150px}}
@media (prefers-reduced-motion:reduce){.pp3{animation:none}.pp3-name,.pp3-chip,.pp3-sheet{transition:none}}
/* the switch: CAS's .p-tabs proportions */
.ph-bar{margin:4px 0 28px}
.ph-sw{padding:3px;gap:2px}
.ph-sw button{height:34px;padding:0 16px;font:600 13.5px/1 var(--ps-font)}
.ph-sw .pf-i{width:16px;height:16px}
/* a row is CAS's audience card */
.ph-r{background:var(--ps-card-h);box-shadow:inset 0 0 0 1px var(--ps-hair)}
.ph-r:hover{box-shadow:inset 0 0 0 1px var(--ps-line)}
:root[data-theme="light"] .ph-r{background:var(--ps-card);box-shadow:inset 0 0 0 1px var(--ps-line)}
.ph-g h3{font:500 13px/1.2 var(--ps-font);color:var(--ps-ink-2)}
.ph-g:first-child h3{color:var(--ps-ink)}
.ph-g h3 s{font:500 12px/1 var(--ps-font);padding:3px 8px}
/* the recents under My turn take CAS's heading: a hairline, then "Pick up where you left off" */
.p-br-mn:has(div[data-post-home] .ph-room) .p-sec-rec{font:500 13px/1.2 var(--ps-font) !important;color:var(--ps-ink-2)}

`;
  const st = document.createElement('style'); st.id = 'pf-css'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
