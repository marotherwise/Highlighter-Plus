// All highlights: every saved highlight, grouped by page, with search and a color filter.

const TRASH_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7"/></svg>';
const EMPTY_ICON = '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l-6 6v3h9l3-3"/><path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>';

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

// Escape text for HTML and wrap each match of the search in <mark>
function markMatches(text, query) {
  if (!query) return escapeHtml(text);
  const pattern = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  // split with a capture group puts the matches at the odd indexes
  return String(text).split(pattern)
    .map((part, i) => (i % 2 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part)))
    .join('');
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
    pagesEl.innerHTML = `
      <div class="empty">
        ${EMPTY_ICON}
        <p>${escapeHtml(t('libraryEmptyTitle'))}</p>
        <p>${escapeHtml(t('libraryEmptyBody'))}</p>
      </div>`;
    return;
  }

  const pages = visiblePages();
  copyButton.disabled = pages.length === 0;
  if (!pages.length) {
    pagesEl.innerHTML = `<div class="empty"><p>${escapeHtml(t('noMatchTitle'))}</p><p>${escapeHtml(t('noMatchBody'))}</p></div>`;
    return;
  }

  pagesEl.replaceChildren(...pages.map(renderPage));
}

function renderPage({ url, title, shown }) {
  const section = document.createElement('section');
  section.className = 'page';
  const titleHtml = markMatches(title || shortUrl(url), state.query);
  const titleTag = isLink(url)
    ? `<a class="page-title" href="${escapeHtml(url)}" target="_blank" rel="noopener" title="${escapeHtml(title || url)}">${titleHtml}</a>`
    : `<span class="page-title" title="${escapeHtml(title || url)}">${titleHtml}</span>`;
  section.innerHTML = `
    <div class="page-head">
      <div style="flex:1;min-width:0">${titleTag}<span class="page-url">${markMatches(shortUrl(url), state.query)}</span></div>
      <span class="page-meta">${escapeHtml(tCount('highlights', shown.length))}</span>
    </div>
    <div class="list" role="list"></div>`;
  const list = section.querySelector('.list');
  for (const h of sortByPagePosition(shown)) list.appendChild(renderItem(url, h));
  return section;
}

function renderItem(url, highlight) {
  const item = document.createElement('div');
  item.className = 'item';
  item.setAttribute('role', 'listitem');
  item.dataset.color = highlight.color;
  item.innerHTML = `
    <div class="item-body">
      <p class="item-text">${markMatches(highlight.text, state.query)}</p>
      <time class="item-meta" title="${escapeHtml(new Date(Number(highlight.timestamp)).toLocaleString())}">${formatWhen(highlight.timestamp)}</time>
    </div>
    <button type="button" class="delete-btn" title="${escapeHtml(t('deleteHighlight'))}" aria-label="${escapeHtml(t('deleteHighlight'))}">${TRASH_ICON}</button>`;
  item.querySelector('.delete-btn').addEventListener('click', () => deleteHighlight(url, highlight.timestamp));
  return item;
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
