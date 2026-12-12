// Download buttons (2026-12-11). Loaded in the head, not deferred, so a phone
// never flashes the other phone's store. Without JavaScript every "Get Ora"
// button still opens /get/, which shows both stores.
(() => {
  const STORE = {
    ios: 'https://apps.apple.com/app/id6777463062',
    android: 'https://play.google.com/store/apps/details?id=com.oracoach.app',
  };
  const ua = navigator.userAgent || '';
  const os = /Android/.test(ua) ? 'android'
    : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : '';
  const root = document.documentElement;
  if (os) root.classList.add(os);

  const ready = () => {
    const buttons = [...document.querySelectorAll('a[data-get]')];
    // Phones and tablets go straight to their own store.
    if (os) { for (const a of buttons) a.href = STORE[os]; return; }

    let pop = null, opener = null, y = 0;
    const build = () => {
      pop = document.createElement('div');
      pop.className = 'getpop gpanel';
      pop.id = 'getpop';
      pop.hidden = true;
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', 'Get Ora on your phone');
      pop.innerHTML = '<div class="r"><div class="qr"><img src="/assets/get/qr.svg" alt="QR code for oracoach.app/get" width="108" height="108"></div>'
        + '<div><b>Get Ora on your phone</b><p>Point your camera at the code. It opens the right store for you.</p></div></div>'
        + `<div class="alt2"><a href="${STORE.ios}">App Store</a><a href="${STORE.android}">Google Play</a></div>`;
      document.body.append(pop);
    };
    const close = (refocus) => {
      if (!opener) return;
      pop.hidden = true;
      opener.setAttribute('aria-expanded', 'false');
      if (refocus) opener.focus({ preventScroll: true });
      opener = null;
    };
    const open = (a) => {
      if (!pop) build();
      close();
      opener = a;
      y = scrollY;
      a.setAttribute('aria-expanded', 'true');
      pop.hidden = false;
      // Under the button; with no room there, beside it; else above it.
      const r = a.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      let left = r.left + r.width / 2 - w / 2, top = r.bottom + 14;
      if (top + h > innerHeight - 12) {
        const beside = r.right + 30;
        if (beside + w <= innerWidth - 12) { left = beside; top = r.bottom - h; } else top = r.top - h - 14;
      }
      pop.style.left = `${Math.max(12, Math.min(left, innerWidth - w - 12))}px`;
      pop.style.top = `${Math.max(12, top)}px`;
      pop.querySelector('.alt2 a').focus({ preventScroll: true });
    };
    for (const a of buttons) {
      a.setAttribute('aria-haspopup', 'dialog');
      a.setAttribute('aria-expanded', 'false');
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return; // open /get/ in a new tab
        e.preventDefault();
        if (opener === a) close(); else open(a);
      });
    }
    addEventListener('click', (e) => { if (opener && !pop.contains(e.target) && !opener.contains(e.target)) close(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') close(true); });
    addEventListener('resize', () => close());
    addEventListener('scroll', () => {
      if (opener && Math.abs(scrollY - y) > 60) close();
    }, { passive: true });
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ready); else ready();
})();
