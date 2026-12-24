/* access.js — who may use the Campaign Ads Studio, and what each of them sees (2026-10-30).
 *
 * The sign-in screen, the role gate and the admin panel. Both studios; loaded in <head> after
 * share-link.js. The decisions live on the server (api/share.py, op=acc*): the page sends its
 * Google access token and the server asks Google whose it is, then answers with that person's
 * role. Nothing here is trusted for identity. Roles:
 *
 *   admin     the one person named by ACCESS_ADMIN in the deployment: everything, plus Access
 *   designer  the whole studio
 *   pm        performance marketing: Home's campaign setup (File as ticket only) and Status
 *
 * OFF unless the server says it is on (ACCESS_ADMIN set). A review link (#share=) opens without
 * signing in, because the link is already its own key. A file opened from the disk with no way
 * to reach the server opens as before; the website with no answer fails CLOSED.
 *
 * Everything drawn here is plain DOM outside React: the gate (#acx), the preview
 * bar (.acx-bar) and the admin panel, which fills the empty [data-acc-admin] host the shell renders
 * for the Access view.
 */
(function () {
  'use strict';
  // BOTH STUDIOS since OPS's posts (2026-10-30). Each studio decides what a role sees in it.
  const CAS = /Campaign Studio/.test(decodeURIComponent(location.pathname));
  // THE LANDING PAGE (index.html, <html data-acc-home>) runs this file too, for the admin's
  // Access panel: no gate, no hiding, a sign-in only from a click, and Preview as opens a studio.
  const HOME = document.documentElement.hasAttribute('data-acc-home');
  if (!CAS && !HOME && !/Organic Studio/.test(decodeURIComponent(location.pathname))) return;

  // The content team is two roles, one per language: cten approves English copy, ctar the
  // Arabic translation. Both read as 'ct' everywhere else (role() below); 'ct' itself is the
  // older role and approves either. THE DIGITAL MARKETING TEAM (dmt, 2026-11-09, by request) runs
  // the same campaigns as the Meta ads on email, SMS and WhatsApp: its own name and its own
  // column under Roles, and 'pm' everywhere else — its home, queue, ad set link and downloads.
  const ROLE = { admin: 'Admin', designer: 'Designer', pm: 'Performance marketing', dmt: 'Digital Marketing Team', smm: 'Social media manager', ct: 'Content team',
                 cten: 'Content team · English', ctar: 'Content team · Arabic', ai: 'AI Engineers' };
  const SEGL = { designer: 'Designer', smm: 'Social media', cten: 'Copy · English', ctar: 'Copy · Arabic', ct: 'Content team', pm: 'Performance', dmt: 'Digital', ai: 'AI Engineers' };
  const ROLE_SUB = {
    designer: 'Both studios: design, export, Status',
    pm: 'Set up campaigns as tickets, and follow them on All work',
    dmt: 'Run campaigns on email, SMS and WhatsApp: file tickets, download the finished ads',
    smm: 'Draft organic posts in OPS and send them to a designer',
    ct: 'Check the copy of posts, and of campaigns through their links',
    cten: 'Check the English copy of posts and campaigns',
    ctar: 'Check the Arabic translation of campaigns',
    ai: 'The engine page: how PDS is built, every commit and deployment, live'
  };
  // AI ENGINEERS (ai, 2026-11-18, by request) open the engine page (capability 'arch'). TEAM ROLES
  // THE ADMIN NAMES (x-<slug>, same day): typed under Let in as when a request fits no team; they
  // start with no capability and get theirs under Roles. Their names come with the role map
  // (perms._names) and are merged into the lists below by names().
  const ROLES = ['designer', 'smm', 'cten', 'ctar', 'pm', 'dmt', 'ai'];
  const WANT = { designer: ['Design', 'Designer'], smm: ['Draft organic posts', 'Social media manager'], cten: ['Check English copy', 'Content team · English'],
                 ctar: ['Check Arabic copy', 'Content team · Arabic'], ct: ['Check copy', 'Content team'], pm: ['File campaigns', 'Performance marketing'],
                 dmt: ['Email, SMS and WhatsApp', 'Digital Marketing Team'], ai: ['Check the PDS architecture', 'AI Engineers'] };
  // WHAT EACH ROLE OPENS (2026-11-03, by request): the admin edits it under Access › Roles; the
  // server keeps it (acc:perms) and sends it with every sign-in. These are its defaults, and
  // what a page uses before the server has answered. The admin has everything; ct (the older
  // either-language content role) has a copy capability when either language's role has it.
  const PERM_ROLES = ['designer', 'smm', 'cten', 'ctar', 'pm', 'dmt', 'ai'];
  const PERMS0 = { 'design-cas': ['designer'], 'design-ops': ['designer'], tickets: ['designer', 'pm', 'dmt'], 'view-adsets': ['ai'], posts: ['designer', 'smm'], 'copy-en': ['cten'], 'copy-ar': ['ctar'], arch: ['ai'] };
  const CAPS = [
    ['design-cas', 'Design campaign ads', 'Open and edit projects in the Campaign Ads Studio'],
    ['design-ops', 'Design organic posts', 'Open and edit posts in the Organic Post Studio'],
    ['tickets', 'File campaign tickets', 'Start a campaign for the designers'],
    ['view-adsets', 'View ad sets', 'See every campaign on All work, its steps and its activity. Nothing to edit or download'],
    ['posts', 'Draft organic posts', 'Start a post for the designers'],
    ['copy-en', 'Approve English copy', 'Picked to check the words before anything goes out'],
    ['copy-ar', 'Approve the Arabic translation', 'Picked to check the Arabic version of campaigns'],
    ['arch', 'See the engine', 'How PDS is built, every commit and every deployment, live']
  ];
  const CUSTOM = k => /^x-[a-z0-9-]+$/.test(String(k || ''));
  let namesAt = '';
  // the admin's named roles, from the role map: labels, Roles columns, Let in as and Preview as
  function names(p) {
    const n = (p && p._names && typeof p._names === 'object') ? p._names : null, key = n ? JSON.stringify(n) : '';
    if (!n || key === namesAt) return;
    namesAt = key;
    [ROLES, PERM_ROLES].forEach(l => { for (let i = l.length - 1; i >= 0; i--) if (CUSTOM(l[i]) && !n[l[i]]) l.splice(i, 1); });
    Object.keys(n).sort().forEach(k => {
      if (!CUSTOM(k)) return;
      ROLE[k] = SEGL[k] = String(n[k]); ROLE_SUB[k] = 'A team role you named: it opens only what Roles gives it';
      if (ROLES.indexOf(k) < 0) ROLES.push(k);
      if (PERM_ROLES.indexOf(k) < 0) PERM_ROLES.push(k);
    });
  }
  const LS_PERMS = 'provident-acc-perms';
  const roleWord = r => ({ pm: 'performance marketing', designer: 'a designer', smm: 'a social media manager', ct: 'the content team',
                           cten: 'the content team (English)', ctar: 'the content team (Arabic)' }[r] || r);
  const LS_VIEWAS = 'provident-acc-viewas', LS_LINK = 'provident-acc-link';
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
               set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const D = () => window.providentDrive;
  // StudioBase is a class, so it is never on window: asked there, every address sent these calls to its own origin (2026-11-24). The office server answers them itself since 2026-11-26
  const base = () => (typeof StudioBase !== 'undefined' && StudioBase.shareBase ? StudioBase.shareBase() : '') + '/api/share?op=';
  const initials = (n, e) => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return ((w.length ? (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')) : String(e || '?')[0]) || '?').toUpperCase(); };
  // GOOGLE ACCOUNT PHOTOS (2026-11-11, by request): each person's photo where their initials were.
  // The server keeps the photo Google reports at each sign-in (accme, acclist, accteam carry it);
  // this page remembers them by email and by name (the step logs keep names only), and a photo
  // that will not load falls back to the initials.
  const LS_PH = 'provident-photos';
  const PH = (() => { try { return JSON.parse(localStorage.getItem(LS_PH) || '{}') || {}; } catch (e) { return {}; } })();
  const phNote = list => {
    let ch = false;
    (list || []).forEach(u => { if (!u || !u.photo || !/^https:\/\//.test(u.photo)) return;
      [u.email && String(u.email).toLowerCase(), u.name && 'n:' + String(u.name).trim().toLowerCase()].forEach(k => { if (k && PH[k] !== u.photo) { PH[k] = u.photo; ch = true; } }); });
    if (ch) { try { localStorage.setItem(LS_PH, JSON.stringify(PH)); } catch (e) {} document.dispatchEvent(new CustomEvent('provident-photos')); }
  };
  const photoOf = (n, e) => (e && PH[String(e).toLowerCase()]) || (n && PH['n:' + String(n).trim().toLowerCase()]) || '';
  // the inside of an avatar circle: the photo, or the initials
  const avIn = (n, e, ini) => { const t = esc(ini || initials(n, e)), u = photoOf(n, e);
    return u ? '<img class="acx-ph" src="' + esc(u) + '" alt="" referrerpolicy="no-referrer" data-i="' + t + '" onerror="this.parentNode.textContent=this.dataset.i">' : t; };
  const when = t => {
    if (!t) return '';
    const d = new Date(t), now = new Date(), m = Math.round((now - d) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return 'today, ' + time;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'yesterday, ' + time;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ', ' + time;
  };

  // ── icons: Material Symbols Rounded, wght 300 (the studio's family) ─────────────────────
  const P = {
    help: 'M508.5-267.21q11.81-11.83 11.81-28.97 0-17.13-11.83-28.94-11.83-11.8-28.96-11.8-17.13 0-28.94 11.83-11.81 11.83-11.81 28.96 0 17.13 11.83 28.94 11.83 11.8 28.96 11.8 17.13 0 28.94-11.82ZM480.07-100q-78.84 0-148.21-29.92t-120.68-81.21q-51.31-51.29-81.25-120.63Q100-401.1 100-479.93q0-78.84 29.92-148.21t81.21-120.68q51.29-51.31 120.63-81.25Q401.1-860 479.93-860q78.84 0 148.21 29.92t120.68 81.21q51.31 51.29 81.25 120.63Q860-558.9 860-480.07q0 78.84-29.92 148.21t-81.21 120.68q-51.29 51.31-120.63 81.25Q558.9-100 480.07-100Zm-.07-60q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Zm3.24-171.23q27.68 0 47.91 17.43 20.24 17.43 20.24 43.57 0 22-12.93 39.38-12.92 17.39-29.54 32.39-21.78 19.32-38.35 42.51-16.57 23.18-17.72 51.64-.39 10.93 7.69 18.31 8.08 7.38 18.84 7.38 11.54 0 19.54-7.69t10.23-18.84q4-20.62 17.04-36.73 13.04-16.12 28.25-30.65 21.87-21.32 38.17-46.48 16.31-25.17 16.31-56.14 0-47.54-37.46-78.12Q534-703.84 484-703.84q-35.69 0-67.31 15.8-31.61 15.81-49.23 46.12-5.46 9.31-3.5 19.59 1.95 10.29 10.55 15.62 10.95 6.09 22.49 3.48 11.54-2.62 19.61-13.15 12.16-15.77 29.43-25.31t37.2-9.54Z',
    logout: 'M212.31-140Q182-140 161-161q-21-21-21-51.31v-535.38Q140-778 161-799q21-21 51.31-21h238.08q12.76 0 21.38 8.62 8.61 8.61 8.61 21.38t-8.61 21.38q-8.62 8.62-21.38 8.62H212.31q-4.62 0-8.46 3.85-3.85 3.84-3.85 8.46v535.38q0 4.62 3.85 8.46 3.84 3.85 8.46 3.85h238.08q12.76 0 21.38 8.62 8.61 8.61 8.61 21.38t-8.61 21.38q-8.62 8.62-21.38 8.62H212.31Zm492.38-310H393.85q-12.77 0-21.39-8.62-8.61-8.61-8.61-21.38t8.61-21.38q8.62-8.62 21.39-8.62h310.84l-76.92-76.92q-8.31-8.31-8.5-20.27-.19-11.96 8.5-21.27 8.69-9.31 21.08-9.62 12.38-.3 21.69 9l123.77 123.77q10.84 10.85 10.84 25.31 0 14.46-10.84 25.31L670.54-310.23q-8.92 8.92-21.19 8.81-12.27-.12-21.58-9.43-8.69-9.3-8.38-21.38.3-12.08 9-20.77l76.3-77Z',
    check: 'm382-354 339.38-339.38q8.93-8.93 21.2-9.12 12.27-.19 21.58 9.12 9.3 9.3 9.3 21.38 0 12.08-9.3 21.39L407.31-294.15q-10.85 10.84-25.31 10.84-14.46 0-25.31-10.84L195.85-455q-8.93-8.92-8.81-21.19.11-12.27 9.42-21.58 9.31-9.31 21.39-9.31 12.07 0 21.38 9.31L382-354Z',
    eye: 'M480.09-336.92q62.76 0 106.79-43.93 44.04-43.92 44.04-106.68 0-62.76-43.93-106.8-43.92-44.03-106.68-44.03-62.77 0-106.8 43.92-44.03 43.93-44.03 106.69 0 62.76 43.92 106.79 43.93 44.04 106.69 44.04ZM480-392q-38 0-64.5-26.5T389-483q0-38 26.5-64.5T480-574q38 0 64.5 26.5T571-483q0 38-26.5 64.5T480-392Zm.11 172q-129.96 0-237.38-71.08-107.42-71.07-164.27-189.38-3-5.39-4.5-11.06-1.5-5.67-1.5-11.99 0-6.33 1.5-12 1.5-5.67 4.5-11.06 56.85-118.31 164.16-189.38 107.3-71.07 237.27-71.07 129.96 0 237.38 71.07 107.42 71.07 164.27 189.38 3 5.39 4.5 11.06 1.5 5.67 1.5 12 0 6.32-1.5 11.99t-4.5 11.06q-56.85 118.31-164.16 189.38Q610.08-220 480.11-220Z',
    back: 'M376.23-450 590.85-235.38q8.92 8.92 8.8 21.19-.11 12.27-9.42 21.58-9.31 8.69-21.38 9-12.08.3-21.39-9L328.23-411.85q-5.61-5.61-7.92-11.84-2.31-6.23-2.31-13.46t2.31-13.46q2.31-6.24 7.92-11.85l219.23-219.23q8.3-8.31 20.88-8.5 12.58-.19 21.89 8.5 9.31 9.31 9.31 21.69 0 12.38-9.31 21.69L376.23-450Z',
    person: 'M480-492.31q-57.75 0-98.87-41.12Q340-574.56 340-632.31q0-57.75 41.13-98.87 41.12-41.13 98.87-41.13 57.75 0 98.87 41.13Q620-690.06 620-632.31q0 57.75-41.13 98.88-41.12 41.12-98.87 41.12ZM180-247.69v-28.16q0-29.38 15.96-54.42 15.96-25.04 42.66-38.5 59.3-29.07 119.65-43.61 60.35-14.54 121.73-14.54t121.73 14.54q60.35 14.54 119.65 43.61 26.7 13.46 42.66 38.5Q780-305.23 780-275.85v28.16q0 25.3-17.73 43.04-17.73 17.73-43.04 17.73H240.77q-25.31 0-43.04-17.73Q180-222.39 180-247.69Z',
    shield: 'M480-114.23q-6.46 0-12.69-1-6.23-1-12.08-3Q320-163.08 240-286.35q-80-123.27-80-266.11v-181.46q0-22.82 13.13-41.04 13.14-18.21 33.95-26.27l227.69-85q12.84-4.62 25.23-4.62 12.39 0 25.23 4.62l227.69 85q20.81 8.06 33.95 26.27Q800-756.74 800-733.92v181.46q0 142.84-80 266.11-80 123.27-214.31 168.12-5.85 2-12.08 3-6.23 1-12.69 1Z',
    send: 'M792.15-449.08 175.38-189.39q-18.07 7.23-33.73-3.11Q126-202.85 126-221.92v-516.16q0-19.07 15.65-29.42 15.66-10.34 33.73-3.11l616.77 259.69q22.31 9.85 22.31 30.92 0 21.08-22.31 30.92ZM186-264l474-196-474-196v139.23L428.31-480 186-420.77V-264Zm0 0v-392 392Z',
    plus: 'M450-450H230q-12.75 0-21.37-8.63-8.63-8.63-8.63-21.38 0-12.76 8.63-21.37Q217.25-510 230-510h220v-220q0-12.75 8.63-21.37 8.63-8.63 21.38-8.63 12.76 0 21.37 8.63Q510-742.75 510-730v220h220q12.75 0 21.37 8.63 8.63 8.63 8.63 21.38 0 12.76-8.63 21.37Q742.75-450 730-450H510v220q0 12.75-8.63 21.37-8.63 8.63-21.38 8.63-12.76 0-21.37-8.63Q450-217.25 450-230v-220Z',
    close: 'M480-437.85 277.08-234.92q-8.31 8.3-20.89 8.5-12.57.19-21.27-8.5-8.69-8.7-8.69-21.08 0-12.38 8.69-21.08L437.85-480 234.92-682.92q-8.3-8.31-8.5-20.89-.19-12.57 8.5-21.27 8.7-8.69 21.08-8.69 12.38 0 21.08 8.69L480-522.15l202.92-202.93q8.31-8.3 20.89-8.5 12.57-.19 21.27 8.5 8.69 8.7 8.69 21.08 0 12.38-8.69 21.08L522.15-480l202.93 202.92q8.3 8.31 8.5 20.89.19 12.57-8.5 21.27-8.7 8.69-21.08 8.69-12.38 0-21.08-8.69L480-437.85Z',
    refresh: 'M480-160q-133.85 0-226.92-93.08Q160-346.15 160-480t93.08-226.92Q346.15-800 480-800q71.69 0 133.85 29.31 62.15 29.31 106.15 82.38V-770q0-12.77 8.62-21.38Q737.23-800 750-800t21.38 8.62Q780-782.77 780-770v192.31q0 15.36-10.39 25.75-10.4 10.4-25.76 10.4H551.54q-12.77 0-21.39-8.61-8.61-8.62-8.61-21.39 0-12.77 8.61-21.38 8.62-8.62 21.39-8.62h137.69q-35.08-57.08-91.96-90.77Q540.38-740 480-740q-108.33 0-184.17 75.79Q220-588.42 220-480.13q0 108.28 75.83 184.21Q371.67-220 480-220q73.38 0 135.65-38.08 62.27-38.07 95.66-102.38 6.23-10.92 17.73-15.73 11.5-4.81 23.04-.73 12.3 4.07 17.11 15.8 4.81 11.74-1.42 22.27-40.69 79.31-115.61 128.08Q577.23-160 480-160Z'
  };
  const ic = (k, cls) => '<svg class="acx-i' + (cls ? ' ' + cls : '') + '" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + P[k] + '"/></svg>';
  const GOOGLE_G = '<svg class="acx-g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  // ── state ────────────────────────────────────────────────────────────────────────────────
  const A = {
    on: null,          // the server's answer: is sign-in switched on here
    me: null,          // { email, name, role, status, admin, note, want, first, last }
    phase: 'check',    // check | signin | busy | pending | declined | outside | error | in
    err: '', door: false, domain: 'providentestate.com',
    host: null, list: null, listErr: '', tab: 'req', listBusy: false, noteSent: false
  };
  // PREVIEW AS A ROLE, OR AS ONE PERSON (2026-11-04, by request): the value is the role, or
  // 'role|email|name' — then the queue, "Waits on you" and the board are judged for that person's
  // email (now().email), as they see them. Server calls still go as the admin.
  // (a link's tab knows the account only quietly, A.quiet: the admin's preview carries there too)
  const viewRaw = () => ((A.me && A.me.admin) || (A.quiet && A.quiet.admin && A.quiet.status === 'active') ? ss.get(LS_VIEWAS) : null);
  const viewAs = () => { const v = viewRaw(); return v ? v.split('|')[0] : null; };
  const viewWho = () => { const v = viewRaw(), p = v ? v.split('|') : []; return p.length > 2 && p[1] ? { email: p[1], name: p.slice(2).join('|') } : null; };
  const rawRole = () => (A.phase === 'in' && A.me ? (viewAs() || A.me.role) : null);
  const fam = r => (r === 'cten' || r === 'ctar' ? 'ct' : r === 'dmt' ? 'pm' : r);
  const role = () => fam(rawRole());
  const perms = () => {
    let p = (A.me && A.me.perms) || (A.list && A.list.perms) || (A.quiet && A.quiet.perms) || A.teamPerms || null;
    if (!p) { try { p = JSON.parse(localStorage.getItem(LS_PERMS) || 'null'); } catch (e) {} }
    names(p);
    return Object.assign({}, PERMS0, p || {});
  };
  // can(cap[, raw role]): the admin (not previewing) has everything
  const can = (cap, r) => {
    if (r === undefined) { if (A.me && A.me.admin && A.phase === 'in' && !viewAs()) return true; r = rawRole(); }
    if (r === 'admin') return true;
    const p = perms(), l = p[cap] || [];
    return l.indexOf(r) >= 0 || (r === 'ct' && (cap === 'copy-en' || cap === 'copy-ar') && (l.indexOf('cten') >= 0 || l.indexOf('ctar') >= 0));
  };
  // which copy this person approves: 'en', 'ar', or null (either). A review link's tab is never
  // gated, so there the account is looked up quietly (A.quiet) when Google is already signed in.
  const copyLang = () => { const r = rawRole() || viewAs() || (A.quiet && A.quiet.status === 'active' ? A.quiet.role : null);
    return r === 'cten' ? 'en' : r === 'ctar' ? 'ar' : null; };
  // VIEW AD SETS (2026-11-18, by request): a role that takes no part in a campaign (the roles the
  // admin names, AI Engineers, social media) follows it without touching it. Designers,
  // performance marketing and the content team have their own ad set views (OWN_VIEW) and are
  // not changed by any of this. sees(k): does this role have campaigns ('cas') or posts ('ops')
  // on Home and Status at all; viewOnly(): an ad set's page is read-only for it — no step, no
  // setting, no download, no way into the studio (share-link.js draws it so and refuses the rest).
  const OWN_VIEW = ['designer', 'admin', 'pm', 'ct'];
  const viewOnly = () => { const r = role(); return !!r && OWN_VIEW.indexOf(r) < 0 && !can('design-cas'); };
  const sees = k => { const r = role(), own = OWN_VIEW.indexOf(r) >= 0;
    if (!r) return true;
    if (k === 'cas') return own || can('design-cas') || can('tickets') || can('view-adsets');
    return r === 'pm' ? false : own || r === 'smm' || can('design-ops') || can('posts') || can('copy-en') || can('copy-ar'); };
  // LIMITED in this studio: CAS is the designer's (and the admin's); performance marketing, the
  // social media manager and the content team get Home's setup and Status there. OPS is open to
  // all but performance marketing, which gets OPS's Status only.
  // The home page (index.html) carries CAS's Status and setup, so CAS's limits apply there.
  // AI Engineers and the roles the admin names (2026-11-18) are limited like performance marketing
  // unless Roles lets them design in this studio
  const lim = () => { const r = role(); if (!r) return false;
    if (['designer', 'pm', 'smm', 'ct', 'admin'].indexOf(r) < 0) return !can(CAS || HOME ? 'design-cas' : 'design-ops');
    return CAS || HOME ? ['pm', 'smm', 'ct'].indexOf(r) >= 0 : r === 'pm'; };
  // NOT THIS STUDIO AT ALL (2026-10-30, by request): the social media manager works in OPS only
  // and sees nothing of CAS — signed in, CAS shows a page that sends them to OPS
  // since Roles (2026-11-03): a designer or social media manager whose role cannot design
  // campaign ads is kept out of CAS the same way
  const blocked = () => CAS && (role() === 'designer' || role() === 'smm') && !can('design-cas');
  // where a role's studio opens: the content team's CAS is its copy requests on All work
  const only = () => { const r = role(); return CAS && r === 'ct' ? 'rev' : !CAS && r === 'pm' ? 'rev' : null; };
  const OPS_FILE = 'Provident Organic Studio.dc.html';
  const opsHref = () => location.href.replace(/[^/]*$/, encodeURIComponent(OPS_FILE)).replace(/#.*$/, '');

  // A review link (#share=) is its own key: it opens without signing in, and so does every
  // reload in the tab it opened.
  const viaLink = () => /(^|[#&])share=/.test(location.hash) || ss.get(LS_LINK) === '1';
  if (/(^|[#&])share=/.test(location.hash)) ss.set(LS_LINK, '1');
  const gated = () => !HOME && !viaLink();

  // Hide the studio before it paints; the gate takes over once the body exists.
  if (gated()) document.documentElement.classList.add('acx-hold');

  // ── the server ───────────────────────────────────────────────────────────────────────────
  // THE DOOR IN FRONT OF THE SERVER (2026-12-24): ngrok asks for a Provident Google account before any
  // request reaches PDS. Once that sign-in runs out every call is sent on to Google, which a script
  // sees only as a redirect it may not follow. Only loading the page again opens the door, so the
  // gates say that (A.door) instead of "check the connection" or, on the home, an empty role.
  const DOOR = 'Your sign-in to PDS has ended. Sign in again to carry on.', DOWN = 'The studio could not reach its access check. Check the connection and try again.';
  const shut = r => (A.door = !!r && r.type === 'opaqueredirect');
  async function post(op, body) {
    const d = D(); const tok = d && d.tok && d.tok.at;
    const r = await fetch(base() + op, { method: 'POST', cache: 'no-store', redirect: 'manual', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ tok }, body || {})) });
    if (shut(r)) throw new Error(DOOR);
    let j = {}; try { j = await r.json(); } catch (e) {}
    // refused by something that is not PDS (its own answers always carry words): is it the door?
    if (!r.ok && !j.error) { await status(); if (A.door) throw new Error(DOOR); }
    if (!r.ok) { const e = new Error(j.error || 'The access check answered HTTP ' + r.status + '.'); e.code = r.status; throw e; }
    return j;
  }
  async function status() {
    try {
      const r = await fetch(base() + 'accstatus', { cache: 'no-store', redirect: 'manual' });
      if (shut(r)) throw new Error(DOOR);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); if (j.domain) A.domain = j.domain;
      return !!j.on;
    } catch (e) {
      // off the website (a file from the disk, Design Cursor) the studio opens as it always has;
      // on the website, no answer is a closed door, never an open one
      return /^https?:$/.test(location.protocol) ? 'down' : false;
    }
  }

  // Ask the server who this is. tryQuiet: no click available, so never open a popup.
  async function check(tryQuiet) {
    const d = D();
    if (tryQuiet) {
      if (!d || !(await d.ensure())) { A.phase = 'signin'; A.err = (d && d.takeErr && d.takeErr()) || A.err; return draw(); }
    }
    try {
      const me = await post('accme');
      A.me = me; A.err = ''; phNote([me]);
      if (me.perms) { try { localStorage.setItem(LS_PERMS, JSON.stringify(me.perms)); } catch (e) {} }
      A.phase = me.status === 'active' ? 'in' : (me.status === 'pending' ? 'pending' : 'declined');
    } catch (e) {
      if (e.code === 403 && /account/.test(e.message)) { A.phase = 'outside'; A.err = e.message; }
      else if (e.code === 401) { try { d && d.drop(); } catch (x) {} A.phase = 'signin'; A.err = tryQuiet ? '' : e.message; }
      else { A.phase = 'error'; A.err = A.door ? DOOR : e.code ? e.message : DOWN; }
    }
    draw();
  }

  async function signIn(another) {
    const d = D(); if (!d) return;
    if (another) { try { d.signOut(); } catch (e) {} }
    A.phase = 'busy'; A.err = ''; draw();
    try { await d.signIn(); await check(false); }
    catch (e) { A.phase = 'signin'; A.err = e.message || String(e); draw(); }
  }

  function signOut() {
    try { D() && D().signOut(); } catch (e) {}
    ss.set(LS_VIEWAS, null);
    A.me = null; A.phase = 'signin'; A.err = ''; A.list = null;
    document.documentElement.classList.add('acx-hold');
    apply(); draw();
  }

  // ── what each role sees ──────────────────────────────────────────────────────────────────
  // CSS hides the controls (below); a capture-phase click guard and the shell's view check
  // (window.providentAccess.now) refuse them too, so a hidden button cannot be pressed by
  // other means. The server still holds the data rules: Drive sharing, the review links.
  const PM_BLOCK = ['pick', 'proj', 'startcell', 'addopen', 'addproj', 'addx', 'approve', 'relab', 'relabsave', 'rmproj', 'delset', 'overview', 'settings'];
  const VIEW_OK = ['back', 'refresh', 'actcat', 'actmore', 'jump', 'phtab', 'vid', 'gsign', 'gdref', 'gdre', 'gdsw'];
  function apply() {
    const h = document.documentElement, r = role();
    if (r) h.setAttribute('data-acc-role', r); else h.removeAttribute('data-acc-role');
    h.toggleAttribute('data-acc-lim', lim());
    h.toggleAttribute('data-acc-view', viewOnly());
    const cl = copyLang(); if (cl) h.setAttribute('data-acc-copy', cl); else h.removeAttribute('data-acc-copy');
    h.toggleAttribute('data-acc-isadmin', !!(A.me && A.me.admin && A.phase === 'in'));
    h.toggleAttribute('data-acc-preview', !!viewAs());
    if ((A.phase === 'in' && !blocked()) || !gated() || A.on === false) h.classList.remove('acx-hold');
    else if (A.phase === 'in' && blocked()) h.classList.add('acx-hold');
    h.toggleAttribute('data-acc-only', !!only());
    const sh = A.host;
    if (sh) {
      // performance marketing never reaches the editor: back to Home
      const e = sh.eng;
      if (lim() && e && e.state && e.state.screen && e.state.screen !== 'splash') { try { e.upd(x => { x.screen = 'splash'; return x; }); } catch (x) {} }
      try { sh.forceUpdate(); } catch (x) {}
    }
    bar();
    // the landing page reads who is signed in from here (it runs no access code of its own)
    try { if (A.phase === 'in' && A.me) localStorage.setItem('provident-acc-me', JSON.stringify({ email: A.me.email, name: A.me.name, role: A.me.role, admin: !!A.me.admin, at: Date.now() })); } catch (x) {}
    if (HOME) { try { window.dispatchEvent(new CustomEvent('provident-access', { detail: { phase: A.phase, admin: !!(A.me && A.me.admin && A.phase === 'in') } })); } catch (x) {} }
  }
  // the social media manager's OPS has no way across to CAS
  document.addEventListener('click', e => {
    if (CAS || role() !== 'smm') return;
    const t = e.target && e.target.closest && e.target.closest('.p-top > .p-seg:not(.p-seg-mode) button:not([data-on])');
    if (t) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('click', e => {
    if (!lim() || !(CAS || HOME)) return;
    const t = e.target && e.target.closest && e.target.closest('[data-a],.rsp-go');
    if (!t || (HOME && !t.closest('[data-rv-arch],[data-rs-plan]'))) return;
    if (t.matches('.rsp-go') || PM_BLOCK.indexOf(t.dataset.a) >= 0 || (role() === 'ct' && t.dataset.a === 'newt')) { e.preventDefault(); e.stopPropagation(); }
    // a view-only role: only what changes the view (VIEW_OK), never a step, a setting or a file
    else if (viewOnly() && t.dataset.a && t.closest('[data-rv-arch]') && VIEW_OK.indexOf(t.dataset.a) < 0) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  // ── the gate ─────────────────────────────────────────────────────────────────────────────
  let gate = null;
  function lockup() {
    const src = document.querySelector('.p-wm-a');
    return src ? '<span class="p-wm acx-wm">' + src.outerHTML + '</span>' : '<span class="acx-wm-t">provident<b>.</b> <span>Design Studio</span></span>';
  }
  function steps(cur) {
    const L = [['Signed in', 'with Google'], ['The admin reviews it', 'usually the same day'], ['You’re in', 'this page opens by itself']];
    return '<ol class="acx-steps">' + L.map((s, i) => '<li data-s="' + (i < cur ? 'done' : i === cur ? 'cur' : 'next') + '"><span class="acx-dot">' + (i < cur ? ic('check') : '') + '</span><span><b>' + s[0] + '</b><small>' + s[1] + '</small></span></li>').join('') + '</ol>';
  }
  function body() {
    const d = D(), w = d && d.who ? d.who() : null, me = A.me;
    const acct = x => x ? '<div class="acx-acct"><span class="acx-av">' + avIn(x.name, x.email) + '</span><span><b>' + esc(x.name || x.email) + '</b><small>' + esc(x.email) + '</small></span></div>' : '';
    const errLine = A.err ? '<p class="acx-err" role="alert">' + esc(A.err) + '</p>' : '';
    const other = '<button type="button" class="acx-link" data-x="other">Use another account</button>';
    if (A.phase === 'in' && blocked()) return (can('design-ops') || can('posts') ? '<h1>Your work is in the Organic Post Studio</h1><p class="acx-lede">The Campaign Ads Studio is for Meta ads. As ' + esc(roleWord(rawRole())) +
      ', you draft, design and hand off organic posts in the Organic Post Studio.</p>' + acct(me) +
      '<a class="acx-go acx-a" href="' + esc(opsHref()) + '"><span>Open the Organic Post Studio</span></a>'
      : '<h1>Your work is on the home page</h1><p class="acx-lede">The admin hasn’t given ' + esc(roleWord(rawRole())) + ' the Campaign Ads Studio. What comes to you is on the home page.</p>' + acct(me) +
      '<a class="acx-go acx-a" href="' + esc(location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'index.html') + '"><span>Go to the home page</span></a>') +
      (viewAs() ? '<p class="acx-as"><button type="button" class="acx-link" data-x="endpv">End the preview</button></p>' : '<p class="acx-foot">' + other + '</p>');
    switch (A.phase) {
      case 'check': return '<h1>Checking your access</h1><p class="acx-lede">One moment.</p><div class="acx-skel"><i></i><i></i></div>';
      case 'busy': return '<h1>Signing you in</h1><p class="acx-lede">Finish in the Google window, then come back here.</p><div class="acx-skel"><i></i><i></i></div>';
      case 'signin': return '<h1>Sign in to the studio</h1><p class="acx-lede">Use your Provident Google account. What opens depends on what the admin has given you.</p>' +
        '<button type="button" class="acx-go" data-x="in">' + GOOGLE_G + '<span>' + (w ? 'Continue as ' + esc((w.name || w.email).split(' ')[0]) : 'Continue with Google') + '</span></button>' +
        (w ? '<p class="acx-as">' + esc(w.email) + ' · ' + other + '</p>' : '') + errLine +
        '<p class="acx-foot">Only @' + esc(A.domain) + ' accounts. First time here? Sign in and the admin is asked to let you in.</p>';
      case 'pending': return '<h1>Waiting for access</h1><p class="acx-lede">Your request is with the admin. You don’t need to do anything else — this page lets you in as soon as it’s approved.</p>' +
        acct(me) + steps(1) +
        '<form class="acx-note" data-x="note"><label for="acx-n">Add a note for the admin <small>Optional</small></label>' +
        '<textarea id="acx-n" rows="3" maxlength="400" placeholder="Who you are and what you need it for">' + esc(me.note || '') + '</textarea>' +
        '<fieldset><legend>I need to</legend>' + ROLES.map(k => '<label class="acx-want"><input type="radio" name="want" value="' + k + '"' + (me.want === k ? ' checked' : '') + '><span><b>' + WANT[k][0] + '</b><small>' + WANT[k][1] + '</small></span></label>').join('') + '</fieldset>' +
        '<div class="acx-row"><button type="submit" class="acx-btn">' + ic('send') + (A.noteSent ? 'Sent' : 'Send to the admin') + '</button><button type="button" class="acx-ghost" data-x="again">' + ic('refresh') + 'Check again</button></div></form>' +
        errLine + '<p class="acx-foot">' + other + '</p>';
      case 'declined': return '<h1>' + (me.status === 'revoked' ? 'Your access was removed' : 'Your request was declined') + '</h1>' +
        '<p class="acx-lede">The admin ' + (me.status === 'revoked' ? 'took this account off the studio' : 'didn’t let this account in') + (me.at ? ' ' + esc(when(me.at)) : '') + '. If that’s a mistake, ask again with a note.</p>' + acct(me) +
        '<form class="acx-note" data-x="ask"><label for="acx-n">A note for the admin</label><textarea id="acx-n" rows="3" maxlength="400" placeholder="Why you need it"></textarea>' +
        '<div class="acx-row"><button type="submit" class="acx-btn">' + ic('send') + 'Ask again</button></div></form>' + errLine + '<p class="acx-foot">' + other + '</p>';
      case 'outside': return '<h1>That’s not a Provident account</h1><p class="acx-lede">' + esc(A.err) + '</p>' +
        '<button type="button" class="acx-go" data-x="other">' + GOOGLE_G + '<span>Choose another account</span></button>';
      case 'error': return A.door ? '<h1>Your sign-in has ended</h1><p class="acx-lede">Sign in with Google again to carry on. Your work is where you left it.</p>' +
        '<button type="button" class="acx-go" data-x="door">' + GOOGLE_G + '<span>Sign in again</span></button>'
        : '<h1>Can’t check your access</h1><p class="acx-lede">' + esc(A.err || 'The studio could not reach its access check.') + '</p>' +
        '<div class="acx-row"><button type="button" class="acx-btn" data-x="retry">' + ic('refresh') + 'Try again</button></div><p class="acx-foot">' + other + '</p>';
    }
    return '';
  }
  function draw() {
    apply();
    if ((A.phase === 'in' && !blocked()) || !gated() || A.on === false) { if (gate) { gate.remove(); gate = null; } return; }
    if (!document.body) return;
    if (!gate) {
      gate = document.createElement('div');
      gate.id = 'acx'; gate.setAttribute('role', 'dialog'); gate.setAttribute('aria-modal', 'true'); gate.setAttribute('aria-labelledby', 'acx-h');
      gate.innerHTML = '<main class="acx-l"><header class="acx-top"></header><section class="acx-b" aria-live="polite"></section></main>' +
        '<aside class="acx-r" aria-hidden="true"><div class="acx-fig"></div><p class="acx-cap">' + (CAS ? '<b>Campaign Ads Studio</b><span>Meta ads in every size, on brand, from one design.</span>' : '<b>Organic Post Studio</b><span>Feed and story posts, drafted, designed and checked in one place.</span>') + '</p></aside>';
      document.body.appendChild(gate);
      gate.addEventListener('click', onGate);
      gate.addEventListener('submit', onSubmit);
      const H = window.providentHairline, f = gate.querySelector('.acx-fig');
      const fig = CAS ? H && H.elevator : H && (H.turntable || H.elevator);
      if (fig && f) { try { gate._fig = fig(f, { play: true, intensity: .7 }); } catch (e) {} }
      const lk = () => { const t = gate && gate.querySelector('.acx-top'); if (t) t.innerHTML = lockup(); };
      lk(); if (!document.querySelector('.p-wm-a')) setTimeout(lk, 600);
    }
    const b = gate.querySelector('.acx-b');
    const keep = document.activeElement && b.contains(document.activeElement) && document.activeElement.id === 'acx-n' ? document.activeElement.value : null;
    b.setAttribute('data-p', A.phase);
    b.innerHTML = body();
    const h1 = b.querySelector('h1'); if (h1) h1.id = 'acx-h';
    if (keep != null) { const n = b.querySelector('#acx-n'); if (n) { n.value = keep; n.focus(); } }
    else { const f = b.querySelector('.acx-go,.acx-btn'); if (f && A.phase !== 'pending') f.focus({ preventScroll: true }); }
  }
  function onGate(e) {
    const t = e.target.closest('[data-x]'); if (!t || t.tagName === 'FORM') return;
    const x = t.dataset.x;
    if (x === 'in') signIn(false);
    else if (x === 'other') signIn(true);
    else if (x === 'again' || x === 'retry') { A.phase = 'check'; draw(); boot(); }
    else if (x === 'door') location.reload();
    else if (x === 'endpv') preview(null);
  }
  async function onSubmit(e) {
    e.preventDefault();
    const f = e.target, x = f.dataset.x, note = (f.querySelector('#acx-n') || {}).value || '';
    const want = (f.querySelector('input[name=want]:checked') || {}).value || null;
    const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
    try {
      A.me = await post('accreq', { note, want, again: x === 'ask' });
      A.phase = 'pending'; A.noteSent = true; A.err = '';
    } catch (er) { A.err = er.message; }
    draw();
  }

  // ── the preview bar: an admin looking at the studio as someone else ──────────────────────
  function bar() {
    let b = document.querySelector('.acx-bar'); const va = HOME ? null : viewAs();
    if (!va) { if (b) b.remove(); return; }
    if (!document.body) return;
    if (!b) { b = document.createElement('div'); b.className = 'acx-bar'; b.setAttribute('role', 'status'); document.body.appendChild(b); b.addEventListener('click', ev => { if (ev.target.closest('button')) preview(null); }); }
    b.innerHTML = ic('eye') + '<span>Previewing as <b>' + esc(viewWho() ? (viewWho().name || viewWho().email) + ' · ' + ROLE[va] : ROLE[va]) + '</b></span><button type="button">' + ic('back') + 'Back to Access</button>';
  }
  function preview(r) {
    ss.set(LS_VIEWAS, r);
    // ONE HOME (2026-11-02): on the home page a preview is the home as that role sees it — its
    // queue, its board, its New and Access — not a jump into a studio; the page shows the bar
    if (HOME) { apply(); return; }
    // HOUSEKEEPING (2026-11-03): a studio has no home screens of its own any more, so a preview
    // started (or ended) there continues on the home page, where the bar is
    // (StudioBase is a top-level class: a global binding, never a window property)
    if (typeof StudioBase !== 'undefined' && StudioBase.goHome) { StudioBase.goHome(r ? '' : 'access'); return; }
    const sh = A.host;
    if (sh) { try { sh.setState({ splashView: r ? (only() || 'all') : (CAS ? 'acc' : 'all') }); } catch (e) {} }
    apply(); draw();
  }

  // ── the admin panel (the Access view) ────────────────────────────────────────────────────
  async function loadList(quiet) {
    if (A.listBusy) return; A.listBusy = true;
    try { A.list = await post('acclist'); A.listErr = ''; phNote(A.list && A.list.users); }
    catch (e) { A.listErr = e.message; }
    A.listBusy = false;
    if (A.host) { try { A.host.forceUpdate(); } catch (e) {} }
    drawAdmin(true);
    // the home's Access badge counts the requests: tell it when that number moves (it read 0
    // before the first list came back, so the badge was missing on the home)
    const n = reqs().length;
    if (HOME && n !== A._pn) { A._pn = n; try { window.dispatchEvent(new CustomEvent('provident-access', { detail: { phase: A.phase, admin: !!(A.me && A.me.admin && A.phase === 'in') } })); } catch (x) {} }
  }
  const reqs = () => ((A.list && A.list.users) || []).filter(u => u.status === 'pending');
  const people = () => ((A.list && A.list.users) || []).filter(u => u.status !== 'pending');
  // THE ROLE IS A DROPDOWN (2026-10-30, by request): five roles side by side ran wider than the
  // table. One select per person; each option's tooltip says what that role can do.
  // NEW ROLE… (2026-11-18, by request): the last choice turns the dropdown into a field for the
  // team's name, in place; Add makes the role (op accrole) and picks it
  const phoneQ = () => { try { return matchMedia('(max-width:640px)').matches; } catch (e) { return false; } };
  function seg(name, val, sel) {
    if (A.naming && A.naming.k === name && A.naming.e === val)
      return '<form class="ac-nr" data-ac="newrole" data-k2="' + name + '" data-e="' + esc(val) + '"><input class="ac-nr-in" name="n" required minlength="2" maxlength="40" placeholder="Name the team" aria-label="New role name" autocomplete="off"' + (A.naming.v ? ' value="' + esc(A.naming.v) + '"' : '') + '>' +
        '<button type="submit" class="acx-ghost"' + (A.naming.busy ? ' disabled' : '') + '>' + (A.naming.busy ? 'Adding…' : 'Add role') + '</button><button type="button" class="acx-link" data-ac="nrcancel">Cancel</button>' +
        (A.naming.err ? '<span class="ac-nr-err" role="alert">' + esc(A.naming.err) + '</span>' : '') + '</form>';
    const std = ROLES.filter(k => !CUSTOM(k)), mine = ROLES.filter(CUSTOM);
    const opt = k => '<option value="' + k + '"' + (sel === k ? ' selected' : '') + ' title="' + esc(ROLE_SUB[k] || '') + '">' + esc(ROLE[k] || k) + '</option>';
    return '<span class="ac-dd"><select class="ac-sel" aria-label="Role" data-k="' + name + '" data-e="' + esc(val) + '" title="' + esc(ROLE_SUB[sel] || '') + '">' +
      std.map(opt).join('') + (mine.length ? '<optgroup label="Roles you named">' + mine.map(opt).join('') + '</optgroup>' : '') +
      // ON A PHONE the person row is one line, so removing someone is the picker's last choice
      // (as an iOS menu puts its destructive action last); it still asks first (2026-11-26)
      (name === 'role' && phoneQ() ? '<optgroup label="—"><option value="__rm">Remove access…</option></optgroup>' : '') +
      (sel && ROLES.indexOf(sel) < 0 ? '<option value="' + esc(sel) + '" selected>' + esc(ROLE[sel] || sel) + '</option>' : '') +
      '<option value="__new">New role…</option></select></span>';
  }
  const LOGW = {
    request: e => 'tried to sign in for the first time',
    retry: e => 'tried to sign in again (' + ({ pending: 'still waiting', declined: 'declined', revoked: 'access removed' }[e.status] || e.status) + ')',
    note: e => 'sent a note' + (e.want ? ', asking to be ' + roleWord(e.want) : ''),
    outside: e => 'tried to sign in with an account outside Provident',
    grant: e => 'was let in as ' + (ROLE[e.role] || e.role),
    add: e => 'was added as ' + (ROLE[e.role] || e.role),
    role: e => 'became ' + (ROLE[e.role] || e.role),
    decline: e => 'was declined',
    revoke: e => 'lost access',
    remove: e => 'was taken off the list',
    perms: e => 'changed what the roles open',
    'role-add': e => 'named a new role, ' + (ROLE[e.role] || e.name),
    'role-rename': e => 'renamed a role to ' + e.name,
    'role-remove': e => 'removed the role ' + e.name
  };
  const LOGK = { request: 'ask', retry: 'ask', note: 'ask', outside: 'bad', grant: 'good', add: 'good', role: 'good', decline: 'bad', revoke: 'bad', remove: 'bad' };
  function adminHtml() {
    if (!A.list) return A.listErr ? '<div class="ac-empty"><b>Couldn’t load who has access</b><span>' + esc(A.listErr) + '</span><button type="button" class="acx-btn" data-ac="reload">' + ic('refresh') + 'Try again</button></div>'
      : '<div class="ac-load"><i></i><i></i><i></i></div>';
    perms();   // merges the named roles into the lists before anything is drawn
    const R = reqs(), Pp = people(), L = A.list.log || [];
    const tabs = [['req', 'Requests', R.length], ['ppl', 'People', Pp.length + 1], ['roles', 'Roles', null], ['log', 'Activity', null]];
    let h = '<div class="ac-top"><div class="ac-tabs" role="tablist">' + tabs.map(([k, l, n]) =>
      '<button type="button" role="tab" aria-selected="' + (A.tab === k) + '" data-ac="tab" data-v="' + k + '"' + (A.tab === k ? ' data-on' : '') + '>' + l + (n != null ? '<s' + (k === 'req' && n ? ' data-hot' : '') + '>' + n + '</s>' : '') + '</button>').join('') + '</div>' +
      '<div class="ac-pv"><label for="ac-pvs">' + (HOME ? 'Preview the home as' : 'Preview the studio as') + '</label><span class="ac-dd ac-dd-eye">' + ic('eye') +
        '<select id="ac-pvs" class="ac-sel" data-pv="1" title="Opens the studio as that role, or that person, would see it, until you end the preview"><option value="" selected disabled>Choose a role or a person</option>' +
        '<optgroup label="A role">' + PERM_ROLES.map(k => '<option value="' + k + '" title="' + esc(ROLE_SUB[k]) + '">' + esc(ROLE[k]) + '</option>').join('') + '</optgroup>' +
        (() => { const pp = people().filter(u => u.status === 'active' && u.role && ROLE[u.role] && u.role !== 'admin' && String(u.email || '').toLowerCase() !== me());
          return pp.length ? '<optgroup label="A person">' + pp.map(u => '<option value="' + esc(u.role + '|' + String(u.email).toLowerCase() + '|' + (u.name || '')) + '" title="' + esc(u.email) + '">' + esc((u.name || u.email) + ' \u00b7 ' + ROLE[u.role]) + '</option>').join('') + '</optgroup>' : ''; })() +
        '</select></span></div></div>';
    if (A.listErr) h += '<p class="acx-err" role="alert">' + esc(A.listErr) + '</p>';
    if (A.tab === 'req') {
      if (!R.length) h += '<div class="ac-empty">' + ic('shield') + '<b>No one is waiting</b><span>When someone signs in for the first time they show up here, with any note they leave, for you to let in or decline.</span></div>';
      else h += '<ul class="ac-reqs">' + R.map(u => {
        const sel = (A.pick && A.pick[u.email]) || u.want || 'pm';
        return '<li class="ac-req"><span class="acx-av">' + avIn(u.name, u.email) + '</span>' +
          '<div class="ac-who"><b>' + esc(u.name || u.email) + '</b><small>' + esc(u.email) + '</small>' +
          '<span class="ac-meta">Tried ' + (u.n > 1 ? u.n + ' times · first ' + esc(when(u.first)) + ' · last ' : '') + esc(when(u.last)) + (u.want ? ' · asks to be ' + roleWord(u.want) : '') + '</span>' +
          (u.note ? '<q class="ac-q">' + esc(u.note) + '</q>' : '') + '</div>' +
          '<div class="ac-act"><span class="ac-lbl">Let in as</span>' + seg('pick', u.email, sel) +
          '<div class="ac-btns"><button type="button" class="acx-btn" data-ac="grant" data-e="' + esc(u.email) + '">' + ic('check') + 'Let in</button><button type="button" class="acx-ghost ac-no" data-ac="decline" data-e="' + esc(u.email) + '">Decline</button></div></div></li>';
      }).join('') + '</ul>';
    } else if (A.tab === 'roles') {
      const cur = perms(), ed = A.permEd || cur, dirty = !!A.permEd && JSON.stringify(A.permEd) !== JSON.stringify(cur);
      const same = JSON.stringify(PERM_ROLES.map(r => CAPS.map(c => (ed[c[0]] || []).indexOf(r) >= 0))) === JSON.stringify(PERM_ROLES.map(r => CAPS.map(c => PERMS0[c[0]].indexOf(r) >= 0)));
      const named = PERM_ROLES.filter(CUSTOM);
      h += '<p class="ac-rl-lede">What each role opens in the studios and on the home. A change applies to everyone with that role the next time their page checks in, within five minutes. You always have everything.</p>' +
        '<div class="ac-nm"><span class="ac-nm-l">Roles you named</span>' + (named.length ? named.map(k => '<span class="ac-nm-c">' + esc(ROLE[k]) +
          '<button type="button" data-ac="rmrole" data-r="' + esc(k) + '" aria-label="Remove the role ' + esc(ROLE[k]) + '" title="Remove this role (only while nobody has it)">' + ic('close') + '</button></span>').join('') : '<span class="ac-dim">None yet. Pick New role… under Let in as, or name one here.</span>') +
          '<span class="ac-rl-sp"></span>' + (A.naming && A.naming.k === 'roles' ? seg('roles', '', '') : '<button type="button" class="acx-ghost" data-ac="nrstart">' + ic('plus') + 'Name a role</button>') + '</div>' +
        '<div class="ac-rl-wrap"><table class="ac-rl"><thead><tr><th scope="col"><span class="ac-sr">Capability</span></th>' + PERM_ROLES.map(r => '<th scope="col" title="' + esc(ROLE_SUB[r]) + '">' + esc(SEGL[r]) + '</th>').join('') + '</tr></thead><tbody>' +
        CAPS.map(c => '<tr><th scope="row"><b>' + esc(c[1]) + '</b><small>' + esc(c[2]) + '</small></th>' + PERM_ROLES.map(r => {
          const on = (ed[c[0]] || []).indexOf(r) >= 0, was = (cur[c[0]] || []).indexOf(r) >= 0;
          // a team that works on ad sets has its own view of them: nothing to switch here
          if (c[0] === 'view-adsets' && OWN_VIEW.indexOf(fam(r)) >= 0) return '<td data-l="' + esc(SEGL[r]) + '"><span class="ac-own" title="' + esc(ROLE[r] + ' already works on ad sets, in its own view') + '">Own view</span></td>';
          return '<td data-l="' + esc(SEGL[r]) + '"><label class="ac-ck"' + (on !== was ? ' data-ch' : '') + '><input type="checkbox" data-perm="' + c[0] + '" data-r="' + r + '"' + (on ? ' checked' : '') + ' aria-label="' + esc(SEGL[r] + ': ' + c[1]) + '"><i aria-hidden="true">' + ic('check') + '</i></label></td>';
        }).join('') + '</tr>').join('') +
        '<tr class="ac-rl-fix"><th scope="row"><b>Let people in</b><small>Answer access requests and change roles</small></th><td colspan="' + PERM_ROLES.length + '"><span class="ac-dim">Only you, the admin</span></td></tr>' +
        '</tbody></table></div>' +
        '<div class="ac-rl-bar"' + (dirty ? ' data-on' : '') + '>' + (dirty ? '<span>Unsaved changes</span>' : '<span class="ac-dim">' + (same ? 'These are the studio’s defaults.' : 'Saved.') + '</span>') +
          '<span class="ac-rl-sp"></span>' + (!same ? '<button type="button" class="acx-link" data-ac="permdef">Back to defaults</button>' : '') +
          (dirty ? '<button type="button" class="acx-ghost" data-ac="permundo">Discard</button>' : '') +
          '<button type="button" class="acx-btn" data-ac="permsave"' + (dirty && !A.permBusy ? '' : ' disabled') + '>' + ic('check') + (A.permBusy ? 'Saving…' : 'Save changes') + '</button></div>';
    } else if (A.tab === 'ppl') {
      const adm = A.list.admin;
      h += '<form class="ac-add" data-ac="add"><label for="ac-em">Add someone</label><input id="ac-em" type="email" required placeholder="name@' + esc(A.list.domain || A.domain) + '" autocomplete="off">' +
        seg('add', '', A.addRole || 'pm') + '<button type="submit" class="acx-btn">Add</button></form>' +
        '<table class="ac-t"><thead><tr><th>Person</th><th>Role</th><th>Last signed in</th><th><span class="ac-sr">Actions</span></th></tr></thead><tbody>' +
        '<tr data-st="active"><td><div class="ac-p"><span class="acx-av">' + avIn(A.me.name, adm) + '</span><span><b>' + esc(A.me.name || adm) + '</b><small>' + esc(adm) + '</small></span></div></td><td><span class="ac-role">Admin · you</span></td><td>now</td><td></td></tr>' +
        Pp.map(u => {
          const act = u.status === 'active';
          return '<tr data-st="' + esc(u.status) + '"><td><div class="ac-p"><span class="acx-av">' + avIn(u.name, u.email) + '</span><span><b>' + esc(u.name || u.email) + '</b>' + (u.name ? '<small>' + esc(u.email) + '</small>' : '') + '</span></div></td>' +
            '<td>' + (act ? seg('role', u.email, u.role) : '<span class="ac-st">' + esc({ declined: 'Declined', revoked: 'Access removed' }[u.status] || u.status) + '</span>') + '</td>' +
            '<td class="ac-num">' + (u.last ? esc(when(u.last)) : '<span class="ac-dim">not yet</span>') + '</td>' +
            '<td class="ac-end">' + (act ? '<button type="button" class="acx-ghost ac-no" data-ac="revoke" data-e="' + esc(u.email) + '">Remove access</button>'
              : '<button type="button" class="acx-ghost" data-ac="restore" data-e="' + esc(u.email) + '" data-r="' + esc(u.role || 'pm') + '">Let in</button><button type="button" class="acx-link" data-ac="remove" data-e="' + esc(u.email) + '">Forget</button>') + '</td></tr>';
        }).join('') + '</tbody></table>';
    } else {
      if (!L.length) h += '<div class="ac-empty"><b>Nothing yet</b><span>Every sign-in attempt and every decision is listed here.</span></div>';
      else {
        let day = '';
        h += '<ol class="ac-log">' + L.map(e => {
          const d = new Date(e.at), dk = d.toDateString();
          const head = dk !== day ? '<li class="ac-day">' + esc((w => w.charAt(0).toUpperCase() + w.slice(1))(when(e.at).replace(/, .*$/, '').replace(/^(just now|\d+ min ago)$/, 'today'))) + '</li>' : '';
          day = dk;
          return head + '<li class="ac-ev" data-k="' + (LOGK[e.what] || 'ask') + '"><span class="ac-evd"></span><span class="ac-evt"><b>' + esc(e.name || e.email) + '</b> ' + esc((LOGW[e.what] || (() => e.what))(e)) +
            (e.by ? ' <span class="ac-dim">by ' + esc(e.by === A.list.admin ? 'you' : e.by) + '</span>' : '') + '<small>' + esc(e.email) + '</small></span><time>' + esc(d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) + '</time></li>';
        }).join('') + '</ol>';
      }
    }
    return h;
  }
  function drawAdmin(force) {
    const host = document.querySelector('div[data-acc-admin]');
    if (!host) return;
    if (!A.me || !A.me.admin) { host.innerHTML = ''; return; }
    let root = host.querySelector('.ac');
    if (!root) { root = document.createElement('div'); root.className = 'ac'; host.appendChild(root); root.addEventListener('click', onAdmin); root.addEventListener('submit', onAdmin); root.addEventListener('change', e => { if (e.target.matches('select[data-k], input[data-perm]')) onAdmin(e); else if (e.target.matches('select[data-pv]') && e.target.value) { const v = e.target.value; e.target.value = ''; preview(v); } }); force = true; if (!A.list) loadList(); }
    if (!force) return;
    const ae = document.activeElement, keepEm = ae && ae.id === 'ac-em' ? ae.value : null;
    const nr = root.querySelector('.ac-nr-in'); if (nr && A.naming) A.naming.v = nr.value;
    const nrFocus = !!(nr && ae === nr);
    root.innerHTML = adminHtml();
    if (keepEm != null) { const i = root.querySelector('#ac-em'); if (i) { i.value = keepEm; i.focus(); } }
    if (nrFocus || (A.naming && A.naming.focus)) { const i = root.querySelector('.ac-nr-in'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } if (A.naming) A.naming.focus = false; }
  }
  async function savePerms() {
    A.permBusy = true; drawAdmin(true);
    try {
      const j = await post('accperms', { perms: A.permEd });
      if (A.list) A.list.perms = j.perms; if (A.me) A.me.perms = j.perms;
      try { localStorage.setItem(LS_PERMS, JSON.stringify(j.perms)); } catch (e) {}
      A.permEd = null; A.listErr = ''; teamP = null;
      window.dispatchEvent(new CustomEvent('provident-access', { detail: { phase: A.phase, perms: true } }));
    } catch (e) { A.listErr = e.message; }
    A.permBusy = false; drawAdmin(true); loadList();
  }
  // the role map the server answers after a named role changes: everywhere at once
  function takePerms(p) {
    if (!p) return;
    if (A.list) A.list.perms = p; if (A.me) A.me.perms = p;
    try { localStorage.setItem(LS_PERMS, JSON.stringify(p)); } catch (e) {}
    names(p); teamP = null;
    window.dispatchEvent(new CustomEvent('provident-access', { detail: { phase: A.phase, perms: true } }));
  }
  async function roleCall(body, btn) {
    if (btn) btn.disabled = true;
    try { const j = await post('accrole', body); takePerms(j.perms); A.listErr = ''; return j; }
    catch (e) { A.listErr = e.message; drawAdmin(true); return null; }
    finally { if (btn) btn.disabled = false; }
  }
  async function nameRole(form) {
    const N = A.naming, i = form.querySelector('.ac-nr-in'), name = (i && i.value || '').trim();
    if (!N || name.length < 2) return;
    N.v = name; N.busy = true; N.err = ''; drawAdmin(true);
    let j = null;
    try { j = await post('accrole', { action: 'add', name }); }
    catch (e) { N.busy = false; N.err = e.message; N.focus = true; drawAdmin(true); return; }
    takePerms(j.perms); A.naming = null; A.listErr = '';
    if (N.k === 'pick') A.pick = Object.assign({}, A.pick, { [N.e]: j.key });
    else if (N.k === 'add') A.addRole = j.key;
    drawAdmin(true);
    if (N.k === 'role') await change(N.e, 'role', j.key); else loadList();
  }
  async function change(email, action, rl, btn) {
    if (btn) btn.disabled = true;
    try { await post('accset', { email, action, role: rl }); A.listErr = ''; }
    catch (e) { A.listErr = e.message; }
    await loadList();
  }
  function onAdmin(e) {
    if (e.type === 'change' && e.target.matches('input[data-perm]')) {
      const k = e.target.dataset.perm, r = e.target.dataset.r, ed = JSON.parse(JSON.stringify(A.permEd || perms())), l = ed[k] || [];
      ed[k] = e.target.checked ? PERM_ROLES.filter(x => x === r || l.indexOf(x) >= 0) : l.filter(x => x !== r);
      A.permEd = ed; drawAdmin(true);
      const back = document.querySelector('input[data-perm="' + k + '"][data-r="' + r + '"]'); if (back) back.focus();
      return;
    }
    const t = e.type === 'submit' ? e.target : e.target.closest('[data-ac],[data-k]');
    if (!t) return;
    if (e.type === 'submit') e.preventDefault();
    if (t.dataset.k) {   // a role dropdown: it acts on change, never on the click that opens it
      if (t.tagName === 'SELECT' && e.type !== 'change') return;
      const em = t.dataset.e, v = t.tagName === 'SELECT' ? t.value : t.dataset.v;
      if (v === '__new') { A.naming = { k: t.dataset.k, e: em, focus: true }; drawAdmin(true); return; }
      if (t.dataset.k === 'pick') { A.pick = Object.assign({}, A.pick, { [em]: v }); drawAdmin(true); }
      else if (t.dataset.k === 'add') { A.addRole = v; drawAdmin(true); }
      else if (t.dataset.k === 'role' && v === '__rm') {
        pdsAsk('Remove ' + em + '’s access? They are signed out of the studio the next time it checks, within five minutes.', { yes: 'Remove access', danger: true }).then(y => { if (y) change(em, 'revoke', null, t); else drawAdmin(true); });
      }
      else if (t.dataset.k === 'role') change(em, 'role', v, t);
      return;
    }
    const a = t.dataset.ac, em = t.dataset.e;
    if (a === 'newrole') { nameRole(t); return; }
    if (a === 'nrcancel') { A.naming = null; drawAdmin(true); return; }
    if (a === 'nrstart') { A.naming = { k: 'roles', e: '', focus: true }; drawAdmin(true); return; }
    if (a === 'rmrole') { roleCall({ action: 'remove', key: t.dataset.r }, t); return; }
    if (a === 'tab') { A.tab = t.dataset.v; drawAdmin(true); }
    else if (a === 'permundo') { A.permEd = null; drawAdmin(true); }
    else if (a === 'permdef') { A.permEd = JSON.parse(JSON.stringify(PERMS0)); drawAdmin(true); }
    else if (a === 'permsave' && A.permEd) savePerms();
    else if (a === 'reload') loadList();
    else if (a === 'pv') preview(t.dataset.v);
    else if (a === 'grant') change(em, 'grant', (A.pick && A.pick[em]) || (reqs().find(u => u.email === em) || {}).want || 'pm', t);
    else if (a === 'decline') change(em, 'decline', null, t);
    else if (a === 'revoke') pdsAsk('Remove ' + em + '’s access? They are signed out of the studio the next time it checks, within five minutes.', { yes: 'Remove access', danger: true }).then(y => { if (y) change(em, 'revoke', null, t); });
    else if (a === 'restore') change(em, 'grant', t.dataset.r, t);
    else if (a === 'remove') pdsAsk('Forget ' + em + '? If they sign in again they show up as a new request.', { yes: 'Forget', danger: true }).then(y => { if (y) change(em, 'remove', null, t); });
    else if (a === 'add') {
      const i = t.querySelector('#ac-em'), v = (i && i.value || '').trim();
      if (v) { change(v, 'add', A.addRole || 'pm', t.querySelector('button[type=submit]')); }
    }
  }

  // ── the team, and who a hand-off goes to (2026-10-30) ──────────────────────────────────
  // Each team has two people. Sending work on asks which of them picks it up; the choice is
  // saved on the post or the ad set (it.to), so Status and Home say "With Sara" and only Sara
  // sees it as her turn. Names are each person's Google name, learned at their first sign-in.
  const me = () => { const x = (A.me && A.me.email) || (A.quiet && A.quiet.email) || ((D() && D().who && D().who()) || {}).email || ''; return String(x).toLowerCase(); };
  let teamP = null, teamAt = 0;
  function team(force) {
    if (!force && teamP && Date.now() - teamAt < 300000) return teamP;
    teamAt = Date.now();
    teamP = (async () => {
      const d = D(); if (!d || !(await d.ensure())) throw new Error('Sign in with Google to see the team.');
      const r = await post('accteam');
      if (r.perms) { A.teamPerms = r.perms; try { localStorage.setItem(LS_PERMS, JSON.stringify(r.perms)); } catch (e) {} }
      phNote(r.people);
      return r.people || [];
    })();
    teamP.catch(() => { teamP = null; });
    return teamP;
  }
  // which team a step goes to: a post's draft to a designer, a design to the content team (an ad
  // set's English to English copy, its Arabic to Arabic copy); every other step names nobody
  // since Roles (2026-11-03) each list is the roles that have that capability
  const withCap = (...caps) => ['designer', 'smm', 'pm', 'dmt', 'cten', 'ctar', 'ct', 'ai'].concat(PERM_ROLES.filter(CUSTOM)).filter(r => caps.some(c => can(c, r)));
  const TEAMS = {
    get designer() { return { roles: withCap('design-cas', 'design-ops'), word: 'designer', head: 'Which designer picks it up?' }; },
    get 'designer-cas'() { return { roles: withCap('design-cas'), word: 'designer', head: 'Which designer picks it up?' }; },
    get 'designer-ops'() { return { roles: withCap('design-ops'), word: 'designer', head: 'Which designer picks it up?' }; },
    get copy() { return { roles: withCap('copy-en', 'copy-ar'), word: 'content team', head: 'Who checks the copy?' }; },
    get 'copy-en'() { return { roles: withCap('copy-en'), word: 'content team', head: 'Who checks the English copy?' }; },
    get 'copy-ar'() { return { roles: withCap('copy-ar'), word: 'content team', head: 'Who checks the translation?' }; },
    // A FINISHED POST GOES TO A SOCIAL MEDIA MANAGER (2026-11-04, by request), to download and publish
    get smm() { return { roles: ['smm'], word: 'social media manager', head: 'Which social media manager gets it?' }; }
  };
  function teamFor(rs, it, act) {
    const post = rs && rs.kind === 'post';
    if (act === 'ticket') return 'designer-cas';
    if (act === 'draft-done') return 'designer-ops';
    // a project sent to the Arabic, the animated version or the video goes to a designer
    if (/^task-(arabic|animated|video)$/.test(act)) return 'designer-cas';
    if (act === 'design-done') return post ? 'copy' : it && it.lang === 'ARB' ? 'copy-ar' : 'copy-en';
    // REOPENED BY A DESIGNER (2026-11-23, by request): a CAS copy check reopened from Send to… goes
    // to the language's checker, picked like a first send; it used to go back to whoever approved
    // it, which was the designer when they had pressed Already approved. The content team
    // reopening their own check is asked nothing.
    if (act === 'copy-open' && !post && role() !== 'ct') return it && it.lang === 'ARB' ? 'copy-ar' : 'copy-en';
    // the copy approved, or a designer finishing without a copy check: the post is ready for social media
    if (post && (act === 'copy-done' || (act === 'approved' && role() !== 'smm'))) return 'smm';
    return null;
  }
  const nameOf = p => p.name || String(p.email || '').split('@')[0];
  const LS_TO = 'provident-handto:';
  // Resolves { em, to } to add to the step's request, or null when the person cancelled.
  async function handOff(rs, it, act, opt) {
    opt = opt || {};
    const out = { em: me() || undefined };
    // A POST SENT BACK (2026-12-23, by request: the post's page): it goes to whoever did that step last,
    // named here with room for what to change. opt.ret is only passed for posts.
    const ret = opt.ret ? { 'draft-open': 'draft', 'design-open': 'design' }[act] : '', did = ret && it && it[ret] && it[ret].em || '';
    const k = teamFor(rs, it, act) || (ret === 'draft' ? 'smm' : ret === 'design' ? 'designer-ops' : null);
    if (!k || A.on !== true && !(A.quiet && A.quiet.status === 'active')) return out;
    let people = null, err = '';
    try { people = await team(); } catch (e) { err = e.message || String(e); }
    const T = TEAMS[k], mine = me();
    let list = (people || []).filter(p => T.roles.indexOf(p.role) >= 0);
    if (list.length > 1) list = list.filter(p => p.email !== mine).concat(list.filter(p => p.email === mine));
    if (did && !list.some(p => p.email === did)) list = (people || []).filter(p => p.email === did).concat(list);
    // a finished post goes back to whoever drafted it, unless someone else is picked
    const pre = ret ? did : k === 'smm' && it && it.draft && it.draft.em ? it.draft.em : '';
    const o = { T, list, err, k, pre, title: opt.title || (ret ? 'Who takes it back?' : T.head), lead: opt.lead || '', go: opt.go || 'Send', back: !!opt.back, note: !!opt.note, noteV: opt.noteV || '',
      // ONE SHEET FOR THE USUAL STEP (2026-11-27): what is missing shows above the people, and Back can be named
      warn: (opt.warn || []).filter(Boolean), warnHead: opt.warnHead || 'Before it goes:', backLabel: opt.backLabel || 'Back' };
    const to = await pickDlg(o);
    if (to === undefined) return null;
    // Back (2026-11-21): Send to… shows its task list again
    if (to === 'back') return 'back';
    if (to) out.to = { email: to.email, name: to.name || '' };
    // A NOTE FOR THEM (2026-11-21, by request): typed under the people, sent with the step
    if (o.note && o.noteV.trim()) out.note = o.noteV.trim();
    return out;
  }
  function pickDlg(o) {
    return new Promise(res => {
      const mine = me(), last = (() => { try { return localStorage.getItem(LS_TO + o.k); } catch (e) { return null; } })();
      let sel = (o.list.find(p => o.pre && p.email === o.pre) || o.list.find(p => p.email === last && p.email !== mine) || o.list.find(p => p.email !== mine) || o.list[0] || {}).email || '';
      const w = document.createElement('div'); w.className = 'acx-pk'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'acx-pk-h');
      const draw2 = () => {
        w.innerHTML = '<div class="acx-pk-in"><h2 id="acx-pk-h">' + esc(o.title) + '</h2>' + (o.lead ? '<p class="acx-pk-l">' + esc(o.lead) + '</p>' : '') +
          (o.warn.length ? '<div class="acx-pk-w" role="group" aria-label="' + esc(o.warnHead) + '"><p>' + esc(o.warnHead) + '</p><ul>' + o.warn.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul></div>' : '') +
          (o.list.length ? '<div class="acx-pk-list" role="radiogroup" aria-label="' + esc(o.title) + '">' + o.list.map(p =>
            '<button type="button" role="radio" aria-checked="' + (p.email === sel) + '" tabindex="' + (p.email === sel ? 0 : -1) + '" class="acx-pk-p" title="' + esc(p.email + (p.last ? ' · last in ' + when(p.last) : '')) + '" data-e="' + esc(p.email) + '"' + (p.email === sel ? ' data-on' : '') + '>' +
            '<span class="acx-av">' + avIn(p.name, p.email) + '</span><span class="acx-pk-t"><b>' + esc(nameOf(p)) + (p.email === mine ? ' <s>you</s>' : '') + '</b><small>' + esc(SEGL[p.role] || ROLE[p.role] || '') + (p.last ? '' : ' · not signed in yet') + '</small></span><i class="acx-pk-r" aria-hidden="true">' + ic('check') + '</i></button>').join('') + '</div>'
            : '<p class="acx-pk-l">' + esc(o.err || ('Nobody is on the ' + o.T.word + ' yet. The admin adds people in Access.')) + ' It goes to the whole ' + esc(o.T.word) + ' instead.</p>') +
          (o.note ? '<textarea id="acx-pk-nt" class="acx-pk-nt" rows="2" maxlength="300" aria-label="Note for them" placeholder="Add a note">' + esc(o.noteV) + '</textarea>' : '') +
          '<div class="acx-row acx-pk-f">' + (o.back ? '<button type="button" class="acx-ghost acx-pk-bk" data-pk="back">' + ic('back') + esc(o.backLabel) + '</button>' : '') + '<button type="button" class="acx-ghost" data-pk="no">Cancel</button><button type="button" class="acx-btn" data-pk="go">' + ic('send') +
          '<span class="acx-pk-gt">' + esc(o.list.length && sel ? o.go + ' to ' + nameOf(o.list.find(p => p.email === sel) || {}).split(' ')[0] : o.go) + '</span></button></div></div>';
      };
      const from = document.activeElement;
      // ON A PHONE (2026-11-21): the sheet sits on the visible screen, above the keyboard (share-link.js)
      const unfit = window.providentVvFit ? window.providentVvFit(w) : () => {};
      const done = v => { unfit(); document.removeEventListener('keydown', key, true); w.remove(); if (v !== 'back') { try { if (from && from.isConnected) from.focus(); } catch (x) {} } res(v); };
      // KEYBOARD (2026-11-21): Escape closes (or goes Back from Send to…), the arrows move the
      // choice through the people as a radio group does, and Tab stays inside the dialog
      const key = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(o.back ? 'back' : undefined); return; }
        const ps = [...w.querySelectorAll('[data-e]')];
        if (/^Arrow(Up|Down|Left|Right)$/.test(e.key) && e.target.closest && e.target.closest('[data-e]') && ps.length) {
          e.preventDefault();
          const i = ps.findIndex(p => p.dataset.e === sel), n = ps[(i + (/Down|Right/.test(e.key) ? 1 : ps.length - 1)) % ps.length];
          sel = n.dataset.e; draw2(); const b = w.querySelector('[data-e="' + CSS.escape(sel) + '"]'); if (b) b.focus(); return;
        }
        if (e.key === 'Tab') {
          const f = [...w.querySelectorAll('button,textarea')].filter(b => !b.hasAttribute('data-e') || b.dataset.e === sel);
          const i = f.indexOf(document.activeElement);
          if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
        }
      };
      w.addEventListener('input', e => { if (e.target.id === 'acx-pk-nt') o.noteV = e.target.value; });
      w.addEventListener('click', e => {
        // a tap beside it never throws away a note being written
        if (e.target === w) { if (o.noteV && o.noteV.trim()) { const t = w.querySelector('#acx-pk-nt'); if (t) t.focus(); return; } return done(undefined); }
        const p = e.target.closest('[data-e]'); if (p) { sel = p.dataset.e; draw2(); const b = w.querySelector('[data-e="' + CSS.escape(sel) + '"]'); if (b) b.focus(); return; }
        const b = e.target.closest('[data-pk]'); if (!b) return;
        if (b.dataset.pk === 'no') return done(undefined);
        if (b.dataset.pk === 'back') return done('back');
        const who = o.list.find(p => p.email === sel) || null;
        if (who) { try { localStorage.setItem(LS_TO + o.k, who.email); } catch (x) {} }
        done(who);
      });
      draw2(); document.body.appendChild(w); document.addEventListener('keydown', key, true);
      const f = w.querySelector('[data-on]') || w.querySelector('[data-pk=go]'); if (f) f.focus();
    });
  }

  // ── boot and keep checking ───────────────────────────────────────────────────────────────
  async function boot() {
    if (HOME) {
      // the landing page: learn who this is when Google is already signed in, never a popup
      const on = await status();
      A.on = on === true;
      if (!A.on) { A.phase = on === 'down' ? 'error' : 'off'; A.err = on !== 'down' ? '' : A.door ? DOOR : DOWN; apply(); return; }
      const d = D();
      if (d && d.valid && d.valid()) await check(false); else { A.phase = 'signin'; A.err = (d && d.takeErr && d.takeErr()) || ''; apply(); }
      return;
    }
    if (!gated()) {
      A.on = false; apply();
      // a review link: no gate, but learn quietly which copy this person approves
      try { const d = D(); if (d && d.valid && d.valid()) { A.quiet = await post('accme'); apply(); } } catch (e) {}
      return;
    }
    const on = await status();
    if (on === false) { A.on = false; draw(); return; }
    if (on === 'down') { A.on = true; A.phase = 'error'; A.err = A.door ? DOOR : DOWN; draw(); return; }
    A.on = true;
    await check(true);
  }
  // pending: every 20s, so approval lets them in without a reload; in: every 5 min, so a removal
  // takes effect; the admin's lists refresh every 30s while the Access view is open
  let lastMe = Date.now();
  setInterval(() => {
    if (HOME) {
      const age = Date.now() - lastMe, el = document.activeElement;
      if (document.visibilityState !== 'visible') return;
      // no answer: ask again by itself, so the page comes back when the server does (or when the
      // person has signed in again in another tab)
      if (A.phase === 'error' && age > 9000) { lastMe = Date.now(); boot(); }
      // a home left open: has the server's own sign-in run out? Only that closes the page (every
      // action would fail); a missed answer is let go, and nobody is interrupted while typing
      else if (A.phase === 'in' && age > 300000 && !(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) {
        lastMe = Date.now();
        status().then(() => { if (A.door && A.phase === 'in') { A.phase = 'error'; A.err = DOOR; draw(); } });
      }
      return;
    }
    if (document.visibilityState !== 'visible' || !A.on || !gated()) return;
    const age = Date.now() - lastMe;
    if ((A.phase === 'pending' && age > 20000) || (A.phase === 'in' && age > 300000)) {
      lastMe = Date.now();
      const was = A.phase;
      (async () => { const d = D(); if (d && (await d.ensure())) { await check(false); if (was === 'pending' && A.phase === 'in') { try { A.host && A.host.forceUpdate(); } catch (e) {} } } })();
    }
  }, 5000);
  setInterval(() => {
    if (A.me && A.me.admin && A.phase === 'in') {
      const host = document.querySelector('div[data-acc-admin]');
      // the list every 30 s while the panel is on screen; the home keeps it in the page hidden, and
      // then only the waiting count needs it, every two minutes (2026-11-03)
      if (host) { drawAdmin(false); if (document.visibilityState === 'visible' && Date.now() - (A._lt || 0) > (host.offsetParent ? 30000 : 120000)) { A._lt = Date.now(); loadList(); } }
    }
    // keeps a limited role out of a studio's editor; the home has no editor, and each apply()
    // re-routes it, which re-opened a details page twice a second for PM, SMM and CT (2026-11-03)
    if (lim() && !HOME) apply();
  }, 500);

  window.addEventListener('provident-drive-signed', () => { if (A.phase === 'signin' && A.on) check(false); });

  // ── what the shell reads ─────────────────────────────────────────────────────────────────
  window.providentAccess = {
    // { role, admin, preview, pending } — role null while nobody is signed in or the gate is off
    now() {
      return { role: role(), copy: copyLang(), raw: rawRole(), lim: lim(), view: viewOnly(), studio: CAS ? 'cas' : 'ops', admin: !!(A.me && A.me.admin && A.phase === 'in' && !viewAs()), preview: viewAs(), previewWho: viewWho(), previewKey: viewRaw(),
               pending: A.list ? reqs().length : 0, gated: A.on === true && gated(), only: only(), blocked: blocked(), email: (viewWho() && viewWho().email) || me() };
    },
    // WHO IS OPENING THIS LINK (2026-11-16, by request): an ad set link checks the account's role
    // against the link's own (share-link.js, linkGate). { on: false } when the access check is
    // off or unreachable (the link opens as it always did); { on: true, out } signed out;
    // { on: true, email, name, role, admin, status } signed in. The admin previewing a role is
    // judged as that role.
    async who() {
      const on = await status();
      if (on !== true) return { on: false };
      const d = D();
      let signed = false; try { signed = !!(d && (d.ensure ? await d.ensure() : d.valid && d.valid())); } catch (e) {}
      if (!signed) return { on: true, out: true };
      try {
        const m = await post('accme'), pv = m.admin ? viewAs() : null;
        return { on: true, email: String(m.email || '').toLowerCase(), name: m.name || '', role: pv || m.role || null, admin: !!m.admin && !pv, status: m.status || '' };
      } catch (e) { return { on: true, err: e.message || String(e), code: e.code }; }
    },
    roleName: r => ROLE[r] || r || '',
    team, handOff, me,
    // whether a step opens the person picker at all (share-link.js: the one-sheet send needs to know)
    willAsk: (rs, it, act) => !!teamFor(rs, it, act) && (A.on === true || !!(A.quiet && A.quiet.status === 'active')),
    // a person's Google photo (or ''), and the inside of an avatar circle: photo or initials
    photo: (n, e) => photoOf(n, e), avIn,
    // the share service as the signed-in person (the home reads the Content Hub's tasks with it)
    call: (op, body) => post(op, body),
    // what each role opens (Access › Roles): can('tickets'), can('design-ops', 'smm'), perms()
    can, perms, caps: () => CAPS.slice(),
    // campaigns ('cas') or posts ('ops') on Home and Status for this role; the ad set page read-only
    sees, viewOnly, viewOk: a => VIEW_OK.indexOf(a) >= 0,
    attach(shell) { A.host = shell; apply(); },
    signIn: () => signIn(false),
    preview: r => preview(r || null),
    phase: () => A.phase,
    // the server's own sign-in has run out (only a reload opens it), and asking the check again
    door: () => !!A.door, retry() { A.phase = 'check'; draw(); lastMe = Date.now(); boot(); },
    // the last sign-in failure's words (the home's own gate shows them)
    err: () => A.err,
    signOut
  };

  // ── styles ───────────────────────────────────────────────────────────────────────────────
  const css = `
html.acx-hold .p-shell{visibility:hidden}
html[data-acc-role="smm"] .p-top > .p-seg:not(.p-seg-mode){display:none !important}
.acx-a{text-decoration:none}
.acx-pk{position:fixed;inset:0;z-index:4100;display:grid;place-items:center;padding:16px;background:color-mix(in srgb,var(--pds-bg) 55%,transparent);backdrop-filter:blur(2px)}
.acx-pk-in{width:min(480px,100%);max-height:calc(100dvh - 32px);overflow:auto;box-sizing:border-box;padding:24px;border-radius:16px;background:var(--pds-panel);color:var(--pds-ink);box-shadow:0 0 0 1px var(--pds-line);font-family:var(--pds-font)}
.acx-pk h2{font:500 20px/1.25 var(--pds-font);margin:0 0 6px}
.acx-pk-l{font:400 14px/1.5 var(--pds-font);color:var(--pds-ink-2);margin:0 0 16px}
.acx-pk-w{margin:0 0 16px;padding:10px 14px;border-radius:8px;background:color-mix(in srgb,var(--pds-warn-mark) 16%,transparent);font:400 13.5px/1.45 var(--pds-font);color:var(--pds-ink)}.acx-pk-w p{margin:0 0 4px;font-weight:500}.acx-pk-w ul{margin:0;padding-left:18px}
.acx-pk-nl{display:block;margin:16px 0 6px;font:500 13px/1.3 var(--pds-font);color:var(--pds-ink)}
.acx-pk-nl s{text-decoration:none;font-weight:400;color:var(--pds-ink-3)}
.acx-pk-nt{display:block;margin:0 0 20px;box-sizing:border-box;width:100%;min-height:64px;resize:vertical;padding:10px 12px;border:0;border-radius:12px;background:var(--pds-fill);font:400 14px/1.45 var(--pds-font);color:var(--pds-ink)}
.acx-pk-nt::placeholder{color:var(--pds-ink-3)}
.acx-pk-nt:focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}
.acx-pk-list{display:grid;gap:8px;margin:14px 0 20px}
.acx-pk-p{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;text-align:left;padding:12px 14px;border-radius:12px;border:0;cursor:pointer;
  background:var(--pds-fill);color:var(--pds-ink);font:inherit;box-shadow:inset 0 0 0 1px transparent;transition:background-color var(--pds-dur-fast) var(--pds-ease)}
.acx-pk-p:hover{background:var(--pds-fill-hover)}
.acx-pk-p[data-on]{box-shadow:inset 0 0 0 2px var(--pds-ink);background:var(--pds-raised)}
.acx-pk-p:focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}
.acx-pk-t{display:grid;gap:2px;min-width:0}.acx-pk-t b{font:500 15px/1.3 var(--pds-font)}.acx-pk-t b s{text-decoration:none;font:400 12px/1 var(--pds-font);color:var(--pds-ink-3);margin-left:4px}
.acx-pk-t small{font:400 12.5px/1.35 var(--pds-font);color:var(--pds-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acx-pk-t small + small{color:var(--pds-ink-3)}
.acx-pk-r{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;box-shadow:inset 0 0 0 1.5px var(--pds-line);color:transparent}
.acx-pk-r .acx-i{width:16px;height:16px}
.acx-pk-p[data-on] .acx-pk-r{background:var(--pds-ink);box-shadow:none;color:var(--pds-bg)}
.acx-pk-f{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:flex-end}
.acx-pk-f [data-pk=go]{min-width:0;max-width:100%}
.acx-pk-gt{min-width:0;overflow:hidden;text-overflow:ellipsis}
.acx-pk-f .acx-pk-bk{margin-right:auto;display:inline-flex;align-items:center;gap:2px;padding:0 14px 0 8px;box-shadow:none;color:var(--pds-ink-2)}.acx-pk-f .acx-pk-bk:hover{color:var(--pds-ink);background:var(--pds-fill)}.acx-pk-bk .acx-i{width:18px;height:18px}
.acx-pk-t b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-wrap:balance}
@media (max-width:640px){.acx-pk{place-items:end stretch;padding:12px 0 0}.acx-pk-in{width:100%;max-height:100%;border-radius:20px 20px 0 0;padding:20px 16px 0}
.acx-pk-f{position:sticky;bottom:0;z-index:2;margin:0 -16px;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));background:var(--pds-panel);box-shadow:0 -1px 0 var(--pds-line)}
.acx-pk-nt{margin-bottom:16px}}
@media (pointer:coarse){.acx-pk-nt{font-size:16px}.acx-pk-f button{min-height:44px}}
@media (max-width:480px){.acx-pk-f{flex-wrap:wrap}.acx-pk-f [data-pk=go]{order:-1;flex:1 1 100%;justify-content:center}.acx-pk-f [data-pk=no]{flex:1 1 0;justify-content:center}.acx-pk-bk{margin-right:0;flex:1 1 0;justify-content:center}}
.acx-pk .acx-av{width:36px;height:36px}
#acx{position:fixed;inset:0;z-index:4000;display:grid;grid-template-columns:minmax(0,560px) minmax(0,1fr);background:var(--pds-bg);color:var(--pds-ink);font-family:var(--pds-font);overflow:auto}
#acx .acx-l{display:flex;flex-direction:column;min-height:100dvh;padding:40px clamp(28px,6vw,72px);box-sizing:border-box}
#acx .acx-top{height:24px;display:flex;align-items:center}
#acx .acx-wm .p-wm-a{height:20px;width:auto;display:block}
#acx .acx-wm-t{font:300 20px/1 var(--pds-font)}#acx .acx-wm-t b{color:var(--pds-accent);font-weight:300}#acx .acx-wm-t span{font-size:12px;border:1px solid var(--pds-line);border-radius:9999px;padding:3px 8px;margin-left:6px}
#acx .acx-b{margin:auto 0;padding:56px 0 40px;max-width:400px;width:100%}
#acx h1{font:500 32px/1.15 var(--pds-font);letter-spacing:-.01em;margin:0 0 12px;text-wrap:balance}
#acx .acx-lede{font:400 15.5px/1.55 var(--pds-font);color:var(--pds-ink-2);margin:0 0 32px;max-width:38ch}
#acx .acx-go{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;height:52px;border-radius:9999px;border:0;cursor:pointer;
  background:var(--pds-solid);color:var(--pds-on-solid);font:600 15px/1 var(--pds-font);letter-spacing:.01em;transition:background-color var(--pds-dur-fast) var(--pds-ease),transform var(--pds-dur-fast) var(--pds-ease)}
#acx .acx-go:hover{background:var(--pds-solid-hover)}#acx .acx-go:active{transform:translateY(1px)}
#acx .acx-g{width:20px;height:20px;padding:5px;border-radius:50%;background:#fff;flex:none}
#acx .acx-as{margin:14px 0 0;text-align:center;font:400 13px/1.4 var(--pds-font);color:var(--pds-ink-3)}
#acx .acx-foot{margin:28px 0 0;font:400 13px/1.5 var(--pds-font);color:var(--pds-ink-3);max-width:40ch}
#acx .acx-link,.ac .acx-link{background:none;border:0;padding:0;font:inherit;color:var(--pds-ink-2);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
#acx .acx-link:hover,.ac .acx-link:hover{color:var(--pds-ink)}
#acx .acx-err,.ac .acx-err{margin:16px 0 0;padding:10px 14px;border-radius:10px;background:var(--pds-bad-wash);color:var(--pds-ink);font:400 13.5px/1.45 var(--pds-font)}
#acx .acx-skel{display:grid;gap:10px}#acx .acx-skel i{display:block;height:52px;border-radius:9999px;background:var(--pds-fill);animation:acxPulse 1.4s ease-in-out infinite}#acx .acx-skel i+i{width:60%;height:14px;margin:4px auto 0}
@keyframes acxPulse{50%{opacity:.5}}
#acx .acx-acct{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:var(--pds-panel);box-shadow:inset 0 0 0 1px var(--pds-hair);margin:0 0 24px}
.acx-av,.uh-av,.uh-me,.shl-av{overflow:hidden}
.acx-ph{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
.acx-av{flex:none;display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--pds-selected);color:var(--pds-ink);font:600 12.5px/1 var(--pds-font);letter-spacing:.02em}
#acx .acx-acct b{display:block;font:500 14px/1.3 var(--pds-font)}#acx .acx-acct small{display:block;font:400 12.5px/1.35 var(--pds-font);color:var(--pds-ink-3)}
#acx .acx-steps{list-style:none;margin:0 0 28px;padding:0;display:grid;gap:0}
#acx .acx-steps li{position:relative;display:flex;gap:14px;padding:0 0 18px}
#acx .acx-steps li:not(:last-child)::before{content:'';position:absolute;left:11px;top:26px;bottom:2px;width:1px;background:var(--pds-line)}
#acx .acx-dot{flex:none;width:23px;height:23px;border-radius:50%;display:grid;place-items:center;box-shadow:inset 0 0 0 1.5px var(--pds-line)}
#acx [data-s=done] .acx-dot{background:var(--pds-good);box-shadow:none;color:var(--pds-bg)}#acx [data-s=done] .acx-dot .acx-i{width:15px;height:15px}
#acx [data-s=cur] .acx-dot{box-shadow:inset 0 0 0 1.5px var(--pds-warn)}#acx [data-s=cur] .acx-dot::after{content:'';width:9px;height:9px;border-radius:50%;background:var(--pds-warn);animation:acxPulse 1.6s ease-in-out infinite}
#acx .acx-steps b{display:block;font:500 14px/1.4 var(--pds-font)}#acx .acx-steps small{display:block;font:400 12.5px/1.4 var(--pds-font);color:var(--pds-ink-3)}
#acx [data-s=next] b{color:var(--pds-ink-2)}
#acx .acx-note{display:grid;gap:10px;padding-top:24px;border-top:1px solid var(--pds-hair)}
#acx .acx-note label[for]{font:500 13.5px/1.3 var(--pds-font)}#acx .acx-note label small{font-weight:400;color:var(--pds-ink-3);margin-left:6px}
#acx textarea{width:100%;box-sizing:border-box;resize:vertical;min-height:84px;padding:12px 14px;border-radius:12px;border:0;background:var(--pds-fill);color:var(--pds-ink);font:400 14px/1.5 var(--pds-font)}
#acx textarea::placeholder{color:var(--pds-ink-3)}
#acx fieldset{border:0;margin:6px 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
#acx legend{font:500 13.5px/1.3 var(--pds-font);margin:0 0 8px;padding:0}
#acx .acx-want{position:relative;display:block;cursor:pointer}
#acx .acx-want input{position:absolute;opacity:0;pointer-events:none}
#acx .acx-want span{display:block;padding:11px 12px;border-radius:12px;box-shadow:inset 0 0 0 1px var(--pds-line);transition:background-color var(--pds-dur-fast) var(--pds-ease)}
#acx .acx-want b{display:block;font:500 13.5px/1.3 var(--pds-font)}#acx .acx-want small{display:block;font:400 12px/1.35 var(--pds-font);color:var(--pds-ink-3);margin-top:2px}
#acx .acx-want:hover span{background:var(--pds-fill)}
#acx .acx-want input:checked+span{background:var(--pds-selected);box-shadow:none;color:var(--pds-ink)}#acx .acx-want input:checked+span small{color:inherit;opacity:.8}
#acx .acx-want input:focus-visible+span{outline:2px solid var(--pds-ink);outline-offset:2px}
#acx .acx-row,.ac .ac-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
.acx-btn,.acx-ghost{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 16px;border-radius:9999px;border:0;cursor:pointer;font:600 14px/1 var(--pds-font);letter-spacing:.01em;white-space:nowrap;transition:background-color var(--pds-dur-fast) var(--pds-ease)}
.acx-btn{background:var(--pds-solid);color:var(--pds-on-solid)}.acx-btn:hover{background:var(--pds-solid-hover)}.acx-btn:disabled{opacity:.5;cursor:default}
.acx-ghost{background:transparent;color:var(--pds-ink);box-shadow:inset 0 0 0 1px var(--pds-line)}.acx-ghost:hover{background:var(--pds-fill)}.acx-ghost:disabled{opacity:.5}
.acx-i{width:17px;height:17px;fill:currentColor;flex:none}
#acx .acx-r{position:relative;display:flex;flex-direction:column;margin:16px;border-radius:24px;background:var(--pds-bg);overflow:hidden;min-height:calc(100dvh - 32px)}
#acx .acx-fig{flex:1;display:flex;align-items:center;justify-content:center;min-height:0;padding:24px;
  --hairline-plate:var(--pds-fill);--hairline-hi:var(--pds-ink);--hairline-edge:var(--pds-ink-2);--hairline-mid:var(--pds-ink-2);--hairline-lo:var(--pds-ink-3);--hairline-stroke:1}
/* the figure draws off-centre in its own 400x320 frame (ink x 70..290, y 147..285 — see the
   Ad sets drop zone): nudge it so the INK sits in the middle of the panel */
#acx .acx-fig > svg{position:static !important;width:min(92%,640px) !important;height:auto !important;transform:translate(5%,-12%)}
#acx .acx-cap{position:relative;margin:0;padding:0 40px 40px;flex:none;display:grid;gap:6px}
#acx .acx-cap b{font:500 18px/1.3 var(--pds-font)}#acx .acx-cap span{font:400 14px/1.5 var(--pds-font);color:var(--pds-ink-2)}
#acx :focus-visible,.ac :focus-visible,.acx-bar :focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}
@media (max-width:900px){#acx{grid-template-columns:1fr}#acx .acx-r{display:none}#acx .acx-l{padding:28px 20px}#acx h1{font-size:27px}}
@media (prefers-reduced-motion:reduce){#acx .acx-skel i,#acx [data-s=cur] .acx-dot::after{animation:none}#acx .acx-go:active{transform:none}}

/* the account chip, last in the Home sidebar */

/* an admin previewing someone else's view */
.acx-bar{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:3900;display:flex;align-items:center;gap:12px;padding:8px 8px 8px 16px;border-radius:9999px;
  background:var(--pds-solid);color:var(--pds-on-solid);font:400 13.5px/1.3 var(--pds-font);box-shadow:0 0 0 1px var(--pds-ink);max-width:calc(100vw - 32px)}
.acx-bar b{font-weight:600}
.acx-bar button{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 14px;border-radius:9999px;border:0;cursor:pointer;background:var(--pds-on-solid);color:var(--pds-solid);font:600 13px/1 var(--pds-font);white-space:nowrap}
@media (max-width:640px){.acx-bar > span{display:none}}

/* PERFORMANCE MARKETING: Home's setup with File as ticket only, and Status */
html[data-acc-lim] .rsp-go,
html[data-acc-lim] [data-a=pick],html[data-acc-lim] [data-a=startcell],html[data-acc-lim] [data-a=addopen],html[data-acc-lim] [data-a=approve],
html[data-acc-lim] [data-a=relab],html[data-acc-lim] [data-a=rmproj],html[data-acc-lim] [data-a=delset],html[data-acc-lim] [data-a=overview],
html[data-acc-lim] .rvd-ph,html[data-acc-lim] .adp-t.is-new,html[data-acc-lim] .adp-foot,html[data-acc-lim] [data-a=settings]{display:none !important}
/* the content team's CAS is its copy requests on All work: no Home, no tickets */
html[data-acc-role="ct"][data-acc-only] .rva-new{display:none !important}
html[data-acc-lim] [data-a=proj]{pointer-events:none;cursor:default}
html[data-acc-view] .rva-new,html[data-acc-view] .rva-add{display:none !important}
html[data-acc-lim] .rsp-tk{background:var(--pds-solid);color:var(--pds-on-solid);box-shadow:none}
html[data-acc-lim] .rsp-tk:hover{background:var(--pds-solid-hover)}

/* THE ACCESS VIEW (admin only) */
.ac{max-width:1080px;font-family:var(--pds-font);color:var(--pds-ink)}
.ac .ac-top{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:0 0 24px}
.ac .ac-tabs{display:inline-flex;gap:2px;padding:3px;border-radius:9999px;background:var(--pds-fill)}
.ac .ac-tabs button{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 16px;border:0;border-radius:9999px;background:transparent;color:var(--pds-ink-2);font:600 14px/1 var(--pds-font);cursor:pointer}
.ac .ac-tabs button:hover{color:var(--pds-ink)}
.ac .ac-tabs button[data-on]{background:var(--pds-panel);color:var(--pds-ink);box-shadow:inset 0 0 0 1px var(--pds-hair)}
.ac .ac-tabs s{text-decoration:none;font:500 12px/1 var(--pds-font);font-variant-numeric:tabular-nums;color:var(--pds-ink-3)}
.ac .ac-tabs s[data-hot]{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;box-sizing:border-box;border-radius:9999px;background:var(--pds-warn);color:#141210}
.ac .ac-pv{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.ac .ac-pv > span{font:400 13px/1 var(--pds-font);color:var(--pds-ink-3);margin-right:2px}
.ac .ac-pv .acx-ghost{height:32px;padding:0 12px;font-size:13px}
.ac .ac-pv > label{font:400 13px/1 var(--pds-font);color:var(--pds-ink-3);margin-right:2px}
.ac .ac-dd-eye > .acx-i{position:absolute;left:14px;top:50%;width:18px;height:18px;margin-top:-9px;fill:var(--pds-ink-2);pointer-events:none}
.ac .ac-dd-eye .ac-sel{padding-left:40px;min-width:250px}
/* ROLES (2026-11-03): what each role opens, one checkbox per role and capability */
.ac .ac-rl-lede{margin:0 0 18px;max-width:64ch;font:400 14px/1.55 var(--pds-font);color:var(--pds-ink-2)}
.ac .ac-rl-wrap{overflow-x:auto;border-radius:16px;box-shadow:inset 0 0 0 1px var(--pds-hair)}
.ac .ac-rl{width:100%;min-width:640px;border-collapse:collapse;font:400 14px/1.4 var(--pds-font)}
.ac .ac-rl thead th{padding:14px 8px;font:500 12px/1.2 var(--pds-font);letter-spacing:.04em;text-transform:uppercase;color:var(--pds-ink-2);text-align:center;white-space:nowrap}
.ac .ac-rl thead th:first-child{text-align:left;padding-left:20px}
.ac .ac-rl tbody th{padding:14px 12px 14px 20px;text-align:left;font-weight:400}
.ac .ac-rl tbody th b{display:block;font:500 14.5px/1.3 var(--pds-font);color:var(--pds-ink)}
.ac .ac-rl tbody th small{display:block;margin-top:3px;font:400 12.5px/1.4 var(--pds-font);color:var(--pds-ink-2)}
.ac .ac-rl tbody tr{box-shadow:inset 0 1px 0 var(--pds-hair)}
.ac .ac-rl td{padding:8px;text-align:center}
.ac .ac-rl-fix td{text-align:center;font-size:13px}
.ac .ac-ck{position:relative;display:inline-grid;place-items:center;width:40px;height:40px;border-radius:12px;cursor:pointer}
.ac .ac-ck:hover{background:var(--pds-fill)}
.ac .ac-ck input{position:absolute;inset:0;margin:0;opacity:0;cursor:pointer}
.ac .ac-ck i{display:grid;place-items:center;width:22px;height:22px;border-radius:7px;box-shadow:inset 0 0 0 1.5px var(--pds-ink-2);transition:background .15s,box-shadow .15s}
.ac .ac-ck i .acx-i{width:16px;height:16px;fill:var(--pds-panel);opacity:0}
.ac .ac-ck input:checked + i{background:var(--pds-ink);box-shadow:none}
.ac .ac-ck input:checked + i .acx-i{opacity:1}
.ac .ac-ck input:focus-visible + i{outline:2px solid var(--pds-ink);outline-offset:3px}
.ac .ac-own{font:400 12.5px/1.3 var(--pds-font);color:var(--pds-ink-2);white-space:nowrap}
.ac .ac-ck[data-ch]::after{content:'';position:absolute;top:6px;right:6px;width:6px;height:6px;border-radius:50%;background:var(--pds-warn)}
.ac .ac-rl-bar{position:sticky;bottom:12px;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-top:16px;padding:12px 12px 12px 20px;border-radius:14px;font:400 14px/1.4 var(--pds-font);background:var(--pds-panel);box-shadow:inset 0 0 0 1px var(--pds-hair)}
.ac .ac-rl-bar[data-on]{box-shadow:inset 0 0 0 1.5px var(--pds-warn)}
.ac .ac-rl-sp{flex:1}
.ac .ac-empty{display:grid;justify-items:start;gap:8px;padding:40px;border-radius:16px;box-shadow:inset 0 0 0 1px var(--pds-hair)}
.ac .ac-empty .acx-i{width:28px;height:28px;color:var(--pds-ink-3);margin-bottom:4px}
.ac .ac-empty b{font:500 17px/1.3 var(--pds-font)}.ac .ac-empty span{font:400 14px/1.55 var(--pds-font);color:var(--pds-ink-2);max-width:52ch}
.ac .ac-load{display:grid;gap:10px}.ac .ac-load i{display:block;height:84px;border-radius:16px;background:var(--pds-fill);animation:acxPulse 1.4s ease-in-out infinite}
.ac .ac-reqs{list-style:none;margin:0;padding:0;border-radius:16px;box-shadow:inset 0 0 0 1px var(--pds-hair)}
.ac .ac-req{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:16px;align-items:start;padding:20px}
.ac .ac-req + .ac-req{border-top:1px solid var(--pds-hair)}
.ac .ac-req .acx-av{width:40px;height:40px;font-size:14px}
.ac .ac-who b{display:block;font:500 16px/1.3 var(--pds-font)}.ac .ac-who small{display:block;font:400 13px/1.4 var(--pds-font);color:var(--pds-ink-2)}
.ac .ac-meta{display:block;margin-top:8px;font:400 12.5px/1.45 var(--pds-font);color:var(--pds-ink-3)}
.ac .ac-q{display:block;margin-top:12px;padding:10px 14px;border-radius:12px;background:var(--pds-fill);font:400 14px/1.5 var(--pds-font);color:var(--pds-ink);quotes:'\\201C' '\\201D';max-width:60ch}
.ac .ac-q::before{content:open-quote}.ac .ac-q::after{content:close-quote}
.ac .ac-act{display:grid;justify-items:end;gap:10px}.ac .ac-lbl{font:400 12.5px/1 var(--pds-font);color:var(--pds-ink-3)}
.ac .ac-dd{position:relative;display:inline-flex;align-items:center;max-width:100%}
.ac .ac-sel{-webkit-appearance:none;appearance:none;height:36px;min-width:220px;max-width:100%;box-sizing:border-box;padding:0 38px 0 14px;border:0;border-radius:9999px;background:var(--pds-fill);color:var(--pds-ink);font:500 13.5px/1 var(--pds-font);cursor:pointer;transition:background-color var(--pds-dur-fast) var(--pds-ease)}
.ac .ac-sel:hover{background:var(--pds-fill-hover)}
.ac .ac-sel:focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}
.ac .ac-sel:disabled{opacity:.5;cursor:default}
.ac .ac-sel option{background:var(--pds-panel);color:var(--pds-ink)}
.ac .ac-dd::after{content:'';position:absolute;right:16px;top:50%;width:7px;height:7px;margin-top:-6px;border-right:1.5px solid var(--pds-ink-2);border-bottom:1.5px solid var(--pds-ink-2);transform:rotate(45deg);pointer-events:none}
.ac .ac-add .ac-sel{min-width:240px}
.ac .ac-nr{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;max-width:100%}
.ac .ac-nr-in{width:220px;max-width:100%;height:36px;box-sizing:border-box;padding:0 14px;border:0;border-radius:9999px;background:var(--pds-fill);color:var(--pds-ink);font:400 14px/1 var(--pds-font);box-shadow:inset 0 0 0 1px var(--pds-line)}
.ac .ac-nr-in::placeholder{color:var(--pds-ink-3)}
.ac .ac-nr-in:focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}
.ac .ac-nr-err{flex-basis:100%;text-align:right;font:400 12.5px/1.4 var(--pds-font);color:var(--pds-bad)}
.ac .ac-add .ac-nr{justify-content:flex-start}
.ac .ac-nm{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:0 0 16px;padding:10px 12px 10px 16px;border-radius:16px;background:var(--pds-panel);box-shadow:inset 0 0 0 1px var(--pds-hair)}
.ac .ac-nm-l{font:500 14px/1 var(--pds-font);margin-right:4px}
.ac .ac-nm-c{display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 4px 0 12px;border-radius:9999px;background:var(--pds-fill);font:500 13px/1 var(--pds-font)}
.ac .ac-nm-c button{display:inline-grid;place-items:center;width:24px;height:24px;padding:0;border:0;border-radius:50%;background:none;color:var(--pds-ink-2);cursor:pointer}
.ac .ac-nm-c button:hover{background:var(--pds-fill-hover);color:var(--pds-ink)}
.ac .ac-nm-c button:focus-visible{outline:2px solid var(--pds-ink);outline-offset:1px}
.ac .ac-nm-c .acx-i{width:16px;height:16px;fill:currentColor}
.ac .ac-nm .acx-ghost .acx-i{width:18px;height:18px;fill:currentColor}
.ac .ac-seg{display:inline-flex;gap:2px;padding:3px;border-radius:9999px;background:var(--pds-fill)}
.ac .ac-seg button{height:30px;padding:0 12px;border:0;border-radius:9999px;background:transparent;color:var(--pds-ink-2);font:500 13px/1 var(--pds-font);cursor:pointer;white-space:nowrap}
.ac .ac-seg button:hover{color:var(--pds-ink)}
.ac .ac-seg button[data-on]{background:var(--pds-selected);color:var(--pds-ink)}
/* five roles: tighter in the People table, and the track wraps before it runs out of the column */
.ac .ac-t .ac-seg{flex-wrap:nowrap;max-width:100%}@media (max-width:1279px){.ac .ac-t .ac-seg{flex-wrap:wrap;border-radius:18px}}
.ac .ac-t td:first-child{max-width:0;width:40%}.ac .ac-t .ac-p > span{min-width:0}.ac .ac-t .ac-p b,.ac .ac-t .ac-p small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ac .ac-t .ac-seg button{padding:0 8px;font-size:12.5px}
.ac .ac-no{color:var(--pds-ink-2)}.ac .ac-no:hover{color:var(--pds-bad);background:var(--pds-bad-wash);box-shadow:none}
.ac .ac-add{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 20px;padding:14px 16px;border-radius:16px;background:var(--pds-panel);box-shadow:inset 0 0 0 1px var(--pds-hair)}
.ac .ac-add label{font:500 14px/1 var(--pds-font);margin-right:4px}
.ac .ac-add input{flex:1 1 220px;height:36px;box-sizing:border-box;padding:0 14px;border-radius:9999px;border:0;background:var(--pds-fill);color:var(--pds-ink);font:400 14px/1 var(--pds-font)}
.ac .ac-add input::placeholder{color:var(--pds-ink-3)}
.ac .ac-t{width:100%;border-collapse:collapse;font:400 14px/1.4 var(--pds-font)}
.ac .ac-t th{text-align:left;font:500 12.5px/1 var(--pds-font);color:var(--pds-ink-3);padding:0 12px 10px;border-bottom:1px solid var(--pds-hair)}
.ac .ac-t td{padding:12px;border-bottom:1px solid var(--pds-hair);vertical-align:middle}
.ac .ac-t tr[data-st=declined] .ac-p,.ac .ac-t tr[data-st=revoked] .ac-p{opacity:.62}
.ac .ac-p{display:flex;align-items:center;gap:12px;min-width:0}.ac .ac-p b{display:block;font-weight:500}.ac .ac-p small{display:block;font-size:12.5px;color:var(--pds-ink-3)}
.ac .ac-role{font:500 13px/1 var(--pds-font);color:var(--pds-ink-2)}
.ac .ac-st{font:400 13px/1 var(--pds-font);color:var(--pds-ink-2)}
.ac .ac-num{font-variant-numeric:tabular-nums;color:var(--pds-ink-2);white-space:nowrap}
.ac .ac-end{text-align:right;white-space:nowrap}.ac .ac-end > * + *{margin-left:12px}
.ac .ac-dim{color:var(--pds-ink-3)}
.ac .ac-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.ac .ac-log{list-style:none;margin:0;padding:0}
.ac .ac-day{font:500 12.5px/1 var(--pds-font);color:var(--pds-ink-3);padding:20px 0 10px}.ac .ac-day:first-child{padding-top:0}
.ac .ac-ev{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:baseline;padding:10px 0;border-bottom:1px solid var(--pds-hair)}
.ac .ac-evd{width:8px;height:8px;border-radius:50%;background:var(--pds-warn);transform:translateY(-1px)}
.ac .ac-ev[data-k=good] .ac-evd{background:var(--pds-good)}.ac .ac-ev[data-k=bad] .ac-evd{background:var(--pds-bad)}
.ac .ac-evt{font:400 14px/1.45 var(--pds-font);color:var(--pds-ink-2)}.ac .ac-evt b{font-weight:500;color:var(--pds-ink)}
.ac .ac-evt small{display:block;font-size:12px;color:var(--pds-ink-3)}
.ac .ac-ev time{font:400 12.5px/1 var(--pds-font);color:var(--pds-ink-3);font-variant-numeric:tabular-nums}
@media (max-width:860px){
  .ac .ac-req{grid-template-columns:auto minmax(0,1fr)}.ac .ac-act{grid-column:1/-1;justify-items:start}
  .ac .ac-t thead{display:none}.ac .ac-t,.ac .ac-t tbody{display:block}.ac .ac-t tr{display:grid;grid-template-columns:minmax(0,1fr);gap:8px 12px;padding:12px 0;border-bottom:1px solid var(--pds-hair)}
  .ac .ac-t td{border:0;padding:0}.ac .ac-t td:first-child{max-width:none;width:auto}.ac .ac-t td:nth-child(3){display:none}.ac .ac-end{grid-column:1/-1;text-align:left}
  .ac .ac-pv > label{display:none}
}
@media (max-width:520px){
  .ac .ac-tabs{display:flex;max-width:100%;overflow-x:auto;scrollbar-width:none}.ac .ac-tabs::-webkit-scrollbar{display:none}.ac .ac-tabs button{flex:none;padding:0 11px;font-size:13px;gap:6px}
}

/* ── A PHONE (2026-11-26, the home-screen app pass) ──
   One line per person: who, then their role as a trailing picker (Remove access… is its last
   choice). The preview picker fits its column (its longest name made it 559px wide and the page
   576px on a 375 screen). Every field is 16px, so iOS does not zoom when it is tapped; every
   control is 44px. */
@media (max-width:640px){
  .ac .ac-pv{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  .ac .ac-pv .ac-dd,.ac .ac-dd-eye{display:flex;width:100%;min-width:0}
  .ac .ac-sel,.ac .ac-dd-eye .ac-sel,.ac .ac-add .ac-sel{width:100%;min-width:0;height:44px;font-size:16px}
  .ac .ac-add{gap:8px;padding:12px}
  .ac .ac-add label{flex:1 0 100%}
  .ac .ac-add input{flex:1 0 100%;height:44px;font-size:16px}
  .ac .ac-add .ac-dd{flex:1 1 0;min-width:0}
  .ac .ac-add button[type=submit]{height:44px;flex:none}
  .ac .ac-nr-in{font-size:16px}
  .ac .ac-tabs button{height:40px}
  .ac .ac-pv .acx-ghost,.ac .acx-btn,.ac .acx-ghost{min-height:44px}
  .ac .ac-t tr{grid-template-columns:minmax(0,1fr) minmax(0,168px);align-items:center;gap:6px 12px;padding:10px 0}
  .ac .ac-t td:nth-child(2){justify-self:end;width:100%;min-width:0}
  .ac .ac-t td:nth-child(2) .ac-dd{width:100%;min-width:0}
  .ac .ac-t td:nth-child(2) .ac-sel{height:40px;padding-left:10px;padding-right:28px;font-size:16px;background:transparent;text-align:right;text-align-last:right;color:var(--pds-ink-2)}
  .ac .ac-t td:nth-child(2) .ac-dd::after{right:10px}
  .ac .ac-t td:nth-child(2) .ac-role,.ac .ac-t td:nth-child(2) .ac-st{display:block;text-align:right}
  .ac .ac-t tr[data-st=active] .ac-end{display:none}
  .ac .ac-t .acx-av{width:36px;height:36px}
  .ac .ac-p{gap:10px}
}
`;
  const st = document.createElement('style'); st.id = 'acx-css'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  const go = () => { draw(); boot(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
