(() => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  const header = toggle.closest('.site-header');
  header.classList.add('nav-ready');
  const close = () => { toggle.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  });
  nav.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || !nav.classList.contains('is-open') || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    close();
    const {origin, pathname, search} = window.location;
    if (link.hash && link.origin === origin && link.pathname === pathname && link.search === search) {
      document.getElementById(link.hash.slice(1))?.focus({preventScroll: true});
    }
  });
  header.addEventListener('focusout', event => {
    if (!nav.classList.contains('is-open') || header.contains(event.relatedTarget)) return;
    queueMicrotask(() => {
      if (!header.contains(document.activeElement)) close();
    });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) { close(); toggle.focus(); }
  });
  document.addEventListener('click', event => { if (!header.contains(event.target)) close(); });
})();
