// All highlights: every saved highlight, grouped by page, with search and a color filter.

translatePage();
linkFeedback();

const state = { pages: {}, query: '', color: '' };

const pagesEl = document.getElementById('pages');
const summaryEl = document.getElementById('summary');
const searchEl = document.getElementById('search');
const copyButton = document.getElementById('copyAll');

document.getElementById('rateLink').href = REVIEW_URL;

// Address shown under a page title: host and path, without the protocol
function shortUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return (u.host + u.pathname + u.search + u.hash).replace(/\/$/, '');
    }
  } catch {}
  return url;
}

function isLink(url) {
  return /^https?:\/\//.test(url);
}

// The text as nodes, with each match of the search wrapped in <mark>
function markMatches(text, query) {
  if (!query) return [String(text)];
  const pattern = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  // split with a capture group puts the matches at the odd indexes
  return String(text).split(pattern)
    .filter(part => part)
    .map(part => (part.toLowerCase() === query.toLowerCase() ? el('mark', {}, part) : part));
}

// Pages that have something to show, newest first, each with only the highlights that match
function visiblePages() {
  const query = state.query.toLowerCase();
  return Object.entries(state.pages)
    .map(([url, highlights]) => {
      const title = pageTitle(highlights);
      const pageMatches = !query || title.toLowerCase().includes(query) || url.toLowerCase().includes(query);
      const shown = highlights.filter(h =>
        (!state.color || h.color === state.color) &&
        (pageMatches || h.text.toLowerCase().includes(query)));
      const newest = Math.max(...highlights.map(h => Number(h.timestamp)));
      return { url, title, shown, newest };
    })
    .filter(page => page.shown.length)
    .sort((a, b) => b.newest - a.newest);
}

function render() {
  const all = Object.values(state.pages).flat();
  const pageCount = Object.keys(state.pages).length;
  summaryEl.textContent = all.length
    ? t('summary', tCount('highlights', all.length), tCount('pages', pageCount))
    : '';
  document.getElementById('tools').classList.toggle('hidden', all.length === 0);

  if (!all.length) {
    copyButton.disabled = true;
    pagesEl.replaceChildren(emptyState('empty', 'libraryEmptyTitle', 'libraryEmptyBody', 44));
    return;
  }

  const pages = visiblePages();
  copyButton.disabled = pages.length === 0;
  if (!pages.length) {
    pagesEl.replaceChildren(emptyState('empty', 'noMatchTitle', 'noMatchBody'));
    return;
  }

  pagesEl.replaceChildren(...pages.map(renderPage));
}

function renderPage({ url, title, shown }) {
  const titleText = markMatches(title || shortUrl(url), state.query);
  const titleTag = isLink(url)
    ? el('a', { className: 'page-title', href: url, target: '_blank', rel: 'noopener', title: title || url }, ...titleText)
    : el('span', { className: 'page-title', title: title || url }, ...titleText);
  const heading = el('div', { style: 'flex:1;min-width:0' }, titleTag, el('span', { className: 'page-url' }, ...markMatches(shortUrl(url), state.query)));
  return el('section', { className: 'page' },
    el('div', { className: 'page-head' }, heading, el('span', { className: 'page-meta' }, tCount('highlights', shown.length))),
    el('div', { className: 'list', role: 'list' }, ...sortByPagePosition(shown).map(h => renderItem(url, h)))
  );
}

function renderItem(url, highlight) {
  return highlightRow('item', highlight, markMatches(highlight.text, state.query), () => deleteHighlight(url, highlight.timestamp));
}

// Remove from storage; an open tab of that page removes it too (see content.js)
async function deleteHighlight(url, timestamp) {
  try {
    const { pageHighlights = {} } = await chrome.storage.local.get('pageHighlights');
    const remaining = (pageHighlights[url] || []).filter(h => h.timestamp !== timestamp);
    if (remaining.length) pageHighlights[url] = remaining;
    else delete pageHighlights[url];
    await chrome.storage.local.set({ pageHighlights });
  } catch (error) {
    console.error('Error deleting highlight:', error);
  }
}

// Copy what is on screen: each page as a section, its highlights as quotes
copyButton.addEventListener('click', async () => {
  const label = copyButton.querySelector('span');
  const markdown = visiblePages()
    .map(page => highlightsToMarkdown(page.title, page.url, page.shown, 2))
    .join('\n');
  try {
    await navigator.clipboard.writeText(markdown);
    label.textContent = t('copied');
  } catch (error) {
    console.error('Error copying Markdown:', error);
    label.textContent = t('copyFailed');
  }
  setTimeout(() => { label.textContent = t('copyMarkdown'); }, 1500);
});

searchEl.addEventListener('input', () => {
  state.query = searchEl.value.trim();
  render();
});

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    state.color = chip.dataset.color;
    document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
    render();
  });
});

// "/" jumps to the search box
document.addEventListener('keydown', event => {
  if (event.key === '/' && document.activeElement !== searchEl) {
    event.preventDefault();
    searchEl.focus();
  }
});

async function load() {
  const { pageHighlights = {} } = await chrome.storage.local.get('pageHighlights');
  state.pages = pageHighlights;
  render();
}

// Stay current while highlights are added or deleted in other tabs
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.pageHighlights) {
    state.pages = changes.pageHighlights.newValue || {};
    render();
  }
});

load();
