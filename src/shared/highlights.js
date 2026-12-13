// Helpers shared by the popup and the All highlights page.

// Highlights in the order they appear on the page; older ones saved without a position go last
function sortByPagePosition(highlights) {
  return [...highlights].sort((a, b) => {
    const pa = typeof a.position === 'number' ? a.position : Infinity;
    const pb = typeof b.position === 'number' ? b.position : Infinity;
    return (pa === pb ? 0 : pa - pb) || Number(a.timestamp) - Number(b.timestamp);
  });
}

// "just now", "5 min ago", "3 hr ago", then a short date, in the browser's language
const relativeTime = new Intl.RelativeTimeFormat(chrome.i18n.getUILanguage(), { style: 'short' });
function formatWhen(timestamp) {
  const ms = Date.now() - Number(timestamp);
  const min = Math.round(ms / 60000);
  if (min < 1) return t('justNow');
  if (min < 60) return relativeTime.format(-min, 'minute');
  const hr = Math.round(min / 60);
  if (hr < 24) return relativeTime.format(-hr, 'hour');
  return new Date(Number(timestamp)).toLocaleDateString(chrome.i18n.getUILanguage(), { month: 'short', day: 'numeric', year: 'numeric' });
}

// Build an element without parsing HTML: el('p', { className: 'x', title: 'y' }, 'text', child)
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'className') node.className = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter(child => child != null));
  return node;
}

// A 24x24 line icon from SVG path data, drawn with the text color
function icon(paths, size = 16, strokeWidth = 2) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const attrs = {
    viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
    'stroke-width': strokeWidth, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'
  };
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value);
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

const TRASH_ICON = ['M4 7h16', 'M10 11v6M14 11v6', 'M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12', 'M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7'];
const EMPTY_ICON = ['M9 11l-6 6v3h9l3-3', 'M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4'];

// A message with an icon, shown when a list is empty
function emptyState(className, titleKey, bodyKey, iconSize) {
  return el('div', { className }, iconSize ? icon(EMPTY_ICON, iconSize, 1.5) : null, el('p', {}, t(titleKey)), el('p', {}, t(bodyKey)));
}

// Highlight text and its time, with a delete button; prefix is 'item' or 'highlight'
function highlightRow(prefix, highlight, text, onDelete) {
  const label = t('deleteHighlight');
  const button = el('button', { type: 'button', className: 'delete-btn', title: label, 'aria-label': label }, icon(TRASH_ICON, 15));
  button.addEventListener('click', onDelete);
  const row = el('div', { className: `${prefix === 'item' ? 'item' : 'highlight-item'}`, role: 'listitem', 'data-color': highlight.color },
    el('div', { className: `${prefix}-body` },
      el('p', { className: `${prefix}-text` }, ...[].concat(text)),
      el('time', { className: `${prefix}-meta`, title: new Date(Number(highlight.timestamp)).toLocaleString() }, formatWhen(highlight.timestamp))
    ),
    button
  );
  return row;
}

// Each highlight as a Markdown quote, in page order; strikethrough stays struck through
function highlightQuotes(highlights) {
  return sortByPagePosition(highlights).map(h =>
    h.text.trim().split(/\n+/)
      .map(line => (h.color === 'strike' ? `> ~~${line.trim()}~~` : `> ${line.trim()}`))
      .join('\n>\n')
  ).join('\n\n');
}

// One page as Markdown: the title and link, then each highlight as a quote.
// level is the heading level: 1 for a single page, 2 when several pages are exported together.
function highlightsToMarkdown(title, url, highlights, level = 1) {
  return `${'#'.repeat(level)} ${title || url}\n\n${url}\n\n${highlightQuotes(highlights)}\n`;
}

// The newest title saved with any of a page's highlights
function pageTitle(highlights) {
  const titled = highlights.filter(h => h.title).sort((a, b) => Number(b.timestamp) - Number(a.timestamp));
  return titled[0]?.title || '';
}

// The Chrome Web Store page where people leave a rating
const REVIEW_URL = 'https://chromewebstore.google.com/detail/highlighter-plus/jacclkgeimefekmcpcefmbmiecdnbhaf/reviews';

// The feedback form lives on the website, because FormSubmit only accepts forms sent from a
// web page. It is opened in the browser's language and told which version is installed.
function linkFeedback() {
  const params = new URLSearchParams({
    lang: chrome.i18n.getUILanguage(),
    v: chrome.runtime.getManifest().version
  });
  document.querySelectorAll('a[data-feedback]').forEach(link => {
    link.href = `https://marotherwise.github.io/Highlighter-Plus/feedback.html?${params}`;
  });
}
