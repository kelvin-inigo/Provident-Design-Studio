// CAS (and OPS, which shares its chrome): regroupings that CSS alone cannot do; CAS's own markup is untouched

// Layout's picture choices (Copy, Logo) become icon-only: each one's words move into its tooltip
// and accessible name. DC re-renders, so this runs again after every change (writes only if missing).
(function () {
  function name() {
    document.querySelectorAll('.lw-o').forEach(function (b) {
      var t = b.querySelector('.lw-t'); if (!t) return;
      var w = t.textContent.trim(); if (!w) return;
      if (b.title !== w) b.title = w;
      if (b.getAttribute('aria-label') !== w) b.setAttribute('aria-label', w);
    });
  }
  var q = 0;
  function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; name(); }); }
  function go() { name(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();

// Layout › Arrangement's tail: the focal point and Recommended layout get icons, and "Copy covers N%"
// becomes a small meter with the brand's ~40% guide marked (DC re-renders: only what is missing is added).
(function () {
  var S = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="cas-ic">';
  var AIM = S + '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3"/></svg>';
  var WAND = S + '<path d="m4.5 19.5 10-10M13 5l.6 1.8L15.4 7.4l-1.8.6L13 9.8l-.6-1.8-1.8-.6 1.8-.6zM18.5 9.5l.4 1.1 1.1.4-1.1.4-.4 1.1-.4-1.1-1.1-.4 1.1-.4zM17.5 3.5l.3.8.8.3-.8.3-.3.8-.3-.8-.8-.3.8-.3z"/></svg>';
  function fix() {
    var set = document.querySelector('.lm .fr-row > .p-ghost'); if (set && !set.querySelector('.cas-ic')) set.insertAdjacentHTML('afterbegin', AIM);
    var rec = document.querySelector('.lm .fr-rec'); if (rec && !rec.querySelector('.cas-ic')) rec.insertAdjacentHTML('afterbegin', WAND);
    var cap = document.querySelector('.lm .lm-cap'); if (!cap) return;
    var sp = cap.querySelector(':scope > span:not([class])'); var m = sp && /(\d+)\s*%/.exec(sp.textContent || '');
    if (!cap.querySelector('.cas-cov')) cap.insertAdjacentHTML('afterbegin', '<span class="cas-cov-l">Copy area</span><b class="cas-cov-v"></b><i class="cas-cov" aria-hidden="true"><i></i></i>');
    var pct = m ? m[1] : '', v = cap.querySelector('.cas-cov-v');
    if (v.textContent !== (pct ? pct + '%' : '')) v.textContent = pct ? pct + '%' : '';
    var w = (pct || 0) + '%'; if (cap.style.getPropertyValue('--cas-pct') !== w) cap.style.setProperty('--cas-pct', w);
    var over = !!(sp && sp.hasAttribute('data-over')); if (over !== cap.hasAttribute('data-cas-over')) { if (over) cap.setAttribute('data-cas-over', ''); else cap.removeAttribute('data-cas-over'); }
  }
  var q = 0;
  function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; fix(); }); }
  function go() { fix(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, characterData: true }); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();

// Align, Arrangement, Background (Layout) and the Unbranded look's tone switch: icon-only, like Copy
// and Logo. The word stays as the accessible name; the existing title stays as the tooltip.
(function () {
  var O = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="cas-si">';
  var ON_DARK = O.replace('fill="none" stroke="currentColor"', 'fill="currentColor" stroke="none"') + '<path fill-rule="evenodd" d="M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8 9.2h8v1.6H8zM8 13.2h5v1.6H8z"/></svg>';
  var ON_LIGHT = O + '<rect x="4.8" y="4.8" width="14.4" height="14.4" rx="2.4"/><path d="M8.8 10h6.4M8.8 14h3.4"/></svg>';
  var SETS = [
    ['.lm .lm-seg[aria-label="Alignment"]', [O + '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/></svg>', O + '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/></svg>']],
    ['.lm .fr-seg', [O + '<rect x="4" y="4" width="16" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="16" height="6.5" rx="1.8"/></svg>',
                     O + '<rect x="3" y="3.5" width="9" height="5" rx="1.5"/><rect x="12" y="10" width="9" height="5" rx="1.5"/><rect x="5" y="16" width="8" height="4.5" rx="1.5"/></svg>']],
    ['.lm .lm-seg[aria-label="Background"]', [ON_DARK, ON_LIGHT]],
    ['.lk-tone', [ON_DARK, ON_LIGHT]]
  ];
  function fix() {
    SETS.forEach(function (s) {
      document.querySelectorAll(s[0]).forEach(function (g) {
        if (!g.classList.contains('cas-iseg')) g.classList.add('cas-iseg');
        [].forEach.call(g.querySelectorAll(':scope > button'), function (b, i) {
          if (b.querySelector('.cas-si') || !s[1][i]) return;
          [].slice.call(b.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) { var w = document.createElement('span'); w.className = 'cas-lb'; n.replaceWith(w); w.appendChild(n); } });
          var word = b.textContent.trim();
          if (word && b.getAttribute('aria-label') !== word) b.setAttribute('aria-label', word);
          if (!b.title) b.title = word;
          b.insertAdjacentHTML('afterbegin', s[1][i]);
        });
      });
    });
  }
  var q = 0;
  function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; fix(); }); }
  function go() { fix(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();

// Layout › Scrim, opened: Opacity / Fade becomes an icon switch, the slider gets a label with its value,
// and the preset swatch matching the colour field is marked (DC paints no chosen state when it matches).
(function () {
  var O = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="cas-si">';
  var ICON = [O + '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" stroke="none"/></svg>',
              O + '<rect x="4.8" y="4.8" width="14.4" height="14.4" rx="2.4"/><path d="M8 15.5h8M8 12.5h5.5M8 9.5h3" /></svg>'];
  function hex(c) { var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); return m ? '#' + [m[1], m[2], m[3]].map(function (n) { return (+n).toString(16).padStart(2, '0'); }).join('').toUpperCase() : ''; }
  function fix() {
    var colr = document.querySelector('.lm .p-colr'); if (!colr) return;
    var b = colr.closest('.lm-b'); if (!b) return;
    if (!b.classList.contains('cas-scrim')) b.classList.add('cas-scrim');
    var tabs = b.querySelector(':scope > .p-tabs');
    if (tabs) {
      if (!tabs.classList.contains('cas-iseg')) tabs.classList.add('cas-iseg');
      [].forEach.call(tabs.children, function (t, i) {
        if (t.querySelector('.cas-si') || !ICON[i]) return;
        [].slice.call(t.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) { var w = document.createElement('span'); w.className = 'cas-lb'; n.replaceWith(w); w.appendChild(n); } });
        var word = t.textContent.trim(); t.setAttribute('aria-label', word); if (!t.title) t.title = word;
        t.insertAdjacentHTML('afterbegin', ICON[i]);
      });
    }
    var rng = b.querySelector(':scope > input[type=range]');
    if (rng) {
      var amt = b.querySelector(':scope > .cas-amt');
      if (!amt) { amt = document.createElement('span'); amt.className = 'cas-amt'; rng.before(amt); }
      var on = tabs && tabs.querySelector('[data-on]'); var word = on ? on.textContent.trim() : (rng.getAttribute('aria-label') || '');
      var txt = word + ' ' + rng.value + '%';
      if (amt.textContent !== txt) amt.textContent = txt;
    }
    var hin = b.querySelector('.p-hexin'), cur = hin ? (hin.value || '').toUpperCase() : '';
    colr.querySelectorAll('.p-sw').forEach(function (s) {
      var is = hex(s.style.backgroundColor || s.style.background) === cur;
      if (is !== s.hasAttribute('data-cas-on')) { if (is) s.setAttribute('data-cas-on', ''); else s.removeAttribute('data-cas-on'); }
    });
  }
  var q = 0;
  function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; fix(); }); }
  function go() {
    fix();
    new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, characterData: true });
    document.addEventListener('input', soon, true);
  }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();

