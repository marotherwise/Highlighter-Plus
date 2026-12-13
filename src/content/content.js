// Highlighter Plus content script.
// The popup and the right-click menu can inject this file into a page that already has it,
// so the whole script runs inside a guard that makes it load once per frame.
(() => {
if (window.__highlighterPlusLoaded) return;
window.__highlighterPlusLoaded = true;

// The five highlight colors, plus strikethrough, which is stored and handled like a color
const COLORS = ['yellow', 'green', 'blue', 'pink', 'purple', 'strike'];
// Color names in the browser's language, for button labels
const msg = key => chrome.i18n.getMessage(key);
const markLabel = c => msg(`color${c[0].toUpperCase()}${c.slice(1)}`);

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

// Toolbar icons, as path data
const ICONS = {
  strike: ['M16 5.5c-.8-1-2.2-1.5-4-1.5-2.5 0-4.2 1.2-4.2 3.1 0 1 .5 1.8 1.5 2.4', 'M8 18c.9 1.3 2.4 2 4.3 2 2.6 0 4.5-1.3 4.5-3.4 0-.9-.3-1.6-.9-2.2', 'M4 12h16'],
  copy: ['M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M5 15V6a2 2 0 0 1 2-2h8'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  trash: ['M4 7h16', 'M10 11v6M14 11v6', 'M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12', 'M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7']
};
const divider = () => el('span', { className: 'hp-divider', 'aria-hidden': 'true' });

// A color button; strikethrough shows its icon, the colors are plain dots
function markButton(c, label, extraClass = '') {
  return el('button', {
    type: 'button', className: `hp-mark hp-mark-${c}${extraClass}`, 'data-hp-color': c, title: label, 'aria-label': label
  }, c === 'strike' ? icon(ICONS.strike) : null);
}

// Highlights are stored per page under this key (see shared/url.js)
const pageKey = () => globalThis.hpPageKey(window.location.href);

// Track the current selection and color
let currentSelection = '';
let currentColor = 'yellow';
let currentHighlight = null;

// The toolbars live in a shadow root, so the page's CSS can't change how they look
// and their styles can't leak into the page
const toolbarHost = document.createElement('hp-toolbars');
toolbarHost.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;';
const toolbarRoot = toolbarHost.attachShadow({ mode: 'open' });

// Selection toolbar: pick a color, or strikethrough
const toolbar = document.createElement('div');
toolbar.className = 'hp-toolbar hp-hidden';
toolbar.setAttribute('role', 'toolbar');
toolbar.setAttribute('aria-label', msg('menuHighlight'));
for (const c of COLORS) {
  const label = c === 'strike' ? markLabel(c) : chrome.i18n.getMessage('markWith', [markLabel(c)]);
  if (c === 'strike') toolbar.append(divider());
  toolbar.append(markButton(c, label));
}

// Highlight menu: change color, copy, delete
const deleteToolbar = document.createElement('div');
deleteToolbar.className = 'hp-toolbar hp-menu hp-hidden';
deleteToolbar.setAttribute('role', 'toolbar');
deleteToolbar.setAttribute('aria-label', msg('highlightOptions'));
for (const c of COLORS) {
  if (c === 'strike') deleteToolbar.append(divider());
  deleteToolbar.append(markButton(c, chrome.i18n.getMessage('changeTo', [markLabel(c)]), ' hp-swatch'));
}
deleteToolbar.append(
  divider(),
  el('button', { type: 'button', className: 'hp-icon hp-copy', title: msg('copyText'), 'aria-label': msg('copyText') }, icon(ICONS.copy)),
  el('button', { type: 'button', className: 'hp-icon hp-delete', title: msg('deleteHighlight'), 'aria-label': msg('deleteHighlight') }, icon(ICONS.trash))
);

toolbarRoot.append(toolbar, deleteToolbar);
document.documentElement.appendChild(toolbarHost);

// Keep the page selection when a toolbar button is pressed
toolbarRoot.addEventListener('mousedown', event => event.preventDefault());

// The last color used is remembered across pages; the keyboard shortcut uses it
chrome.storage.local.get('lastColor').then(({ lastColor }) => {
  if (COLORS.includes(lastColor)) currentColor = lastColor;
}).catch(() => {});

function setCurrentColor(color) {
  if (!COLORS.includes(color) || color === currentColor) return;
  currentColor = color;
  chrome.storage.local.set({ lastColor: color }).catch(() => {});
}

// Selection toolbar buttons
toolbar.querySelectorAll('button').forEach(button => {
  button.addEventListener('click', () => {
    setCurrentColor(button.dataset.hpColor);
    highlightSelection();
    hideToolbars();
  });
});

// Change the color of the highlight the toolbar was opened on
deleteToolbar.querySelectorAll('.hp-swatch').forEach(button => {
  button.addEventListener('click', () => {
    changeHighlightColor(currentHighlight, button.dataset.hpColor);
    hideToolbars();
  });
});

// Delete
deleteToolbar.querySelector('.hp-delete').addEventListener('click', () => {
  if (getHighlightParts(currentHighlight).length) {
    unwrapHighlight(currentHighlight);
    removeHighlightFromStorage(currentHighlight);
  }
  hideToolbars();
});

// Copy
deleteToolbar.querySelector('.hp-copy').addEventListener('click', async () => {
  const parts = getHighlightParts(currentHighlight);
  if (parts.length) {
    // Prefer the saved text: it keeps the line breaks between paragraphs
    const { pageHighlights } = await chrome.storage.local.get('pageHighlights');
    const saved = (pageHighlights?.[pageKey()] || []).find(h => h.timestamp === currentHighlight);
    const text = saved?.text || parts.map(el => el.textContent).join('');
    try {
      await navigator.clipboard.writeText(text);
      // Show a check mark for a moment, then close the menu
      const copyButton = deleteToolbar.querySelector('.hp-copy');
      copyButton.replaceChildren(icon(ICONS.check));
      copyButton.classList.add('hp-done');
      setTimeout(() => {
        copyButton.replaceChildren(icon(ICONS.copy));
        copyButton.classList.remove('hp-done');
        hideToolbars();
      }, 700);
      return;
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  }
  hideToolbars();
});

// Wrap the current selection in a highlight
function highlightSelection() {
  const selection = window.getSelection();
  if (!selection.rangeCount) return;

  const range = selection.getRangeAt(0);
  if (range.collapsed) return;

  const timestamp = Date.now().toString();
  
  try {
    if (!wrapRange(range, currentColor, timestamp)) return;

    // Save highlight to storage, with the surrounding text so it can be found again
    saveHighlight({
      text: currentSelection,
      timestamp: timestamp,
      color: currentColor,
      ...getHighlightContext(timestamp)
    });
    
    // Clear selection
    selection.removeAllRanges();
    currentSelection = '';
  } catch (error) {
    console.error('Highlighting failed:', error);
  }
}

// Storage writes for this page run one at a time. Each write reads the latest list,
// so two quick changes can't overwrite each other.
let storageQueue = Promise.resolve();

function updatePageHighlights(change, context) {
  storageQueue = storageQueue.then(async () => {
    if (!chrome.runtime?.id) return;
    const url = pageKey();
    const { pageHighlights = {} } = await chrome.storage.local.get('pageHighlights');
    const next = change(pageHighlights[url] || []);
    if (next.length) {
      pageHighlights[url] = next;
    } else {
      delete pageHighlights[url];
    }
    await chrome.storage.local.set({ pageHighlights });
  }).catch(error => console.error(`Error ${context}:`, error));
  return storageQueue;
}

// Highlights created on the page but not written to storage yet.
// The restore pass must not remove them for being missing from storage.
const pendingSaves = new Set();

// Highlights deleted while this page is open.
// A restore pass that read storage before the delete was written must not put them back.
const deletedHighlights = new Set();

// Save highlight to storage
function saveHighlight(highlight) {
  if (!chrome.runtime?.id) return;

  const entry = {
    text: highlight.text,
    timestamp: highlight.timestamp,
    color: highlight.color,
    prefix: highlight.prefix,
    suffix: highlight.suffix,
    position: highlight.position,
    title: document.title.trim().slice(0, 300),
    date: new Date().toISOString()
  };

  pendingSaves.add(entry.timestamp);
  updatePageHighlights(list => [...list, entry], 'saving highlight')
    .finally(() => pendingSaves.delete(entry.timestamp));
}

// Right-click on a highlight opens its menu
document.addEventListener('contextmenu', (event) => {
  const highlight = event.target.closest('.hp-highlight');
  if (highlight) {
    event.preventDefault();
    event.stopPropagation();
    currentHighlight = highlight.dataset.hpId;
    showDeleteToolbar(event);
  }
});

// Esc closes the toolbars
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideToolbars();
});

// The toolbars are fixed on screen, so close them when the page scrolls away from the text
window.addEventListener('scroll', () => hideToolbars(), { capture: true, passive: true });

// Show the selection toolbar after text is selected
document.addEventListener('mouseup', (event) => {
  // Clicks on the toolbars are handled by their buttons
  if (event.composedPath().includes(toolbarHost)) return;
  if (event.button === 0) { // Left click
    const selection = window.getSelection();
    currentSelection = selection.toString().trim();
    
    if (currentSelection) {
      showToolbar(event);
    } else {
      hideToolbars();
    }
  }
});

function showToolbar(event) {
  hideDeleteToolbar();
  const selection = window.getSelection();
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  
  placeToolbar(toolbar, rect);
}

// Show a toolbar under the given box, or above it when there is no room below,
// and keep it inside the window
function placeToolbar(el, rect) {
  const margin = 6;
  el.style.position = 'fixed';
  el.style.visibility = 'hidden';
  el.classList.remove('hp-hidden');
  const { offsetWidth: width, offsetHeight: height } = el;

  let top = rect.bottom + margin;
  if (top + height > window.innerHeight - margin) top = rect.top - height - margin;
  top = Math.max(margin, Math.min(top, window.innerHeight - height - margin));
  const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));

  el.style.top = `${top}px`;
  el.style.left = `${left}px`;
  el.style.visibility = '';
}

