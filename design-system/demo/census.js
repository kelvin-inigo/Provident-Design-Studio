(() => {
  // THE SWEEP CENSUS. Visible chrome only: anything inside artwork (canvases, renders, phone mockups) is skipped.
  const ART = '[data-cwpx],canvas,.canvasbg,.p-c-shot,.mk-screen,.gd-pthumb,.cu-pv,.cu-spv,img,video,svg,.p-ws-sh,.cg,.og,[class*="thumb"],[class*="-shot"],[class*="-art"],[class*="pvw"]';
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; if (r.bottom < 0 || r.top > innerHeight * 3) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
  const op = e => { let o = 1; for (let p = e; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; return o; };
  const rgb = c => { const m = (c.match(/[\d.]+/g) || []).map(Number); if (/color\(srgb/.test(c)) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1]; return [m[0], m[1], m[2], m[3] ?? 1]; };
  const lum = a => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(a[0]) + .7152 * f(a[1]) + .0722 * f(a[2]); };
  const bgOf = e => { const L = []; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) return null; const m = rgb(s.backgroundColor); if (m[3] > 0) L.push(m); if (m[3] >= 1) break; } let c = [255, 255, 255]; if (!L.length || L[L.length - 1][3] < 1) c = rgb(getComputedStyle(document.body).backgroundColor); L.reverse().forEach(m => { c = c.map((v, i) => v * (1 - m[3]) + m[i] * m[3]); }); return c; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const name = e => (e.tagName + '.' + [...e.classList].slice(0, 3).join('.')).slice(0, 60);
  const ok = new Set(['0px', '6px', '12px', '20px', '28px', '50%']);
  const solid = getComputedStyle(document.documentElement).getPropertyValue('--pds-solid').trim();
  const probe = document.createElement('i'); probe.style.color = solid; document.body.append(probe); const solidRGB = getComputedStyle(probe).color; probe.remove();
  const out = { radius: {}, ring: {}, solids: [], contrast: {} };
  document.querySelectorAll('body *').forEach(e => {
    if (e.closest(ART) || !vis(e)) return;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    const painted = rgb(s.backgroundColor)[3] > 0 || s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) > 0;
    // corners
    if (painted && r.width >= 14 && r.height >= 14) {
      const v = s.borderTopLeftRadius, px = parseFloat(v);
      if (!ok.has(v) && !(px >= r.height / 2 - 1)) { const k = name(e) + ' ' + v; out.radius[k] = (out.radius[k] || 0) + 1; }
    }
    // heavy rings (2px+) that are not focus
    if (e !== document.activeElement) {
      const heavy = /(\d+(?:\.\d+)?)px(?: inset)?(?:,|$)/.test(s.boxShadow) && [...s.boxShadow.matchAll(/0px 0px 0px (\d+(?:\.\d+)?)px/g)].some(m => +m[1] >= 2);
      const bw = Math.max(...['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(s['border' + k + 'Width']) || 0));
      if ((heavy || bw >= 2) && r.width >= 14) { const k = name(e); out.ring[k] = (out.ring[k] || 0) + 1; }
    }
    // solids
    if (s.backgroundColor === solidRGB && r.width >= 24 && r.height >= 20) out.solids.push(name(e) + ' "' + e.textContent.trim().slice(0, 24) + '"');
    // contrast of own text
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (own && !e.matches(':disabled,[disabled],[aria-disabled=true],[data-off],[data-off] *,input::placeholder')) {
      const bg = bgOf(e); if (!bg) return;
      const c = rgb(s.color), a = c[3] * op(e); const fg = [0, 1, 2].map(i => c[i] * a + bg[i] * (1 - a));
      const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
      const v = cr(fg, bg); if (v < (big ? 3 : 4.5)) { const k = name(e) + ' "' + e.textContent.trim().slice(0, 20) + '" ' + v.toFixed(2); out.contrast[k] = 1; }
    }
  });
  return JSON.stringify({ theme: document.documentElement.getAttribute('data-theme') || getComputedStyle(document.body).backgroundColor, url: location.hash || location.search, radius: out.radius, ring: out.ring, solids: out.solids, contrast: Object.keys(out.contrast) });
})()
