/* Keep archive selection state separate from rendering and styling. */
(() => {
  'use strict';
  function syncTocSelection(root, section, hash, selectedId) {
    const selectedHref = section === 'collections' ? hash : '#note/' + selectedId;
    for (const link of root.querySelectorAll('a[href]')) {
      if (link.getAttribute('href') === selectedHref) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    for (const group of root.querySelectorAll('.year')) {
      const base = '#collection/' + group.dataset.collection;
      const selected = section === 'collections'
        ? hash === base || hash.startsWith(base + '/')
        : Boolean(group.querySelector('a[aria-current="page"]'));
      group.classList.toggle('is-current', selected);
    }
  }
  const api = Object.freeze({ syncTocSelection });
  if (typeof window !== 'undefined') window.krmiNavigation = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
