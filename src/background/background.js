// Highlighter Plus service worker: owns the right-click menu and storage upgrades.
// Chrome runs this file as a service worker; Firefox loads shared/url.js itself (see scripts/build.mjs)
if (typeof importScripts === 'function') importScripts('../shared/url.js');

const CONTENT_FILES = ['shared/url.js', 'content/content.js'];

const COLORS = [
  { id: 'yellow', title: chrome.i18n.getMessage('colorYellow') },
  { id: 'green', title: chrome.i18n.getMessage('colorGreen') },
  { id: 'blue', title: chrome.i18n.getMessage('colorBlue') },
  { id: 'pink', title: chrome.i18n.getMessage('colorPink') },
  { id: 'purple', title: chrome.i18n.getMessage('colorPurple') },
  { id: 'strike', title: chrome.i18n.getMessage('colorStrike') }
];

const MENU_PREFIX = 'highlight-';

function logError(error, context = '') {
  console.error(`[HighlighterPlus Error]${context ? ` ${context}:` : ''}`, error);
}

function createContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'highlight-parent',
      title: chrome.i18n.getMessage('menuHighlight'),
      contexts: ['selection']
    });

    COLORS.forEach(color => {
      chrome.contextMenus.create({
        id: `${MENU_PREFIX}${color.id}`,
        parentId: 'highlight-parent',
        title: color.title,
        contexts: ['selection']
      });
    });
  });
}

// Highlights saved before 1.0.1 are stored under the full URL. Move them to the page key,
// merging pages that only differed by tracking parameters, section links or a trailing slash.
async function migrateStorageKeys() {
  const { pageHighlights } = await chrome.storage.local.get('pageHighlights');
  if (!pageHighlights) return;

  const migrated = {};
  for (const [url, highlights] of Object.entries(pageHighlights)) {
    const key = hpPageKey(url);
    const list = migrated[key] || (migrated[key] = []);
    for (const highlight of highlights || []) {
      if (!list.some(h => h.timestamp === highlight.timestamp)) list.push(highlight);
    }
  }
  await chrome.storage.local.set({ pageHighlights: migrated });
}

chrome.runtime.onInstalled.addListener(async (details) => {
  createContextMenus();
  if (details.reason === 'update') {
    try {
      await migrateStorageKeys();
    } catch (error) {
      logError(error, 'Storage migration failed');
    }
  }
});

// Ask the content script in a frame to highlight its selection.
// Without a color it uses the last color the user picked.
async function highlightInTab(tabId, frameId, color) {
  const message = { action: 'highlightSelection', color };
  const target = frameId === undefined ? {} : { frameId };
  try {
    await chrome.tabs.sendMessage(tabId, message, target);
  } catch (error) {
    // The page was open before the extension was installed: inject the content script and retry.
    try {
      await chrome.scripting.executeScript({
        target: frameId === undefined ? { tabId } : { tabId, frameIds: [frameId] },
        files: CONTENT_FILES
      });
      await chrome.tabs.sendMessage(tabId, message, target);
    } catch (retryError) {
      logError(retryError, 'Highlight failed');
    }
  }
}

// Right-click menu: highlight in the frame where the text was selected
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id || typeof info.menuItemId !== 'string') return;
  if (!info.menuItemId.startsWith(MENU_PREFIX)) return;

  const color = info.menuItemId.slice(MENU_PREFIX.length);
  if (!COLORS.some(c => c.id === color)) return;

  highlightInTab(tab.id, info.frameId ?? 0, color);
});

// Keyboard shortcut (Alt+Shift+H by default): highlight in the last color used.
// Only the top frame is targeted; the browser doesn't say which frame has the selection.
chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== 'highlight-selection' || !tab?.id) return;
  highlightInTab(tab.id, 0);
});
