// The small tools inside the Learn articles. Each article works as plain text without this file.
(() => {
  const num = (id) => { const v = parseFloat(document.getElementById(id).value); return Number.isFinite(v) ? v : NaN; };
  const f = (x) => (Math.round(x * 10) / 10).toLocaleString('en-US');

  // Contents panel: mark the section being read.
  const links = [...document.querySelectorAll('.ltoc a')];
  if (links.length) {
    const heads = links.map((a) => document.getElementById(a.hash.slice(1)));
    const mark = () => {
      let k = 0;
      heads.forEach((h, i) => { if (h.getBoundingClientRect().top < 180) k = i; });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) k = heads.length - 1;
      links.forEach((a, i) => { a.classList.toggle('on', i === k); if (i === k) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    };
    let queued = false;
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mark(); }); } }, { passive: true });
    mark();
  }

  // Compare two sets: Epley with reps in reserve, the same public formula as /tools/1rm-calculator/.
  const cmp = document.getElementById('cmpset');
  if (cmp) {
    const e1 = (w, r, rpe) => { const t = r + (10 - rpe); return t <= 1 ? w : w * (1 + t / 30); };
    const run = () => {
      const [aw, ar, ae, bw, br, be] = ['aw', 'ar', 'ae', 'bw', 'br', 'be'].map(num);
      const o = document.getElementById('cmpout');
      const ok = [aw, ar, bw, br].every((x) => x > 0) && [ar, br].every((x) => x <= 30) && [ae, be].every((x) => x >= 5 && x <= 10);
      if (!ok) { o.innerHTML = '<b>Fill in both sets</b><p>Weight above 0, 1-30 reps and an RPE from 5 to 10.</p>'; return; }
      const a = e1(aw, ar, ae), b = e1(bw, br, be), d = (b / a - 1) * 100;
      const head = d >= 1 ? 'That’s progress' : d > -1 ? 'About the same' : 'Below last time';
      const tail = d >= 1 ? 'You showed more strength than last time, even if the weight on the bar didn’t change.'
        : d > -1 ? 'Within 1%, which is less than normal day-to-day variation. Repeat it or add a rep next time.'
          : 'One lower day is normal. Look for a pattern over 2-3 sessions before you change anything.';
      o.innerHTML = `<b>${head}</b><p>Estimated max: ${f(a)} last time, ${f(b)} this time (${d >= 0 ? '+' : '−'}${f(Math.abs(d))}%). ${tail}</p>`;
    };
    cmp.addEventListener('input', run); run();
  }

  // Double progression planner: add reps from the first set down, then add weight and restart at the bottom.
  const dp = document.getElementById('dplan');
  if (dp) {
    const run = () => {
      const [w0, n, lo, hi, j] = ['pw', 'ps', 'pl', 'ph', 'pj'].map(num);
      const o = document.getElementById('dpout'), t = document.getElementById('dptable');
      const ok = w0 > 0 && j > 0 && [n, lo, hi].every(Number.isInteger) && n >= 1 && n <= 6 && lo >= 1 && hi > lo && hi <= 30;
      if (!ok) { o.innerHTML = '<b>Check your numbers</b><p>Use 1-6 sets, whole reps up to 30, and a top of the range above the bottom.</p>'; t.innerHTML = ''; return; }
      const rows = []; let w = w0, reps = Array(n).fill(lo), first = 0;
      for (let s = 1; s <= 12; s++) {
        const done = reps.every((r) => r === hi);
        rows.push(`<tr><td>${s}</td><td>${f(w)}</td><td>${reps.join(', ')}</td><td>${done ? 'Add weight' : 'Add reps'}</td></tr>`);
        if (done) { if (!first) first = s; w += j; reps = Array(n).fill(lo); }
        else { let add = 2; while (add > 0 && reps.some((r) => r < hi)) { reps[reps.indexOf(Math.min(...reps))]++; add--; } }
      }
      const p = j / w0 * 100;
      const note = p > 10 ? 'That’s a big jump. Use smaller plates if you can, or a wider rep range.' : p < 2 ? 'That’s a small jump, which is fine on lifts that move slowly.' : 'That sits inside the 2-10% ACSM suggests.';
      o.innerHTML = `<b>${first ? `First jump after session ${first}` : 'No jump in 12 sessions'}</b><p>Your jump is ${f(p)}% of the weight. ${note}</p>`;
      t.innerHTML = '<tr><th>Session</th><th>Weight</th><th>Reps</th><th>Then</th></tr>' + rows.join('');
    };
    dp.addEventListener('input', run); run();
  }

  // Weekly pace: 0.25-0.5% of body weight for a lean bulk, 0.5-1% for a cut.
  const rate = document.getElementById('rate');
  if (rate) {
    const run = () => {
      const w = num('rw'), k = num('rk'), cut = document.getElementById('rg').value === 'cut', o = document.getElementById('rout');
      if (!(w >= 30 && w <= 1000) || !(k >= 1 && k <= 26)) { o.innerHTML = '<b>Check your numbers</b><p>Enter your body weight and 1-26 weeks.</p>'; return; }
      const [a, b] = cut ? [0.005, 0.01] : [0.0025, 0.005], s = cut ? -1 : 1;
      o.innerHTML = `<b>${cut ? 'Lose' : 'Gain'} ${f(w * a)}-${f(w * b)} a week</b><p>That’s ${cut ? '0.5-1%' : '0.25-0.5%'} of your body weight. After ${k} week${k === 1 ? '' : 's'} you’d be around ${f(w + s * w * a * k)}-${f(w + s * w * b * k)}.${cut && k > 12 ? ' That’s a long cut, so plan a few weeks at maintenance in the middle.' : ''}</p>`;
    };
    rate.addEventListener('input', run); run();
  }

  // Sample weeks: tabs. Without JS all three weeks show one after another.
  const tabs = document.getElementById('weektabs');
  if (tabs) {
    const btns = [...tabs.querySelectorAll('button')];
    const pick = (b, focus) => {
      for (const x of btns) {
        const on = x === b;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      }
      if (focus) b.focus();
    };
    tabs.hidden = false;
    btns.forEach((b, i) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); pick(btns[(i + d + btns.length) % btns.length], true); }
      });
    });
    pick(btns[0]);
  }
})();
