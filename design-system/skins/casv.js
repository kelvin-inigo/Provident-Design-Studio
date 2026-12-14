/* CASV: Google Drive leaves the library (user, 2026-12-11: "have this else where").
   Its section is moved, whenever CASV draws it, into a panel that opens from the top bar's cloud
   button. Opening the panel no longer starts a sync; the panel's own Sign in / Sync now button does,
   through the cloud button's own handler. CASV's code is untouched. */
(function () {
  function go() {
    var btn = document.getElementById('syncBtn'), lib = document.getElementById('lib');
    if (!btn || !lib) return;
    var pop = document.createElement('div');
    pop.id = 'dsPop'; pop.className = 'casv-dspop'; pop.setAttribute('popover', '');
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Google Drive');
    document.body.appendChild(pop);

    // the library (Edit) and the Media page's left column both draw it
    var homes = [lib, document.getElementById('mpg')].filter(Boolean);
    function take() {
      homes.forEach(function (h) {
        var s = h.querySelector('#dsSec'); if (!s) return;
        var old = pop.querySelector('#dsSec'); if (old && old !== s) old.remove();
        pop.appendChild(s);
      });
    }
    homes.forEach(function (h) { new MutationObserver(take).observe(h, { childList: true, subtree: true }); });
    take();

    function place() {
      var r = btn.getBoundingClientRect(), w = Math.min(360, innerWidth - 24);
      pop.style.width = w + 'px';
      pop.style.top = (r.bottom + 8) + 'px';
      pop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
    }
    var pass = false, wasOpen = false;
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('pointerdown', function () { wasOpen = pop.matches(':popover-open'); }, true);
    btn.addEventListener('click', function (e) {
      if (pass) return;                       // the panel's own button: let CASV sync
      e.stopImmediatePropagation();
      if (wasOpen || pop.matches(':popover-open')) { wasOpen = false; try { pop.hidePopover(); } catch (x) {} return; }
      place(); pop.showPopover();
    }, true);
    pop.addEventListener('toggle', function () { btn.setAttribute('aria-expanded', pop.matches(':popover-open') ? 'true' : 'false'); });
    pop.addEventListener('click', function (e) {
      if (!e.target.closest('[data-dsync]')) return;
      pass = true; btn.click(); pass = false;
    });
    addEventListener('resize', function () { if (pop.matches(':popover-open')) place(); });
  }
  // Placement preview is a dark room in both themes: its bar takes the dark tokens
  new MutationObserver(function () {
    document.querySelectorAll('.mk-ov:not([data-theme])').forEach(function (o) { o.setAttribute('data-theme', 'dark'); });
  }).observe(document.body, { childList: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

// the library's filter track scrolls sideways; its right-edge fade goes once the end is reached
document.addEventListener('scroll', function (e) {
  var f = e.target; if (!f || !f.classList || !f.classList.contains('vs-fl')) return;
  if (f.scrollLeft + f.clientWidth >= f.scrollWidth - 2) f.setAttribute('data-casv-end', ''); else f.removeAttribute('data-casv-end');
}, true);

// ── the library's Show / Folder / Sort live in one menu under a Filter button beside the search.
// They stay inside #lib (CASV's listeners live there and renderLib rebuilds the section), so the
// skin regroups them after each render and keeps the menu's open state on #lib.
(function () {
  var SV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
  function lib() { return document.getElementById('lib'); }
  function busy(L) {                              // how many settings differ from the plain view
    var n = 0, f = L.querySelector('.vs-fc[aria-pressed=true]'), d = L.querySelector('#libDir'), s = L.querySelector('#libSort');
    if (f && f.dataset.libf !== 'all') n++;
    if (d && d.value) n++;
    if (s && s.value && s.value !== 'new') n++;
    return n;
  }
  function build() {
    var L = lib(); if (!L) return;
    var fl = L.querySelector('.vs-sec > .vs-fl'); if (!fl) { sync(); return; }
    var sec = fl.parentElement, first = sec.querySelector(':scope > .vs-lt');
    var menu = document.createElement('div');
    menu.className = 'casv-flt'; menu.id = 'casvFlt'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Filter and sort');
    var rows = [].slice.call(sec.querySelectorAll(':scope > .vs-lt')).filter(function (r) { return r !== first; });
    var cap = function (t) { var s = document.createElement('span'); s.className = 'casv-flt-cap'; s.textContent = t; return s; };
    menu.appendChild(cap('Show')); menu.appendChild(fl);
    rows.forEach(function (r) {
      r.classList.add('casv-flt-row');
      var l = document.createElement('span'); l.className = 'casv-flt-l';
      l.textContent = r.querySelector('#libSort') ? 'Sort' : 'Folder';
      r.insertBefore(l, r.firstChild); menu.appendChild(r);
    });
    first.after(menu);
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'casv-fltbtn'; b.setAttribute('aria-controls', 'casvFlt'); b.title = 'Filter and sort';
    b.innerHTML = SV + '<span>Filter</span><b></b>';
    var qi = first.querySelector('.vs-q input'); if (qi) qi.placeholder = 'Search';   // the field is narrower now; the label still names what it searches
    var vw = first.querySelector('.vs-vw'); if (vw) first.insertBefore(b, vw); else first.appendChild(b);
    sync();
  }
  function sync() {
    var L = lib(); if (!L) return;
    var b = L.querySelector('.casv-fltbtn'); if (!b) return;
    var n = busy(L), open = L.dataset.casvFlt === 'open';
    var t = n ? String(n) : '', k = b.querySelector('b');   // write only what changed: the observer watches this subtree
    if (k.textContent !== t) k.textContent = t;
    if (!!n !== b.hasAttribute('data-busy')) { if (n) b.setAttribute('data-busy', ''); else b.removeAttribute('data-busy'); }
    var m = L.querySelector('#casvFlt'), row = b.parentElement;   // the menu hangs under the search line, its right edge on the line's
    if (open && m && row) { m.style.display = 'flex'; var cb = (m.offsetParent || row.parentElement).getBoundingClientRect(), rr = row.getBoundingClientRect(); m.style.display = '';
      var t2 = Math.round(rr.bottom - cb.top + 8) + 'px', r2 = Math.round(cb.right - rr.right) + 'px';
      if (m.style.top !== t2) m.style.top = t2; if (m.style.right !== r2) m.style.right = r2;
      var d = Math.round(m.getBoundingClientRect().right - rr.right);   // the containing block may be offset (scrollbar, padding): correct by what landed
      if (d) m.style.right = (parseFloat(m.style.right) + d) + 'px'; }
    var ex = open ? 'true' : 'false'; if (b.getAttribute('aria-expanded') !== ex) b.setAttribute('aria-expanded', ex);
  }
  function setOpen(v) { var L = lib(); if (!L) return; if (v) L.dataset.casvFlt = 'open'; else delete L.dataset.casvFlt; sync(); }
  function go() {
    var L = lib(); if (!L) return;
    build();
    new MutationObserver(function () { if (L.querySelector('.vs-sec > .vs-fl')) build(); else sync(); }).observe(L, { childList: true, subtree: true });
    L.addEventListener('change', function () { setTimeout(sync, 0); });
    document.addEventListener('click', function (e) {
      var L2 = lib(); if (!L2) return;
      if (e.target.closest('.casv-fltbtn')) { setOpen(L2.dataset.casvFlt !== 'open'); return; }
      if (L2.dataset.casvFlt === 'open' && !e.target.closest('.casv-flt') && document.contains(e.target)) setOpen(false);
    }, true);
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && lib() && lib().dataset.casvFlt === 'open') setOpen(false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

// ── the file menu, regrouped: the video's name as an editable title, then New / Open / Save, then a
// Theme row with a two-icon switch (the original theme item stays, hidden, and does the switching).
(function () {
  function go() {
    var p = document.getElementById('filePop'); if (!p || p.dataset.casv) return; p.dataset.casv = '1';
    var $ = function (id) { return document.getElementById(id); };
    var name = p.querySelector('.vs-mname'); if (name) { var l = name.querySelector('label'); if (l) l.textContent = 'Video name'; }
    p.querySelectorAll(':scope > hr').forEach(function (h) { h.remove(); });
    function group(t, ids) {
      var g = document.createElement('div'); g.className = 'casv-mgrp'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', t);
      var c = document.createElement('span'); c.className = 'casv-mcap'; c.textContent = t; g.appendChild(c);
      ids.forEach(function (id) { var b = $(id); if (b) g.appendChild(b); });
      return g;
    }
    var after = name || p.firstChild;
    var gs = [group('New', ['newBtn', 'scriptBtn', 'prevBtn2']), group('Open', ['openBtn', 'openDriveBtn']), group('Save', ['setBtn'])];
    gs.reverse().forEach(function (g) { after.after(g); });
    var th = $('themeBtn'), inst = $('installBtn');
    var row = document.createElement('div'); row.className = 'casv-mtheme';
    var S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    row.innerHTML = '<span>Theme</span><span class="casv-mseg" role="radiogroup" aria-label="Theme">' +
      '<button type="button" role="radio" data-casvth="light" title="Light" aria-label="Light">' + S + '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6 6l1.3 1.3M16.7 16.7 18 18M6 18l1.3-1.3M16.7 7.3 18 6"/></svg></button>' +
      '<button type="button" role="radio" data-casvth="dark" title="Dark" aria-label="Dark">' + S + '<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/></svg></button></span>';
    p.appendChild(row);
    if (th) { th.hidden = true; th.classList.add('casv-gone'); }
    if (inst) p.appendChild(inst);
    function paint() {
      var cur = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
      row.querySelectorAll('[data-casvth]').forEach(function (b) { var on = b.dataset.casvth === cur; if (on) b.setAttribute('data-on', '1'); else b.removeAttribute('data-on'); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    }
    row.addEventListener('click', function (e) {
      var b = e.target.closest('[data-casvth]'); if (!b || b.hasAttribute('data-on') || !th) return;
      th.hidden = false; th.click(); th.hidden = true; setTimeout(paint, 0);
    });
    new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

// Two-way choices drawn as switches (casv-skin section 30): name them as switches for screen readers
// and say on the pointer what a click does. CASV redraws the inspector often; only changed values are written.
(function () {
  function fix() {
    var vt = document.getElementById('voTarget');   // the compact Length field: the long placeholder would be cut
    if (vt && vt.placeholder !== 'Natural') vt.placeholder = 'Natural';
    document.querySelectorAll('.vs-rail.r .vs-seg.s').forEach(function (g) {
      var a = g.children[0], b = g.children[1]; if (!a || !b) return;
      var on = a.hasAttribute('data-on'), lab = (g.parentElement.firstElementChild || {}).textContent || '';
      var t = (on ? a.textContent : b.textContent).trim() + ' — click for ' + (on ? b.textContent : a.textContent).trim();
      if (g.getAttribute('role') !== 'switch') g.setAttribute('role', 'switch');
      if (g.getAttribute('aria-checked') !== String(on)) g.setAttribute('aria-checked', String(on));
      if (g.getAttribute('aria-label') !== lab.trim()) g.setAttribute('aria-label', lab.trim());
      if (g.title !== t) g.title = t;
    });
  }
  function soon() { fix(); }
  function go() { fix(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-on'] }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

// Choices that are a list, not a few short words, become a dropdown (2026-12-11, by request:
// "dropdown"): the camera move's groups and the Take's model. CASV's own buttons stay in the tree,
// hidden, and do the choosing; the select mirrors whichever is chosen and clicks the one picked.
// CASV redraws the inspector often, so the select is rebuilt only when its group's buttons change.
(function () {
  var SETS = [{ sel: '.vs-rail.r .vs-gp-grp', on: function (b) { return b.getAttribute('aria-pressed') === 'true'; }, label: 'Move group', none: 'Search results' },
              { sel: '.vs-rail.r .vs-gp-mdl', on: function (b) { return b.hasAttribute('data-on'); }, label: 'Model' }];
  function fix() {
    SETS.forEach(function (S) {
      document.querySelectorAll(S.sel).forEach(function (g) {
        var bs = [].slice.call(g.querySelectorAll('button')); if (!bs.length) return;
        var w = g.nextElementSibling && g.nextElementSibling.classList.contains('casv-dd') ? g.nextElementSibling : null;
        var key = bs.map(function (b) { return b.textContent + (b.disabled ? '-' : ''); }).join('|');
        if (!w || w.dataset.key !== key) {
          if (w) w.remove();
          w = document.createElement('span'); w.className = 'casv-dd'; w.dataset.key = key;
          var s = document.createElement('select'); s.setAttribute('aria-label', S.label);
          if (S.none) { var o0 = document.createElement('option'); o0.value = ''; o0.textContent = S.none; o0.disabled = true; o0.hidden = true; s.appendChild(o0); }
          bs.forEach(function (b, i) { var o = document.createElement('option'); o.value = String(i); o.textContent = b.textContent.trim(); o.disabled = b.disabled; s.appendChild(o); });
          s.addEventListener('change', function () { var b = g.querySelectorAll('button')[+s.value]; if (b) b.click(); });
          w.appendChild(s); g.after(w); g.classList.add('casv-dd-src');
        }
        var sel = w.firstChild, i = bs.findIndex(S.on), v = i < 0 ? '' : String(i);
        if (sel.value !== v) sel.value = v;
        // only when it changes: writing disabled=true again is still an attribute mutation, which this
        // observer watches, so it ran itself forever and froze CASV on the price step (2026-12-14)
        var off = bs.every(function (b) { return b.disabled; }); if (sel.disabled !== off) sel.disabled = off;
      });
    });
  }
  function go() { fix(); new MutationObserver(fix).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-on', 'aria-pressed', 'disabled'] }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