function showDeleteToolbar(event) {
  hideToolbar();
  
  // Get the highlight element's position
  const highlight = event.target.closest('.hp-highlight');
  const rect = highlight.getBoundingClientRect();
  
  deleteToolbar.querySelectorAll('.hp-swatch').forEach(button => {
    const isCurrent = button.dataset.hpColor === highlight.dataset.hpColor;
    button.classList.toggle('hp-current', isCurrent);
    button.setAttribute('aria-pressed', String(isCurrent));
  });
  placeToolbar(deleteToolbar, rect);

  // Hide toolbar when clicking outside
  const hideOnClickOutside = (e) => {
    if (!e.composedPath().includes(deleteToolbar)) {
      hideDeleteToolbar();
      document.removeEventListener('mousedown', hideOnClickOutside);
    }
  };
  document.addEventListener('mousedown', hideOnClickOutside);
}

function hideToolbar() {
  toolbar.classList.add('hp-hidden');
}

function hideDeleteToolbar() {
  deleteToolbar.classList.add('hp-hidden');
}

function hideToolbars() {
  hideToolbar();
  hideDeleteToolbar();
}

// Toolbar styles, inside the shadow root
const toolbarStyle = document.createElement('style');
toolbarStyle.textContent = `
  :host { all: initial; }

  .hp-toolbar {
    --bg: #ffffff;
    --fg: #3f3f46;
    --hover: rgba(0, 0, 0, 0.06);
    --line: rgba(0, 0, 0, 0.1);
    --ring: #18181b;
    position: fixed;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    background: var(--bg);
    color: var(--fg);
    border-radius: 999px;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.14), 0 1px 3px rgba(0, 0, 0, 0.08);
    font: 13px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
    animation: hp-in 0.12s ease-out;
  }

  @media (prefers-color-scheme: dark) {
    .hp-toolbar {
      --bg: #27272a;
      --fg: #e4e4e7;
      --hover: rgba(255, 255, 255, 0.08);
      --line: rgba(255, 255, 255, 0.14);
      --ring: #fafafa;
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 6px 20px rgba(0, 0, 0, 0.45);
    }
  }

  @keyframes hp-in {
    from { opacity: 0; transform: translateY(2px); }
    to { opacity: 1; transform: none; }
  }

  .hp-toolbar.hp-hidden { display: none; }

  .hp-toolbar button {
    all: unset;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    cursor: pointer;
    color: var(--fg);
    transition: background-color 0.12s, transform 0.12s;
  }

  .hp-toolbar button:hover { background: var(--hover); }
  .hp-toolbar button:focus-visible { outline: 2px solid var(--ring); outline-offset: 1px; }

  /* Color dots */
  .hp-mark:not(.hp-mark-strike)::before {
    content: '';
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--dot);
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12);
    transition: transform 0.12s;
  }
  .hp-mark:not(.hp-mark-strike):hover { background: transparent; }
  .hp-mark:not(.hp-mark-strike):hover::before { transform: scale(1.15); }

  .hp-mark-yellow { --dot: #fcd34d; }
  .hp-mark-green { --dot: #6ee7a0; }
  .hp-mark-blue { --dot: #7cc4fa; }
  .hp-mark-pink { --dot: #f9a8d4; }
  .hp-mark-purple { --dot: #c4b5fd; }

  /* The color the highlight has now */
  .hp-swatch.hp-current { box-shadow: inset 0 0 0 2px var(--ring); }

  .hp-divider {
    width: 1px;
    height: 18px;
    margin: 0 3px;
    background: var(--line);
  }

  .hp-delete:hover { color: #dc2626; }
  .hp-copy.hp-done { color: #16a34a; }
`;
toolbarRoot.prepend(toolbarStyle);

