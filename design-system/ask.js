/* PDS design system: one box for a question, a message or a name, in place of the browser's own.

     await pdsAsk(text, { yes, no, danger })   true or false
     pdsSay(text, title)                       a message with one button
     await pdsName(title, value, { yes, note, max })   the text typed, or null
     pdsBox({ title, text, yes, no, value, danger, say })  the box itself; pdsBox.on() is true while one is open

   `text` is "The question?\n\nWhat happens then." The part before the blank line (or, with none, up to
   the first question mark) is the heading. Styles: .pds-ask in pds.css. */
(function () {
  'use strict';
  if (window.pdsAsk) return;
  var doc = document, n = 0;

  // A page driven by a program answers the browser's own boxes itself (tools/studio-mcp/page.js): the same answer counts here
  function stub(k) { var f = window[k]; return typeof f === 'function' && !/\[native code\]/.test(Function.prototype.toString.call(f)) ? f : null; }

  function parts(t) {
    t = String(t == null ? '' : t).trim();
    var i = t.indexOf('\n\n'); if (i > 0) return [t.slice(0, i), t.slice(i + 2)];
    i = t.indexOf('? '); return i > 0 ? [t.slice(0, i + 1), t.slice(i + 2)] : [t, ''];
  }
  function btn(cls, text, val, d) {
    var b = doc.createElement('button'); b.type = 'button'; b.className = 'pds-btn' + cls; b.textContent = text;
    b.addEventListener('click', function () { d.close(val); }); return b;
  }
  function open(o) {
    return new Promise(function (done) {
      var id = 'pds-ask-' + (++n), d = doc.createElement('dialog'), from = doc.activeElement, inp = null;
      d.className = 'pds pds-ask'; d.setAttribute('aria-labelledby', id);
      if (o.say || o.danger) d.setAttribute('role', 'alertdialog');
      var h = doc.createElement('h2'); h.id = id; h.textContent = o.title; d.appendChild(h);
      if (o.text) { var p = doc.createElement('p'); p.id = id + 'p'; p.textContent = o.text; d.setAttribute('aria-describedby', p.id); d.appendChild(p); }
      if (o.value != null) { inp = doc.createElement('input'); inp.type = 'text'; inp.className = 'pds-input'; inp.value = o.value; inp.maxLength = o.max || 80; inp.setAttribute('aria-labelledby', id); d.appendChild(inp); }
      var f = doc.createElement('div'); f.className = 'pds-ask-acts';
      var no = o.say ? null : btn(' is-quiet', o.no || 'Cancel', '', d), yes = btn(o.danger ? ' is-danger' : ' is-solid', o.yes || 'OK', 'yes', d);
      if (no) f.appendChild(no); f.appendChild(yes); d.appendChild(f);
      // the page underneath hears no keys while this is open: Escape closed its own window as well
      function key(e) {
        if (inp && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); d.close('yes'); }
        e.stopImmediatePropagation();
      }
      // the browser's own box froze the page; this one does not. Back pressed under a question answers it no,
      // so a yes never lands on another page's work
      var at = location.href;
      function moved() { if (!o.say && location.href !== at) d.close(''); }
      window.addEventListener('keydown', key, true); window.addEventListener('hashchange', moved);
      d.addEventListener('close', function () {
        window.removeEventListener('keydown', key, true); window.removeEventListener('hashchange', moved); d.remove();
        if (from && from.isConnected && from.focus) { try { from.focus({ preventScroll: true }); } catch (e) {} }
        var y = d.returnValue === 'yes'; done(o.value != null ? (y ? inp.value : null) : y);
      });
      doc.body.appendChild(d); d.showModal();
      if (inp) { inp.focus(); inp.select(); } else (o.danger ? no : yes).focus();
    });
  }

  window.pdsBox = open; open.on = function () { return !!doc.querySelector('.pds-ask[open]'); };
  window.pdsAsk = function (text, o) {
    o = o || {}; var s = stub('confirm'); if (s) return Promise.resolve(!!s(text));
    var p = parts(text); return open({ title: p[0], text: p[1], yes: o.yes, no: o.no, danger: o.danger });
  };
  window.pdsSay = function (text, title) {
    var s = stub('alert'); if (s) { s(text); return Promise.resolve(true); }
    return open({ title: title || 'That didn\u2019t work', text: String(text == null ? '' : text), say: true });
  };
  window.pdsName = function (title, value, o) {
    o = o || {}; var s = stub('prompt'); if (s) return Promise.resolve(s(title, value));
    return open({ title: title, text: o.note || '', value: value || '', yes: o.yes || 'Save', max: o.max });
  };
})();
