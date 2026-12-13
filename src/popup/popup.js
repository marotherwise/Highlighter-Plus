document.addEventListener('DOMContentLoaded', async () => {
  try {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Check if we can inject content scripts on this tab
    // Extensions can't run on browser pages or the extension stores
    const restricted = !/^(https?|file):/.test(tab?.url || '') ||
      /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons)/.test(tab.url);
    if (restricted) {
      showRestrictedPageMessage();
      return;
    }

    // Add retry mechanism for content script connection
    let connected = false;
    const maxRetries = 3;
    const baseDelay = 100; // Start with 100ms delay

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Try to ping the content script
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'ping' });
        if (response?.success) {
          connected = true;
          break;
        }
      } catch (error) {
        // If this is not the last attempt, wait before retrying
        if (attempt < maxRetries) {
          // Exponential backoff with jitter
          const delay = baseDelay * Math.pow(1.5, attempt) * (0.9 + Math.random() * 0.2);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // If we couldn't connect after all retries, inject the content script
    if (!connected) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['shared/url.js', 'content/content.js']
      });
    }

    // Load highlights regardless of connection status
    await loadHighlights();

  } catch (error) {
    console.error('Popup initialization error:', error);
    showEmptyState();
  } finally {
    // Hide loading state
    const loadingState = document.getElementById('loading-state');
    if (loadingState) loadingState.classList.add('hidden');
  }
});

async function loadHighlights() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) return;

    const url = hpPageKey(tab.url);
    const { pageHighlights = {} } = await chrome.storage.local.get('pageHighlights');
    renderHighlights(tab, url, pageHighlights[url] || []);
  } catch (error) {
    console.error('Error loading highlights:', error);
    showEmptyState();
  }
}

// Highlights in the order they appear on the page; older ones saved without a position go last
function sortByPagePosition(highlights) {
  return [...highlights].sort((a, b) => {
    const pa = typeof a.position === 'number' ? a.position : Infinity;
    const pb = typeof b.position === 'number' ? b.position : Infinity;
    return (pa === pb ? 0 : pa - pb) || Number(a.timestamp) - Number(b.timestamp);
  });
}

function renderHighlights(tab, url, highlights) {
  const highlightList = document.getElementById('highlightList');
  setupMarkdownExport(tab, highlights);
  setCount(highlights.length);

  if (highlights.length === 0) {
    showEmptyState();
    return;
  }

  highlightList.innerHTML = '';
  sortByPagePosition(highlights).forEach(highlight => {
    highlightList.appendChild(createHighlightElement(tab, url, highlight));
  });
}

function setCount(n) {
  document.getElementById('highlightCount').textContent = n ? `${n} on this page` : '';
}

// "just now", "5 min ago", "3 hr ago", then a short date
function formatWhen(timestamp) {
  const ms = Date.now() - Number(timestamp);
  const min = Math.round(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  return new Date(Number(timestamp)).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const TRASH_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7"/></svg>';

function createHighlightElement(tab, url, highlight) {
  const item = document.createElement('div');
  item.className = 'highlight-item';
  item.setAttribute('role', 'listitem');
  item.dataset.color = highlight.color;
  item.innerHTML = `
    <div class="highlight-body">
      <p class="highlight-text">${escapeHtml(highlight.text)}</p>
      <time class="highlight-meta" title="${escapeHtml(new Date(Number(highlight.timestamp)).toLocaleString())}">${formatWhen(highlight.timestamp)}</time>
    </div>
    <button type="button" class="delete-btn" title="Delete highlight" aria-label="Delete highlight">${TRASH_ICON}</button>
  `;

  item.querySelector('.delete-btn').addEventListener('click', async () => {
    try {
      const { pageHighlights = {} } = await chrome.storage.local.get('pageHighlights');
      const remaining = (pageHighlights[url] || []).filter(h => h.timestamp !== highlight.timestamp);
      if (remaining.length) {
        pageHighlights[url] = remaining;
      } else {
        delete pageHighlights[url];
      }
      await chrome.storage.local.set({ pageHighlights });

      // Remove it from the page too
      if (tab?.id) {
        chrome.tabs.sendMessage(tab.id, { action: 'deleteHighlight', timestamp: highlight.timestamp })
          .catch(() => {});
      }
      renderHighlights(tab, url, remaining);
    } catch (error) {
      console.error('Error deleting highlight:', error);
    }
  });

  return item;
}

const EMPTY_ICON = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l-6 6v3h9l3-3"/><path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>';

function showEmptyState() {
  setCount(0);
  document.getElementById('highlightList').innerHTML = `
    <div class="empty-state">
      ${EMPTY_ICON}
      <p>No highlights on this page yet</p>
      <p>Select some text to start.</p>
    </div>`;
}

function escapeHtml(unsafe) {
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showRestrictedPageMessage() {
  setCount(0);
  document.getElementById('highlightList').innerHTML = `
    <div class="empty-state">
      ${EMPTY_ICON}
      <p>Can't highlight on this page</p>
      <p>Browser pages and the Web Store don't allow extensions.</p>
    </div>`;
}

// Turn a page's highlights into Markdown: the page title and link, then each highlight
// as a quote, in the order they appear on the page.
function highlightsToMarkdown(title, url, highlights) {
  const quotes = sortByPagePosition(highlights).map(h =>
    h.text.trim().split(/\n+/)
      .map(line => (h.color === 'strike' ? `> ~~${line.trim()}~~` : `> ${line.trim()}`))
      .join('\n>\n')
  );
  return `# ${title || url}\n\n${url}\n\n${quotes.join('\n\n')}\n`;
}

function setupMarkdownExport(tab, highlights) {
  const button = document.getElementById('copyMarkdown');
  if (!button) return;
  const label = button.querySelector('span');
  button.disabled = highlights.length === 0;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(highlightsToMarkdown(tab.title, tab.url, highlights));
      label.textContent = 'Copied!';
    } catch (error) {
      console.error('Error copying Markdown:', error);
      label.textContent = 'Copy failed';
    }
    setTimeout(() => { label.textContent = 'Copy as Markdown'; }, 1500);
  };
}