// This component › Background image: each group becomes an inspector row. Groups are tagged by their
// label (data-cas-row); Photo / Video gets icons; Overlap image's Off / On becomes a switch.
(function () {
  var O = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="cas-si">';
  var ICON = { bg: [O + '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4.5 3.5 3 3-2.5 4.5 4"/></svg>',
                    O + '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M10.2 9.2v5.6l4.6-2.8z" fill="currentColor"/></svg>'] };
  var KIND = { 'Image opacity': 'opacity', 'Background': 'bg', 'Photo': 'photo', 'Overlap image': 'overlap' };
  function setA(el, k, v) { if (el.getAttribute(k) !== v) el.setAttribute(k, v); }
  function fix() {
    document.querySelectorAll('details[data-acc="bgimg"] .p-nest > .p-grp').forEach(function (g) {
      var lab = g.querySelector(':scope > .p-lab'); if (!lab) return;
      var name = (lab.firstChild && lab.firstChild.nodeType === 3 ? lab.firstChild.textContent : lab.textContent).trim();
      var kind = KIND[name]; if (!kind) return;
      setA(g, 'data-cas-row', kind);
      var tabs = g.querySelector(':scope > .p-tabs');
      if (kind === 'bg' && tabs) {
        if (!tabs.classList.contains('cas-iseg')) tabs.classList.add('cas-iseg');
        [].forEach.call(tabs.children, function (t, i) {
          if (t.querySelector('.cas-si')) return;
          [].slice.call(t.childNodes).forEach(function (n) { if (n.nodeType === 3 && n.textContent.trim()) { var w = document.createElement('span'); w.className = 'cas-lb'; n.replaceWith(w); w.appendChild(n); } });
          var word = t.textContent.trim(); t.setAttribute('aria-label', word); if (!t.title) t.title = word;
          t.insertAdjacentHTML('afterbegin', ICON.bg[i]);
        });
      }
      if (kind === 'overlap' && tabs) {
        if (!tabs.classList.contains('cas-tgl')) tabs.classList.add('cas-tgl');
        var on = !!(tabs.children[1] && tabs.children[1].hasAttribute('data-on'));
        setA(tabs, 'role', 'switch'); setA(tabs, 'aria-checked', on ? 'true' : 'false');
        setA(tabs, 'title', on ? 'On for this variant — click to turn off' : 'Off — click to turn on for this variant');
      }
    });
  }
  var q = 0;
  function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; fix(); }); }
  function go() { fix(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-on'] }); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