// Highlight styles, in the page
const style = document.createElement('style');
style.textContent = `
  .hp-highlight {
    border-radius: 2px;
    cursor: pointer;
    color: inherit;
  }
  .hp-highlight-yellow { background-color: rgba(252, 211, 77, 0.5) !important; }
  .hp-highlight-green { background-color: rgba(110, 231, 160, 0.45) !important; }
  .hp-highlight-blue { background-color: rgba(124, 196, 250, 0.45) !important; }
  .hp-highlight-pink { background-color: rgba(249, 168, 212, 0.5) !important; }
  .hp-highlight-purple { background-color: rgba(196, 181, 253, 0.55) !important; }
  .hp-highlight-strike {
    text-decoration: line-through !important;
    text-decoration-color: #dc2626 !important;
    text-decoration-thickness: 2px !important;
  }
`;
(document.head || document.documentElement).appendChild(style);

function removeHighlightFromStorage(timestamp) {
  deletedHighlights.add(timestamp);
  updatePageHighlights(list => list.filter(h => h.timestamp !== timestamp), 'removing highlight');
}

// Highlights deleted somewhere else, such as the All highlights page, leave this page too
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.pageHighlights) return;
  const key = pageKey();
  const before = changes.pageHighlights.oldValue?.[key] || [];
  const after = new Set((changes.pageHighlights.newValue?.[key] || []).map(h => h.timestamp));
  for (const h of before) {
    if (!after.has(h.timestamp) && !pendingSaves.has(h.timestamp)) {
      deletedHighlights.add(h.timestamp);
      unwrapHighlight(h.timestamp);
    }
  }
});

