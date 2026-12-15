(() => {
  // THE FLAW FINDER. census.js measures colour, corners and rings; this measures what the eye catches:
  // words that are cut or run into each other, controls that wrap, crowd or stand uneven, boxes in boxes,
  // text hard against an edge. Visible chrome only (artwork is skipped). Returns JSON; empty lists are good.
  const ART = '[data-cwpx],canvas,.canvasbg,.p-c-shot,.mk-screen,.gd-pthumb,.cu-pv,.cu-spv,img,video,svg,.p-ws-sh,.cg,.og,[class*="thumb"],[class*="-shot"],[class*="-art"],[class*="pvw"],.lt-t > :first-child,.tip,[class*="-gl"]';
  const PRESS = 'button,a[href],select,input,textarea,[role=button],[role=tab],[role=switch],label';
  const all = [...document.querySelectorAll('body *')].filter(e => {
    if (e.closest(ART)) return false;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight * 3) return false;
    const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.clipPath.startsWith('inset(50') || (s.position === 'absolute' && r.width <= 2)) return false;
    for (let p = e; p; p = p.parentElement) if (+getComputedStyle(p).opacity < .05) return false;
    return true;
  });
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + '.' + [...e.classList].slice(0, 3).join('.') + ' < ' + (e.parentElement ? [...e.parentElement.classList].slice(0, 2).join('.') : '') + ' "' + (e.textContent || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 28) + '"';
  const own = e => [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
  const textRect = e => { const g = document.createRange(); let b = null; own(e).forEach(n => { g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width) b = b ? { left: Math.min(b.left, r.left), right: Math.max(b.right, r.right), top: Math.min(b.top, r.top), bottom: Math.max(b.bottom, r.bottom) } : r; }); return b; };
  const out = { cut: {}, overlap: {}, wrapped: {}, edge: {}, uneven: {}, tight: {}, heavy: {}, boxInBox: {}, offscreen: {} };
  const put = (k, v, n) => { out[k][v] = n === undefined ? (out[k][v] || 0) + 1 : n; };
  const clipOf = e => { for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX + s.overflowY)) return p; } return null; };
  const texts = [];
  all.forEach(e => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (own(e).length) {
      let t = textRect(e); if (t) {
        // what the ancestors clip is not seen; an ellipsis on the way is a cut, said once
        let ell = null; const full = t;
        for (let p = e; p && p !== document.body; p = p.parentElement) { const q = getComputedStyle(p); if (q.display === 'contents' || q.display === 'inline') continue;
          if (q.clipPath.startsWith('inset(50') || +q.opacity < .05) { t = null; break; }
          if (q.overflowX !== 'visible' && !/auto|scroll/.test(q.overflowX)) { const z = p.getBoundingClientRect(); if (full.right > z.right + 1 || full.left < z.left - 1) ell = ell || p;
            t = { left: Math.max(t.left, z.left), right: Math.min(t.right, z.right), top: Math.max(t.top, z.top), bottom: Math.min(t.bottom, z.bottom) }; if (t.right - t.left < 4 || t.bottom - t.top < 4) { t = null; break; } } }
        if (!t) return;
        if (ell) put('cut', name(e), Math.round(t.right - t.left) + '/' + Math.round(full.right - full.left) + (getComputedStyle(ell).textOverflow === 'ellipsis' ? ' …' : ' HARD'));
        const sc = clipOf(e), sr = sc && sc.getBoundingClientRect();
        const seen = !sr || (t.left < sr.right - 2 && t.right > sr.left + 2 && t.top < sr.bottom && t.bottom > sr.top);
        if (seen) texts.push({ e, t });
        if (+s.fontWeight > 500) put('heavy', name(e), s.fontWeight);
        if (parseFloat(s.fontSize) < 11) put('heavy', name(e), s.fontSize);
        const b = e.closest('button,[role=tab]');
        if (b && b.getBoundingClientRect().height < 60 && (t.bottom - t.top) > parseFloat(s.fontSize) * 2) put('wrapped', name(e));
        // words outside their own control
        if (b) { const q = b.getBoundingClientRect(); if (t.left < q.left - 1 || t.right > q.right + 1) put('overlap', 'spills: ' + name(e), Math.round(Math.max(q.left - t.left, t.right - q.right))); else if (q.height < 60 && getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)' && Math.min(t.left - q.left, q.right - t.right) < 6 && q.width > 24) put('edge', name(b), Math.round(Math.min(t.left - q.left, q.right - t.right)) + 'px'); }
      }
    }
    // a pressable past the right of the window with nothing to scroll it
    if (e.matches(PRESS) && !clipOf(e) && (r.right > innerWidth + 1 || r.left < -1)) put('offscreen', name(e), Math.round(r.right - innerWidth));
    // controls side by side: uneven heights, or touching
    if (s.display.includes('flex') && s.flexDirection.startsWith('row') || s.display === 'grid') {
      const k = [...e.children].filter(c => all.includes(c) && c.matches('button,select,input:not([type=range]):not([type=checkbox]):not([type=color])')).map(c => ({ c, r: c.getBoundingClientRect() }));
      for (let i = 1; i < k.length; i++) { const a = k[i - 1], b = k[i]; if (Math.abs((a.r.top + a.r.bottom) - (b.r.top + b.r.bottom)) > 8) continue;
        if (Math.abs(a.r.height - b.r.height) > 1 && Math.abs(a.r.height - b.r.height) < 14) put('uneven', name(a.c) + ' | ' + name(b.c), Math.round(a.r.height) + ' vs ' + Math.round(b.r.height));
        const gap = b.r.left - a.r.right, ring = x => { const q = getComputedStyle(x); return q.boxShadow !== 'none' || parseFloat(q.borderTopWidth) > 0; };
        if (gap > -40 && gap < 4 && ring(a.c) && ring(b.c)) put('tight', name(a.c) + ' | ' + name(b.c), Math.round(gap) + 'px'); }
    }
    // a ringed box directly inside a ringed box, neither pressable
    const box = x => { const q = getComputedStyle(x), h = x.getBoundingClientRect(); return h.height > 60 && h.width > 120 && (parseFloat(q.borderTopWidth) > 0 && q.borderTopColor !== 'rgba(0, 0, 0, 0)' && parseFloat(q.borderLeftWidth) > 0 || /inset/.test(q.boxShadow)); };
    if (!e.closest('button,a,input,textarea,select') && box(e)) { for (let p = e.parentElement, n = 0; p && n < 4; p = p.parentElement, n++) if (p !== document.body && box(p)) { put('boxInBox', name(e).slice(0, 60) + ' in .' + [...p.classList].slice(0, 2).join('.')); break; } }
  });
  texts.sort((a, b) => a.t.top - b.t.top);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length && texts[j].t.top < texts[i].t.bottom; j++) {
    const a = texts[i], b = texts[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.t.right, b.t.right) - Math.max(a.t.left, b.t.left), h = Math.min(a.t.bottom, b.t.bottom) - Math.max(a.t.top, b.t.top);
    if (w > 3 && h > 4) { const m = { x: (Math.max(a.t.left, b.t.left) + w / 2), y: Math.max(a.t.top, b.t.top) + h / 2 }, hit = document.elementFromPoint(m.x, m.y); if (hit && (a.e.contains(hit) || b.e.contains(hit) || hit.contains(a.e) && hit.contains(b.e)) && a.e.offsetParent === b.e.offsetParent) put('overlap', name(a.e) + ' x ' + name(b.e), Math.round(w) + 'px'); }
  }
  Object.keys(out).forEach(k => { if (!Object.keys(out[k]).length) delete out[k]; });
  return JSON.stringify(out);
})()
