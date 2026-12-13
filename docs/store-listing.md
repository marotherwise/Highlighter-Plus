# Chrome Web Store submission sheet: Highlighter Plus v1.2.0

Copy each field into the Developer Dashboard as written. Every claim here matches `src/manifest.json` and `privacy-policy.html`. If you change one, change the others.

## Package

- Zip the **contents** of `src/` (so `manifest.json` is at the zip root). Do not zip the `src` folder itself, and do not include `docs/`, `.git`, or the `key` / `update_url` fields.
- Before uploading, load `src/` unpacked in Chrome and test: highlight, recolor, strikethrough, delete, right-click menu, Alt+Shift+H, popup list, Copy as Markdown, All highlights page (search, color filter, delete, copy), Rate it note after 10 highlights, feedback send.

## Store listing tab

**Name:** Highlighter Plus

**Summary (from manifest, 125 chars):**
Highlight text on any web page in five colors or strikethrough. Highlights stay on your device and return when you come back.

**Category:** Productivity (Tools also fits)

**Language:** English

**Description:**

```
Highlight text on any web page and find it again when you come back.

Select text and a small toolbar appears. Pick a color, or strike the text through. Your highlights are saved on your device and come back the next time you open the page.

FEATURES
• Five highlight colors: yellow, green, blue, pink and purple
• Strikethrough, for text you want to mark as wrong or done
• Right-click a highlight to change its color, copy it or delete it
• Right-click selected text and choose Highlight
• Keyboard shortcut: Alt+Shift+H highlights the selection in your last color
• The toolbar icon shows every highlight on the current page
• Copy all highlights on a page as Markdown, with the page title and link
• All highlights: every highlight from every page in one place, with search and a color filter
• Light and dark mode

PRIVACY
Your highlights are stored only in your browser on your device. There is no account, no sync, no analytics and no tracking. The extension sends nothing anywhere, except a feedback message when you choose to send one from the feedback page.

PERMISSIONS
• Storage: save your highlights on your device
• Active tab: read the current page's address and title when you open the popup
• Scripting: start the highlighter on pages that were open before you installed it
• Context menus: add Highlight to the right-click menu
• Runs on all sites: so you can highlight on any web page

Some pages don't allow extensions, such as the Chrome Web Store and chrome:// pages. Highlights can't be added there.
```

**Images (ready in `store/`):**
- Store icon 128×128: `src/icons/icon128.png`
- Screenshots, 1280×800, upload in this order: `screenshot-1-highlight.png`, `screenshot-2-edit.png`, `screenshot-3-popup.png`, `screenshot-5-library.png`, `screenshot-4-menu.png`
- Small promo tile 440×280: `promo-small-440x280.png`
- Marquee 1400×560 (optional): `promo-marquee-1400x560.png`
- All screenshots run the real content script and popup. Only the browser frame and the browser's own right-click menu are drawn. To re-render after a UI change, serve the repo root on port 8770 and load the pages in `store/scenes/`.

**Official URL / Homepage:** https://github.com/marotherwise/Highlighter-Plus

**Support URL:** https://github.com/marotherwise/Highlighter-Plus/issues

## Privacy practices tab

**Single purpose:**
Highlight text on web pages and keep those highlights on the user's device so they reappear when the user returns to the page.

**Permission justifications:**

- **storage:** Saves the user's highlights (text, color, page title, short surrounding text used to find them again, and date), the last color used, and whether the rating prompt was answered, in local extension storage on the device.
- **activeTab:** When the user opens the popup, reads the current tab's URL and title to list that page's highlights and to include the title in the Copy as Markdown export.
- **scripting:** Injects the extension's own bundled content script into a tab that was already open before install or update, so highlighting works there without a reload. No remote code.
- **contextMenus:** Adds a "Highlight" item (five colors and strikethrough) to the right-click menu for selected text.
- **Host permission (content script on `<all_urls>`):** The highlighter must run on whatever page the user reads so they can select text and see their saved highlights restored. The script only reads the user's selection and the text around saved highlights. Page content is never sent anywhere.

**Remote code:** No, I am not using remote code. (All JavaScript is in the package. The feedback page sends a form POST to formsubmit.co; that is data, not code.)

**Data usage, tick these:**
- **Personally identifiable information:** Yes (name and email address, only if the user types them into the optional fields of the feedback form)
- **Personal communications:** Yes (the feedback message the user writes and chooses to send)
- **Website content:** Yes (the text the user highlights, stored only on the device)
- Everything else (health, financial, authentication, location, web history, user activity): No

Note on website content and web history: highlights are keyed by page address and stored only locally. Google counts locally stored data too, so declare website content. It is never transmitted.

**Certify all three:**
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://marotherwise.github.io/Highlighter-Plus/privacy-policy.html
(GitHub Pages serves `docs/` from `master`. Push the updated `docs/privacy-policy.html` before you submit, or the live page will be the old one.)

## Distribution tab

- Visibility: Public
- Regions: All
- Pricing: Free, no in-app purchases

## Account tab (one time)

- Developer contact email verified
- Trader / non-trader declaration completed (non-trader if you don't earn money from it)

## Before you press Submit

- [ ] FormSubmit activated (send one test from the feedback page, click the link in the email to omar.alhami@outlook.com)
- [ ] Updated `docs/` pushed so the live privacy policy is v1.2.0
- [ ] Tested unpacked in Chrome 102 or newer
- [ ] Screenshots and promo tile uploaded
- [ ] Every field above pasted; permission justifications filled for all four permissions and the host access