// Messages from the popup and the background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'deleteHighlight') {
    // The popup already removed it from storage
    deletedHighlights.add(message.timestamp);
    unwrapHighlight(message.timestamp);
  }
  if (message.action === 'highlightSelection') {
    // Sent by the right-click menu with the chosen color,
    // or by the keyboard shortcut without one (then the last color is used)
    const selection = window.getSelection();
    currentSelection = selection.toString().trim();
    const hasSelection = Boolean(currentSelection);
    if (hasSelection) {
      if (message.color) setCurrentColor(message.color);
      highlightSelection();
      hideToolbars();
    }
    sendResponse({ success: hasSelection });
    return;
  }
  if (message.action === 'ping') {
    sendResponse({ success: true });
    return true;
  }
});

// Put saved highlights back on the page
async function restoreHighlights() {
  if (!document.body) {
    throw new Error('Document body not available');
  }
  
  try {
    // Let this page's own writes finish first, so storage is up to date
    await storageQueue;
    const url = pageKey();
    const result = await chrome.storage.local.get('pageHighlights');
    const pageHighlights = result.pageHighlights || {};
    const highlights = (pageHighlights[url] || []).filter(h => !deletedHighlights.has(h.timestamp));

    // Remove highlights that are no longer in storage, for example deleted from the popup,
    // but keep ones created after storage was read
    const existingHighlights = document.querySelectorAll('.hp-highlight');
    existingHighlights.forEach(el => {
      const id = el.dataset.hpId;
      if (!pendingSaves.has(id) && !highlights.some(h => h.timestamp === id)) {
        unwrapElement(el);
      }
    });
    
    // Keep track of successful restorations
    let successCount = 0;
    let retryQueue = [];
    
    // Then apply highlights that don't already exist
    for (const highlight of highlights) {
      try {
        // Skip if this highlight already exists
        if (document.querySelector(`[data-hp-id="${highlight.timestamp}"]`)) {
          successCount++;
          continue;
        }
        
        const range = findTextRange(highlight);

        if (range && wrapRange(range, highlight.color, highlight.timestamp)) {
          successCount++;
        } else {
          retryQueue.push(highlight);
        }
      } catch (error) {
        console.error('Failed to restore highlight:', error);
        retryQueue.push(highlight);
      }
    }

    // If we have highlights that failed to restore, try one more time after a delay
    if (retryQueue.length > 0) {
      setTimeout(() => {
        retryQueue.forEach(highlight => {
          try {
            if (deletedHighlights.has(highlight.timestamp)) return;
            if (document.querySelector(`[data-hp-id="${highlight.timestamp}"]`)) return;
            const range = findTextRange(highlight);
            if (range && !document.querySelector(`[data-hp-id="${highlight.timestamp}"]`)) {
              wrapRange(range, highlight.color, highlight.timestamp);
            }
          } catch (error) {
            console.error('Failed to find text range on retry:', error);
          }
        });
      }, 1000);
    }
    
    return successCount;
  } catch (error) {
    console.error('Error in restoreHighlights:', error);
    throw error;
  }
}

