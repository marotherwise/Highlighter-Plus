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

function escapeHtml(unsafe) {
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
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
