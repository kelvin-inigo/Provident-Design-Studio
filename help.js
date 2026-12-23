/* HELP (2026-11-18; rebuilt 2026-12-23): the support page of PDS on the home, #/help.
   The order is the order of asking:
     1 ask      the page's largest thing is the question; answers replace the page as you type
     2 start    the one guide to watch next, on the page's only colour
     3 guides   every guide as a line of text, one sharp screen beside them for the one you point at
     4 screens  each screen this role uses, its parts numbered
     5 fixes    what to do when something is wrong
   A guide is its steps on the left and the real screen on the right, moving together. The screens
   are pictures of the local test server's demo data (help/frames/, tools/help-capture).
   WHO SEES WHAT follows Access › Roles (help-content.js says how): a change to a role's ticks
   changes its Help, and the admin's Preview as shows any role's Help. It is a view, not a lock:
   help-content.js is a public file. Signed out, only how to get in shows.
   Routes: #/help (?a=cas|ops|home puts that area first, ?q=words), #/help/<guide> (?s=step).
   Markup only: the look is design-system/skins/home.css, HELP (.he-*). Everything is a --pds token. */
(function () {
  'use strict';
  var H = window.providentHelpContent;
  if (!H) return;
  var STEP_MS = 5600, F = null, framesP = null, P = null, cx0 = null, Q = '', first1 = '', view1 = '', from = '';
  var $ = function (id) { return document.getElementById(id); };
  var reduce = function () { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // the guide's own marks: **on-screen name** and `file name`
  var md = function (s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>'); };
  var plain = function (s) { return String(s || '').replace(/\*\*|`/g, ''); };
  var ico = function (n) { return '<svg class="pds-ico" aria-hidden="true"><use href="#g-' + n + '"/></svg>'; };
  var BY = {}; H.ARTICLES.forEach(function (a) { BY[a.id] = a; });
  var AREA = {}; H.AREAS.forEach(function (a) { AREA[a.k] = a.n; });
  // how far this viewer has watched each guide (steps reached), kept on this computer only
  var SEEN_K = 'provident-help-seen';
  function seen() { try { return JSON.parse(localStorage.getItem(SEEN_K) || '{}') || {}; } catch (e) { return {}; } }
  function saw(id, n) { try { var m = seen(); if ((m[id] || 0) < n) { m[id] = n; localStorage.setItem(SEEN_K, JSON.stringify(m)); } } catch (e) {} }
  var watched = function (id) { return (seen()[id] || 0) >= BY[id].steps.length; };

  // ── who sees what ─────────────────────────────────────────────────────────────────────────
  // cx (from index.html): { out, phase (access.js: signin, pending, declined, outside, in…), admin (the
  // admin, not previewing), raw (the role, or the one previewed), name, roleLabel, preview, can(cap, role) }
  var FAM = { pm: ['pm', 'dmt'], ct: ['ct', 'cten', 'ctar'], smm: ['smm'], admin: ['admin'] };
  function visFor(a, r, cx) {
    return a.who.some(function (w) {
      if (w === 'all') return !!r;
      if (w === 'out') return false;
      if (FAM[w]) return FAM[w].indexOf(r) >= 0;
      return !!(cx.can && cx.can(w, r));
    });
  }
  function vis(a, cx) {
    if (cx.out) return a.who.indexOf('out') >= 0;
    if (cx.admin) return true;
    return visFor(a, cx.raw, cx);
  }
  // the standard roles that see a guide, in words
  var WHO_N = [['designer', 'designers'], ['smm', 'social media'], ['cten', 'the English content team'], ['ctar', 'the Arabic content team'],
    ['pm', 'performance marketing'], ['dmt', 'the Digital Marketing Team'], ['ai', 'AI Engineers']];
  function whoLine(a, cx) {
    if (a.who.length === 1 && a.who[0] === 'admin') return 'the admin';
    var l = WHO_N.filter(function (p) { return visFor(a, p[0], cx); }).map(function (p) { return p[1]; });
    return l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || 'another role';
  }
  var role = function (cx) { return H.ROLES[cx.admin ? 'admin' : cx.raw] || H.ROLES.other; };
  var mine = function (cx) { return H.ARTICLES.filter(function (a) { return vis(a, cx); }); };
  var fixes = function (cx) { return H.TROUBLE.filter(function (t) { return vis(t, cx); }); };
  var starts = function (cx) { return role(cx).start.filter(function (id) { return BY[id] && vis(BY[id], cx); }); };

  // ── the pictures ──────────────────────────────────────────────────────────────────────────
  // help/frames.json says where each named part is on its screen (x, y, w, h in %)
  function loadFrames() {
    return framesP || (framesP = fetch('help/frames.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { framesP = null; return {}; }).then(function (j) { F = j || {}; return F; }));
  }
  var src = function (f) { return 'help/frames/' + f + '.webp'; };
  // a part's box, with a little air round it: a ring drawn on a button's own edge cuts its corners
  var spot = function (f, s) {
    var b = F && F[f] && F[f].spots && F[f].spots[s]; if (!b) return null;
    var x = Math.max(.3, b[0] - .5), y = Math.max(.5, b[1] - .8);
    return [x, y, Math.min(99.7, b[0] + b[2] + .5) - x, Math.min(99.5, b[1] + b[3] + .8) - y];
  };
  function firstShot(a) { if (a.th) return a.th; for (var i = 0; i < a.steps.length; i++) if (a.steps[i].f) return [a.steps[i].f, a.steps[i].s]; return null; }
  // a screen moved in on one of its parts, that part ringed; max is the most it zooms (a 16:11 frame)
  function shot(p, max) {
    var sp = spot(p[0], p[1]), c = sp || [50, 50, 0, 0], z = sp ? Math.max(1.05, Math.min(max, .78 / (Math.max(sp[2], sp[3]) / 100))) : 1.05;
    var W = z * 100, ih = z * (16 / 11) / 1.6 * 100;
    var l = Math.max(100 - W, Math.min(0, 50 - (c[0] + c[2] / 2) * z)), t = Math.max(100 - ih, Math.min(0, 50 - (c[1] + c[3] / 2) / 100 * ih));
    return '<img src="' + src(p[0]) + '" alt="" decoding="async" style="--w:' + W.toFixed(2) + '%;--l:' + l.toFixed(2) + '%;--t:' + t.toFixed(2) + '%">' +
      (sp ? '<i class="he-ring" style="--x:' + (l + sp[0] * z).toFixed(2) + '%;--y:' + (t + sp[1] / 100 * ih).toFixed(2) + '%;--rw:' + (sp[2] * z).toFixed(2) + '%;--rh:' + (sp[3] / 100 * ih).toFixed(2) + '%"></i>' : '');
  }
  // drawn empty until the parts are known, so a picture never jumps from one crop to another
  function shotBox(a, cls, max) { var p = firstShot(a); return p ? '<span class="' + cls + ' he-shot" data-shot="' + p[0] + '" data-part="' + (p[1] || '') + '" data-max="' + max + '">' + (F ? shot(p, max) : '') + '</span>' : ''; }

  // ── the page ──────────────────────────────────────────────────────────────────────────────
  var i1 = function (n) { return ' style="--i:' + n + '"'; };
  var link = function (a, s) { return '#/help/' + a.id + (s ? '?s=' + s : ''); };
  var doing = function (a) { return a.steps.length + ' steps, about ' + a.min + (a.min === 1 ? ' minute' : ' minutes') + ' to do'; };
  function row(a, on) {
    return '<a class="he-row" href="' + link(a) + '" data-row="' + a.id + '"' + (on ? ' data-on' : '') + '><span>' + esc(a.title) + '<small>' + esc(plain(a.sum)) + '</small></span>' +
      (watched(a.id) ? '<span class="he-sub">' + ico('check') + 'Watched</span>' : '<span class="he-sub">' + a.min + ' min</span>') + '</a>';
  }
  function render(parts, q, cx) {
    stop(); cx0 = cx; q = q || {};
    var a = parts[0] && BY[parts[0]];
    if (a) return vis(a, cx) ? guide(a, cx, +q.s || 0) : other(a, cx);
    if (cx.out) return gate(cx);
    Q = q.q || ''; first1 = AREA[q.a] ? q.a : '';
    return '<div class="pds he"><header class="he-ask he-in"' + i1(0) + '><h1>Help</h1><label class="he-q"' + (Q ? ' data-has' : '') + '><input id="he-q" type="search" value="' + esc(Q) + '" placeholder="What do you need to do?" aria-label="What do you need to do?" autocomplete="off" enterkeyhint="search">' + ico('search') +
      '<button type="button" class="pds-icon-btn" data-he="clear" aria-label="Clear">' + ico('x') + '</button></label><p class="he-hint" id="he-hint"' + (Q ? ' hidden' : '') + '>' + hint(cx) + '</p></header><div id="he-body">' + body(cx) + '</div></div>';
  }
  function hint(cx) {
    var n = mine(cx).length, w = role(cx).who || cx.roleLabel || 'your role', g = n + (n === 1 ? ' guide' : ' guides');
    if (cx.admin) return g + ', every role’s. <a class="pds-link" href="#/access">Preview as</a>, in Access, shows one role’s Help.';
    return g + ' for ' + esc(w) + ', shown on the real screens with demo names.' + (cx.preview ? ' You are previewing this role.' : '');
  }
  var body = function (cx) { return Q.trim() ? answers(cx) : rest(cx); };
  function rest(cx) {
    var g = mine(cx), st = starts(cx), n = 0, h = '';
    while (n < st.length && watched(st[n])) n++;
    if (n < st.length) {
      var a = BY[st[n]];
      h += '<section class="he-start pds-glow is-full he-in"' + i1(2) + ' aria-label="Start here"><div class="he-say"><p class="he-lab">' + (n ? 'Next, ' + (n + 1) + ' of ' + st.length : 'New here? Start with this') + '</p><h2>' + esc(a.title) + '</h2><p class="he-what">' + esc(plain(a.sum)) + '</p>' +
        '<div class="he-go"><a class="pds-btn is-solid" href="' + link(a) + '" aria-label="Watch: ' + esc(a.title) + '">' + ico('tri') + 'Watch</a><span>' + Math.round(a.steps.length * STEP_MS / 1000) + ' seconds</span></div>' +
        (st.length > 1 ? '<ol class="he-three" aria-label="The first guides for your role">' + st.map(function (id, i) { var d = watched(id); return '<li data-s="' + (d ? 'done' : i === n ? 'cur' : 'todo') + '"><a href="' + link(BY[id]) + '"><i></i>' + esc(BY[id].title) + (d ? '<span>Watched</span>' : '') + '</a></li>'; }).join('') + '</ol>' : '') + '</div>' +
        '<a class="he-peek-a" href="' + link(a) + '" tabindex="-1" aria-hidden="true">' + shotBox(a, 'he-peek', 1.5) + '</a></section>';
    }
    var top = first1 || role(cx).area, on = null;
    var areas = H.AREAS.filter(function (r) { return g.some(function (a) { return a.area === r.k; }); }).sort(function (a, b) { return (b.k === top) - (a.k === top); });
    if (!areas.length) return h + '<p class="he-stuck"><b>Nothing here for your role yet.</b> The admin chooses what each role opens, under Access › Roles.</p>';
    h += '<section class="he-sec he-all he-in"' + i1(4) + ' aria-label="All guides"><div>' + areas.map(function (r) {
      var l = g.filter(function (a) { return a.area === r.k; }), gs = []; l.forEach(function (a) { if (gs.indexOf(a.group) < 0) gs.push(a.group); });
      return '<div class="he-area" id="he-a-' + r.k + '"><h2 class="he-h2">' + esc(r.n) + '</h2>' + gs.map(function (k) {
        return '<div class="he-grp"><h3>' + esc(k) + '</h3><ul>' + l.filter(function (a) { return a.group === k; }).map(function (a) { var o = !on && firstShot(a); if (o) on = a; return '<li>' + row(a, o) + '</li>'; }).join('') + '</ul></div>'; }).join('') + '</div>';
    }).join('') + '</div><div class="he-view" id="he-view" aria-hidden="true">' + (on ? beside(on) : '') + '</div></section>';
    var v = H.VIEWS.filter(function (x) { return vis(x, cx); }).sort(function (a, b) { return (b.area === top) - (a.area === top); });
    if (v.length) {
      if (!v.some(function (x) { return x.id === view1; })) view1 = v[0].id;
      h += '<section class="he-sec he-scr" aria-labelledby="he-h-scr"><h2 class="he-h2" id="he-h-scr">What is where</h2><div class="he-names" role="group" aria-label="Screen">' + v.map(function (x) { return '<button type="button" class="he-x he-name" data-he="view" data-v="' + x.id + '" aria-pressed="' + (x.id === view1) + '">' + esc(x.n) + '</button>'; }).join('') + '</div><div id="he-map">' + map() + '</div></section>';
    }
    var fx = fixes(cx);
    if (fx.length) h += '<section class="he-sec he-fixes" aria-labelledby="he-h-fix"><h2 class="he-h2" id="he-h-fix">Something not working?</h2><div>' + fx.map(function (t, i) { return '<details class="he-fix"' + (i > 5 ? ' hidden' : '') + '><summary>' + esc(t.q) + ico('chevd') + '</summary><p>' + md(t.a) + '</p></details>'; }).join('') +
      (fx.length > 6 ? '<button type="button" class="pds-btn is-quiet he-allfix" data-he="allfix">Show all ' + fx.length + '</button>' : '') + '</div></section>';
    return h + (cx.admin ? '' : '<p class="he-stuck"><b>Still stuck?</b> Ask the admin. They can open PDS exactly as your role sees it.</p>');
  }
  function beside(a) { return shotBox(a, 'he-pic', 1.7) + '<p>' + esc(plain(a.sum)) + '</p><p>' + doing(a) + '</p>'; }
  // a screen and its parts. Until the parts are known only the names show
  function map() {
    var w = H.VIEWS.filter(function (x) { return x.id === view1; })[0]; if (!w) return '';
    var pins = w.pins.filter(function (p) { return !F || spot(w.f, p[0]); }), at = [];
    return '<div class="he-map"><img src="' + src(w.f) + '" alt="' + esc(w.n) + ', with demo names" loading="lazy" decoding="async"><i class="he-ring"></i>' + (F ? pins.map(function (p, i) {
      var s = spot(w.f, p[0]), x = s[0], y = s[1];
      if (at.some(function (o) { return Math.abs(o[0] - x) < 3 && Math.abs(o[1] - y) < 3; })) x = Math.min(99, s[0] + s[2] + 1.4);
      at.push([x, y]);
      return '<button type="button" class="he-x he-pin" data-pin="' + s.join() + '" style="left:' + Math.max(2.4, x) + '%;top:' + Math.max(3, y) + '%" aria-label="' + esc(p[1]) + '">' + (i + 1) + '</button>'; }).join('') : '') + '</div>' +
      '<ol class="he-parts">' + pins.map(function (p, i) { return '<li' + (F ? ' data-pin="' + spot(w.f, p[0]).join() + '"' : '') + '><span>' + (i + 1) + '</span><div><b>' + esc(p[1]) + '</b>' + esc(p[2]) + '</div></li>'; }).join('') + '</ol>';
  }

  // ── answers: each guide by its best step, and the fixes ───────────────────────────────────
  function answers(cx) {
    var w = Q.trim().toLowerCase().split(/\s+/), low = function (t) { return plain(t).toLowerCase(); }, has = function (t) { t = low(t); return w.every(function (x) { return t.indexOf(x) >= 0; }); };
    var hit = function (t) { var h = md(t); w.forEach(function (x) { if (x.length > 1) h = h.replace(new RegExp('(' + esc(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![^<]*>)(?![^&\\s]*;)', 'gi'), '\u0001$1\u0002'); }); return h.replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>'); };
    var gs = mine(cx).map(function (a) {
      var i = -1; a.steps.some(function (s, k) { if (has(s.t)) { i = k; return true; } });
      var t = has(a.title), m = (a.more || []).filter(has)[0];
      return t || i >= 0 || m || has(a.sum) || has(a.title + ' ' + a.sum + ' ' + a.steps.map(function (s) { return s.t; }).join(' ')) ? { a: a, i: i, m: m, r: t ? 0 : i >= 0 ? 1 : 2 } : null;
    }).filter(Boolean).sort(function (x, y) { return x.r - y.r; });
    // the words together beat the same words scattered
    if (w.length > 1) {
      var ph = w.join(' '), whole = function (t) { return low(t).indexOf(ph) >= 0; };
      var ex = gs.filter(function (x) { return whole(x.a.title) || whole(x.a.sum) || x.a.steps.some(function (s, k) { if (whole(s.t)) { x.i = k; return true; } }); });
      if (ex.length) gs = ex;
    }
    var fs = fixes(cx).filter(function (t) { return has(t.q + ' ' + t.a); }), h = '';
    if (!gs.length && !fs.length) return '<div class="he-ans he-none"><h2>Nothing for “' + esc(Q.trim()) + '”</h2><p>Try the word on the button, or one of these.</p><div>' + role(cx).tips.map(function (t) { return '<button type="button" class="pds-chip" data-he="tip">' + esc(t) + '</button>'; }).join('') + '</div></div>';
    if (fs.length) h += '<h2>' + (fs.length === 1 ? '1 fix' : fs.length + ' fixes') + '</h2><ul class="he-res">' + fs.map(function (t) { return '<li><div><h3>' + hit(t.q) + '</h3><p>' + hit(t.a) + '</p></div></li>'; }).join('') + '</ul>';
    if (gs.length) h += '<h2>' + (gs.length === 1 ? '1 guide' : gs.length + ' guides') + '</h2><ul class="he-res">' + gs.map(function (x) { return '<li><a href="' + link(x.a, x.i > 0 ? x.i + 1 : 0) + '"><h3>' + hit(x.a.title) + '</h3><p>' + hit(x.i >= 0 ? x.a.steps[x.i].t : x.m || x.a.sum) + '</p><span class="he-sub">' + (x.i >= 0 ? 'Step ' + (x.i + 1) + ' of ' + x.a.steps.length : x.a.steps.length + ' steps') + '</span></a></li>'; }).join('') + '</ul>';
    return '<div class="he-ans" role="region" aria-label="Answers">' + h + '</div>';
  }
  // the field stays where it is: only what is under it changes
  function ask(v, keep) {
    var i = $('he-q'), b = $('he-body'); if (!i || !b || !cx0) return;
    Q = v; if (i.value !== v) i.value = v;
    history.replaceState(null, '', '#/help' + (v.trim() ? '?q=' + encodeURIComponent(v) : first1 ? '?a=' + first1 : ''));
    i.parentNode.toggleAttribute('data-has', !!v); $('he-hint').hidden = !!v.trim();
    var pg = $('pg'); if (pg) pg.removeAttribute('data-in');   // the arrival plays once, never per letter
    b.innerHTML = body(cx0); if (keep) i.focus();
  }

  // ── before signing in, and a guide that is another role's ─────────────────────────────────
  // SIGNED IN BUT NOT LET IN (2026-12-11): a waiting, declined or outside account is already
  // signed in, so it is not asked to sign in; it is told where it stands
  function gate(cx) {
    var ph = cx.phase || '', a = BY['home-signin'], WAIT = {
      pending: ['Your request is with the admin', 'You are signed in. The guides for your role show here once they let you in.'],
      declined: ['This account has not been let in', 'You are signed in, but the admin said no to this account. Ask them; your guides show here once they let you in.'],
      outside: ['That account can’t use the studios', 'Sign in with your Provident Google account to see the guides for your role.'] };
    var w = WAIT[ph] || ['Sign in to see your guides', 'They follow your role: what you do in each studio, step by step, on the real screens.'];
    return '<div class="pds he"><header class="he-ask he-gate he-in"' + i1(0) + '><h1>Help</h1><h2>' + w[0] + '</h2><p class="he-hint">' + w[1] + '</p><div class="he-do">' + (ph === 'pending' || ph === 'declined' ? '' : '<button class="pds-btn is-solid" type="button" data-sign="in">Sign in with Google</button>') + '<a class="pds-btn" href="#/">Back</a></div></header>' +
      (a ? '<section class="he-sec he-in"' + i1(2) + ' aria-label="Getting in"><div class="he-grp"><h3>' + esc(a.group) + '</h3><ul><li>' + row(a) + '</li></ul></div></section>' : '') + '</div>';
  }
  function other(a, cx) {
    return '<div class="pds he">' + back() + '<div class="he-ans he-none"><h1>This guide is for another role</h1><p>“' + esc(a.title) + '” is for ' + esc(cx.out ? 'people who are signed in' : whoLine(a, cx)) + '.</p><div><a class="pds-btn" href="#/help">See your guides</a></div></div></div>';
  }

  // ── a guide ───────────────────────────────────────────────────────────────────────────────
  // Back returns to where the guide was opened: the list on that row, or the answers
  var back = function () { return '<div class="he-bar"><a class="he-back" href="' + (from || '#/help') + '">' + ico('l') + 'Help</a></div>'; };
  function goTo(a) {   // a guide's own way in: the page it is about, or its studio
    if (!a.go || !cx0 || cx0.out) return '';
    var w = a.go[1], href = w === 'casv' ? null : w === 'ops' ? encodeURI('Provident Organic Studio.dc.html') + '#view=new' : w;
    return '<div class="he-do he-in"' + i1(3) + '><a class="pds-btn" id="he-go" ' + (href ? 'href="' + href + '"' : 'data-casv href="' + esc(casvAt()) + '"') + '>' + esc(a.go[0]) + ico('r') + '</a></div>';
  }
  function casvAt() { var v = ''; try { v = localStorage.getItem('provident-casv-local') || ''; } catch (e) {} return (/^https?:\/\//.test(v) ? v.replace(/\/+$/, '') : 'http://localhost:8794') + '/'; }
  function guide(a, cx, at) {
    var used = []; a.steps.forEach(function (s) { if (s.f && used.indexOf(s.f) < 0) used.push(s.f); });
    var rel = mine(cx).filter(function (x) { return x.group === a.group && x.area === a.area && x.id !== a.id; });
    return '<div class="pds he">' + back() + '<article class="he-g" id="he-g" data-id="' + a.id + '" data-at="' + at + '"><header class="he-open he-in"' + i1(0) + '><h1>' + esc(a.title) + '</h1><p>' + doing(a) + '</p></header>' +
      '<ol class="he-steps he-in"' + i1(2) + '>' + a.steps.map(function (s, i) { return '<li><button type="button" class="he-x he-step" data-he="step" data-st="' + i + '"><i></i><span>' + (i + 1) + '</span><span>' + md(s.t) + '</span></button></li>'; }).join('') + '</ol>' +
      '<div class="he-play pds-glow is-full he-in"' + i1(1) + '><div class="he-stage" id="he-stage" tabindex="0" role="group" aria-label="The screen for each step. Left and right arrows change step, space plays and pauses."><div class="he-cam">' + used.map(function (f) { return '<img src="' + src(f) + '" alt="" data-f="' + f + '" decoding="async">'; }).join('') + '<i class="he-ring"></i></div><div class="he-words" aria-hidden="true"><p></p></div></div>' +
      '<div class="he-ctl"><button type="button" class="pds-icon-btn is-solid" id="he-pp" data-he="play" aria-label="Play">' + ico('tri') + '</button><p id="he-of" aria-live="polite"></p><button type="button" class="pds-icon-btn" data-he="move" data-by="-1" aria-label="Previous step">' + ico('chevl') + '</button><button type="button" class="pds-icon-btn" data-he="move" data-by="1" aria-label="Next step">' + ico('chev') + '</button></div></div>' + goTo(a) + '</article>' +
      (a.video ? '<section class="he-know"><h2>Recorded</h2><video controls preload="metadata" src="' + esc(a.video) + '"></video></section>' : '') +
      (a.more && a.more.length ? '<section class="he-know"><h2>Worth knowing</h2><ul>' + a.more.map(function (m) { return '<li>' + md(m) + '</li>'; }).join('') + '</ul></section>' : '') +
      (rel.length ? '<section class="he-next"><h2>' + esc(a.group) + '</h2><ul>' + rel.map(function (x) { return '<li>' + row(x) + '</li>'; }).join('') + '</ul></section>' : '') + '</div>';
  }

  // ── the player ────────────────────────────────────────────────────────────────────────────
  function stop() { if (P && P.raf) cancelAnimationFrame(P.raf); P = null; }
  function step(i) {
    if (!P) return;
    var a = P.a, n = a.steps.length; i = Math.max(0, Math.min(n - 1, i)); P.i = i; P.t0 = performance.now(); P.done = false; saw(a.id, i + 1);
    var s = a.steps[i], st = P.el.querySelector('.he-stage'), cam = st.querySelector('.he-cam'), ring = st.querySelector('.he-ring'), sp = s.f && spot(s.f, s.s), w = st.querySelector('.he-words > p');
    st.toggleAttribute('data-words', !s.f); st.toggleAttribute('data-ring', !!sp);
    if (s.f) {
      st.querySelectorAll('img').forEach(function (m) { m.toggleAttribute('data-on', m.dataset.f === s.f); });
      // the camera: a whole 1440 screen makes a button a few pixels tall, so the stage moves in on the
      // part the step names, more on a narrow stage, never past the screen's edge
      var z = 1, tx = 0, ty = 0;
      if (sp) {
        var nar = st.clientWidth < 600; z = Math.max(1, Math.min(nar ? 3 : 1.8, (nar ? .9 : .72) / (Math.max(sp[2], sp[3]) / 100)));
        tx = Math.max(1 - z, Math.min(0, .5 - (sp[0] + sp[2] / 2) / 100 * z)); ty = Math.max(1 - z, Math.min(0, .5 - (sp[1] + sp[3] / 2) / 100 * z));
        put(ring, sp);
      }
      cam.style.transform = 'translate(' + (tx * 100).toFixed(2) + '%,' + (ty * 100).toFixed(2) + '%) scale(' + z.toFixed(3) + ')'; cam.style.setProperty('--z', z.toFixed(3));
    } else { w.innerHTML = md(s.t); w.classList.toggle('is-long', plain(s.t).length > 110); }
    P.el.querySelectorAll('[data-st]').forEach(function (b, k) { b.parentNode.dataset.s = k < i ? 'done' : k === i ? 'cur' : 'todo'; b.querySelector('i').style.setProperty('--p', 0); if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $('he-of').textContent = 'Step ' + (i + 1) + ' of ' + n; paint();
  }
  function put(ring, s) { ['--x', '--y', '--rw', '--rh'].forEach(function (k, j) { ring.style.setProperty(k, s[j] + '%'); }); }
  function paint() {   // the forward move is the solid one: play while watching, the page itself once done
    var b = $('he-pp'), go = $('he-go'); if (!b) return;
    b.innerHTML = ico(P.done ? 'again' : P.on ? 'pause' : 'tri'); b.setAttribute('aria-label', P.done ? 'Watch again' : P.on ? 'Pause' : 'Play');
    if (go) go.classList.toggle('is-solid', P.done); b.classList.toggle('is-solid', !(P.done && go));
  }
  function tick() {
    if (!P) return;
    P.raf = requestAnimationFrame(function (now) {
      if (!P) return;
      if (!P.el.isConnected) { stop(); return; }
      // paused or hidden, it holds its place: the clock moves on without it
      var dt = now - (P.last || now); P.last = now;
      if (!P.on || document.hidden) P.t0 += dt;
      else {
        var p = (now - P.t0) / STEP_MS, c = P.el.querySelector('[data-s="cur"] i');
        if (c) c.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(3));
        if (p >= 1) { if (P.i < P.a.steps.length - 1) step(P.i + 1); else { P.on = false; P.done = true; paint(); } }
      }
      tick();
    });
  }
  function toggle() { if (!P) return; if (P.done) { P.on = true; step(0); } else { P.on = !P.on; paint(); } }

  // after the page is in: the pictures' parts, the player, and back to the row a guide was opened from
  function mount(pg) {
    var g = pg.querySelector('#he-g');
    if (!g && from && location.hash === from && from !== '#/help') from = '';
    var r = !g && P0row && pg.querySelector('[data-row="' + P0row + '"]'); P0row = '';
    if (r) { var t = r.getBoundingClientRect().top; if (t < 0 || t > innerHeight - 120) window.scrollTo(0, scrollY + t - innerHeight / 3); r.focus({ preventScroll: true }); }
    loadFrames().then(function () {
      if (!pg.isConnected) return;
      fill(pg);
      if (g && g.isConnected && !P) { var at = +g.dataset.at; P = { a: BY[g.dataset.id], el: g, i: 0, on: !reduce() && !at, done: false, raf: 0, last: 0, t0: 0 }; step(at ? at - 1 : 0); tick(); }
    });
  }
  var P0row = '';
  function fill(root) {
    root.querySelectorAll('[data-shot]').forEach(function (e) { if (!e.firstChild) e.innerHTML = shot([e.dataset.shot, e.dataset.part], +e.dataset.max); });
    var m = root.querySelector('#he-map'); if (m && !m.querySelector('.he-pin')) m.innerHTML = map();
  }

  // ── wiring ────────────────────────────────────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.he a[href],.he [data-he]'); if (!t) return;
    var k = t.dataset.he;
    if (!k) {   // leaving for a guide: remember this list, or these answers, and the row
      if (/^#\/help\//.test(t.getAttribute('href')) && !$('he-g')) { from = $('he-q') ? location.hash : ''; }
      else if (t.classList.contains('he-back') && $('he-g')) P0row = $('he-g').dataset.id;
      return;
    }
    if (k === 'clear') { e.preventDefault(); ask('', 1); }
    else if (k === 'tip') ask(t.textContent, 1);
    else if (k === 'view') { view1 = t.dataset.v; t.parentNode.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); }); $('he-map').innerHTML = map(); }
    else if (k === 'allfix') { var h = t.parentNode.querySelectorAll('details[hidden]'); h.forEach(function (x) { x.hidden = false; }); h[0].querySelector('summary').focus(); t.remove(); }
    else if (k === 'step') step(+t.dataset.st);
    else if (k === 'move') { if (P) step(P.i + +t.dataset.by); }
    else if (k === 'play') toggle();
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'he-q') ask(e.target.value); });
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t.id === 'he-q') {
      if (e.key === 'Escape' && Q) { e.preventDefault(); ask('', 1); }
      if (e.key === 'Enter') { var a = document.querySelector('.he-res a'); if (a) { e.preventDefault(); a.click(); } }
      return;
    }
    if (!P || !P.el.isConnected || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || (t.closest && t.closest('[role=menu],[role=dialog],dialog'))) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(P.i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(P.i - 1); }
    else if (e.key === ' ' && (t.id === 'he-stage' || t === document.body)) { e.preventDefault(); toggle(); }
  });
  // the picture follows the line you point at or tab to; it changes once the new screen is ready
  var want = null;
  function follow(e) {
    if (!e.target.closest) return;
    var r = e.target.closest('.he-all [data-row]'), v = $('he-view');
    if (r && v && !r.hasAttribute('data-on') && v.offsetParent) {
      document.querySelectorAll('.he-row[data-on]').forEach(function (x) { x.removeAttribute('data-on'); }); r.setAttribute('data-on', '');
      var a = BY[r.dataset.row], p = firstShot(a), swap = function () { if (want === a && v.isConnected) v.innerHTML = beside(a); }; want = a;
      if (p) { var im = new Image(); im.src = src(p[0]); im.decode().then(swap, swap); } else swap();
    }
    var pin = e.target.closest('#he-map [data-pin]'), m = document.querySelector('.he-map');
    if (pin && m) { put(m.querySelector('.he-ring'), pin.dataset.pin.split(',')); m.setAttribute('data-ring', ''); }
    else if (m && m.hasAttribute('data-ring') && !e.target.closest('#he-map')) m.removeAttribute('data-ring');
  }
  document.addEventListener('pointerover', follow); document.addEventListener('focusin', follow);

  window.providentHelp = { render: render, mount: mount, stop: stop, visible: function (cx) { return mine(cx).map(function (a) { return a.id; }); } };
})();