// Start once the page has loaded
let restoreAttempts = 0;
const MAX_RESTORE_ATTEMPTS = 3;

async function attemptRestore() {
  if (restoreAttempts >= MAX_RESTORE_ATTEMPTS) {
    return;
  }

  try {
    await restoreHighlights();
    restoreAttempts = 0; // Reset on success
  } catch (error) {
    console.error('Restore attempt failed:', error);
    restoreAttempts++;
    
    // Try again after a delay if we haven't reached max attempts
    if (restoreAttempts < MAX_RESTORE_ATTEMPTS) {
      setTimeout(attemptRestore, 1000 * restoreAttempts); // Increase delay with each attempt
    }
  }
}

// Update event listeners
document.addEventListener('DOMContentLoaded', () => {
  // Small delay to ensure DOM is fully loaded
  setTimeout(attemptRestore, 500);
});

// Also try to restore when the page is fully loaded
window.addEventListener('load', attemptRestore);

// Add mutation observer to detect dynamic content changes
const observer = new MutationObserver(debounce((mutations) => {
  // Only restore highlights if the mutations are relevant
  const shouldRestore = mutations.some(mutation => {
    // Skip style changes and highlight-related changes
    if (mutation.type === 'attributes') return false;
    if (mutation.target.classList?.contains('hp-highlight')) return false;
    
    // Check if any added/removed nodes are relevant
    const hasRelevantNodes = Array.from(mutation.addedNodes).some(node => {
      return node.nodeType === Node.ELEMENT_NODE &&
             !node.classList?.contains('hp-highlight');
    });
    
    return hasRelevantNodes;
  });

  if (shouldRestore && document.body) {
    attemptRestore();
  }
}, 1000));

// Start observing once the document body is available
if (document.body) {
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
} else {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    }
  });
}

// Text inside these elements is never highlighted
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'SVG']);

function isSkippedTextNode(node) {
  const parent = node.parentElement;
  if (!parent) return true;
  if (SKIP_TAGS.has(parent.tagName.toUpperCase())) return true;
  return Boolean(parent.closest('.hp-toolbar'));
}

// Wrap every text node piece inside the range in its own highlight span.
// One span per text node keeps the page structure intact: paragraphs, list items and
// table cells stay where they are instead of being moved into one inline element.
// Returns the number of spans created.
function wrapRange(range, color, timestamp) {
  const root = range.commonAncestorContainer;
  const segments = [];

  const addSegment = (node) => {
    if (isSkippedTextNode(node)) return;
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : node.length;
    if (end <= start) return;
    // Skip whitespace-only pieces, such as the line breaks between block elements
    if (!node.data.slice(start, end).trim()) return;
    segments.push({ node, start, end });
  };

  if (root.nodeType === Node.TEXT_NODE) {
    addSegment(root);
  } else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (range.intersectsNode(walker.currentNode)) addSegment(walker.currentNode);
    }
  }

  // Each segment is a different text node, so splitting one does not shift the offsets of another
  for (const { node, start, end } of segments) {
    let target = node;
    if (start > 0) target = target.splitText(start);
    if (end - start < target.length) target.splitText(end - start);

    const span = document.createElement('span');
    span.className = `hp-highlight hp-highlight-${color}`;
    span.dataset.hpId = timestamp;
    span.dataset.hpColor = color;
    target.parentNode.insertBefore(span, target);
    span.appendChild(target);
  }

  return segments.length;
}

