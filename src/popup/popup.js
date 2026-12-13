translatePage();
linkFeedback();

document.addEventListener('DOMContentLoaded', async () => {
  try {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Check if we can inject content scripts on this tab
    // Extensions can't run on browser pages or the extension stores
    const restricted = !/^(https?|file):/.test(tab?.url || '') ||
      /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons|addons\.mozilla\.org)/.test(tab.url);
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


function renderHighlights(tab, url, highlights) {
  const highlightList = document.getElementById('highlightList');
  setupMarkdownExport(tab, highlights);

  if (highlights.length === 0) {
    showEmptyState();
    return;
  }

  highlightList.replaceChildren(...sortByPagePosition(highlights).map(highlight => createHighlightElement(tab, url, highlight)));
}


function createHighlightElement(tab, url, highlight) {
  return highlightRow('highlight', highlight, highlight.text, async () => {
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
}

function showEmptyState() {
  document.getElementById('highlightList').replaceChildren(emptyState('empty-state', 'emptyPageTitle', 'emptyPageBody', 40));
}

function showRestrictedPageMessage() {
  document.getElementById('highlightList').replaceChildren(emptyState('empty-state', 'restrictedTitle', 'restrictedBody', 40));
}


function setupMarkdownExport(tab, highlights) {
  const button = document.getElementById('copyMarkdown');
  if (!button) return;
  const label = button.querySelector('span');
  button.disabled = highlights.length === 0;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(highlightsToMarkdown(tab.title, tab.url, highlights));
      label.textContent = t('copied');
    } catch (error) {
      console.error('Error copying Markdown:', error);
      label.textContent = t('copyFailed');
    }
    setTimeout(() => { label.textContent = t('copyMarkdown'); }, 1500);
  };
}

// Ask for a rating once someone has made 10 highlights, until they rate or close it
const RATE_AFTER = 10;

async function setupRatePrompt() {
  const prompt = document.getElementById('ratePrompt');
  const { pageHighlights = {}, ratePrompt } = await chrome.storage.local.get(['pageHighlights', 'ratePrompt']);
  const total = Object.values(pageHighlights).reduce((n, list) => n + list.length, 0);
  if (ratePrompt || total < RATE_AFTER) return;

  const rateLink = document.getElementById('rateLink');
  rateLink.href = REVIEW_URL;
  prompt.classList.remove('hidden');

  const close = value => {
    chrome.storage.local.set({ ratePrompt: value }).catch(() => {});
    prompt.classList.add('hidden');
  };
  rateLink.addEventListener('click', () => close('rated'));
  document.getElementById('rateClose').addEventListener('click', () => close('dismissed'));
}

setupRatePrompt().catch(error => console.error('Error showing rate prompt:', error));
