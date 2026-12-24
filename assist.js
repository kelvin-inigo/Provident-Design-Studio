/* CAS ASSISTED MODE (2026-12-24, by request: "i want CAS to have Assisted mode, where it calls this claude skill").
 * Notes: docs/notes/cas.md, "Assisted mode".
 *
 * A photo and a few words go to the helper on this computer (tools/genfill/serve.py, POST /assist), which runs the
 * provident-brand Claude skill on them (tools/genfill/assist.py). The skill answers with three designs as DATA: a layout, the
 * words, the box around the photo's subject, a style per part. This file builds each one from CAS's own components
 * (build), frames the photo round its copy (frame), and draws it with the studio's own buildOps and
 * renderer, so a preview here is the export. Use writes it to the open variant as one Undo step.
 *
 * It paints nothing itself and adds no paint path: everything on the canvas is an ordinary, editable component.
 *
 * window.ProvidentAssist.open(studio)   ·   .build / .words are exposed for tests
 */
(function () {
  'use strict';
  var W = window;
  if (W.ProvidentAssist) return;   // the studios' head scripts can run twice
  var URL0 = 'http://127.0.0.1:7315';
  try { var o = W.localStorage.getItem('provident-genfill-url'); if (o) URL0 = String(o).replace(/\/+$/, ''); } catch (e) {}
  var INSTALL = 'sh tools/genfill/install.sh';
  var RUN = null, OPEN = null;     // one run per page; it goes on with the window closed

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function plain(t) { return esc(t).replace(/(In Terminal run: )(.+)$/, '$1<code>$2</code>'); }

  // ── the skill's design, as CAS components ────────────────────────────────────────────────────────
  var STYLE = {
    eyebrow: { plain: 'plain', framed: 'frame', filled: 'fill', dot: 'dot', lines: 'rule', tab: 'fill' },
    headline: { plain: 'plain', 'two-tone': 'split' }, hook: { plain: 'plain', bars: 'bars' },
    price: { line: 'line', large: 'plain', bracket: 'plain', glass: 'glass' },
    points: { outline: 'mist', filled: 'fill', glass: 'glass', strip: 'rule', checks: 'check', rows: 'rule' },
    facts: { plain: 'row', icons: 'row', glass: 'boxrow', tiles: 'boxrow', ladder: 'ladder', 'glass-ladder': 'boxed', chips: 'pills' },
    cta: { pill: 'pill', arrow: 'arrow', soft: 'rect', outline: 'outline', link: 'link' }
  };
  // each layout's own set, where the skill names no style; `top` = what goes to the top stack, `n` its name in plain words
  var LAY = {
    stack: { n: 'Centred at the top', center: 1, logo: 'bottom', top: ['eyebrow', 'hero', 'hook', 'price', 'spec', 'tags', 'list', 'body'], scrim: 75, st: { facts: 'plain', eyebrow: 'plain' } },
    left: { n: 'Copy on the left', logo: 'top', top: ['eyebrow', 'hero', 'hook', 'price', 'spec', 'tags', 'list', 'body'], scrim: 75, narrow: .58, st: { eyebrow: 'framed', cta: 'arrow', facts: 'ladder' } },
    split: { n: 'Headline on top, facts below', center: 1, logo: 'top', top: ['eyebrow', 'hero', 'hook'], scrim: 75, st: { facts: 'glass', price: 'line' } },
    columns: { n: 'Two columns', logo: 'bottom', top: ['eyebrow', 'hero', 'hook', 'price', 'spec', 'tags', 'list', 'body'], scrim: 75, cols: 1, st: { eyebrow: 'filled', price: 'large', cta: 'arrow' } },
    foot: { n: 'Everything at the foot', logo: 'top', top: [], scrim: 85, st: { eyebrow: 'framed', price: 'line' } },
    ladder: { n: 'Rows of figures', logo: 'top', top: ['eyebrow', 'hero', 'hook'], scrim: 90, st: { eyebrow: 'lines', facts: 'ladder', cta: 'arrow' } },
    card: { n: 'One glass card', logo: 'top', top: [], scrim: 30, st: {} },
    offer: { n: 'Price on a glass card', center: 1, logo: 'top', top: ['eyebrow', 'hero', 'hook'], scrim: 70, st: { eyebrow: 'plain' } }
  };

  function txt(f, role, more) { return Object.assign({ t: 'text', field: f, role: role }, more || {}); }
  function cardSpec(id, name, fields, root) {
    return { v: 1, id: id, name: name, desc: 'Made by Assisted mode', fields: fields, iconHints: [], variants: [{ key: 'glass', label: 'Glass', desc: '', root: root }] };
  }
  // everything on one glass card, the button under it
  function oneCard(d) {
    var fs = [], kids = [], add = function (k, label, v, node) { if (!v) return; fs.push({ key: k, label: label, kind: 'line', sample: v }); kids.push(node); };
    add('label', 'Small label', d.eyebrow, txt('label', 'eyebrow', { ink: 'soft', lines: 1 }));
    var head = [d.lead_in, d.headline].filter(Boolean).join(' ');
    add('headline', 'Heading', head, txt('headline', 'headline', { lines: 3 }));
    add('hook', 'Hook line', d.hook, txt('hook', 'hook', { ink: 'soft', lines: 3 }));
    add('price', 'Price', [d.price_label, d.price].filter(Boolean).join(' '), txt('price', 'headline', { lines: 1 }));
    var rows = (d.points || []).concat((d.facts || []).map(function (f) { return [f.label, f.value].filter(Boolean).join(': '); })).slice(0, d.note ? 3 : 4);
    if (rows.length) {
      var box = { t: 'stack', dir: 'col', gap: .5, align: 'auto', kids: [] };
      rows.slice(0, 8 - fs.length - (d.note ? 1 : 0)).forEach(function (r, i) {
        fs.push({ key: 'row' + (i + 1), label: 'Row ' + (i + 1), kind: 'line', sample: r });
        box.kids.push({ t: 'stack', dir: 'row', hug: true, stroke: 'chip', r: .5, pad: [.42, .9, .42, .9], kids: [txt('row' + (i + 1), 'body', { lines: 2 })] });
      });
      kids.push(box);
    }
    add('note', 'Note', d.note, txt('note', 'body', { ink: 'soft', lines: 2 }));
    return cardSpec('cassistcard', 'Message card', fs, { t: 'stack', dir: 'col', gap: .9, pad: [1.7, 1.7, 1.7, 1.7], align: 'auto', fill: d.tone === 'light' ? 'frost' : 'navy', r: 1.05, kids: kids });
  }
  function offerCard(d) {
    var fs = [], kids = [];
    if (d.price_label) { fs.push({ key: 'label', label: 'Price label', kind: 'line', sample: d.price_label }); kids.push({ t: 'stack', dir: 'row', hug: true, fill: 'label', r: .3, pad: [.42, 1, .42, 1], kids: [txt('label', 'body', { lines: 1 })] }); }
    fs.push({ key: 'price', label: 'Price', kind: 'line', sample: d.price }); kids.push(txt('price', 'hero', { lines: 1 }));
    if (d.note) { fs.push({ key: 'note', label: 'Note', kind: 'line', sample: d.note }); kids.push(txt('note', 'body', { ink: 'soft', lines: 2 })); }
    return cardSpec('cassistoffer', 'Offer card', fs, { t: 'stack', dir: 'col', gap: .7, pad: [1.4, 2, 1.5, 2], align: 'center', fill: d.tone === 'light' ? 'frost' : 'navy', r: 1.05, kids: kids });
  }

  function compose(C, d) {
    var L = LAY[d.layout] || LAY.foot, out = [], ask = d.style || {};
    var sty = function (part) { return (STYLE[part] || {})[ask[part] || L.st[part]]; };
    var add = function (m, mv) { m.id = C.freshId(); out.push({ m: m, mv: mv }); };
    var card = d.layout === 'card', offer = d.layout === 'offer' && !!d.price;
    if (card) {
      var s1 = C.custSan(oneCard(d));
      if (s1) add(C.custMod(s1), 'glass');
    } else {
      if (d.eyebrow) add({ type: 'eyebrow', text: d.eyebrow }, sty('eyebrow') || 'plain');
      add({ type: 'hero', text: [d.lead_in, d.headline].filter(Boolean).join('\n') }, sty('headline') || 'plain');
      if (d.hook) add({ type: 'hook', text: d.hook }, sty('hook') || 'plain');
      if (offer) { var s2 = C.custSan(offerCard(d)); if (s2) add(C.custMod(s2), 'glass'); }
      else if (d.price) add({ type: 'price', sub: d.price_label || '', text: d.price }, sty('price') || 'line');
      if (d.facts && d.facts.length) add({ type: 'spec', cols: d.facts.map(function (f) { return { l: f.label, v: f.value }; }) }, sty('facts') || 'row');
      if (d.points && d.points.length) {
        if (ask.points === 'checks' || ask.points === 'rows') add({ type: 'list', text: d.points.join('\n') }, sty('points'));
        else add({ type: 'tags', chips: d.points.slice() }, sty('points') || 'mist');
      }
      if (d.note && !offer) add({ type: 'body', text: d.note }, 'plain');
    }
    if (d.cta) add({ type: 'cta', text: d.cta }, sty('cta') || 'pill');
    return out;
  }

  // The boxes buildOps gives every component on one size, canvas px.
  function boxesOf(eng, x, vi, sz, assets) {
    var rec = []; eng._boxRec = rec;
    try { eng.buildOps(x, vi, sz, assets || {}); } finally { eng._boxRec = null; }
    return rec;
  }

  // One design on one variant (or carousel page): { state, crops: { size: {s,x,y} } }. Pure: the open project is not touched.
  //
  // CAS FILLS THE CANVAS WITH THE PHOTO, so a tower that touches the photo's top cannot be pushed down below a headline (the
  // skill's own renderer melts the photo into navy instead). Where the design's own arrangement would still cover the subject on a size,
  // that size gets the nearest arrangement that does not: ARR, cheapest change first.
  var ARR = { as: 0, split: .02, left: .02, foot: .03, top: .03 }, OK = .04;
  function build(eng, st0, vi, d, assets) {
    var C = eng.constructor, L = LAY[d.layout] || LAY.foot, a = assets['bg' + vi], pick = {}, own = make(eng, st0, vi, d, assets, {});
    if (a && a.img && d.subject) {
      var got = {}, sizes = sizesOf(C, own, own.variants[vi]).filter(function (s) { return s !== 'bn'; });
      var tries = { as: own }, first = sizes.map(function (sz) { return frame(eng, own, vi, sz, a, d.subject, assets); });
      sizes.forEach(function (sz, i) { got[sz] = { k: 'as', c: first[i].cost }; });
      if (sizes.some(function (sz) { return got[sz].c > OK; })) Object.keys(ARR).forEach(function (k) {
        if (k === 'as' || (k === 'foot' && !L.top.length) || (k === 'split' && L.top.length < 4) || (k === 'top' && L.top.length)) return;
        var arr = {}; sizes.forEach(function (sz) { arr[sz] = k; });
        var t = tries[k] = make(eng, st0, vi, d, assets, arr);
        sizes.forEach(function (sz) {
          if (first[sizes.indexOf(sz)].cost <= OK || (k === 'left' && sz === 'st') || (k !== 'left' && sz === 'ls') || ((L.narrow || (L.cols && k !== 'left')) && (sz === 'sq' || sz === 'pt'))) return;
          var c = frame(eng, t, vi, sz, a, d.subject, assets).cost + ARR[k];
          if (c < got[sz].c - .02) got[sz] = { k: k, c: c };
        });
      });
      // the 1:1 and the 3:4 share one wash (from the side), so they stand beside the subject together or not at all
      if ((got.sq && got.sq.k === 'left') !== (got.pt && got.pt.k === 'left')) { if (got.sq.k === 'left') { if (got.pt) got.pt = { k: 'left' }; } else got.pt = got.sq; }
      sizes.forEach(function (sz) { if (got[sz].k !== 'as') pick[sz] = got[sz].k; });
    }
    var done = function (p) {
      var x = Object.keys(p).length ? make(eng, st0, vi, d, assets, p) : own, crops = {};
      if (a && a.img && d.subject) sizesOf(C, x, x.variants[vi]).forEach(function (sz) { var f = frame(eng, x, vi, sz, a, d.subject, assets); crops[sz] = { s: f.s, x: f.x, y: f.y }; });
      var B = { state: x, crops: crops, arr: p };
      tone(eng, vi, B, assets, d.layout === 'card' || d.layout === 'offer');
      return B;
    };
    var best = done(pick);
    // words still faint: usually copy down the whole height, which falls where the top and the bottom wash both run out. One stack
    // has one wash, so the 9:16 goes all to the top or the foot, then the wider sizes stand to the side.
    if (best.faint > 1) [{ st: 'foot' }, { st: 'top' }, { sq: 'left', pt: 'left', ls: 'left' }, { sq: 'left', pt: 'left', ls: 'left', st: 'foot' }, { sq: 'left', pt: 'left', ls: 'left', st: 'top' }].forEach(function (o) {
      if (L.narrow) { delete o.sq; delete o.pt; }
      var t = done(Object.assign({}, pick, o));
      if (t.faint < best.faint - .7) best = t;
    });
    return best;
  }

  // Runs of text that do not stand out from what is really behind them, over every size: WCAG 4.5, or 3 from 32px up. Measured on the
  // drawing itself (everything but the text, small), since a wash over a bright sky and one over dark trees are different things.
  function faint(eng, vi, B, P) {
    var C = eng.constructor, n = 0, lin = function (c) { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
    var lum = function (p) { return .2126 * lin(p[0]) + .7152 * lin(p[1]) + .0722 * lin(p[2]); }, k = .15;
    var pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); pen.canvas.width = pen.canvas.height = 1;
    sizesOf(C, B.state, B.state.variants[vi]).forEach(function (sz) {
      if (sz === 'bn') return;
      var U = eng.buildOps(B.state, vi, sz, P.assets), c = eng.renderOpsToCanvas({ W: U.W, H: U.H, ops: U.ops.filter(function (o) { return o.op !== 'text'; }) }, k);
      var g = c.getContext('2d'), D = g.getImageData(0, 0, c.width, c.height).data;
      U.ops.forEach(function (o) {
        if (o.op !== 'text' || !String(o.text || '').trim()) return;
        var x0 = Math.max(0, Math.floor(o.x * k)), x1 = Math.min(c.width, Math.ceil((o.x + eng.meas(o.text, o.px, o.weight, o.serif, o.ls)) * k)), y0 = Math.max(0, Math.floor((o.y - o.px * .75) * k)), y1 = Math.min(c.height, Math.ceil(o.y * k)), bad = 0, all = 0;
        pen.clearRect(0, 0, 1, 1); pen.fillStyle = o.fill; pen.fillRect(0, 0, 1, 1); var ink = pen.getImageData(0, 0, 1, 1).data, al = ink[3] / 255;
        for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) {
          var i = (y * c.width + x) * 4, bg = [D[i], D[i + 1], D[i + 2]];
          var a = lum([0, 1, 2].map(function (j) { return ink[j] * al + bg[j] * (1 - al); })), b = lum(bg);
          all++; if ((Math.max(a, b) + .05) / (Math.min(a, b) + .05) < (o.px >= 32 ? 3 : 4.5)) bad++;
        }
        if (all && bad / all > .12) n += bad / all;
      });
    });
    return n;
  }
  // The design's own tone first, then a deeper wash, then the other tone: the first where every line reads, else the best of them.
  function tone(eng, vi, B, assets, boxed) {
    var v = B.state.variants[vi]; if (!B.crops.sq) return;
    var P = place(eng, vi, B, assets, false), t = v.bg, best = null, other = t === 'light' ? 'dark' : 'light';
    // [tone, opacity, fade]: a longer fade is the softer look, so it is given up last
    var steps = function (k) { return [[k, 75, 100], [k, 85, 100], [k, 80, 75], [k, 85, 60], [k, 90, 45]]; };
    [[t, v.scrimH, 100]].concat(steps(t), steps(other)).some(function (o) {
      if (o[0] !== t && (best.n < 1 || (t === 'dark' && boxed))) return true;      // the glass cards are made for their own ground
      v.bg = o[0]; v.scrimH = o[1]; v.scrimFade = o[2];
      var n = faint(eng, vi, B, P);
      if (!best || n < best.n - .6) best = { n: n, o: o };
      return n < .5;
    });
    v.bg = best.o[0]; v.scrimH = best.o[1]; v.scrimFade = best.o[2]; B.faint = best.n;
  }

  function make(eng, st0, vi, d, assets, arr) {
    var C = eng.constructor, x = clone(st0), v = x.variants[vi], car = C.isCarousel(x), L = LAY[d.layout] || LAY.foot;
    var list = C.modList(x, vi), keep = list.filter(function (m) { return m.type === 'graphic'; });
    var gone = list.filter(function (m) { return m.type !== 'graphic'; }).map(function (m) { return m.id; });
    (car ? [v] : x.variants).forEach(function (vv) {
      C.recsOf(vv).forEach(function (r) {
        if (!r) return;
        C.IDMAPS.forEach(function (k) { if (r[k]) gone.forEach(function (id) { delete r[k][id]; }); });
        if (Array.isArray(r.ord)) r.ord = r.ord.filter(function (id) { return gone.indexOf(id) < 0; });
      });
    });
    // this variant starts clean: every size follows the one layout again
    C.OVK.forEach(function (k) { v[k] = null; });
    delete v.ord;
    // a narrow column would strand the end of the lead-in on a line of its own
    var slim = L.narrow || L.cols || arr.sq === 'left' || arr.pt === 'left' || arr.ls === 'left';
    var parts = compose(C, slim && d.lead_in ? Object.assign({}, d, { lead_in: '', headline: d.lead_in + ' ' + d.headline }) : d);
    list.length = 0;
    parts.forEach(function (p) { list.push(p.m); }); keep.forEach(function (m) { list.push(m); });
    (car ? [v] : x.variants).forEach(function (vv) {      // a single ad's variants share the words, so they get these too
      C.recsOf(vv).forEach(function (r) {
        if (!r) return;
        r.clusters = r.clusters || {}; r.mvar = r.mvar || {};
        parts.forEach(function (p) { r.clusters[p.m.id] = L.top.indexOf(p.m.type) >= 0 ? 'top' : 'bottom'; r.mvar[p.m.id] = p.mv; });
      });
    });
    var f0 = C.newVariant('x');
    v.align = L.center ? 'center' : 'left'; v.logoPos = L.logo; v.logoAlign = L.center && L.logo === 'top' ? 'center' : 'left';
    v.bg = d.tone === 'light' && d.layout !== 'card' && d.layout !== 'offer' ? 'light' : 'dark';
    v.scrimHex = null; delete v.scrimC; delete v.scrimSide; v.scrimH = v.bg === 'light' ? Math.min(L.scrim, 70) : L.scrim; v.scrimFade = 100; v.gapScale = f0.gapScale; v.scaleBy = clone(f0.scaleBy);
    if (d.subject) v.focal = { x: (d.subject[0] + d.subject[2]) / 2, y: (d.subject[1] + d.subject[3]) / 2, r: C.FOCAL_R };
    // the 1.91:1 and the banner are a left column with the photo beside it, whatever the other sizes do
    ['wideOv', 'banOv'].forEach(function (k) { if (L.center) { v[k] = C.detachRec(v); v[k].align = 'left'; v[k].logoAlign = 'left'; } });
    var how = { sq: arr.sq, pt: arr.pt, st: arr.st, ls: arr.ls }, all = how.sq && how.sq === how.pt && how.sq === how.st && how.sq !== 'left';
    if (L.narrow || L.cols) ['sq', 'pt'].forEach(function (sz) { how[sz] = how[sz] || (L.cols ? 'cols' : 'left'); });
    var beside = {}, mv = function (r, k) {
      parts.forEach(function (p) {
        var t = p.m.type, head = t === 'eyebrow' || t === 'hero' || t === 'hook';
        r.clusters[p.m.id] = k === 'foot' ? 'bottom' : k === 'top' ? (t === 'cta' ? 'bottom' : 'top') : k === 'split' ? (head ? 'top' : 'bottom') : r.clusters[p.m.id];
      });
      if ((r.logoPos || v.logoPos) === 'bottom' && k !== 'split') r.logoPos = 'top';      // the copy is at the foot, so the wordmark goes up
    };
    if (all && !how.ls) mv(v, how.sq);
    else if (how.sq || how.pt || how.st || how.ls) {
      ['wideOv', 'banOv', 'story', 'ptOv'].forEach(function (k) { v[k] = v[k] || C.detachRec(v); });
      [['sq', v], ['pt', v.ptOv], ['st', v.story], ['ls', v.wideOv]].forEach(function (p) {
        var k = how[p[0]]; if (!k) return;
        // rows of figures run the full width, so beside the subject they join the narrow column
        if (k === 'left' && d.layout === 'ladder') parts.forEach(function (q) { p[1].clusters[q.m.id] = q.m.type === 'cta' ? 'bottom' : 'top'; });
        if (k === 'left' || k === 'cols') { p[1].align = 'left'; p[1].logoAlign = 'left'; beside[p[0]] = function () { sideways(eng, x, vi, p[0], p[1], k === 'cols', L.narrow || .56, assets); }; }
        else mv(p[1], k);
      });
    }
    if (how.sq === 'left') v.scrimSide = 'side';
    fit(eng, x, vi, assets, beside);
    return x;
  }
  function sizesOf(C, x, v) { return C.sizesFor(x, v).filter(function (s) { return s !== 'bs'; }); }

  // `left` and `columns` stand beside the subject, on the 1:1 and the 3:4: the top stack is floated at a narrower width.
  // The 9:16 is too narrow to share and the 1.91:1 is a column already, so those keep the stack.
  function sideways(eng, x, vi, sz, tgt, cols, narrow, assets) {
    var C = eng.constructor, v = x.variants[vi], tk = C.tkFor(sz, v), pL = tk.pad[3], innerW = tk.W - tk.pad[1] - pL, vv = C.withOv(v, tgt);
    C.modulesFor(x, vi).forEach(function (m) { if (m.type !== 'graphic') ['gfloat', 'gpos', 'fw'].forEach(function (k) { if (tgt[k]) delete tgt[k][m.id]; }); });
    var tops = boxesOf(eng, x, vi, sz, assets).filter(function (b) { return (tgt.clusters[b.id] || 'bottom') === 'top' && b.type !== 'graphic'; });
    if (!tops.length) return;
    var mods = C.modulesFor(x, vi), one = function (b) { return mods.find(function (m) { return m.id === b.id; }); };
    var y0 = tops[0].y, put = function (bs, w, x0) {
      var y = y0;
      bs.forEach(function (b, i) {
        var m = one(b); if (i) y += C.gapBefore(vv, m, tk);
        var h = eng.modPx(m, vv, tk, w, sz === 'sq' ? null : tgt);
        tgt.gfloat = tgt.gfloat || {}; tgt.gpos = tgt.gpos || {}; tgt.fw = tgt.fw || {};
        tgt.gfloat[m.id] = true; tgt.fw[m.id] = w / innerW; tgt.gpos[m.id] = C.placed(x0 + w / 2, y + h / 2, h, tk, true);
        y += h;
      });
    };
    if (cols) {
      var head = tops.filter(function (b) { return ['eyebrow', 'hero', 'hook'].indexOf(b.type) >= 0; }), rest = tops.filter(function (b) { return head.indexOf(b) < 0; });
      put(head, innerW * (rest.length ? .5 : .58), pL);
      if (rest.length) put(rest, innerW * .42, pL + innerW * .58);
    } else put(tops, innerW * narrow, pL);
  }

  // Step Scaling down (83, 69, 58%) on a size whose copy runs into itself or past the margins.
  function clash(eng, x, vi, sz, assets) {
    var C = eng.constructor, tk = C.tkFor(sz, x.variants[vi]), bs = boxesOf(eng, x, vi, sz, assets).filter(function (b) { return b.type !== 'graphic'; });
    if (bs.some(function (b) { return b.y + b.h > tk.H - tk.pad[2] + 1; })) return true;
    return bs.some(function (a, i) { return bs.some(function (b, j) { return j > i && a.x0 < b.x0 + b.w - 1 && a.x0 + a.w > b.x0 + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1; }); });
  }
  // Floated parts are placed again at each step, since they do not follow the stack.
  function fit(eng, x, vi, assets, beside) {
    var C = eng.constructor, v = x.variants[vi];
    sizesOf(C, x, v).forEach(function (sz) {
      var steps = C.scaleSteps(sz).filter(function (n) { return n < 0; }).sort(function (a, b) { return b - a; });
      if (beside[sz]) beside[sz]();
      while (steps.length && clash(eng, x, vi, sz, assets)) { v.scaleBy[sz] = 100 * Math.pow(1.2, steps.shift()); if (beside[sz]) beside[sz](); }
    });
  }

  // What is really painted over the photo on a size: each run of text, card, pill and code, not the full-width
  // boxes the components are laid out in.
  function painted(eng, x, vi, sz, assets) {
    var a = {}; Object.keys(assets).forEach(function (k) { if (!/^(bg|fg)/.test(k)) a[k] = assets[k]; });
    var B = eng.buildOps(x, vi, sz, a), out = [];
    B.ops.forEach(function (o) {
      if (o.op === 'text') out.push({ x: o.x - 8, y: o.y - o.px * 1.05, w: eng.meas(o.text, o.px, o.weight, o.serif, o.ls) + 16, h: o.px * 1.5 });
      else if ((o.op === 'rect' || o.op === 'rrect' || o.op === 'image') && o.w * o.h < B.W * B.H * .6 && o.w > 8 && o.h > 8) out.push({ x: o.x, y: o.y, w: o.w, h: o.h, white: o.op === 'rect' });   // the code's own square needs no wash
    });
    return out;
  }

  // THE PHOTO MOVES ROUND THE COPY: the zoom (1 to 1.6) and position that keep the subject whole, clear of
  // the copy and large enough to matter. The same clamp and maths as buildOps' own crop (C.bgRect).
  // `cost` is how much of the subject is covered or cut off, which is what an arrangement is judged by.
  function frame(eng, x, vi, sz, a, sub, assets) {
    var C = eng.constructor, tk = C.tkFor(sz, x.variants[vi]), WW = tk.W, H = tk.H, G = 24;
    var blocks = painted(eng, x, vi, sz, assets), best = null, S = [1, 1.1, 1.2, 1.3, 1.45, 1.6], N = 14;
    // the wash dulls whatever it lies on: from the canvas edge to the end of the copy, at the top, the foot or the side
    var side = x.variants[vi].scrimSide === 'side' && H / WW < 1.6, zT = 0, zB = H, zX = 0;
    blocks.forEach(function (b) { if (b.white) return; if (side) zX = Math.max(zX, b.x + Math.min(b.w, WW * .6)); else if (b.y + b.h / 2 < H / 2) zT = Math.max(zT, b.y + b.h); else zB = Math.min(zB, b.y); });
    // a coarse map of what is covered, so two boxes over one spot count once
    var gw = Math.ceil(WW / G), gh = Math.ceil(H / G), sum = new Int32Array((gw + 1) * (gh + 1)), on = new Uint8Array(gw * gh);
    blocks.forEach(function (b) { for (var r = Math.max(0, Math.floor(b.y / G)); r < Math.min(gh, Math.ceil((b.y + b.h) / G)); r++) for (var c = Math.max(0, Math.floor(b.x / G)); c < Math.min(gw, Math.ceil((b.x + b.w) / G)); c++) on[r * gw + c] = 1; });
    for (var r = 0; r < gh; r++) for (var c = 0; c < gw; c++) sum[(r + 1) * (gw + 1) + c + 1] = on[r * gw + c] + sum[r * (gw + 1) + c + 1] + sum[(r + 1) * (gw + 1) + c] - sum[r * (gw + 1) + c];
    var cl = function (n, m) { return Math.max(0, Math.min(m, Math.round(n / G))); };
    S.forEach(function (s) {
      var R0 = C.bgRect({ img: a.img, s: s, x: 0, y: 0 }, WW, H), mx = Math.max(0, (R0.w / WW - 1) * 50), my = Math.max(0, (R0.h / H - 1) * 50);
      for (var i = 0; i <= (mx > .5 ? N : 0); i++) for (var j = 0; j <= (my > .5 ? N : 0); j++) {
        var bx = mx > .5 ? -mx + 2 * mx * i / N : 0, by = my > .5 ? -my + 2 * my * j / N : 0;
        var X = R0.x + bx / 100 * WW, Y = R0.y + by / 100 * H;
        var q = { x: X + sub[0] * R0.w, y: Y + sub[1] * R0.h, w: (sub[2] - sub[0]) * R0.w, h: (sub[3] - sub[1]) * R0.h }, A = q.w * q.h;
        var vis = Math.max(0, Math.min(q.x + q.w, WW) - Math.max(q.x, 0)) * Math.max(0, Math.min(q.y + q.h, H) - Math.max(q.y, 0)) / A;
        var x0 = cl(q.x, gw), x1 = cl(q.x + q.w, gw), y0 = cl(q.y, gh), y1 = cl(q.y + q.h, gh), W1 = gw + 1;
        var cov = (sum[y1 * W1 + x1] - sum[y0 * W1 + x1] - sum[y1 * W1 + x0] + sum[y0 * W1 + x0]) * G * G / A;
        var span = function (a0, a1, b0, b1) { return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)) / (a1 - a0); };
        var dull = side ? span(q.x, q.x + q.w, 0, zX) : Math.min(1, span(q.y, q.y + q.h, 0, zT) + span(q.y, q.y + q.h, zB, H));
        var room = Math.min(q.y, H - q.y - q.h, q.x, WW - q.x - q.w) / Math.min(WW, H);     // air round the subject
        var score = 3 * vis - 8 * Math.min(1, cov) - .8 * dull + .7 * Math.min(1, A / (WW * H * .2)) + .5 * Math.max(-.1, Math.min(.08, room)) - .3 * (s - 1);
        if (!best || score > best.score) best = { score: score, s: s, x: +bx.toFixed(2), y: +by.toFixed(2), cost: 2.5 * Math.min(1, cov) + .2 * dull + (1 - vis) * .8 };
      }
    });
    return best;
  }

  // Which sizes need a crop of their own: a size with a different picture keeps it, untouched.
  function place(eng, vi, B, assets, live) {
    var C = eng.constructor, IS = W.customElements.get('image-slot'), v = B.state.variants[vi], base = 'adstudio-bg-' + vi, a = assets['bg' + vi], out = { assets: Object.assign({}, assets), puts: {} };
    if (!a || !B.crops.sq) return out;
    var give = function (key, slot, c) { out.assets[key] = Object.assign({}, a, c); out.puts[slot] = c; };
    give('bg' + vi, base, B.crops.sq);
    ['pt', 'st', 'ls', 'bn'].forEach(function (sz) {
      if (!B.crops[sz]) return;
      var own = assets['bg' + vi + '_' + sz], sep = v.bgSep && v.bgSep[sz];
      if (sep && own && own.u !== a.u) return;
      v.bgSep = v.bgSep || {}; v.bgSep[sz] = true;
      give('bg' + vi + '_' + sz, base + '-' + sz, B.crops[sz]);
    });
    if (live && IS) Object.keys(out.puts).forEach(function (id) { IS.putRec(id, Object.assign({}, IS.getRec(id), { u: a.u }, out.puts[id])); });
    return out;
  }

  // the ad's own words, one line per field, as a brief
  function words(C, x, vi) {
    var out = [], push = function (t) { t = String(t || '').trim(); if (t) out.push(t); };
    C.modulesFor(x, vi).forEach(function (m) {
      if (m.type === 'price') push([m.sub, m.text].filter(Boolean).join(' '));
      else if (m.type === 'tags') push(C.chipsOf(m).map(function (c) { return c.t; }).join(' | '));
      else if (m.type === 'spec') C.colsOf(m).forEach(function (c) { push([c.l, c.v].filter(Boolean).join(': ')); });
      else if (m.type === 'cust') Object.keys(m.f || {}).forEach(function (k) { push(m.f[k]); });
      else if (m.type === 'cta') push(m.text && 'Button: ' + m.text);
      else if (typeof m.text === 'string') push(m.text.replace(/\n/g, ' '));
    });
    return out.join('\n');
  }

  function use(eng, vi, d) {
    return eng.loadAssets(eng.state).then(function (assets) {
      var C = eng.constructor, B = build(eng, eng.state, vi, d, assets), entry = clone(eng.state);
      var ids = ['', '-pt', '-st', '-ls', '-bn'].map(function (k) { return 'adstudio-bg-' + vi + k; });
      entry.__slots = eng._slotCrops(ids);
      place(eng, vi, B, assets, true);
      var x = B.state; x.sel = null; x.screen = 'editor';
      if (!String(x.campaign || '').trim() && d.eyebrow) x.campaign = d.eyebrow.split(/\s·\s|,/)[0].slice(0, 60);
      eng._undoStack = (eng._undoStack || []).concat([entry]).slice(-C.UNDO_MAX); eng._redoStack = [];
      eng.markDirty();
      eng.setState(x, function () { eng.persist(); if (eng._refreshAV) setTimeout(eng._refreshAV, 50); });
      eng.lmNote('Assisted design placed. Everything on it can be edited; Undo brings the old one back');
    });
  }

  // ── what the helper is sent ──────────────────────────────────────────────────────────────────────
  function pictures(img) {
    var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    var photo = c.toDataURL('image/jpeg', .85);
    g.font = '500 24px sans-serif'; g.textBaseline = 'top';
    for (var i = 1; i < 10; i++) {
      var X = c.width * i / 10, Y = c.height * i / 10;
      ['rgba(0,0,0,.7)', '#FFE100'].forEach(function (col, n) { g.strokeStyle = col; g.lineWidth = n ? 1.5 : 4; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, c.height); g.moveTo(0, Y); g.lineTo(c.width, Y); g.stroke(); });
      [[X + 4, 4], [4, Y + 4]].forEach(function (p) { g.fillStyle = '#000'; g.fillRect(p[0], p[1], 34, 26); g.fillStyle = '#FFE100'; g.fillText('.' + i, p[0] + 5, p[1] + 2); });
    }
    return { image: photo, grid: c.toDataURL('image/jpeg', .8) };
  }
  function call(path, body) {
    return fetch(URL0 + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
      .catch(function () { throw new Error('The helper on this computer is not answering. In Terminal run: ' + INSTALL); })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || 'The helper said ' + r.status); e.gone = r.status === 404; throw e; } return j; }); });
  }
  function start(r, body) {
    r.state = 'running'; r.step = 'Starting Claude'; r.t0 = Date.now(); r.err = '';
    call('/assist', body).then(function (j) {
      var miss = 0;
      (function poll() {
        if (RUN !== r) return;
        call('/job/' + j.job).then(function (s) {
          miss = 0;
          if (RUN !== r) return;
          if (s.state === 'done') { r.state = 'ready'; r.designs = s.designs; r.questions = s.questions || []; r.pick = 0; r.shots = {}; r.n = (r.n || 0) + 1; say(r, 'Three designs are ready in Assisted'); }
          else if (s.state === 'failed') { r.state = r.designs ? 'ready' : 'failed'; r.err = s.error; say(r, 'Assisted could not finish. Open it to see why'); }
          else { r.step = s.step || r.step; setTimeout(poll, 1000); }
          if (OPEN) OPEN.sync();
        }, function (e) {
          if (!e.gone && ++miss < 15) return setTimeout(poll, 2000);
          r.state = r.designs ? 'ready' : 'failed'; r.err = e.gone ? 'The helper was restarted, so this run was lost. Try again.' : e.message; if (OPEN) OPEN.sync();
        });
      })();
    }).catch(function (e) { r.state = r.designs ? 'ready' : 'failed'; r.err = e.message; if (OPEN) OPEN.sync(); });
    if (OPEN) OPEN.sync();
  }
  function say(r, t) { if (!OPEN && r.eng.lmNote) r.eng.lmNote(t); }

  // ── the window ───────────────────────────────────────────────────────────────────────────────────
  var CSS = [
    '.asm-ov [hidden]{display:none!important}',
    '.asm-ov{position:fixed;inset:0;z-index:4100;display:flex;align-items:center;justify-content:center;padding:24px;background:color-mix(in srgb,var(--pds-bg) 64%,transparent);font-family:var(--pds-font);color:var(--pds-ink)}',
    '.asm-in{width:min(1320px,100%);height:min(860px,calc(100vh - 48px));display:grid;grid-template-columns:352px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);border-radius:var(--pds-r-lg,20px);overflow:hidden;background:var(--pds-panel);box-shadow:0 24px 64px rgba(0,0,0,.24)}',
    '.asm-hd{grid-column:1/-1;display:flex;align-items:flex-start;gap:12px;padding:18px 20px 16px 24px;border-bottom:1px solid var(--pds-hair)}',
    '.asm-hd div{flex:1;min-width:0}.asm-hd h2{margin:0;font:500 18px/1.3 var(--pds-font);color:var(--pds-ink)}',
    '.asm-tx,.asm-hd p{margin:3px 0 0;font:400 14px/1.45 var(--pds-font);color:var(--pds-ink-2)}.asm-tx{margin:0;font-size:13px}',
    '.asm-x{width:36px;height:36px;margin:-4px -4px 0 0;padding:0;border-radius:var(--pds-r-full);border:none;background:transparent;color:var(--pds-ink-2);display:grid;place-items:center;cursor:pointer}',
    '.asm-x:hover{background:var(--pds-fill-hover);color:var(--pds-ink)}.asm-x svg{width:20px;height:20px;fill:currentColor}',
    '.asm-rl{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--pds-hair)}',
    '.asm-sc{flex:1;overflow:auto;padding:20px 20px 24px;display:grid;gap:24px;align-content:start;scrollbar-width:thin}',
    '.asm-sec{display:grid;gap:10px}.asm-lb{margin:0;font:500 14px/1.3 var(--pds-font);color:var(--pds-ink)}',
    '.asm-ph{display:flex;align-items:center;gap:12px}.asm-ph img{width:72px;height:72px;object-fit:cover;border-radius:var(--pds-r-sm)}',
    '.asm-ta{width:100%;box-sizing:border-box;min-height:160px;resize:vertical;padding:12px 14px;border:none;border-radius:var(--pds-r-sm);background:var(--pds-fill);color:var(--pds-ink);font:400 14px/1.45 var(--pds-font)}',
    '.asm-ta.asm-s{min-height:72px}.asm-ta::placeholder{color:var(--pds-ink-3)}',
    '.asm-ck{display:flex;gap:10px;align-items:flex-start;font:400 14px/1.4 var(--pds-font);color:var(--pds-ink);cursor:pointer}.asm-ck input{width:18px;height:18px;margin:1px 0 0;accent-color:var(--pds-ink);flex:none}',
    '.asm-gh,.asm-go{display:inline-flex;align-items:center;justify-content:center;height:36px;padding:0 16px;border:none;border-radius:var(--pds-r-full);background:var(--pds-fill);color:var(--pds-ink);font:500 14px/1 var(--pds-font);cursor:pointer;width:max-content}',
    '.asm-gh:hover:not(:disabled){background:var(--pds-fill-hover)}',
    '.asm-go{width:100%;height:44px;background:var(--pds-solid);color:var(--pds-on-solid)}.asm-go:hover:not(:disabled){background:var(--pds-solid-hover)}',
    '.asm-go:disabled,.asm-gh:disabled{background:var(--pds-fill);color:var(--pds-ink-3);cursor:default}',
    '.asm-ft{padding:14px 20px 18px;border-top:1px solid var(--pds-hair);display:grid;gap:12px}',
    '.asm-msg{margin:0;font:400 13px/1.45 var(--pds-font);color:var(--pds-ink-2)}.asm-msg:empty{display:none}.asm-msg[data-bad]{color:var(--pds-bad)}',
    '.asm-msg code{overflow-wrap:anywhere;font:400 12px/1.4 ui-monospace,Menlo,monospace;background:var(--pds-fill);padding:1px 5px;border-radius:4px;color:var(--pds-ink);user-select:all}',
    '.asm-st{min-height:0;overflow:auto;background:var(--pds-bg);padding:24px;display:grid;gap:20px;align-content:start}',
    '.asm-em{align-self:center;justify-self:center;max-width:44ch;text-align:center;display:grid;gap:8px;padding:120px 0}',
    '.asm-em b{font:500 16px/1.4 var(--pds-font)}',
    '.asm-gr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}',
    '.asm-d{display:grid;gap:12px;align-content:start;padding:12px 12px 16px;border:none;text-align:left;border-radius:var(--pds-r-md,14px);background:var(--pds-panel);color:var(--pds-ink);cursor:pointer;box-shadow:inset 0 0 0 1px var(--pds-hair);font-family:var(--pds-font)}',
    '.asm-d:hover{box-shadow:inset 0 0 0 1px var(--pds-line)}.asm-d[aria-checked="true"]{box-shadow:inset 0 0 0 2px var(--pds-ink)}',
    '.asm-d b{display:block;font:500 15px/1.3 var(--pds-font)}.asm-d span{display:block;margin-top:4px;font:400 13px/1.45 var(--pds-font);color:var(--pds-ink-2)}',
    '.asm-pv{display:grid;gap:8px;grid-template-columns:16fr 9fr;align-items:start}.asm-pv canvas{width:100%;display:block;border-radius:6px;background:var(--pds-fill)}',
    '.asm-pv canvas.asm-w{grid-column:1/-1}.asm-pv[data-one]{grid-template-columns:1fr}',
    '.asm-ul{margin:0;padding:0 0 0 18px;display:grid;gap:6px;font:400 14px/1.45 var(--pds-font);color:var(--pds-ink)}',
    '.asm-bar{height:4px;border-radius:2px;background:var(--pds-fill);overflow:hidden;position:relative}.asm-bar i{position:absolute;inset:0 auto 0 0;width:36%;border-radius:2px;background:var(--pds-ink);animation:asmbar 1.4s infinite}',
    '@keyframes asmbar{0%{left:-36%}100%{left:100%}}',
    '.asm-ov :focus-visible{outline:2px solid var(--pds-ink);outline-offset:2px}',
    '@media (prefers-reduced-motion:reduce){.asm-bar i{animation:none;width:100%;opacity:.5}}',
    '@media (max-width:1100px){.asm-gr{grid-template-columns:minmax(0,1fr)}}',
    '@media (max-width:860px){.asm-ov{padding:12px}.asm-in{grid-template-columns:1fr;grid-template-rows:max-content max-content max-content;height:calc(100vh - 24px);overflow:auto}.asm-rl{border-right:none;border-bottom:1px solid var(--pds-hair);min-height:max-content}.asm-sc,.asm-st{overflow:visible;min-height:max-content;flex:none}.asm-em{padding:40px 0}}'
  ].join('\n');
  var X = '<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-437.85 277.08-234.92q-8.31 8.3-20.89 8.5-12.57.19-21.27-8.5-8.69-8.7-8.69-21.08 0-12.38 8.69-21.08L437.85-480 234.92-682.92q-8.3-8.31-8.5-20.89-.19-12.57 8.5-21.27 8.7-8.69 21.08-8.69 12.38 0 21.08 8.69L480-522.15l202.92-202.93q8.31-8.3 20.89-8.5 12.57-.19 21.27 8.5 8.69 8.7 8.69 21.08 0 12.38-8.69 21.08L522.15-480l202.93 202.92q8.3 8.31 8.5 20.89.19 12.57-8.5 21.27-8.7 8.69-21.08 8.69-12.38 0-21.08-8.69L480-437.85Z"/></svg>';

  function open(eng) {
    if (OPEN) return;
    if (!document.getElementById('asm-css')) { var sEl = document.createElement('style'); sEl.id = 'asm-css'; sEl.textContent = CSS; document.head.appendChild(sEl); }
    var C = eng.constructor, vi = eng.state.activeVi || 0, IS = W.customElements.get('image-slot'), slot = 'adstudio-bg-' + vi, was = document.activeElement;
    var key = (eng.state.pid || '') + ':' + vi, health = null, busy = false, closed = false, assets = null, drawn = '';
    if (!RUN || (RUN.key !== key && RUN.state !== 'running')) RUN = { key: key, eng: eng, vi: vi, state: 'idle', brief: '', keep: eng.state.copyStatus !== 'draft' };
    var r = RUN, other = r.key !== key;
    if (!r.brief && r.keep) r.brief = words(C, eng.state, vi);
    var ov = document.createElement('div'); ov.className = 'asm-ov';
    ov.innerHTML = '<div class="asm-in" role="dialog" aria-modal="true" aria-labelledby="asm-h"><div class="asm-hd"><div><h2 id="asm-h">Assisted</h2><p>Claude reads your photo and brief with Provident’s brand skill and designs three ads. You pick one and finish it in CAS.</p></div><button type="button" class="asm-x" data-k="close" aria-label="Close">' + X + '</button></div>' +
      '<div class="asm-rl"><div class="asm-sc">' +
        '<div class="asm-sec"><h3 class="asm-lb">Photo</h3><div class="asm-ph"><img alt="The photo on this design" data-k="pic"><button type="button" class="asm-gh" data-k="up">Choose a photo</button><input type="file" accept="image/*" data-k="file" hidden></div></div>' +
        '<div class="asm-sec"><h3 class="asm-lb"><label for="asm-b">Brief</label></h3><textarea id="asm-b" class="asm-ta" data-k="brief" maxlength="6000" placeholder="The project, what is for sale, the price, payment plan, handover, who it is for and what the button should say"></textarea>' +
          '<button type="button" class="asm-gh" data-k="words">Use this ad’s words</button>' +
          '<label class="asm-ck"><input type="checkbox" data-k="keep"><span>Keep my words exactly as written</span></label></div>' +
        '<div class="asm-sec" data-k="chSec" hidden><h3 class="asm-lb"><label for="asm-c">Ask for a change</label></h3><textarea id="asm-c" class="asm-ta asm-s" data-k="change" maxlength="600" placeholder="Shorter headline, lead with the payment plan"></textarea><button type="button" class="asm-gh" data-k="redo">Change the designs</button></div>' +
      '</div><div class="asm-ft"><div data-k="busy" hidden><div class="asm-bar"><i></i></div></div><p class="asm-msg" data-k="msg" role="status" aria-live="polite"></p><button type="button" class="asm-go" data-k="go">Design three ads</button></div></div>' +
      '<div class="asm-st"><div class="asm-em" data-k="empty"><b data-k="eh"></b><p class="asm-tx" data-k="ep"></p></div><div class="asm-gr" role="radiogroup" aria-label="Designs" data-k="grid" hidden></div>' +
        '<div class="asm-sec" data-k="look" hidden><h3 class="asm-lb">Check before you use it</h3><ul class="asm-ul" data-k="checks"></ul></div>' +
        '<div class="asm-sec" data-k="useRow" hidden><p class="asm-tx" data-k="share"></p><button type="button" class="asm-go" data-k="use" style="max-width:320px">Use this design</button></div></div></div>';
    document.body.appendChild(ov);
    var q = function (k) { return ov.querySelector('[data-k="' + k + '"]'); };
    q('brief').value = r.brief; q('keep').checked = r.keep;
    var photo = function () { var p = IS && IS.getRec && IS.getRec(slot); return p && p.u; };
    function msg(t, bad) { var m = q('msg'); if (m._t === t) return; m._t = t; m.innerHTML = t; if (bad) m.setAttribute('data-bad', '1'); else m.removeAttribute('data-bad'); }

    function block() {
      if (C.isArabic()) return 'Assisted writes English. Design the English ad here, then make the Arabic from it.';
      if (other) return 'Claude is still designing another variant. Wait for it to finish, then open this again.';
      if (health === null) return 'Looking for the helper on this computer…';
      if (health === 'off') return 'Assisted needs the helper on this computer. From the PDS folder, in Terminal run: ' + INSTALL;
      if (health === 'old') return 'The helper on this computer is older than Assisted. From the PDS folder, in Terminal run: ' + INSTALL;
      if (health === 'skill') return 'The provident-brand skill is not on this computer. From the PDS folder, in Terminal run: ' + INSTALL + ' "path to provident-brand.zip"';
      if (health === 'claude') return 'Assisted needs Claude Code on this computer, signed in.';
      return '';
    }
    function sync() {
      if (closed) return;
      var run = r.state === 'running', no = block(), u = photo(), has = !!r.designs && !other;
      q('pic').hidden = !u; if (u && q('pic').getAttribute('src') !== u) q('pic').src = u;
      q('up').textContent = u ? 'Change photo' : 'Choose a photo';
      q('busy').hidden = !run; q('chSec').hidden = !has;
      ['up', 'brief', 'words', 'keep', 'change'].forEach(function (k) { q(k).disabled = run || busy; });
      q('go').disabled = run || busy || !!no || !u || !q('brief').value.trim(); q('redo').disabled = run || busy || !!no || !u || !q('change').value.trim();
      q('go').textContent = has ? 'Design three new ads' : 'Design three ads';
      q('empty').hidden = has; q('grid').hidden = !has; q('useRow').hidden = !has;
      q('eh').textContent = run ? 'Claude is designing' : 'Three designs will show here';
      q('ep').textContent = run ? 'You can close this window. It keeps going, and the designs wait here.' : 'Each one is built from CAS’s own components, so you can edit every part after you pick it.';
      if (run) msg(plain(r.step) + '… ' + Math.round((Date.now() - r.t0) / 1000) + 's, usually under a minute');
      else if (r.err) msg(plain(r.err), true);
      else if (no) msg(plain(no), health !== null && !C.isArabic());
      else msg(!u ? 'Choose a photo first.' : !q('brief').value.trim() ? 'Write a few words about the ad.' : 'Uses the Claude account on this computer.');
      if (has) results(run);
    }
    function results(run) {
      var g = q('grid'), d = r.designs[r.pick], stamp = r.n + '|' + photo();
      if (drawn !== stamp) {
        drawn = stamp; g.innerHTML = '';
        r.designs.forEach(function (x, i) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'asm-d'; b.setAttribute('role', 'radio');
          b.innerHTML = '<div class="asm-pv"></div><div><b>' + esc(x.name || (LAY[x.layout] || {}).n) + '</b><span>' + esc(x.why || '') + '</span></div>';
          b.onclick = function () { r.pick = i; sync(); };
          b.onkeydown = function (e) { var s = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!s) return; e.preventDefault(); r.pick = (r.pick + s + r.designs.length) % r.designs.length; sync(); g.children[r.pick].focus(); };
          g.appendChild(b);
        });
        draw(stamp);
      }
      [].forEach.call(g.children, function (b, i) { b.setAttribute('aria-checked', String(i === r.pick)); b.tabIndex = i === r.pick ? 0 : -1; });
      var qr = eng.state.qr || {}, list = (d.checks || []).concat(r.questions || []);
      if (d.faint) list.push('Some small words are hard to read on this photo. Check every size, or deepen the scrim, before you export.');
      if (qr.show && qr.mode !== 'adm' && !(IS.getRec('adstudio-qr') || {}).u) list.push('The permit QR code is still missing. Add it in CAS before you export.');
      q('look').hidden = !list.length; q('checks').innerHTML = list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
      q('share').textContent = 'It replaces the words and layout on ' + eng.vLabel(vi) + '; graphics you added stay.' + (!C.isCarousel(eng.state) && eng.state.variants.length > 1 ? ' The variants share one set of words, so the other variants get these words too.' : '') + ' Undo brings the old design back.';
      q('use').disabled = run || busy;
    }
    function draw(stamp) {
      eng.loadAssets(eng.state).then(function (a) {
        if (closed || drawn !== stamp) return;
        assets = a;
        r.designs.forEach(function (d, i) {
          setTimeout(function () {
            if (closed || drawn !== stamp) return;
            var box = q('grid').children[i].querySelector('.asm-pv');
            try {
              var B = build(eng, eng.state, vi, d, assets), P = place(eng, vi, B, assets, false), sizes = C.sizesFor(B.state, B.state.variants[vi]);
              ['sq', 'st', 'ls'].filter(function (s) { return sizes.indexOf(s) >= 0; }).forEach(function (sz) {
                var c = eng.renderOpsToCanvas(eng.buildOps(B.state, vi, sz, P.assets), sz === 'st' ? .3 : .5);
                c.setAttribute('role', 'img'); c.setAttribute('aria-label', { sq: '1:1', st: '9:16', ls: '1.91:1' }[sz] + ' preview'); if (sz === 'ls') c.className = 'asm-w'; box.appendChild(c);
              });
              if (B.faint > 1) { d.faint = true; if (i === r.pick) sync(); }
              if (sizes.indexOf('st') < 0) box.setAttribute('data-one', '1');
            } catch (e) { console.warn('assisted preview', e); box.innerHTML = '<p class="asm-tx">This design could not be drawn.</p>'; }
          }, 20 * i);
        });
      });
    }
    function go(change) {
      r.brief = q('brief').value.trim(); r.keep = q('keep').checked; r.err = '';
      busy = true; sync();
      eng.loadAssets(eng.state).then(function (a) {
        busy = false;
        var im = a['bg' + vi]; if (!im) throw new Error('The photo could not be read. Choose it again.');
        start(r, Object.assign({ brief: r.brief, keep: r.keep }, pictures(im.img), change ? { prev: r.designs, change: change } : {}));
        if (change) q('change').value = '';
      }).catch(function (e) { busy = false; r.err = e.message; sync(); });
    }
    q('go').onclick = function () { go(''); };
    q('redo').onclick = function () { go(q('change').value.trim()); };
    q('words').onclick = function () { q('brief').value = r.brief = words(C, eng.state, vi); q('keep').checked = r.keep = true; r.err = ''; sync(); };
    q('brief').oninput = function () { r.brief = q('brief').value; r.err = ''; sync(); };
    q('change').oninput = sync; q('keep').onchange = function () { r.keep = q('keep').checked; };
    q('up').onclick = function () { q('file').click(); };
    q('file').onchange = function () {
      var f = q('file').files[0]; q('file').value = ''; if (!f) return;
      busy = true; sync();
      W.providentEncodeFile(f).then(function (u) { IS.putUrl(slot, u); eng.markDirty(); eng.forceUpdate(); r.err = ''; if (r.designs) { r.designs = null; r.state = 'idle'; } })
        .catch(function () { r.err = 'That picture could not be read. Try a JPG or PNG.'; }).then(function () { busy = false; sync(); });
    };
    q('use').onclick = function () {
      busy = true; sync();
      use(eng, vi, r.designs[r.pick]).then(close, function (e) { busy = false; console.warn('assisted', e); r.err = 'The design could not be placed. ' + (e.message || ''); sync(); });
    };
    function close() {
      if (closed) return; closed = true; OPEN = null; ov.remove(); clearInterval(tick); document.removeEventListener('keydown', onKey, true);
      try { was && was.focus && was.focus(); } catch (e) {}
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); return close(); }
      if ((e.metaKey || e.ctrlKey) && !/TEXTAREA|INPUT/.test((e.target || {}).tagName || '')) { e.stopPropagation(); return; }   // the studio's own shortcuts wait
      if (e.key !== 'Tab') return;
      var f = [].filter.call(ov.querySelectorAll('button,textarea,input:not([type=file])'), function (n) { return !n.disabled && n.offsetParent && n.tabIndex >= 0; }), at = f.indexOf(document.activeElement);
      if (f.length && (at < 0 || (e.shiftKey && !at) || (!e.shiftKey && at === f.length - 1))) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    }
    q('close').onclick = close; document.addEventListener('keydown', onKey, true);
    ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
    var tick = setInterval(function () { if (r.state === 'running') sync(); }, 1000);
    OPEN = { sync: sync, close: close };
    sync(); q('brief').focus();
    call('/health').then(function (j) { health = j.assist === undefined ? 'old' : j.assist; }, function () { health = 'off'; }).then(sync);
  }
  W.ProvidentAssist = { open: open, build: build, place: place, words: words, use: use, LAY: LAY };
})();
