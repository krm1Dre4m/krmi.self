(() => {
  const root = document.getElementById('archive-tree');
  const title = document.getElementById('entry-title');
  const breadcrumbs = document.getElementById('breadcrumbs');
  const dateNode = document.getElementById('entry-date');
  const genreDescriptionNode = document.getElementById('genre-description');
  const body = document.getElementById('entry-body');
  const labelsNode = document.getElementById('entry-labels');
  const older = document.getElementById('older-link');
  const newer = document.getElementById('newer-link');
  const sidebar = document.getElementById('sidebar');
  const menu = document.getElementById('menu-toggle');
  const sidebarClose = document.getElementById('sidebar-close');
  const backdrop = document.getElementById('mobile-backdrop');
  const theme = document.querySelector('.theme-toggle');
  const sectionLinks = [...document.querySelectorAll('.section-link')];
  const sidebarHeading = document.querySelector('.sidebar-heading');
  const menuLabel = menu.querySelector('span:last-child');
  const entryInfo = dateNode.closest('.entry-info');
  const entryPager = older.closest('.entry-pager');
  const collections = (Array.isArray(window.collections) ? window.collections : [])
    .filter(item => item && typeof item.id === 'string' && /^[a-z0-9-]+$/.test(item.id) && typeof item.title === 'string');

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const parseDate = value => {
    const parts = String(value || '').split('-');
    if (parts.length !== 3) return null;
    const [y, m, d] = parts[0].length === 4 ? parts.map(Number) : [Number(parts[2]), Number(parts[1]), Number(parts[0])];
    const result = new Date(Date.UTC(y, m - 1, d));
    return result.getUTCFullYear() === y && result.getUTCMonth() === m - 1 && result.getUTCDate() === d ? result : null;
  };
  // Optional HH:mm time only breaks ties between posts on the same date.
  // It is never rendered in the archive or the entry header.
  const parsePostTime = value => {
    if (typeof value !== 'string') return null;
    const match = /^(?:[01]\d|2[0-3]):[0-5]\d$/.exec(value);
    return match ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5)) : null;
  };
  const longDate = d => new Intl.DateTimeFormat('en', {timeZone:'UTC', month:'long', day:'numeric', year:'numeric'}).format(d);
  const monthName = d => new Intl.DateTimeFormat('en', {timeZone:'UTC', month:'long'}).format(d);
  // Content is text-only: highlight tokens never inject arbitrary HTML.
  const renderCensor = value => {
    // Use a broad pattern pool and avoid reusing any of the last three
    // variants, so adjacent characters never form obvious repeated tiles.
    let recentVariants = [];
    const cells = Array.from(value, character => {
      let width = .54;
      if (/\s/u.test(character)) width = .28;
      else if (/[ilI.,'`:;!|]/u.test(character)) width = .27;
      else if (/[frtJ()\[\]{}]/u.test(character)) width = .38;
      else if (/[MW@#%&]/u.test(character)) width = .82;
      else if (/[A-Z]/u.test(character)) width = .64;
      else if (/[\u{1F000}-\u{1FAFF}]/u.test(character)) width = .96;
      else if (/[.,:;]/u.test(character)) width = .24;
      if (/\s/u.test(character)) {
        recentVariants = [];
        return `<span class="entry-censor-gap" aria-hidden="true" style="width:${width}em"></span>`;
      }
      const available = Array.from({ length: 48 }, (_, index) => index + 1)
        .filter(variant => !recentVariants.includes(variant));
      const variant = available[Math.floor(Math.random() * available.length)];
      recentVariants.push(variant);
      if (recentVariants.length > 3) recentVariants.shift();
      const proportion = width <= .3 ? 'narrow' : width >= .8 ? 'wide' : 'regular';
      return `<span class="entry-censor-dot v${variant} w-${proportion}" aria-hidden="true" style="width:${width}em"></span>`;
    }).join('');
    if (!cells) return '';
    return `<span class="entry-censor" role="img" aria-label="Censored text">${cells}</span>`;
  };
  const wrapInlineEffect = (effect, html) => {
    if (effect === 'bold') return `<strong class="entry-inline-bold">${html}</strong>`;
    if (effect === 'strike') return `<s class="entry-strike">${html}</s>`;
    if (effect === 'highlight') return `<span class="entry-highlight">${html}</span>`;
    return html;
  };
  const renderTextPart = part => {
    if (typeof part === 'string') return escapeHtml(part);
    if (Array.isArray(part)) return renderTextParts(part);
    if (!part || typeof part !== 'object') return '';

    // Flag-based composition is convenient when several effects belong to
    // the same word: { text: 'word', bold: true, strike: true }.
    if (typeof part.text === 'string' || Array.isArray(part.text)) {
      let html = typeof part.text === 'string' ? escapeHtml(part.text) : renderTextParts(part.text);
      for (const effect of ['highlight', 'strike', 'bold']) {
        if (part[effect] === true) html = wrapInlineEffect(effect, html);
      }
      return part.censor === true && typeof part.text === 'string'
        ? renderCensor(part.text) : html;
    }

    // Nested composition also works: { bold: { strike: 'old wording' } }.
    for (const effect of ['highlight', 'censor', 'strike', 'bold']) {
      if (!Object.prototype.hasOwnProperty.call(part, effect)) continue;
      const value = part[effect];
      if (effect === 'censor' && typeof value === 'string') return renderCensor(value);
      if (effect === 'highlight' && typeof value === 'string')
        return wrapInlineEffect('highlight', escapeHtml(value));
      if (effect === 'highlight' || effect === 'strike' || effect === 'bold')
        return wrapInlineEffect(effect, renderTextPart(value));
    }
    return '';
  };
  const renderTextParts = parts => Array.isArray(parts) ? parts.map(renderTextPart).join('') : '';
  const safeExternalUrl = value => {
    try {
      const url = new URL(value);
      return (url.protocol === 'https:' || url.protocol === 'http:') ? url.href : '';
    } catch (_) { return ''; }
  };
  // Optional album art wins; otherwise use a YouTube preview for supported URLs.
  const songArtwork = song => {
    if (typeof song.cover === 'string' && song.cover.trim()) {
      const cover = song.cover.trim();
      if (/^(?:assets\/|\.\/assets\/)[a-zA-Z0-9_./-]+$/.test(cover) && !cover.includes('..'))
        return cover;
      const remote = safeExternalUrl(cover);
      if (remote) return remote;
    }
    const link = safeExternalUrl(song.url);
    if (!link) return '';
    try {
      const url = new URL(link);
      const host = url.hostname.toLowerCase();
      let id = '';
      if (host === 'youtu.be' || host === 'www.youtu.be') id = url.pathname.split('/')[1] || '';
      else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
        id = url.pathname === '/watch' ? url.searchParams.get('v') || '' :
          /^\/(?:shorts|embed|live)\//.test(url.pathname) ? url.pathname.split('/')[2] || '' : '';
      }
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : '';
    } catch (_) { return ''; }
  };
  const getLabels = post => (Array.isArray(post.labels) ? post.labels : (typeof post.label === 'string' ? [post.label] : []))
    .filter(label => typeof label === 'string' && label.trim())
    .map(label => label.trim());
  // IDs are explicit non-negative integers (0 is the introduction), not positional indices. Reordering posts
  // or editing a title/date will therefore never change the permalink.
  const posts = (Array.isArray(window.posts) ? window.posts : [])
    .map((post, index) => ({
      ...post, parsedDate:parseDate(post.date), parsedTime:parsePostTime(post.time),
      originalIndex:index
    }))
    .filter(post => post.parsedDate && typeof post.title === 'string' && Number.isSafeInteger(post.id) && post.id >= 0)
    .sort((a,b) => b.parsedDate - a.parsedDate
      || (b.parsedTime ?? 0) - (a.parsedTime ?? 0)
      || a.originalIndex - b.originalIndex);
  const seenIds = new Set();
  for (const post of posts) {
    if (seenIds.has(post.id)) console.warn('Duplicate journal ID:', post.id);
    seenIds.add(post.id);
  }
  // Preserve links from both previous routing schemes.
  const legacyIds = {
    'life-is-going-well-i-guess': 1,
    'smth smth': 2,
    '2026-10-16-trying-my-best': 1,
    '2026-10-20-what-a-tuesday': 2
  };
  const years = new Map();
  for (const post of posts) {
    const year = String(post.parsedDate.getUTCFullYear());
    const month = String(post.parsedDate.getUTCMonth() + 1).padStart(2,'0');
    if (!years.has(year)) years.set(year, new Map());
    if (!years.get(year).has(month)) years.get(year).set(month, []);
    years.get(year).get(month).push(post);
  }
  let selectedId = null;
  // Fade the table of contents only when switching Journal / Collections.
  // Entry changes within the same section retain the current sidebar state.
  let lastTocSection = null;
  let tocAnimations = [];
  function revealToc(section) {
    const changed = lastTocSection !== section;
    lastTocSection = section;
    if (!changed || window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !Element.prototype.animate) return;
    tocAnimations.forEach(animation => animation.cancel());
    tocAnimations = [];
    for (const [element, delay] of [[sidebarHeading, 0], [root, 65]]) {
      const animation = element.animate([
        { opacity: 0, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 340, delay, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
      tocAnimations.push(animation);
      animation.onfinish = () => animation.cancel();
    }
  }
  // Keep the current tree mounted during navigation within a section.
  // Replacing the links destroys the previous computed highlight and focus.
  function syncTocSelection(section) {
    window.krmiNavigation.syncTocSelection(root, section, location.hash, selectedId);
  }
  function renderTree() {
    const section = location.hash === '#collections' || location.hash.startsWith('#collection/') ? 'collections' : 'journal';
    if (lastTocSection === section && root.childElementCount) {
      syncTocSelection(section);
      return;
    }
    if (section === 'collections') {
      sidebarHeading.textContent = 'Collections';
      menuLabel.textContent = 'Collections';
      const scrollTop = sidebar.scrollTop;
      const expandedShelves = new Set([...root.querySelectorAll('.collection-year[open]')].map(node => node.dataset.collection));
      const hadCollectionTree = root.querySelector('.collection-year') !== null;
      root.innerHTML = collections.map(item => {
        const base = '#collection/' + item.id;
        if (item.type === 'gallery') {
          return `<a class="gallery-toc-link" href="${base}" ${location.hash === base ? 'aria-current="page"' : ''}>${escapeHtml(item.title)}</a>`;
        }
        const genres = Array.isArray(item.genres) ? item.genres.filter(g =>
          g && typeof g.id === 'string' && /^[a-z0-9-]+$/.test(g.id) && typeof g.title === 'string') : [];
        const openShelf = hadCollectionTree ? expandedShelves.has(item.id) : true;
        const isCurrentShelf = location.hash === base || location.hash.startsWith(base + '/');
        return `<details class="year collection-year${isCurrentShelf ? ' is-current' : ''}" data-collection="${escapeHtml(item.id)}" ${openShelf ? 'open' : ''}>
          <summary>${escapeHtml(item.title)}</summary>
          <div class="months">
            <div class="post-links collection-links">
              ${genres.map(g => {
                const path = base + '/' + g.id;
                return `<a href="${path}" ${location.hash === path ? 'aria-current="page"' : ''}>${escapeHtml(g.title)}</a>`;
              }).join('')}
            </div>
          </div>
        </details>`;
      }).join('') || '<p class="empty">No collections yet.</p>';
      sidebar.scrollTop = scrollTop;
      revealToc('collections');
      return;
    }
    sidebarHeading.textContent = 'Journal';
    menuLabel.textContent = 'Journal';
    // Keep manually opened archive groups open when changing entries.
    const archiveScrollTop = sidebar.scrollTop;
    const expandedYears = new Set([...root.querySelectorAll('.year[open]')].map(node => node.dataset.year));
    const expandedMonths = new Set([...root.querySelectorAll('.month[open]')].map(node => node.dataset.month));
    const hadTree = root.querySelector('.year:not(.collection-year)') !== null;
    root.innerHTML = Array.from(years, ([year, months]) => {
      const isCurrentYear = [...months.values()].some(items => items.some(post => post.id === selectedId));
      return `<details class="year${isCurrentYear ? ' is-current' : ''}" data-year="${escapeHtml(year)}" ${(!hadTree || expandedYears.has(year)) ? 'open' : ''}>
        <summary>${escapeHtml(year)}</summary>
        <div class="months">${Array.from(months, ([month, items]) => {
          return `<details class="month" data-month="${escapeHtml(year + '-' + month)}" ${(!hadTree || expandedMonths.has(year + '-' + month)) ? 'open' : ''}>
            <summary>${escapeHtml(monthName(items[0].parsedDate))}</summary>
            <div class="post-links">${items.map(p => `<a href="#note/${p.id}" ${p.id === selectedId ? 'aria-current="page"' : ''}>${escapeHtml(p.title)}</a>`).join('')}</div>
          </details>`;
        }).join('')}</div>
      </details>`;
    }).join('') || '<p class="empty">No entries yet.</p>';
    sidebar.scrollTop = archiveScrollTop;
    revealToc('journal');
  }
  // Native details remain keyboard accessible; enhance their open/close motion
  // without adding a framework or animating on initial render.
  root.addEventListener('click', event => {
    const summary = event.target.closest('summary');
    if (!summary || !root.contains(summary)) return;
    const details = summary.parentElement;
    const content = details.classList.contains('year')
      ? details.querySelector(':scope > .months')
      : details.querySelector(':scope > .post-links');
    if (!content || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !content.animate) return;
    event.preventDefault();
    if (details.classList.contains('archive-animating')) return;
    const opening = !details.open;
    if (opening) details.open = true;
    const height = content.scrollHeight;
    details.classList.add('archive-animating');
    const animation = content.animate([
      { height: opening ? '0px' : height + 'px', opacity: opening ? 0 : 1 },
      { height: opening ? height + 'px' : '0px', opacity: opening ? 1 : 0 }
    ], { duration: 240, easing: 'cubic-bezier(.2,.7,.25,1)' });
    const finish = () => {
      if (!opening) details.open = false;
      details.classList.remove('archive-animating');
    };
    animation.finished.then(finish, finish);
  });

  const reducedDrawerMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function closeMenu() {
    sidebar.classList.remove('is-open');
    menu.setAttribute('aria-expanded','false');
    menu.setAttribute('aria-label','Open archive');
    backdrop.classList.remove('is-visible');
    // Leave the backdrop mounted until its fade-out completes.
    if (reducedDrawerMotion() || window.matchMedia('(min-width: 681px)').matches) backdrop.hidden = true;
    document.body.classList.remove('menu-open');
  }
  function openMenu() {
    sidebar.classList.add('is-open');
    menu.setAttribute('aria-expanded','true');
    menu.setAttribute('aria-label','Close archive');
    backdrop.hidden = false;
    // Flush the initial transparent state so a new opening also fades smoothly.
    if (!backdrop.classList.contains('is-visible')) void backdrop.offsetWidth;
    backdrop.classList.add('is-visible');
    document.body.classList.add('menu-open');
  }
  backdrop.addEventListener('transitionend', event => {
    if (event.target === backdrop && event.propertyName === 'opacity' &&
        !backdrop.classList.contains('is-visible')) backdrop.hidden = true;
  });
  function imageFigure(photo) {
    const caption = photo.caption ? `<figcaption>${escapeHtml(photo.caption)}</figcaption>` : '';
    // Both cards share the exact same photo-frame box. The caption stays
    // outside it, so it cannot accidentally stretch the tarot back.
    return `<figure class="journal-photo${photo.tilt === true ? ' has-tilt' : ''}"><div class="photo-frame"><div class="photo-mat"><img src="${escapeHtml(photo.image)}" alt="${escapeHtml(photo.alt || '')}" loading="lazy"></div></div>${caption}</figure>`;
  }

  function initPhotoTilts() {
    // Only opted-in single photos respond to a precise hovering pointer.
    // Keep the caption in place; the photograph and its tarot cover move together.
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const figure of body.querySelectorAll('.journal-photo.has-tilt')) {
      const frame = figure.querySelector('.photo-frame');
      let queued = 0;
      let lastPointer = null;
      const reset = () => {
        lastPointer = null;
        if (queued) cancelAnimationFrame(queued);
        queued = 0;
        frame.classList.remove('is-tilting');
        frame.style.removeProperty('--tilt-x');
        frame.style.removeProperty('--tilt-y');
      };
      frame.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        lastPointer = { x: event.clientX, y: event.clientY };
        if (queued) return;
        queued = requestAnimationFrame(() => {
          queued = 0;
          if (!lastPointer || !frame.isConnected) return;
          // Use the stable, untransformed figure as the coordinate reference:
          // measuring the rotating frame would cause feedback and cursor jitter.
          const rect = figure.getBoundingClientRect();
          const height = frame.offsetHeight;
          const x = Math.max(-1, Math.min(1, (lastPointer.x - rect.left - rect.width / 2) / (rect.width / 2)));
          const y = Math.max(-1, Math.min(1, (lastPointer.y - rect.top - height / 2) / (height / 2)));
          frame.classList.add('is-tilting');
          frame.style.setProperty('--tilt-x', (-y * 5).toFixed(2) + 'deg');
          frame.style.setProperty('--tilt-y', (x * 5).toFixed(2) + 'deg');
        });
      });
      frame.addEventListener('pointerleave', reset);
      frame.addEventListener('pointercancel', reset);
    }
  }

  function initPhotoStacks() {
    for (const figure of body.querySelectorAll('.photo-stack')) {
      const stage = figure.querySelector('.stack-stage');
      const count = figure.querySelector('.stack-count');
      const next = figure.querySelector('.stack-next');
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let moving = false;
      let gesture = null;
      function refresh() {
        [...stage.children].forEach((card, index) => {
          card.dataset.depth = String(index);
          card.style.setProperty('--depth', String(Math.min(index, 3)));
          card.setAttribute('aria-hidden', String(index !== 0));
          card.style.removeProperty('transform');
          card.style.removeProperty('transition');
          card.style.removeProperty('z-index');
        });
        const photos = stage.children.length;
        const current = Number(figure.dataset.current || 0);
        count.textContent = `${current + 1} / ${photos}`;
      }
      function throwTop(direction = 1, startX = 0, startY = 0) {
        if (moving) return;
        const top = stage.firstElementChild;
        if (!top) return;
        moving = true;
        next.disabled = true;
        const finish = () => {
          stage.appendChild(top);
          figure.dataset.current = String((Number(figure.dataset.current || 0) + 1) % stage.children.length);
          moving = false;
          next.disabled = false;
          refresh();
        };
        if (reducedMotion || !top.animate) { finish(); return; }
        const distance = Math.max(360, stage.clientWidth + 160);
        const animation = top.animate([
          { transform: `translate(${startX}px, ${startY}px) rotate(${startX * .045 - 2}deg)`, opacity: 1 },
          { transform: `translate(${direction * distance}px, ${startY + 36}px) rotate(${direction * 28}deg)`, opacity: .1 }
        ], { duration: 310, easing: 'cubic-bezier(.25,.8,.3,1)' });
        animation.finished.then(finish, finish);
      }
      next.addEventListener('click', () => throwTop());
      stage.addEventListener('pointerdown', event => {
        if (moving || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
        stage.setPointerCapture(event.pointerId);
        stage.classList.add('is-dragging');
      });
      stage.addEventListener('pointermove', event => {
        if (!gesture || gesture.id !== event.pointerId) return;
        gesture.dx = event.clientX - gesture.x;
        gesture.dy = event.clientY - gesture.y;
        const top = stage.firstElementChild;
        top.style.transform = `translate(${gesture.dx}px, ${gesture.dy * .35}px) rotate(${gesture.dx * .045 - 2}deg)`;
      });
      const endDrag = (event, cancelled = false) => {
        if (!gesture || gesture.id !== event.pointerId) return;
        const {dx, dy} = gesture;
        gesture = null;
        stage.classList.remove('is-dragging');
        if (!cancelled && Math.abs(dx) > 55) {
          throwTop(Math.sign(dx), dx, dy * .35);
        } else {
          stage.firstElementChild.style.removeProperty('transform');
        }
      };
      stage.addEventListener('pointerup', event => endDrag(event));
      stage.addEventListener('pointercancel', event => endDrag(event, true));
      stage.addEventListener('lostpointercapture', event => endDrag(event, true));
      refresh();
    }
  }

  // Animate only the newly rendered article, never the persistent sidebar or music player.
  // Separate layers reveal in reading order, with capped delays even on long entries.
  let entryAnimations = [];
  function clearEntryAnimations() {
    for (const animation of entryAnimations) animation.cancel();
    entryAnimations = [];
  }
  function revealEntry() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !Element.prototype.animate) return;

    // Reveal playlist rows individually instead of fading the whole list at once.
    // A short stagger gives the songs a gentle reading-order entrance.
    const bodyLayers = [...body.children].flatMap((node, index) => {
      if (node.classList.contains('song-list')) {
        return [...node.children]
          .filter(item => item.classList.contains('song-item'))
          .map((item, songIndex) => [item, 220 + songIndex * 55, 400, 8]);
      }
      return [[node, 220 + Math.min(index, 10) * 55, 460, 12]];
    });
    const layers = [
      [breadcrumbs, 0],
      [title, 75],
      [dateNode.closest('.entry-info'), 135],
      ...(!labelsNode.hidden ? [[labelsNode, 190]] : []),
      ...bodyLayers,
      [older.closest('.entry-pager'), 360 + Math.min(body.children.length, 10) * 55],
      [document.querySelector('.social-footer'), 430 + Math.min(body.children.length, 10) * 55]
    ];
    for (const [element, delay, duration = 460, offset = 12] of layers) {
      if (!element) continue;
      const animation = element.animate([
        { opacity: 0, transform: `translateY(${offset}px)` },
        { opacity: 1, transform: 'translateY(0)' }
      ], {
        duration,
        delay,
        easing: 'cubic-bezier(.22,1,.36,1)',
        fill: 'both'
      });
      entryAnimations.push(animation);
      animation.onfinish = () => animation.cancel();
    }
  }

  function renderCollection() {
    selectedId = null;
    const path = location.hash.startsWith('#collection/')
      ? location.hash.slice('#collection/'.length).split('/') : [];
    const current = collections.find(item => item.id === path[0]) || (!path.length ? collections[0] : null);
    const genres = current && Array.isArray(current.genres)
      ? current.genres.filter(g => g && typeof g.id === 'string' &&
        /^[a-z0-9-]+$/.test(g.id) && typeof g.title === 'string')
      : [];
    let genre = path.length > 1 ? genres.find(g => g.id === path[1]) : null;
    const invalid = path.length > 2 || (path.length > 1 && !genre);
    // Collections has no empty landing page: open the first available genre,
    // just as Journal opens an entry by default. Keep direct genre links intact.
    if (current && !invalid && !genre && genres.length) {
      genre = genres[0];
      history.replaceState(null, '', '#collection/' + current.id + '/' + genre.id);
    }
    const hasPlayableSongs = Boolean(genre && Array.isArray(genre.songs) &&
      genre.songs.some(song => song && safeExternalUrl(song.url)));
    randomButton.disabled = !hasPlayableSongs;
    randomButton.title = hasPlayableSongs ? 'Surprise me with a random song from this genre' : 'No playable songs in this genre';
    randomButton.setAttribute('aria-label', randomButton.title);
    dateNode.textContent = '';
    dateNode.removeAttribute('datetime');
    dateNode.hidden = true;
    const description = genre && typeof genre.description === 'string' ? genre.description.trim() : '';
    genreDescriptionNode.textContent = description;
    genreDescriptionNode.hidden = !description;
    entryInfo.classList.toggle('is-genre-description', Boolean(description));
    entryInfo.hidden = !description;
    labelsNode.hidden = true;
    labelsNode.replaceChildren();
    entryPager.hidden = true;
    const base = current ? '#collection/' + current.id : '#collections';
    breadcrumbs.innerHTML = current && current.type === 'gallery'
      ? '<a href="#collections">Collections</a><span aria-hidden="true">/</span><span>Gallery</span>'
      : genre ? `<a href="#collections">Collections</a><span aria-hidden="true">/</span><span>${escapeHtml(current.title)}</span>` : '';
    const renderSongs = songs => {
      const valid = songs.filter(song => song && typeof song.title === 'string')
        .sort((a, b) => String(a.artist || '').localeCompare(String(b.artist || ''), undefined, { sensitivity: 'base' })
          || a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
      if (!valid.length) return '<p class="collection-empty">Nothing on this shelf just yet. ✧</p>';
      return `<div class="song-list">${valid.map(song => {
        const name = escapeHtml(song.title);
        const artist = escapeHtml(song.artist || '');
        const note = song.note ? `<p class="song-note">${escapeHtml(song.note)}</p>` : '';
        const url = safeExternalUrl(song.url);
        const artwork = songArtwork(song);
        const cover = `<span class="song-mark" aria-hidden="true">♫${artwork ? `<img class="song-cover" src="${escapeHtml(artwork)}" alt="" loading="lazy" decoding="async">` : ''}</span>`;
        return `<div class="song-item">${cover}<div class="song-details"><div class="song-heading"><div class="song-title">${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${name}</a>` : name}</div><div class="song-artist">${artist}</div></div>${note}</div></div>`;
      }).join('')}</div>`;
    };
    if (!current || invalid) {
      title.textContent = 'Collection not found';
      body.innerHTML = '<p>Choose a collection from the sidebar.</p>';
    } else if (current.type === 'gallery') {
      title.textContent = current.title;
      window.krmiGallery.mount(body, posts);
      randomButton.disabled = window.krmiGallery.count() === 0;
      randomButton.title = 'Surprise me with a random photograph';
      randomButton.setAttribute('aria-label', randomButton.title);
    } else if (genre) {
      title.textContent = genre.title;
      body.innerHTML = renderSongs(Array.isArray(genre.songs) ? genre.songs : []);
    } else {
      // Only seen when the shelf has no genres yet; no overview is needed.
      title.textContent = 'Collections';
      body.innerHTML = '<p class="collection-empty">Nothing here yet. Add a genre to your Listening Shelf. ✧</p>';
    }
    // If a custom image or remote thumbnail is unavailable, restore the note icon.
    body.querySelectorAll('.song-cover').forEach(image => {
      image.addEventListener('error', () => image.remove(), { once: true });
    });
    document.title = `${current && current.type === 'gallery' ? current.title : genre ? genre.title : 'Collections'} — KRMII's Journal`;
    window.currentJournalMusicUrl = window.defaultMusicUrl || '';
    window.dispatchEvent(new CustomEvent('journal:entrychange', {
      detail: { music: window.currentJournalMusicUrl, entryId: null }
    }));
    renderTree();
    closeMenu();
    window.scrollTo(0, 0);
    revealEntry();
  }

  function renderPost() {
    clearEntryAnimations();
    window.krmiGallery?.unmount();
    const hash = location.hash;
    const isCollection = hash === '#collections' || hash.startsWith('#collection/');
    sectionLinks.forEach(link => {
      const selected = link.dataset.section === (isCollection ? 'collections' : 'journal');
      if (selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    document.body.classList.toggle('viewing-collections', isCollection);
    if (isCollection) {
      renderCollection();
      return;
    }
    randomButton.disabled = false;
    randomButton.title = 'Surprise me with a random journal entry';
    randomButton.setAttribute('aria-label', 'Open a random journal entry');
    entryInfo.classList.remove('is-genre-description');
    genreDescriptionNode.hidden = true;
    genreDescriptionNode.textContent = '';
    dateNode.hidden = false;
    entryInfo.hidden = false;
    entryPager.hidden = false;
    let token = null;
    if (hash.startsWith('#note/')) {
      try { token = decodeURIComponent(hash.slice(6)); } catch (_) { token = null; }
    }
    const numericId = token !== null && /^(0|[1-9]\d*)$/.test(token) ? Number(token) : null;
    const targetId = token === null ? 0 : (legacyIds[token] ?? numericId);
    const foundIndex = posts.findIndex(p => p.id === targetId);
    const index = foundIndex;
    const post = posts[index];
    if (!post) {
      selectedId = null;
      dateNode.textContent = '';
      breadcrumbs.innerHTML = '<span>Journal</span>';
      title.textContent = posts.length ? 'Entry not found.' : 'Nothing here yet.';
      labelsNode.hidden = true;
      labelsNode.replaceChildren();
      body.textContent = posts.length ? 'Choose an entry from the archive.' : 'Add your first entry in data/posts.js.';
      older.hidden = newer.hidden = true;
      renderTree();
      closeMenu();
      return;
    }
    selectedId = post.id;
    // Share the post's optional soundtrack with the floating music player.
    // An omitted music field inherits the site-wide YouTube default.
    window.currentJournalMusicUrl = typeof post.music === 'string' && post.music.trim()
      ? post.music.trim()
      : (window.defaultMusicUrl || '');
    window.dispatchEvent(new CustomEvent('journal:entrychange', {
      detail: { music: window.currentJournalMusicUrl, entryId: post.id }
    }));
    document.title = `${post.title} — KRMII's Journal`;
    dateNode.textContent = longDate(post.parsedDate);
    dateNode.dateTime = post.parsedDate.toISOString().slice(0,10);
    title.textContent = post.title;
    const year = String(post.parsedDate.getUTCFullYear());
    const month = monthName(post.parsedDate);
    breadcrumbs.innerHTML = `<a href="#" aria-label="Journal home">Journal</a><span aria-hidden="true">/</span><span>${escapeHtml(year)}</span><span aria-hidden="true">/</span><span>${escapeHtml(month)}</span>`;
    const labels = [...new Set(getLabels(post))]
      .sort((a, b) => {
        const aHasIcon = a === 'Trying' || a === 'Overthinking';
        const bHasIcon = b === 'Trying' || b === 'Overthinking';
        return Number(bHasIcon) - Number(aHasIcon);
      });
    labelsNode.hidden = labels.length === 0;
    labelsNode.innerHTML = labels.map(label => {
      if (label === 'Trying') return `<span class="entry-label entry-label-trying">
        <span class="trying-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false"><path d="M12 2.8c.2 3.2-2.8 4.8-3.8 7.7-.9 2.7.2 4.7 1.7 5.8-.1-2 1-3.4 2.2-4.8.8 1.5 2.5 2.3 2.5 4.8 0 1.1-.3 2.1-.9 2.9 1.9-.8 3.7-2.7 3.7-5.4 0-3.9-2.8-5.8-5.4-11Z"/></svg>
          <span class="trying-embers">
            <i class="trying-ember"></i><i class="trying-ember"></i><i class="trying-ember"></i><i class="trying-ember"></i>
          </span>
        </span>
        <span class="trying-label-text">${escapeHtml(label)}</span>
      </span>`;
      if (label !== 'Overthinking') return `<span class="entry-label">${escapeHtml(label)}</span>`;
      return `<span class="entry-label entry-label-overthinking">
        <span class="overthinking-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false"><path d="M7.4 16.2h9.8a4.8 4.8 0 0 0 .4-9.6 6.4 6.4 0 0 0-12.1 1.8A4 4 0 0 0 7.4 16.2Z"/><path class="overthinking-cloud-line" d="M8.3 19.1v1.7M12 19.1v1.7M15.7 19.1v1.7"/></svg>
          <span class="overthinking-rain" aria-hidden="true">
            <span class="overthinking-beat"><i class="overthinking-drop"></i><i class="overthinking-ripple"></i></span>
            <span class="overthinking-beat"><i class="overthinking-drop"></i><i class="overthinking-ripple"></i></span>
            <span class="overthinking-beat"><i class="overthinking-drop"></i><i class="overthinking-ripple"></i></span>
          </span>
        </span>
        <span class="overthinking-label-text">${escapeHtml(label)}</span>
      </span>`;
    }).join('');
    body.innerHTML = (Array.isArray(post.body) ? post.body : []).map((block, blockIndex) => {
      if (block && typeof block === 'object' && Array.isArray(block.stack)) {
        const photos = block.stack.filter(photo => photo && typeof photo.image === 'string' && photo.image.trim());
        if (!photos.length) return '';
        if (photos.length === 1) return imageFigure({...photos[0], tilt: block.tilt === true || photos[0].tilt === true});
        const cards = photos.map((photo, i) => `<div class="stack-card" data-depth="${i}" aria-hidden="${i !== 0}" style="--depth:${Math.min(i, 3)}">
          <img src="${escapeHtml(photo.image)}" alt="${escapeHtml(photo.alt || '')}" draggable="false" loading="lazy">
        </div>`).join('');
        const caption = block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : '';
        return `<figure class="photo-stack" data-stack-id="${blockIndex}">
          <div class="stack-stage" aria-label="A stack of ${photos.length} photos. Drag the top photo sideways to move it to the back.">${cards}</div>
          <div class="stack-toolbar"><span class="stack-count" role="status" aria-live="polite">1 / ${photos.length}</span>
            <button class="stack-next" type="button" aria-label="Move top photo to the back">Next photo ↗</button></div>
          ${caption}
        </figure>`;
      }
      if (block && typeof block === 'object' && block.image) return imageFigure(block);
      if (block && typeof block === 'object' && Array.isArray(block.text))
        return `<p>${renderTextParts(block.text)}</p>`;
      if (block && typeof block === 'object' && typeof block.highlight === 'string')
        return `<p class="entry-highlight-paragraph"><span class="entry-highlight">${escapeHtml(block.highlight)}</span></p>`;
      // A quoted question is a separate, minimally styled block. The following
      // paragraph stays ordinary prose so the question/answer rhythm reads naturally.
      if (block && typeof block === 'object' && typeof block.question === 'string') {
        // A multiline, arrow-prefixed exchange is a conversation, not one quote.
        const lines = block.question.split(/\r?\n/).filter(line => line.trim());
        const turns = lines.map(line => line.match(/^\s*(<-|->)\s+(.+?)\s*$/));
        if (turns.length > 1 && turns.every(Boolean) &&
            new Set(turns.map(turn => turn[1])).size > 1) {
          const dialogue = turns.map(([, arrow, message]) => {
            const side = arrow === '<-' ? 'incoming' : 'outgoing';
            return `<p class="dialogue-line dialogue-${side}"><span class="dialogue-arrow">${escapeHtml(arrow)}</span><span class="dialogue-message">${escapeHtml(message)}</span></p>`;
          }).join('');
          return `<div class="entry-dialogue" role="group" aria-label="Conversation">${dialogue}</div>`;
        }
        return `<blockquote class="entry-question"><p>${escapeHtml(block.question)}</p></blockquote>`;
      }
      // Optional quieter aside, kept as ordinary readable text (not opacity-dimmed).
      if (block && typeof block === 'object' && typeof block.dim === 'string')
        return `<p class="entry-aside">${escapeHtml(block.dim)}</p>`;
      return `<p>${escapeHtml(block)}</p>`;
    }).join('');
    // Closing thoughts are opt-in and become the last body layer, so they also
    // participate in the existing staggered entry reveal animation.
    if (typeof post.closing === 'string' && post.closing.trim()) {
      body.insertAdjacentHTML('beforeend',
        `<aside class="entry-closing" aria-label="Closing thought"><span class="entry-closing-star" aria-hidden="true">✧</span><p>${escapeHtml(post.closing)}</p></aside>`);
    }
    initPhotoStacks();
    initPhotoTilts();
    // Set the mat from each image's intrinsic width, capped at 360px,
    // while CSS also constrains tall photos to the visible viewport.
    for (const image of body.querySelectorAll('.journal-photo img')) {
      const sizeFrame = () => {
        if (!image.naturalWidth || !image.naturalHeight) return;
        const frame = image.closest('.journal-photo');
        frame.style.setProperty('--photo-width', Math.min(image.naturalWidth, 360) + 18 + 'px');
        // Adapt the decorative tarot plate to portrait, square and wide photos
        // without stretching or cropping the source image.
        const ratio = image.naturalWidth / image.naturalHeight;
        frame.dataset.photoShape = ratio > 2.05 ? 'panorama'
          : ratio > 1.15 ? 'landscape'
          : ratio < .82 ? 'portrait' : 'square';
      };
      if (image.complete) sizeFrame();
      else image.addEventListener('load', sizeFrame, { once: true });
    }
    const previous = posts[index + 1];
    const next = posts[index - 1];
    older.hidden = !previous;
    newer.hidden = !next;
    if (previous) { older.href = '#note/' + previous.id; older.textContent = '← Older entry'; }
    if (next) { newer.href = '#note/' + next.id; newer.textContent = 'Newer entry →'; }
    renderTree();
    closeMenu();
    window.scrollTo(0, 0);
    revealEntry();
  }
  let themeTimer;
  let activeThemeTransition = null;
  let requestedLight = false;
  function finishThemeChange() {
    clearTimeout(themeTimer);
    document.body.classList.remove('theme-changing', 'theme-snapshot');
    document.documentElement.classList.remove('theme-crossfade');
  }
  function applyTheme(light) {
    document.body.classList.toggle('light-mode', light);
    theme.setAttribute('aria-pressed', String(light));
    theme.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    try { localStorage.setItem('krmii-theme', light ? 'light' : 'dark'); } catch (_) {}
  }
  function setTheme(light) {
    requestedLight = light;
    // Coalesce rapid clicks instead of cancelling a partially visible frame.
    if (activeThemeTransition) return;
    const page = document.body;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!page.classList.contains('theme-ready') || reduced ||
        page.classList.contains('light-mode') === light) {
      finishThemeChange();
      applyTheme(light);
      return;
    }
    if (typeof document.startViewTransition === 'function' && !document.hidden) {
      document.documentElement.classList.add('theme-crossfade');
      try {
        const transition = document.startViewTransition(() => {
          // Only disable the palette transition after the old frame is captured.
          page.classList.add('theme-changing', 'theme-snapshot');
          applyTheme(light);
        });
        activeThemeTransition = transition;
        transition.ready.catch(() => {}); // e.g. a hidden document skips the effect.
        const complete = () => {
          if (activeThemeTransition !== transition) return;
          activeThemeTransition = null;
          finishThemeChange();
          if (page.classList.contains('light-mode') !== requestedLight) setTheme(requestedLight);
        };
        transition.finished.then(complete, complete);
        return;
      } catch (_) {
        document.documentElement.classList.remove('theme-crossfade');
      }
    }
    // Older browsers keep the original shared-palette animation.
    clearTimeout(themeTimer);
    page.classList.add('theme-changing');
    themeTimer = setTimeout(finishThemeChange, 400);
    applyTheme(light);
  }
  menu.addEventListener('click', () => sidebar.classList.contains('is-open') ? closeMenu() : openMenu());
  sidebarClose.addEventListener('click', () => {
    closeMenu();
    menu.focus({ preventScroll: true });
  });
  backdrop.addEventListener('click', closeMenu);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  const randomButton = document.querySelector('.random-entry');
  randomButton.addEventListener('click', () => {
    // In Collections, draw only from the currently viewed genre.
    const parts = location.hash.startsWith('#collection/')
      ? location.hash.slice('#collection/'.length).split('/') : [];
    if (location.hash === '#collections' || parts.length) {
      const collection = collections.find(item => item.id === parts[0]) || (!parts.length ? collections[0] : null);
      if (collection && collection.type === 'gallery') {
        window.krmiGallery?.random();
        return;
      }
      const genres = collection && Array.isArray(collection.genres) ? collection.genres : [];
      const genre = parts.length > 1 ? genres.find(item => item && item.id === parts[1]) : genres[0];
      const candidates = genre && Array.isArray(genre.songs)
        ? genre.songs.map(song => song && safeExternalUrl(song.url)).filter(Boolean) : [];
      if (!candidates.length) return;
      const url = candidates[Math.floor(Math.random() * candidates.length)];
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const candidates = posts.filter(post => post.id !== 0 && (posts.length <= 2 || post.id !== selectedId));
    if (!candidates.length) return;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    location.hash = '#note/' + chosen.id;
  });
  document.body.addEventListener('transitionend', event => {
    if (!activeThemeTransition && event.target === document.body && event.propertyName === '--page') finishThemeChange();
  });
  theme.addEventListener('click', () => setTheme(!requestedLight));
  window.addEventListener('hashchange', renderPost);
  // The archive is navigable by native details/summary controls, without JS state for expanded groups.
  try { setTheme(localStorage.getItem('krmii-theme') === 'light'); } catch (_) { setTheme(false); }
  document.body.classList.add('theme-ready');
  renderPost();
})();
