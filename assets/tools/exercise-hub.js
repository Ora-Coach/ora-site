/* Exercise hub pages (/exercises/, /exercises/all/, /exercises/<group>/). Written by gen2.py; edit it there.
   Search covers every guide (index embedded in #xindex); the equipment boxes filter the page's own tiles; the phone sheet holds the same boxes. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const I = JSON.parse($('#xindex').textContent);
  const EQ = Object.fromEntries(I.eq);
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Index is in popularity order (r). Match quality: exact name or alias, then a word in it starting with the query, then anywhere in it.
  const EX = I.x.map(([s, n, k, m, g, e, i], r) => {
    const terms = k.split('|');
    const sfx = terms.flatMap(t => { const w = t.split(/[^A-Za-z0-9]+/).filter(Boolean); return w.map((_, j) => norm(w.slice(j).join(''))); });
    return { s, n, r, full: terms.map(norm), sfx, m, g: g.split(' '), e: e.split(' '), i };
  });
  const POP = I.pop.map(s => EX.find(e => e.s === s));
  const q = $('#xq'), clr = $('#xclr'), sbox = $('#xsbox'), stat = $('#xstatic'), res = $('#xresults'), count = $('#xcount'), active = $('#xactive'), browse = $('#xbrowse');
  const tiles = $$('#xstatic .xv[data-e]'), total = tiles.length;
  const navs = $$('a[data-g]');
  navs.forEach(a => { a.dataset.base = a.getAttribute('href'); });
  const st = new Set();
  const ok = es => !st.size || es.some(x => st.has(x));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const quality = (e, n) => e.full.includes(n) ? 0 : e.sfx.some(x => x.startsWith(n)) ? 1 : e.full.some(x => x.includes(n)) ? 2 : 3;
  const tile = e => `<a class="xv" href="/exercises/${e.s}/"><img src="${I.m}/${e.i}.webp" width="150" height="150" alt="" loading="lazy"><b>${esc(e.n)}</b><small>${esc(e.m)}</small></a>`;
  const X = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const toTop = () => { const bar = $('#xsbar'), y = bar.getBoundingClientRect().top + scrollY - 82; if (scrollY > y + 1) scrollTo({ top: y, behavior: 'instant' }); };
  // Long lists (over I.over tiles) open with I.rows full rows at the grid's current column count, then a Show All button.
  // The tiles are all in the HTML either way; without JS everything shows.
  let expanded = false, raf = 0;
  const more = $('#xmore'), word = $('main').dataset.word;
  function cut() {
    $$('#xstatic .xcut').forEach(x => x.classList.remove('xcut'));
    more.hidden = true;
    const secs = $$('#xstatic .xsec').filter(s => !s.hidden);
    const vis = secs.flatMap(s => [...s.querySelectorAll('.xv:not([hidden])')]);
    if (expanded || vis.length <= I.over) return;
    const cols = getComputedStyle(secs[0].querySelector('.xgrid')).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    let rows = I.rows;
    for (const s of secs) {
      const ts = [...s.querySelectorAll('.xv:not([hidden])')];
      if (rows <= 0) { s.classList.add('xcut'); continue; }
      const need = Math.ceil(ts.length / cols);
      if (need <= rows) { rows -= need; continue; }
      ts.slice(rows * cols).forEach(t => t.classList.add('xcut'));
      rows = 0;
    }
    if (!$('#xstatic .xcut')) return;
    more.hidden = false;
    more.querySelector('button').textContent = `Show All ${vis.length} ${word ? word + ' ' : ''}Exercises`;
  }
  addEventListener('resize', () => { if (!expanded && !q.value.trim()) { cancelAnimationFrame(raf); raf = requestAnimationFrame(cut); } });
  function render() {
    const raw = q.value.trim(), n = norm(raw);
    sbox.classList.toggle('has', !!raw);
    clr.hidden = !raw;
    let facet, shown;
    if (n) {
      const hits = EX.map(e => [quality(e, n), e]).filter(x => x[0] < 3).sort((a, b) => a[0] - b[0] || a[1].r - b[1].r).map(x => x[1]);
      const xs = hits.filter(e => ok(e.e));
      facet = hits.map(e => e.e); shown = xs.length;
      res.innerHTML = `<div class="xbh"><h2>Results for “${esc(raw)}”</h2><span class="xcnt">${plural(xs.length, 'exercise')} · every muscle group</span></div>` +
        (xs.length ? `<div class="xgrid">${xs.map(tile).join('')}</div>`
          : `<div class="xempty"><b>No matches</b>Try another name, like “squat” or “RDL”${st.size ? ', or clear the equipment filters' : ''}.<br><button type="button" class="xbtn2" data-act="clearq">Clear Search</button></div>`);
    } else {
      shown = 0;
      tiles.forEach(t => { const on = ok(t.dataset.e.split(' ')); t.hidden = !on; if (on) shown++; });
      $$('#xstatic .xsec').forEach(s => { const c = s.querySelectorAll('.xv:not([hidden])').length; s.hidden = !c; const h = s.querySelector('h2 .xcnt'); if (h) h.textContent = c; });
      count.textContent = st.size ? `${shown} of ${plural(total, 'guide')}` : plural(total, 'guide');
      $('#xnone').hidden = shown > 0;
      facet = tiles.map(t => t.dataset.e.split(' '));
      cut();
    }
    res.hidden = !n; stat.hidden = !!n;
    if (browse) browse.hidden = !!n;
    if (!n) res.innerHTML = '';
    $$('.xck input').forEach(i => {
      i.checked = i.value === 'any' ? !st.size : st.has(i.value);
      const c = i.parentNode.querySelector('.xcnt');
      if (c) c.textContent = facet.filter(es => es.includes(i.value)).length;
    });
    active.innerHTML = [...st].map(k => `<button type="button" class="xpill" data-rm="${k}" aria-label="Remove ${EQ[k]} filter">${EQ[k]}${X}</button>`).join('') +
      (st.size ? '<button type="button" class="xpill xtxt" data-rm="*">Clear filters</button>' : '');
    const qs = st.size ? '?equipment=' + [...st].join(',') : '';
    navs.forEach(a => {
      const g = a.dataset.g, set = g === 'popular' ? POP : g === 'all' ? EX : EX.filter(e => e.g.includes(g));
      a.querySelector('.xcnt').textContent = set.filter(e => ok(e.e)).length;
      a.setAttribute('href', a.dataset.base + qs);
    });
    const badge = $('#xfbadge');
    badge.textContent = st.size; badge.hidden = !st.size;
    $('#xsheetgo').textContent = 'Show ' + plural(shown, 'Exercise');
    const p = new URLSearchParams();
    if (st.size) p.set('equipment', [...st].join(','));
    if (raw) p.set('q', raw);
    const u = location.pathname + (p.toString() ? '?' + p : '') + location.hash;
    if (u !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', u);
  }
  document.addEventListener('change', ev => {
    const i = ev.target;
    if (!i.matches('.xck input')) return;
    if (i.value === 'any') st.clear();  // "Any Equipment" clears the others; it can't be unticked on its own
    else if (i.checked) st.add(i.value); else st.delete(i.value);
    render();
  });
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-rm],[data-act]');
    if (!b) return;
    if (b.dataset.rm) { if (b.dataset.rm === '*') st.clear(); else st.delete(b.dataset.rm); render(); }
    if (b.dataset.act === 'cleareq') { st.clear(); render(); }
    if (b.dataset.act === 'clearq') clr.click();
    if (b.dataset.act === 'more') {
      const first = $('#xstatic .xsec.xcut .xv:not([hidden]), #xstatic .xv.xcut');
      expanded = true; cut();
      if (first) first.focus();
    }
  });
  q.addEventListener('input', () => { render(); toTop(); });
  clr.addEventListener('click', () => { q.value = ''; render(); q.focus(); });
  sbox.addEventListener('click', ev => { if (!ev.target.closest('button')) q.focus(); });
  addEventListener('keydown', ev => {
    if (ev.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && $('#xsheet').hidden) { ev.preventDefault(); q.focus(); }
    if (ev.key === 'Escape' && document.activeElement === q && q.value) { q.value = ''; render(); }
  });
  // Phone filter sheet
  const sheet = $('#xsheet'), fbtn = $('#xfbtn');
  const close = () => { sheet.hidden = true; document.body.style.overflow = ''; fbtn.setAttribute('aria-expanded', 'false'); fbtn.focus(); };
  fbtn.addEventListener('click', () => { sheet.hidden = false; document.body.style.overflow = 'hidden'; fbtn.setAttribute('aria-expanded', 'true'); sheet.querySelector('input').focus(); });
  sheet.addEventListener('click', ev => { if (ev.target.closest('[data-close]')) close(); });
  sheet.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') close();
    if (ev.key === 'Tab') {
      const f = [...sheet.querySelectorAll('input,button')];
      if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
    }
  });
  const tabs = $('.xtabs'), cur = $('.xtabs [aria-current]');
  if (tabs && cur) tabs.scrollLeft += cur.getBoundingClientRect().left - tabs.getBoundingClientRect().left - 8;
  const p0 = new URLSearchParams(location.search);
  (p0.get('equipment') || '').split(',').forEach(k => { if (EQ[k]) st.add(k); });
  q.value = p0.get('q') || '';
  render();
})();
