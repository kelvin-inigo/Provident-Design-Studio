// CASV ON A PHONE (2026-12-24). The same buttons, put where a thumb is: one row on top (back, the video's name,
// undo while there is something to undo, More), the four stages on the bar at the foot, and the library and the
// settings as sheets that open from the timeline's bar. It moves nothing in CASV itself: More's rows press
// CASV's own buttons, and the sheets are its own two rails (casv-skin.css, "A PHONE").
(function () {
  'use strict';
  var mq = matchMedia('(max-width:760px)'), root = document.documentElement;
  var $ = function (q) { return document.querySelector(q); };
  var S = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
  var I = {
    script: '<path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5Z"/><path d="M9 11h6M9 14.5h6M9 7.5h2.5"/>',
    media: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.8" cy="10" r="1.5"/><path d="m4 17 4.6-4 3.2 2.7 3.6-3.9 5 4.7"/>',
    gen: '<path d="M11 4.5 12.8 10 18 11.8 12.8 13.6 11 19l-1.8-5.4L4 11.8 9.2 10Z"/><path d="M18.5 4v3.4M16.8 5.7h3.4"/>',
    edit: '<circle cx="6.5" cy="7" r="2.6"/><circle cx="6.5" cy="17" r="2.6"/><path d="M8.7 8.5 19.5 16M8.7 15.5 19.5 8"/>',
    more: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="2.6"/>',
    add: '<path d="M12 5v14M5 12h14"/>', set: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    out: '<path d="M12 4v10.5M7.8 10.5 12 14.7l4.2-4.2M5 19h14"/>', frame: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.4-2h5.2L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z"/><circle cx="12" cy="12.8" r="3.2"/>',
    send: '<path d="M5 5.5 19.5 12 5 18.5V13.4L12 12l-7-1.4Z"/>', save: '<path d="M7.5 18.5h9.2a3.8 3.8 0 0 0 .5-7.6A5.4 5.4 0 0 0 6.9 10a4.3 4.3 0 0 0 .6 8.5Z"/><path d="M12 16v-4.6M10 13.2l2-2 2 2"/>',
    drive: '<path d="M7.5 18.5h9.2a3.8 3.8 0 0 0 .5-7.6A5.4 5.4 0 0 0 6.9 10a4.3 4.3 0 0 0 .6 8.5Z"/>', eye: '<path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    mark: '<path d="M6 20V4.5h11.5l-2.4 4 2.4 4H6"/>', close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'
  };

  // ── the four stages, by icon ──
  document.querySelectorAll('#pgBar [data-page]').forEach(function (b) {
    b.insertAdjacentHTML('afterbegin', '<i class="casv-pgi" aria-hidden="true">' + S(I[b.dataset.page]) + '</i>');
    b.setAttribute('aria-label', b.lastChild.textContent.trim());
  });

  // ── the library and the settings, as sheets ──
  var sheet = '', at = null;
  function open(which) {
    sheet = mq.matches ? which || '' : '';
    // a shot plays above its settings: the list goes back to where it was when they close
    var gp = $('#gp'); if (sheet && root.dataset.page === 'gen' && !root.dataset.casvSheet) { at = gp.scrollTop; gp.scrollTop = 0; }
    if (sheet) root.dataset.casvSheet = sheet; else delete root.dataset.casvSheet;
    if (!sheet && at !== null) { gp.scrollTop = at; at = null; }
    document.querySelectorAll('#mseg [data-pane]').forEach(function (b) { b.setAttribute('aria-expanded', String(b.dataset.pane === sheet)); });
  }
  var names = { add: 'Add to the video', edit: 'Settings' };
  document.querySelectorAll('#mseg [data-pane]').forEach(function (b) {
    b.innerHTML = '<span class="casv-lb">' + b.textContent.trim() + '</span>' + S(b.dataset.pane === 'add' ? I.add : I.set);
    b.title = names[b.dataset.pane]; b.setAttribute('aria-expanded', 'false');
  });
  $('#mseg').addEventListener('click', function (e) { var b = e.target.closest('[data-pane]'); if (b && mq.matches) open(b.dataset.pane === sheet ? '' : b.dataset.pane); });
  [['.vs-rail.l', 'add'], ['.vs-rail.r:not(.casv-brp)', 'edit']].forEach(function (x) {
    var rail = $(x[0]), head = rail.querySelector('.vs-rh');
    var b = document.createElement('button'); b.type = 'button'; b.className = 'casv-shx'; b.title = 'Close'; b.setAttribute('aria-label', 'Close ' + names[x[1]]); b.innerHTML = S(I.close);
    b.addEventListener('click', function () { open(''); }); head.appendChild(b);
    // pull the sheet down by its head to put it away
    var y0 = null, dy = 0;
    head.addEventListener('pointerdown', function (e) { if (!mq.matches || e.target.closest('button,input,select')) return; y0 = e.clientY; dy = 0; try { head.setPointerCapture(e.pointerId); } catch (er) {} });
    head.addEventListener('pointermove', function (e) { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); rail.style.setProperty('transform', 'translateY(' + dy + 'px)', 'important'); rail.style.setProperty('transition', 'none', 'important'); });
    var end = function () { if (y0 === null) return; y0 = null; rail.style.removeProperty('transform'); rail.style.removeProperty('transition'); if (dy > 72) open(''); };
    head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
  });
  document.addEventListener('click', function (e) {
    if (!mq.matches || !e.target.closest) return;
    var t = e.target, pg = root.dataset.page;
    // what was pressed has its settings in the other rail: follow it there
    if (t.closest('[data-go],[data-mk],[data-spvo],[data-spgo]')) return open('edit');
    if (t.closest('[data-spc]') && !t.closest('input,textarea,label,button')) return open('edit');          // a scene
    if (pg === 'media' && t.closest('.vs-mpt') && !t.closest('button,input,[data-mpt]')) return open('edit');   // a file
    if (pg === 'gen' && t.closest('.vs-gpr') && !t.closest('.vs-gpck,button')) return open('edit');             // a shot
    if (t.closest('#pgBar [data-page],[data-pgnext],[data-prego],[data-preopen],[data-prechange]')) open('');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet && !document.querySelector(':popover-open,.vs-ov[data-on]')) open(''); });
  mq.addEventListener('change', function () { open(''); });

  // ── MORE: what the wide top bar holds ──
  var more = document.createElement('button'); more.type = 'button'; more.id = 'casvMoreBtn'; more.className = 'p-ghost p-ico-t'; more.title = 'More'; more.setAttribute('aria-label', 'More'); more.innerHTML = S(I.more);
  $('.p-top').appendChild(more);
  var pop = document.createElement('div'); pop.id = 'casvMore'; pop.className = 'vs-pop vs-menu casv-more'; pop.setAttribute('popover', ''); pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'More');
  document.body.appendChild(pop); more.setAttribute('popovertarget', 'casvMore');
  var ROWS = [['exportBtn', 'Export the video', 'out', 1], ['sendBtn', 'Send to CAS', 'send'], ['saveBtn', 'Save to Google Drive', 'save'], ['frameBtn', 'Save this frame', 'frame'], 0,
    ['previewBtn2', 'Preview in Meta', 'eye'], ['aiPill', 'Assistant', 'gen'], ['mkBtn', 'Markers', 'mark'], ['syncBtn', 'Google Drive link', 'drive']];
  function fill() {
    var h = '<div class="vs-seg casv-sz" role="radiogroup" aria-label="Video size">' + [].map.call(document.querySelectorAll('#sizeSeg [data-size]'), function (b) {
      var on = b.getAttribute('aria-checked') === 'true' || b.hasAttribute('data-on');
      return '<button type="button" role="radio" data-sz="' + b.dataset.size + '" aria-checked="' + on + '"' + (on ? ' data-on="1"' : '') + '>' + (b.dataset.size === '1x1' ? 'Square 1:1' : 'Reel 9:16') + '</button>'; }).join('') + '</div><div class="casv-mgrp" role="group">';
    ROWS.forEach(function (r) {
      if (!r) { h += '</div><div class="casv-mgrp" role="group">'; return; }
      var b = document.getElementById(r[0]); if (!b || b.hidden) return;
      h += '<button type="button" class="vs-mi' + (r[3] ? ' casv-go' : '') + '" data-press="' + r[0] + '"' + (b.disabled ? ' disabled' : '') + '>' + S(I[r[2]]) + '<span>' + r[1] + '</span></button>';
    });
    pop.innerHTML = h + '</div>';
  }
  pop.addEventListener('beforetoggle', function (e) { if (e.newState === 'open') fill(); });
  pop.addEventListener('click', function (e) {
    var z = e.target.closest('[data-sz]'), b = e.target.closest('[data-press]');
    if (z) { var s = $('#sizeSeg [data-size="' + z.dataset.sz + '"]'); if (s) s.click(); fill(); return; }
    if (!b) return;
    // in the same tap: Save opens a window, which a browser allows only then
    e.stopPropagation(); pop.hidePopover(); open(''); var t = document.getElementById(b.dataset.press); if (t) t.click();
  });

  // ── A FINGER ON THE TIMELINE ── a drag moves the timeline; a tap selects; what is selected, the ruler and the
  // playhead are held and dragged as with a pointer. A tap reaches CASV as the press and release it knows.
  var tl = $('#tl'), tap = null, again = false, cap = tl.setPointerCapture;
  tl.setPointerCapture = function (id) { try { cap.call(tl, id); } catch (e) {} };
  var held = function (el) { return el.closest('.vs-ph,.vs-ruler,.vs-tr,.vs-it[data-on],.vs-it[data-sel]'); };
  tl.addEventListener('pointerdown', function (e) {
    if (again || !mq.matches || e.pointerType !== 'touch' || held(e.target)) return;
    e.stopImmediatePropagation(); tap = { x: e.clientX, y: e.clientY, id: e.pointerId, el: e.target };
  }, true);
  tl.addEventListener('pointercancel', function (e) { if (tap && tap.id === e.pointerId) { tap = null; e.stopImmediatePropagation(); } }, true);
  tl.addEventListener('pointerup', function (e) {
    if (!tap || tap.id !== e.pointerId) return;
    var t = tap; tap = null; e.stopImmediatePropagation();
    if (Math.abs(e.clientX - t.x) + Math.abs(e.clientY - t.y) > 12 || !t.el.isConnected) return;
    // a layer is 30px high: a tap just above or below it, on its own track, takes it
    var el = t.el, y = t.y, trk = el.closest('.vs-trk');
    if (trk && !el.closest('.vs-it,.vs-trk-l')) [-8, 8, -14, 14].some(function (dy) {
      var n = document.elementFromPoint(t.x, t.y + dy); n = n && n.closest('.vs-it');
      return n && n.closest('.vs-trk') === trk ? ((el = n), (y = t.y + dy), true) : false;
    });
    again = true;
    try { ['pointerdown', 'pointerup'].forEach(function (k) { (k === 'pointerup' ? tl : el).dispatchEvent(new PointerEvent(k, { bubbles: true, cancelable: true, clientX: t.x, clientY: y, pointerId: t.id, pointerType: 'touch', button: 0, isPrimary: true })); }); } finally { again = false; }
  }, true);
})();
