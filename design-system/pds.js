/* PDS design system: the behaviour its components need. No styles live here: this file
   only sets classes and attributes that pds.css already knows.

     PDS.sheet(el)         open(), close(), a draggable grabber with two detents
     PDS.dialog(el)        open(), close()
     PDS.toast(text)       a message that leaves on its own
     PDS.theme(name?)      read or set light / dark (remembered)
     PDS.accent(name?)     read or set the accent colour, one of tokens.json's accents (remembered)

   Wired by attribute, so a page needs no script of its own for the common cases:
     data-pds-open="#id"   opens that sheet or dialog
     data-pds-close        closes the sheet or dialog it sits in
     data-pds-theme="dark" a button that sets the theme
     .pds-swatch           a button with data-accent="blue" sets the accent
     .pds-segment          pressing a button makes it the choice
     .pds-switch           toggles aria-checked
     .pds-navbar           gets .is-scrolled once its page has scrolled
*/
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;

  function veil() {
    var v = doc.querySelector('.pds-veil');
    if (!v) { v = doc.createElement('div'); v.className = 'pds-veil'; (doc.querySelector('.pds') || doc.body).appendChild(v); }
    return v;
  }
  var stack = [];
  function show(el) {
    el._pdsFrom = doc.activeElement;
    el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false');
    veil().classList.add('is-open'); stack.push(el);
    var f = el.querySelector('[autofocus],button,[href],input,select,textarea');
    if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  function hide(el) {
    el.classList.remove('is-open'); el.setAttribute('aria-hidden', 'true'); el.style.transform = '';
    stack = stack.filter(function (x) { return x !== el; });
    if (!stack.length) veil().classList.remove('is-open');
    if (el._pdsFrom && el._pdsFrom.focus) { try { el._pdsFrom.focus({ preventScroll: true }); } catch (e) {} }
    el.dispatchEvent(new CustomEvent('pds:close'));
  }

  // move a sheet between its two detents: the height changes at once, a transform carries the motion
  function detent(el, large) {
    var was = el.getAttribute('data-detent') === 'l';
    if (was === large) return;
    if (large) el.setAttribute('data-detent', 'l'); else el.removeAttribute('data-detent');
    var cls = large ? 'is-settling-up' : 'is-settling-down';
    el.classList.remove('is-settling-up', 'is-settling-down'); void el.offsetWidth; el.classList.add(cls);
    el.addEventListener('animationend', function done() { el.classList.remove(cls); el.removeEventListener('animationend', done); });
  }

  function sheet(el) {
    if (el._pds) return el._pds;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    if (!el.classList.contains('is-open')) el.setAttribute('aria-hidden', 'true');
    var grab = el.querySelector('.pds-sheet-grab');
    if (grab) {
      var y0 = null, dy = 0;
      // pointer events, never native drag: the grabber follows the finger, then settles on a detent
      grab.addEventListener('pointerdown', function (e) {
        y0 = e.clientY; dy = 0; el.classList.add('is-dragging');
        try { grab.setPointerCapture(e.pointerId); } catch (x) {}
      });
      grab.addEventListener('pointermove', function (e) {
        if (y0 === null) return;
        dy = e.clientY - y0;
        var large = el.getAttribute('data-detent') === 'l';
        el.style.transform = 'translateY(' + Math.max(large ? 0 : -24, dy) + 'px)';
      });
      var end = function () {
        if (y0 === null) return;
        y0 = null; el.classList.remove('is-dragging'); el.style.transform = '';
        var large = el.getAttribute('data-detent') === 'l';
        if (dy < -40) detent(el, true);
        else if (dy > 90) { if (large) detent(el, false); else hide(el); }
      };
      grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end);
      grab.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowUp') detent(el, true);
        if (e.key === 'ArrowDown') { if (el.getAttribute('data-detent') === 'l') detent(el, false); else hide(el); }
      });
    }
    el._pds = { open: function () { show(el); }, close: function () { hide(el); } };
    return el._pds;
  }
  function dialog(el) {
    if (el._pds) return el._pds;
    el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-hidden', 'true');
    el._pds = { open: function () { show(el); }, close: function () { hide(el); } };
    return el._pds;
  }
  function api(el) { return el.classList.contains('pds-dialog') ? dialog(el) : sheet(el); }

  var toastT;
  function toast(text) {
    var t = doc.querySelector('.pds-toast');
    if (!t) { t = doc.createElement('div'); t.className = 'pds-toast'; t.setAttribute('role', 'status'); (doc.querySelector('.pds') || doc.body).appendChild(t); }
    t.textContent = text; t.classList.add('is-open');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('is-open'); }, 2600);
  }

  function theme(name) {
    if (name) { root.setAttribute('data-theme', name); try { localStorage.setItem('provident-theme', name); } catch (e) {} sync(); }
    return root.getAttribute('data-theme') || 'light';
  }

  // The accent is an attribute on <html>; pds.css holds the colours. Remembered per browser, and
  // every PDS page on the same site reads the same key, so one choice reaches all of them.
  function accent(name) {
    if (name) { root.setAttribute('data-accent', name); try { localStorage.setItem('pds-accent', name); } catch (e) {} sync(); }
    return root.getAttribute('data-accent') || 'orange';
  }
  // settings controls show what is chosen
  function sync() {
    var a = root.getAttribute('data-accent') || 'orange', th = root.getAttribute('data-theme') || 'light';
    Array.prototype.forEach.call(doc.querySelectorAll('.pds-swatch[data-accent]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-accent') === a ? 'true' : 'false');
    });
    Array.prototype.forEach.call(doc.querySelectorAll('[data-pds-theme]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-pds-theme') === th ? 'true' : 'false');
    });
  }
  try { var saved = localStorage.getItem('pds-accent'); if (saved) root.setAttribute('data-accent', saved); } catch (e) {}
  doc.addEventListener('DOMContentLoaded', sync);
  // another tab or app on the same site changed a setting: follow it
  window.addEventListener('storage', function (e) {
    if (e.key === 'pds-accent' && e.newValue) { root.setAttribute('data-accent', e.newValue); sync(); }
    if (e.key === 'provident-theme' && e.newValue) { root.setAttribute('data-theme', e.newValue); sync(); }
  });

  doc.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    if (!t) return;
    var swa = t.closest('.pds-swatch[data-accent]');
    if (swa) { accent(swa.getAttribute('data-accent')); return; }
    var thb = t.closest('[data-pds-theme]');
    if (thb) { theme(thb.getAttribute('data-pds-theme')); return; }
    var o = t.closest('[data-pds-open]');
    if (o) { var el = doc.querySelector(o.getAttribute('data-pds-open')); if (el) api(el).open(); return; }
    var c = t.closest('[data-pds-close]');
    if (c) { var host = c.closest('.pds-sheet,.pds-dialog'); if (host) api(host).close(); return; }
    if (t.classList.contains('pds-veil')) { var top = stack[stack.length - 1]; if (top && !top.classList.contains('pds-dialog')) hide(top); return; }
    var seg = t.closest('.pds-segment > button');
    if (seg) {
      Array.prototype.forEach.call(seg.parentElement.children, function (b) { b.setAttribute('aria-pressed', b === seg ? 'true' : 'false'); });
      seg.parentElement.dispatchEvent(new CustomEvent('pds:change', { bubbles: true, detail: { value: seg.value || seg.textContent.trim() } }));
      return;
    }
    var sw = t.closest('.pds-switch');
    if (sw) {
      var on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
      sw.dispatchEvent(new CustomEvent('pds:change', { bubbles: true, detail: { value: on } }));
    }
  });
  doc.addEventListener('keydown', function (e) {
    var top = stack[stack.length - 1];
    if (!top) return;
    if (e.key === 'Escape') { hide(top); return; }
    if (e.key !== 'Tab') return;                       // keep Tab inside the open sheet
    var f = top.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // the navigation bar turns to glass, and shows its title, once the page has moved under it
  function bars() {
    Array.prototype.forEach.call(doc.querySelectorAll('.pds-navbar'), function (n) {
      var sc = n.closest('[data-pds-scroll]');
      var y = sc ? sc.scrollTop : (window.scrollY || root.scrollTop);
      n.classList.toggle('is-scrolled', y > (n.classList.contains('has-large') ? 44 : 4));
    });
  }
  doc.addEventListener('scroll', bars, { passive: true, capture: true });
  doc.addEventListener('DOMContentLoaded', bars);

  window.PDS = { sheet: sheet, dialog: dialog, toast: toast, theme: theme, accent: accent };
})();
