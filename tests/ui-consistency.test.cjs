const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('both palettes provide the complete shared color-token contract', () => {
  const dark = css.match(/:root,\s*body\s*\{([\s\S]*?)\n\}/)?.[1] || '';
  const light = css.match(/body\.light-mode\s*\{([\s\S]*?)\n\}/)?.[1] || '';
  const tokens = ['--page','--sidebar-bg','--active','--line','--ink','--text','--muted','--accent',
    '--tarot-fill','--tarot-shade','--tarot-edge','--tarot-rule','--tarot-glow','--tarot-ornament',
    '--censor-ink','--censor-muted','--sky-wash','--sky-x','--sky-y','--sky-end',
    '--sidebar-wash','--sky-map-color','--sky-star-color','--sky-dust-color','--sky-alpha','--sky-mobile-alpha'];
  for (const token of tokens) {
    assert.ok(dark.includes(token + ':'), 'dark palette missing ' + token);
    assert.ok(light.includes(token + ':'), 'light palette missing ' + token);
  }
});

test('shared geometry, motion and focus tokens are defined', () => {
  for (const token of ['--radius-sm','--radius-md','--radius-lg','--radius-xl','--radius-pill',
    '--motion-fast','--motion-hover','--motion-interaction','--motion-panel','--motion-layout','--motion-theme',
    '--focus-ring','--focus-offset']) assert.ok(css.includes(token + ':'), 'missing ' + token);
  assert.match(css, /:focus-visible\{outline:var\(--focus-ring\);outline-offset:var\(--focus-offset\)\}/);
  assert.match(css, /\.gallery-toc-link:focus-visible\{outline:var\(--focus-ring\);outline-offset:var\(--focus-offset\)\}/);
  assert.match(css, /\.music-volume input:focus-visible\{outline:var\(--focus-ring\);outline-offset:var\(--focus-offset\)\}/);
  assert.match(css, /\.gallery-image-trigger:focus-visible\{outline:var\(--focus-ring\);outline-offset:var\(--focus-offset\)\}/);
});

test('interactive text and action controls have deliberate hover transitions', () => {
  for (const selector of ['.breadcrumbs a{','.stack-next{','.entry-pager a{','.song-title a{','.gallery-metadata a{']) {
    const start = css.indexOf(selector);
    assert.notEqual(start, -1, 'missing ' + selector);
    const rule = css.slice(start, css.indexOf('}', start) + 1);
    assert.match(rule, /transition:/, selector + ' has no transition');
  }
});

test('navigation state module loads before the app that consumes it', () => {
  const navigation = html.indexOf('<script src="navigation.js"></script>');
  const app = html.indexOf('<script src="app.js"></script>');
  assert.ok(navigation >= 0 && app > navigation);
});

test('archive selection is immediate while hover remains animated', () => {
  const rule = css.match(/body\.theme-ready :is\(\.year>summary,\.month>summary,\.post-links a,\.gallery-toc-link,\.section-link,\.random-entry\)\s*\{([^}]+)\}/)?.[1] || '';
  assert.match(rule, /--nav-hover-emphasis/);
  assert.doesNotMatch(rule, /--nav-selected-emphasis/);
});

test('the global reduced-motion contract disables transitions and animations', () => {
  assert.match(css, /\*\s*,\s*\*::before\s*,\s*\*::after\s*\{transition:none!important;animation:none!important;scroll-behavior:auto!important\}/);
});

test('theme snapshot crossfade uses normal compositing and the shared duration', () => {
  assert.match(css, /::view-transition-old\(root\)\s*\{[^}]*mix-blend-mode:normal/);
  assert.match(css, /theme-fade-old var\(--motion-theme\) ease both/);
  assert.match(css, /::view-transition-new\(root\)\s*\{\s*animation:none;opacity:1;mix-blend-mode:normal/);
});

test('native color-scheme metadata matches the intentionally dark native-control palette', () => {
  assert.match(html, /<meta name="color-scheme" content="dark">/);
  assert.match(css, /color-scheme:\s*only dark/);
});

test('decorative Unicode glyphs use text presentation consistently', () => {
  const iconRule = css.slice(css.lastIndexOf('/* Decorative glyphs'));
  assert.match(iconRule, /font-variant-emoji:text/);
  for (const selector of ['.theme-symbol','.menu-star','.soundtrack-star','.music-launch-star',
    '.entry-closing-star','.gallery-image-fallback','.social-separator span']) assert.ok(iconRule.includes(selector));
});
