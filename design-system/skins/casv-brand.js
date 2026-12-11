/* CASV (user, 2026-12-11): the Brand rail's choices shown as pictures, not words alone,
   and the Provident | Unbranded switch floating on the stage like CAS's (Unbranded opens its
   options in a panel above it; pressed again while on, it opens or closes that panel).
   CASV's own code is untouched: icons are added to the buttons it draws, and the floating
   switch passes its choice to CASV's own handler on the rail. */
(function () {
  var S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var FRAME = '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/>';
  var bar = function (x, y) { return '<rect x="' + x + '" y="' + y + '" width="4" height="1.8" rx=".9" fill="currentColor" stroke="none"/>'; };
  var dot = function (x, y) { return '<rect x="' + x + '" y="' + y + '" width="2.8" height="2.8" rx=".7" fill="currentColor" stroke="none"/>'; };
  var EYE = '<path d="M2.8 12S6.2 6 12 6s9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6z"/><circle cx="12" cy="12" r="2.6"/>';
  // swatches show the artwork's own two inks (CASV's ART.ink and ART.navy): samples of the canvas, not chrome
  var sw = function (c) { return '<circle cx="12" cy="12" r="7" fill="' + c + '" stroke="currentColor" stroke-opacity=".6" stroke-width="1"/>'; };
  var ICON = {
    'on:true': EYE, 'on:false': EYE + '<path d="M4.5 4.5l15 15"/>',
    'align:left': FRAME + bar(9, 6), 'align:centre': FRAME + bar(10, 6),
    'vpos:top': FRAME + bar(10, 6), 'vpos:bottom': FRAME + bar(10, 16.2),
    'ink:white': sw('#FFFFFF'), 'ink:navy': sw('#1A2942'),
    'qrMode:qr': '<rect x="4" y="4" width="6" height="6" rx="1.3"/><rect x="14" y="4" width="6" height="6" rx="1.3"/><rect x="4" y="14" width="6" height="6" rx="1.3"/><path d="M14 14h2.6v2.6M20 14v.01M14 20h.01M17.4 17.4H20V20h-2.6"/>',
    'qrMode:adm': '<rect x="3.5" y="5.5" width="17" height="13" rx="2.2"/><path d="M7 10h5.5M7 14h9"/>',
    'qrPos:bl': FRAME + dot(8.6, 17), 'qrPos:br': FRAME + dot(12.6, 17), 'qrPos:tr': FRAME + dot(12.6, 4.2),
    'tint:match': '<circle cx="8.8" cy="12" r="4.3"/><circle cx="15.2" cy="12" r="4.3"/>',
    'tint:orig': '<path d="M12 3.8a8.2 8.2 0 1 0 0 16.4c1 0 1.5-.7 1.5-1.5 0-1.1-.9-1.4-.9-2.4 0-.9.7-1.5 1.5-1.5h2.1a4.2 4.2 0 0 0 4.2-4.2c0-3.7-3.8-6.8-8.4-6.8z"/><circle cx="7.8" cy="11" r=".6" fill="currentColor"/><circle cx="10.5" cy="7.6" r=".6" fill="currentColor"/><circle cx="14.6" cy="7.8" r=".6" fill="currentColor"/>',
    'scgo:vo': '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.8 11.5a6.2 6.2 0 0 0 12.4 0M12 17.7v2.8"/>',
    'scgo:mu': '<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    'qrrm': '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2L17.5 7M10.3 10.5v5.5M13.7 10.5v5.5"/>',
    'up:qr': '<path d="M12 15.5V4.5M7.8 8.5 12 4.3l4.2 4.2M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
    'lkphoto': '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17.5 4.8-4.6 3.4 3.1 2.8-2.5 5 4.2"/>',
    'lkgen': '<path d="M4 7h3.2c2 0 3 1 4.3 3l1.8 3c1.2 2 2.3 3 4.3 3H20M17.5 13.5 20 16l-2.5 2.5M4 16h3.2c1.2 0 2-.4 2.7-1.1M14.1 9.1c.7-.7 1.5-1.1 2.7-1.1H20M17.5 5.5 20 8l-2.5 2.5"/>',
    // the two tones are samples of the artwork (light words on a dark wash, and the reverse)
    'lktone:d': '<rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="#16181B" stroke="currentColor" stroke-opacity=".5" stroke-width="1"/><path d="M7 10h7M7 13.8h10" stroke="#F5F5F5"/>',
    'lktone:l': '<rect x="3.5" y="5" width="17" height="14" rx="2.5" fill="#F5F5F5" stroke="currentColor" stroke-opacity=".5" stroke-width="1"/><path d="M7 10h7M7 13.8h10" stroke="#16181B"/>',
    'partner:none': '<circle cx="12" cy="12" r="7.5"/><path d="M6.8 17.2 17.2 6.8"/>'
  };
  function keyOf(b) {
    var d = b.dataset;
    if (d.bk) return d.bk + ':' + d.bv;
    if (d.scgo) return 'scgo:' + d.scgo;
    if (d.qrrm != null) return 'qrrm';
    if (d.up === 'qr') return 'up:qr';
    if (d.lktone) return 'lktone:' + d.lktone;
    if (d.lkphoto != null) return 'lkphoto';
    if (d.lkgen != null) return 'lkgen';
    return '';
  }
  function deco(root) {
    root.querySelectorAll('button[data-bk],button[data-scgo],button[data-qrrm],button[data-up="qr"],button[data-lktone],button[data-lkphoto],button[data-lkgen]').forEach(function (b) {
      if (b.querySelector(':scope > .casv-ic')) return;
      var k = keyOf(b); if (!ICON[k]) return;
      var i = document.createElement('i'); i.className = 'casv-ic'; i.innerHTML = S + ICON[k] + '</svg>';
      b.insertBefore(i, b.firstChild);
      // the word moves into a span (hidden on icon-only choices) and into the tooltip and the accessible name
      var words = '';
      [].slice.call(b.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) { words += n.textContent.trim(); var sp = document.createElement('span'); sp.className = 'casv-lb'; sp.textContent = n.textContent.trim(); b.replaceChild(sp, n); } });
      if (words) { if (!b.title) b.title = words; if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', words); }
      var grp = b.closest('.vs-seg,.vs-acts');   // From the picture / Shuffle stay pills with an icon; the rest become tiles
      if (grp) grp.classList.add(k.indexOf('lk') === 0 && k.indexOf('lktone') !== 0 ? 'casv-iconpills' : 'casv-tiles');
    });
    var none = root.querySelector('.vs-t[data-partner=""] > i');
    if (none && !none.querySelector('.casv-ic')) { none.innerHTML = '<span class="casv-ic">' + S + ICON['partner:none'] + '</svg></span>'; }
  }

  function go() {
    var insp = document.getElementById('insp'), stage = document.querySelector('.vs-stage'), root = document.documentElement;
    if (!insp || !stage) return;
    deco(insp);

    // Look is a property of the whole video, like its size: it sits in the top bar beside 9:16 / 1:1,
    // as one menu button that names the current look. The menu is CASV's own Look section from the
    // Brand rail (its Provident | Unbranded switch, then the Unbranded options), shown as a popover.
    var size = document.getElementById('sizeSeg');
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'casv-lkbtn'; btn.setAttribute('aria-haspopup', 'dialog');
    btn.title = 'Look: the Provident brand, or your own colours and fonts';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7h2a4.5 4.5 0 0 0 4.5-4.5C21 6.9 17 3.5 12 3.5z"/>' +
      '<circle cx="7.6" cy="11.5" r="1"/><circle cx="10.4" cy="7.6" r="1"/><circle cx="15" cy="7.8" r="1"/></svg>' +
      '<span>Provident</span><svg class="casv-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
    if (size) size.after(btn); else return;
    // the size and length (was in the playback bar) become the size switch's tooltip
    var meta = document.getElementById('szMeta');
    function tip() { if (meta && size) size.title = 'Video size · ' + meta.textContent.trim(); }
    if (meta) new MutationObserver(tip).observe(meta, { childList: true, characterData: true, subtree: true }); tip();
    var on = false;
    function read() { var b = insp.querySelector('[data-look][data-on]'); if (b) on = b.dataset.look === '1'; }
    function paint() {
      var t = on ? 'Unbranded' : 'Provident', sp = btn.querySelector('span');
      if (sp.textContent !== t) sp.textContent = t;
      var ex = root.dataset.casvLk === 'open' ? 'true' : 'false'; if (btn.getAttribute('aria-expanded') !== ex) btn.setAttribute('aria-expanded', ex);
    }
    function place() {
      var r = btn.getBoundingClientRect();
      root.style.setProperty('--casv-lk-x', Math.round(Math.min(r.left, innerWidth - 376)) + 'px');
      root.style.setProperty('--casv-lk-y', Math.round(r.bottom + 8) + 'px');
    }
    function open() {
      if (!insp.querySelector('[data-look]')) { var t = document.querySelector('#rtabs [data-rtab="doc"]'); t && t.click(); }
      place(); root.dataset.casvLk = 'open'; paint();
    }
    function close() { delete root.dataset.casvLk; paint(); }
    btn.addEventListener('click', function () { root.dataset.casvLk === 'open' ? close() : open(); });
    document.addEventListener('pointerdown', function (e) {
      if (root.dataset.casvLk !== 'open' || e.target.closest('.casv-lkbtn')) return;
      var sec = insp.querySelector('.vs-sec:has(> .vs-seg > [data-look])');
      if (sec && sec.contains(e.target)) return;
      if (e.target.closest('input[type=color],select,datalist')) return;
      close();
    }, true);
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.dataset.casvLk === 'open') { close(); btn.focus(); } });
    addEventListener('resize', function () { if (root.dataset.casvLk === 'open') place(); });
    new MutationObserver(function () {
      deco(insp); read();
      if (root.dataset.casvLk === 'open' && !insp.querySelector('[data-look]')) close(); else paint();
    }).observe(insp, { childList: true, subtree: true });
    read(); paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
