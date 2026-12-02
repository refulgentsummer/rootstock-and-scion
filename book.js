(function () {
  const cv = new URLSearchParams(location.search).get('cover'); // none by default: cover B (landscape, 2026-11-09) lives in style.css
  if (cv) document.body.dataset.cover = cv;
  const book = document.getElementById('book');
  const pages = Array.from(book.querySelectorAll('.page'));
  let i = 0;


  function go(n, push = true) {
    i = Math.max(0, Math.min(pages.length - 1, n));
    book.style.transform = `translateX(${-i * 100}%)`;
    window.scrollTo(0, 0); document.body.scrollLeft = 0; document.documentElement.scrollLeft = 0; book.scrollLeft = 0;
    pages[i].scrollTop = 0;
    pages[i].dispatchEvent(new Event('shown'));
    if (push) history.replaceState(null, '', '#' + pages[i].id);
    document.title = (i === 0 ? 'Rootstock and Scion' : pages[i].dataset.title + ' · Rootstock and Scion');
  }

  // time-lapse: start from frame 1 every time its page is turned to (Sue 2026-11-18: "always begin on 1")
  document.querySelectorAll('.xfade').forEach(x => {
    const pg = x.closest('.page');
    if (pg) pg.addEventListener('shown', () => x.getAnimations().forEach(a => { a.currentTime = 0; a.play(); }));
  });

  // numbered pages: everything except unnumbered front matter (the Contents page); folio = position among these
  const numbered = pages.filter(p => !p.hasAttribute('data-unnumbered'));
  const folioOf = p => numbered.indexOf(p) + 1;

  // Contents page: list built from the sections, so it never goes stale
  const toc = document.getElementById('toc');
  if (toc) toc.innerHTML = numbered.slice(1).map(p => {
    return `<li><button data-go="${p.id}"><span>${p.dataset.title}</span><span class="lead"></span><span>${folioOf(p)}</span></button></li>`;
  }).join('');

  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(pages.findIndex(p => p.id === b.dataset.go))));

  document.addEventListener('keydown', e => {
    if (isOpen() || (pages[i].id === 'roles' && document.querySelector('#strips.open'))) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { go(i + 1); e.stopPropagation(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { go(i - 1); e.stopPropagation(); }
  });

  // ——— Contents: folio on each turns line ———
  const ov = document.createElement('div');
  ov.id = 'contents';
  ov.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="Contents"><h2>Contents</h2><ol>' +
    numbered.map(p => `<li tabindex="0" data-n="${pages.indexOf(p)}"><span>${p.dataset.title}</span><span class="lead"></span><span>${folioOf(p)}</span></li>`).join('') +
    '</ol></div>';
  document.body.appendChild(ov);
  const items = Array.from(ov.querySelectorAll('li'));
  let opener = null;
  const isOpen = () => ov.classList.contains('open');
  function openContents(btn) {
    opener = btn;
    items.forEach(l => l.classList.toggle('here', +l.dataset.n === i));
    ov.classList.add('open');
    (items.find(l => +l.dataset.n === i) || items[0]).focus();
  }
  function closeContents() {
    if (!isOpen()) return;
    ov.classList.remove('open');
    if (opener) opener.focus();
  }
  pages.forEach((p, n) => {
    const t = p.querySelector('.turns');
    if (!t || p.hasAttribute('data-unnumbered')) return;
    const b = document.createElement('button');
    b.className = 'folio';
    b.textContent = '· ' + folioOf(p) + ' ·';
    b.title = 'Contents';
    b.setAttribute('aria-label', 'Contents, page ' + folioOf(p));
    b.addEventListener('click', () => openContents(b));
    t.appendChild(b);
  });
  ov.addEventListener('click', e => {
    const li = e.target.closest('li');
    if (li) { go(+li.dataset.n); closeContents(); return; }
    if (!e.target.closest('.sheet')) closeContents();
  });

  document.addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { closeContents(); return; }
    const k = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { items[Math.min(items.length - 1, k + 1)].focus(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { items[Math.max(0, k - 1)].focus(); e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && k >= 0) { go(+items[k].dataset.n); closeContents(); e.preventDefault(); }
    else if (e.key === 'Tab') { e.preventDefault(); items[Math.max(0, Math.min(items.length - 1, k + (e.shiftKey ? -1 : 1)))].focus(); }
  }, true);

  // swipe
  let x0 = null, y0 = null;
  document.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(i + (dx < 0 ? 1 : -1));
    x0 = y0 = null;
  }, { passive: true });

  // start at the hash if there is one
  const start = pages.findIndex(p => '#' + p.id === location.hash);
  go(start >= 0 ? start : 0, false);
  addEventListener('load', () => { document.body.scrollLeft = 0; document.documentElement.scrollLeft = 0; });
  addEventListener('hashchange', () => { const k = pages.findIndex(p => '#' + p.id === location.hash); if (k >= 0 && k !== i) go(k, false); });

  // ——— Tabula I: stages ———
  const inosc = document.getElementById('inosc');
  if (inosc) document.querySelectorAll('.stage-btn').forEach(b => b.addEventListener('click', () => {
    inosc.dataset.stage = b.dataset.stage;
    document.querySelectorAll('.stage-btn').forEach(x => x.classList.toggle('is-on', x === b));
  }));

  // ——— Tabula X: folding strips ———
  const S = document.querySelector('#roles #strips');
  if (S) {
    const st = Array.from(S.children);
    let cur = 0;
    const open = n => { cur = n; S.classList.toggle('open', !!n); st.forEach(s => s.classList.toggle('cur', +s.dataset.n === n)); };
    // phones and tablets stack the strips (style.css "Place is everything, phone"): opening one closes the one above, so bring the opened row to the top
    const narrow = matchMedia('(max-width:859px)');
    const show = n => { if (narrow.matches) st[n - 1].scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };
    st.forEach(s => {
      s.querySelector('button.sp').onclick = () => { if (+s.dataset.n !== cur) { open(+s.dataset.n); show(cur); } };
      const nx = s.querySelector('.next'); // Neighbors (last strip) has no Continue (Sue 2026-11-18)
      if (nx) nx.onclick = () => { const n = +s.dataset.n; if (n < st.length) { open(n + 1); show(n + 1); } else go(i + 1); }; // Continue: next strip (Sue 2026-11-11)
    });
    addEventListener('keydown', e => {
      if (document.getElementById('roles') !== pages[i]) return;
      if (e.key === 'Escape') open(0);
      if (cur && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) open((cur + (e.key === 'ArrowRight' ? 0 : 5)) % 7 + 1);
    });
    const q = new URLSearchParams(location.search);
    open(1); // default: strip 1 open, via the same function a click uses
    document.getElementById('roles').addEventListener('shown', () => open(1)); // and again whenever the page is turned to
    if (+q.get('open')) open(+q.get('open'));
  }

  // ——— Provocations: the words ride the rings of a woodblock end-grain plate (design B's arcs, Sue 2026-11-12) ———
  // The <li>s stay the source. Ring circles traced from the plate (img/provocations-endgrain-v3.jpg = v2 [pass-4a + pass-2a's bark, wood tinted] with end-grain texture painted between the rings, 1536x1024 px),
  // [cx, cy, r] in plate px: bark outer edge, bark inner edge, then ring lines r0..r9 inward. Line i sits between ring i and ring i+1.
  // See source/pages/11-provocations-endgrain.md.
  (function(){
  const stage = document.querySelector('#roles-gathering .stage');
  if (!stage || new URLSearchParams(location.search).has('arrange')) return; // ?arrange shows the plain list
  const paper = stage.closest('.paper'), note = paper.querySelector('.note'), head = paper.querySelector('.page-head');
  const NS = 'http://www.w3.org/2000/svg';
  // v4 (2026-11-18, Sue: "this is fine"; installed): plate = pass-4a-paper (gpt-image, edits from a ring layout diagram) with its paper divided out, and v3's bark band composited back on
  // (r > 2663 from BARK_OUT's centre, 6 px feather). Ring circles fitted from the plate's own lines (95th-pct residual 1.3-2.0 px). Run: ~/.claude/skills/plates/runs/grafting/11-provocations-endgrain-v4
  const IMG = {src:'img/provocations-endgrain-v4.jpg?v=20261118', w:1536, h:1024};
  const BARK_OUT = [758.8, 2840.8, 2715.7];   // v3's bark band, composited onto the new wood (unchanged circle)
  const RING = [[746.4,2935.4,2716.4],[745.3,2934.1,2643.7],[742.7,2906.9,2542.1],[741.4,3048.8,2584.5],[739.2,3033.9,2558.4],[741.9,2978.6,2414.8],[737.1,3014.6,2360.3],[737.6,3032.2,2299.5],[732.7,3084.3,2275.7],[732.0,3076.4,2201.1],[731.6,2988.0,2047.8]];
  const BANDS = [0,1,2,4,5,6,7];          // line k sits between RING[BANDS[k]] and RING[BANDS[k]+1] (narrow years carry no words)
  const RING_FILL = 0.8;            // see layout(): on tall pages the last worded ring sits this far from heading to credit
  const FS_SCALE = 1.25;            // Sue 2026-11-18: provocations ~25% bigger than --type-body
  const circY = (c, u) => c[1] - Math.sqrt(c[2]*c[2] - (u - c[0])**2);
  function el(n, a, p){ const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; }
  const plateImg = new Image(); plateImg.src = IMG.src; plateImg.alt = ''; plateImg.className = 'plate-img';   // start loading now, reused by every layout
  const html = li => li.innerHTML.replace(/<(em|i)>/g,'<tspan font-style="italic">').replace(/<(strong|b)>/g,'<tspan font-weight="600">').replace(/<\/(em|i|strong|b)>/g,'</tspan>');  // SVG drops HTML <i>/<b> and the words in them
  const narrow = matchMedia('(max-width:859px)'); // phones and tablets: the lines can't fit the rings at a readable size; show the list (style.css)
  function layout(){
    const lis = Array.from(stage.querySelectorAll('.provocations li')).slice(0, BANDS.length);
    stage.querySelector('svg.art')?.remove(); paper.querySelector(':scope > .plate')?.remove();
    if (narrow.matches) { stage.classList.remove('rings'); return; }
    stage.classList.add('rings');
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    const fs = FS_SCALE * (parseFloat(getComputedStyle(stage.closest('.leaf-body')).getPropertyValue('--type-body')) || parseFloat(getComputedStyle(lis[0]).fontSize));
    // the plate fills the inside of the frame rule (.paper::after), edge to edge; positions below are in the paper's padding box
    const pcs = getComputedStyle(paper), bw = parseFloat(pcs.borderLeftWidth), fi = parseFloat(getComputedStyle(paper, '::after').top) + 1;
    const pr = paper.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const F = {x: fi, y: fi, w: paper.clientWidth - 2*fi, h: paper.clientHeight - 2*fi};
    // size: the plate fills the frame's width, or, on a page taller than that fills, grows until the last worded ring sits
    // RING_FILL of the way from the heading down to the credit line, centred, its sides cropped by the frame (Sue 2026-12-02:
    // tall screens left the bottom third empty and the lines packed under the bark)
    const last = RING[BANDS[lis.length-1]+1], L = last[1] - last[2];      // last worded ring's top, in plate px
    const headF = head.getBoundingClientRect().bottom - pr.top - bw - F.y, noteF = note.getBoundingClientRect().top - pr.top - bw - F.y - 4;
    const B = BARK_OUT[1] - BARK_OUT[2], BARK_GAP = 8;                      // bark top in plate px; heading-to-bark gap when grown (8 px at 1280x900 as designed)
    const sW = F.w / IMG.w, sH = (RING_FILL * (noteF - headF) - BARK_GAP - 4) / (L - B);
    const s = Math.max(sW, sH), dx = (F.w - s*IMG.w) / 2;                    // dx <= 0: half the overflow cropped each side
    const dy = s > sW ? headF + BARK_GAP - s*B : 0;                          // grown: bark held just under the heading
    const sx = sr.left - pr.left - bw, sy = sr.top - pr.top - bw;          // stage origin in the paper's padding box
    const ox = F.x + dx - sx, oy = F.y + dy - sy;                                // plate origin in stage coords
    const svg = el('svg', {class:'art', 'aria-hidden':'true', viewBox:`0 0 ${W} ${H}`}); stage.prepend(svg);
    const probe = el('text', {'font-size':fs}, svg);
    const lens = lis.map(li => { probe.innerHTML = html(li); return probe.getComputedTextLength(); });
    probe.remove();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${fs}px ${getComputedStyle(stage).fontFamily}`;
    const ink = lis.map(li => { const m = ctx.measureText(li.textContent); return {a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent}; });
    // each line on the circle midway between its two rings, nudged so its ink has equal room above and below
    const rows = lis.map((li, i) => {
      const up = RING[BANDS[i]], lo = RING[BANDS[i]+1], c = [(up[0]+lo[0])/2, (up[1]+lo[1])/2, (up[2]+lo[2])/2];
      const u0 = (W/2 - lens[i]/2 - ox)/s, u1 = (W/2 + lens[i]/2 - ox)/s;
      const gaps = sh => { let gU = 1e9, gL = 1e9;
        for (let u = u0; u <= u1; u += 2) { const b = oy + s*circY(c, u) + sh;
          gU = Math.min(gU, b - ink[i].a - (oy + s*circY(up, u))); gL = Math.min(gL, oy + s*circY(lo, u) - b - ink[i].d); }
        return [gU, gL]; };
      let sh = (ink[i].a - ink[i].d)/2, [gU, gL] = gaps(sh); sh += (gL - gU)/2; [gU, gL] = gaps(sh);
      return {c, sh, gU, gL, bottom: oy + s*circY(c, (u0+u1)/2) + sh + ink[i].d};
    });
    // the plate: masked to the log (fades out just outside the bark), and faded out below the last ring that carries words, before the credit
    const plate = document.createElement('div'); plate.className = 'plate'; plate.setAttribute('aria-hidden', 'true');
    Object.assign(plate.style, {left: F.x + 'px', top: F.y + 'px', width: F.w + 'px', height: F.h + 'px'});
    const bx = dx + s*BARK_OUT[0], by = dy + s*BARK_OUT[1], br = s*BARK_OUT[2];
    plate.style.webkitMaskImage = plate.style.maskImage = `radial-gradient(circle at ${bx.toFixed(1)}px ${by.toFixed(1)}px, #000 ${(br + 2).toFixed(1)}px, transparent ${(br + 12).toFixed(1)}px)`;
    const img = plateImg;
    Object.assign(img.style, {left: dx + 'px', top: dy + 'px', width: s*IMG.w + 'px', height: s*IMG.h + 'px'});
    const ringEnd = dy + s*L + 4;                                                // in plate px, from the frame's inside top
    const fadeTo = Math.min(Math.max(ringEnd + 24, noteF), dy + s*IMG.h);   // never past the plate's own bottom edge (v3 left a hard edge at 1440x1000)
    img.style.webkitMaskImage = img.style.maskImage = `linear-gradient(#000 ${(ringEnd - dy).toFixed(1)}px, transparent ${(fadeTo - dy).toFixed(1)}px)`;   // the image's own coords
    plate.appendChild(img); paper.insertBefore(plate, paper.firstChild);
    // words
    const defs = el('defs', {}, svg);
    lis.forEach((li, i) => {
      const c = rows[i].c, cx = ox + s*c[0], cy = oy + s*c[1], rb = s*c[2] - rows[i].sh;
      const xa = W/2 - lens[i]/2 - 40, xb = W/2 + lens[i]/2 + 40;
      const ya = cy - Math.sqrt(rb*rb - (xa - cx)**2), yb = cy - Math.sqrt(rb*rb - (xb - cx)**2);
      el('path', {id:'arc' + i, d:`M${xa.toFixed(1)} ${ya.toFixed(2)} A ${rb.toFixed(1)} ${rb.toFixed(1)} 0 0 1 ${xb.toFixed(1)} ${yb.toFixed(2)}`, fill:'none'}, defs);
      const t = el('text', {'font-size':fs}, svg);
      const tp = el('textPath', {href:'#arc' + i, startOffset:'50%', 'text-anchor':'middle'}, t);
      tp.innerHTML = html(li);
    });
    const r1 = x => Math.round(x*10)/10;
    window.__check = () => { const rg = document.createRange(); rg.selectNodeContents(note); const nr = rg.getClientRects()[0] || note.getBoundingClientRect(); const nav = paper.querySelector('.turns').getBoundingClientRect();
      return {W, H, fs: r1(fs), scale: Math.round(s*1e4)/1e4, sW: Math.round(sW*1e4)/1e4, sH: Math.round(sH*1e4)/1e4, lines: lis.length,
        clear: rows.map(r => [r1(r.gU), r1(r.gL)]), minClear: r1(Math.min(...rows.map(r => Math.min(r.gU, r.gL)))),
        lastInkBottom: r1(sr.top + rows[rows.length-1].bottom), creditTop: r1(nr.top), navTop: r1(nav.top), stageBottom: r1(sr.bottom),
        barkTop: r1(pr.top + bw + F.y + dy + s*(BARK_OUT[1] - BARK_OUT[2])), headBottom: r1(head.getBoundingClientRect().bottom)}; };
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(layout);
  addEventListener('resize', layout);
  document.getElementById('roles-gathering').addEventListener('shown', layout);
})();
})();

// TEMPORARY: ?arrange loads drag-and-drop ordering for the Provocations page (delete this and site/arrange.js to remove)
if (new URLSearchParams(location.search).has('arrange')) { const s = document.createElement('script'); s.src = 'arrange.js'; document.body.appendChild(s); }