function getHighlightParts(timestamp) {
  return Array.from(document.querySelectorAll(`.hp-highlight[data-hp-id="${CSS.escape(String(timestamp))}"]`));
}

function unwrapElement(el) {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  el.remove();
  parent.normalize();
}

function unwrapHighlight(timestamp) {
  getHighlightParts(timestamp).forEach(unwrapElement);
}

function changeHighlightColor(timestamp, color) {
  if (!COLORS.includes(color)) return;
  const parts = getHighlightParts(timestamp);
  if (!parts.length) return;

  parts.forEach(el => {
    el.classList.remove(...COLORS.map(c => `hp-highlight-${c}`));
    el.classList.add(`hp-highlight-${color}`);
    el.dataset.hpColor = color;
  });
  setCurrentColor(color);

  updatePageHighlights(
    list => list.map(h => (h.timestamp === timestamp ? { ...h, color } : h)),
    'changing highlight color'
  );
}

// How many characters of surrounding text are saved on each side of a highlight
const CONTEXT_LENGTH = 32;

// The page's text with whitespace removed, plus where each character came from.
// Whitespace is ignored because the saved text has line breaks between paragraphs
// that the page's text nodes do not contain.
function buildTextIndex() {
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    { acceptNode: node => (isSkippedTextNode(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }
  );

  let text = '';
  const positions = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const highlight = node.parentElement.closest('.hp-highlight');
    const data = node.data;
    for (let i = 0; i < data.length; i++) {
      if (!/\s/.test(data[i])) {
        text += data[i];
        positions.push({ node, offset: i, highlight });
      }
    }
  }
  return { text, positions };
}

// Text just before and after a highlight, and where it sits on the page (0 = top, 1 = bottom)
function getHighlightContext(timestamp) {
  const { text, positions } = buildTextIndex();
  const isPart = p => p.highlight?.dataset.hpId === timestamp;
  const start = positions.findIndex(isPart);
  if (start < 0) return {};
  let end = start;
  while (end < positions.length && isPart(positions[end])) end++;

  return {
    prefix: text.slice(Math.max(0, start - CONTEXT_LENGTH), start),
    suffix: text.slice(end, end + CONTEXT_LENGTH),
    position: text.length ? start / text.length : 0
  };
}

// Length of the shared ending of two strings
function sharedEnd(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}

// Length of the shared beginning of two strings
function sharedStart(a, b) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

// Find where a saved highlight belongs on the page. When the text appears more than once,
// pick the place whose surrounding text matches best, then the one closest to where it was.
function findTextRange(highlight) {
  const needle = highlight.text.replace(/\s+/g, '');
  if (!needle) return null;

  const { text, positions } = buildTextIndex();
  const prefix = highlight.prefix || '';
  const suffix = highlight.suffix || '';
  const hasPosition = typeof highlight.position === 'number';

  let best = null;
  let bestScore = -Infinity;
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
    const end = i + needle.length;

    // Skip places that are already highlighted
    let taken = false;
    for (let k = i; k < end; k++) {
      if (positions[k].highlight) { taken = true; break; }
    }
    if (taken) continue;

    // Context decides; distance from the saved position (always under 1) breaks ties
    const contextScore = prefix || suffix
      ? sharedEnd(prefix, text.slice(Math.max(0, i - prefix.length), i)) +
        sharedStart(suffix, text.slice(end, end + suffix.length))
      : 0;
    const distance = hasPosition ? Math.abs(i / text.length - highlight.position) : 0;
    const score = contextScore - distance;

    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
    // Old highlights saved without context keep the old behaviour: first free match
    if (!prefix && !suffix && !hasPosition) break;
  }
  if (best === null) return null;

  const first = positions[best];
  const last = positions[best + needle.length - 1];
  const range = document.createRange();
  range.setStart(first.node, first.offset);
  range.setEnd(last.node, last.offset + 1);
  return range;
}

// Run func only after calls stop for the given delay
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
})();
