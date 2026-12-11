// OPS: regroupings that CSS alone cannot do; OPS's own markup is untouched

// Finish › Story 9:16 is an on/off choice (Feed only / Feed + story): drawn as the same switch as
// Post look's Story 9:16. Both buttons stay; the one not chosen covers the switch.
(function () {
  function setA(el, k, v) { if (el.getAttribute(k) !== v) el.setAttribute(k, v); }
  function fix() {
    document.querySelectorAll('.gd .gd-ask').forEach(function (a) {
      var q = a.querySelector('.gd-askq'); var t = a.querySelector(':scope > .p-tabs');
      if (!q || !t || q.textContent.trim() !== 'Story 9:16' || t.children.length !== 2) return;
      if (!t.classList.contains('cas-tgl')) t.classList.add('cas-tgl');
      var on = t.children[1].hasAttribute('data-on');
      setA(t, 'role', 'switch'); setA(t, 'aria-checked', on ? 'true' : 'false');
      setA(t, 'title', on ? 'Feed + story — click for feed only' : 'Feed only — click to add the 9:16 story');
    });
  }
  var q = 0;
  function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; fix(); }); }
  function go() { fix(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-on'] }); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();

// Icon choices (Layout: Bottom / Top …): their word becomes the tooltip once the skin hides it.
(function () {
  function fix() {
    document.querySelectorAll('.gd .p-opts:not(.p-opts-cs) > .p-opt').forEach(function (b) {
      var l = b.querySelector('.p-opt-l'); if (!l) return; var w = l.textContent.trim();
      if (w && b.title !== w) b.title = w;
    });
  }
  var q = 0;
  function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; fix(); }); }
  function go() { fix(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
