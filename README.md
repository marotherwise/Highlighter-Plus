# Highlighter Plus

Highlight text on any web page, and find it again when you come back.

![Highlighter Plus](store/promo-marquee-1400x560.png)

**[Get it on the Chrome Web Store](https://chromewebstore.google.com/detail/highlighter-plus/jacclkgeimefekmcpcefmbmiecdnbhaf)**

I made this because I wanted a highlighter that does one thing well. You select text and pick a color. When you come back to the page, your highlights are still there. There's no account and no sync, and nothing leaves your browser.

## See it in action

Highlight a line, refresh the page, and find it again in **All highlights**.

https://github.com/user-attachments/assets/45f398a9-5f56-4741-a1ad-c5e96a11704e

<p align="center">
  <a href="https://github.com/sponsors/marotherwise"><img src="docs/highlighter-plus-sponsor-clean.png" width="730" alt="Sponsor Highlighter Plus on GitHub"></a>
</p>

## What it does

| | |
|---|---|
| ![Selecting text shows a small toolbar with five colors and strikethrough](store/screenshot-1-highlight.png) | ![Right-clicking a highlight lets you recolor, copy or delete it](store/screenshot-2-edit.png) |
| **Select text, pick a color.** Five colors, or strike the text through. | **Right-click a highlight** to change its color, copy it or delete it. |
| ![The popup lists every highlight on the page](store/screenshot-3-popup.png) | ![The right-click menu has a Highlight submenu](store/screenshot-4-menu.png) |
| **Click the toolbar icon** to see every highlight on the page, and copy them all as Markdown. | **Right-click selected text**, or press `Alt+Shift+H` to use your last color. |

![The All highlights page lists every highlight from every page, with search and a color filter](store/screenshot-5-library.png)

**All highlights** (the link at the top of the popup) shows everything you've highlighted on every page. You can search it, filter by color, delete from it, and copy the lot as Markdown.

Highlights come back in the right place even when you open the page from a link with tracking parameters or a `#section` on the end.

## Shortcuts

- `Alt+Shift+H` highlights the selection in the last color you used
- `Esc` closes the toolbar

You can change the shortcut at `chrome://extensions/shortcuts`.

## Privacy

Your highlights are stored in your browser, on your device. The extension sends nothing anywhere. The Feedback link opens a form on the website, and that message goes to me by email only if you send it. The full details are in the [privacy policy](https://marotherwise.github.io/Highlighter-Plus/privacy-policy.html).

## Permissions

It asks for as little as it can:

- `storage` to save your highlights
- `activeTab` to read the current page's address and title when you open the popup
- `scripting` to start the highlighter on tabs that were already open when you installed it
- `contextMenus` for the **Highlight** item in the right-click menu
- A content script on all sites, so you can highlight on any page

Some pages don't allow extensions at all, such as the Chrome Web Store and `chrome://` pages.

## Run it from source

The extension lives in [`src/`](src). It's plain JavaScript with no build step.

1. Open `chrome://extensions` and turn on **Developer mode**
2. Click **Load unpacked** and pick the `src` folder
3. After you change something, hit the reload icon on the extension card and refresh the page

It needs Chrome 102 or newer, and it also works in Edge, Brave and Opera.

The store images in [`store/`](store) are rendered from the real extension code. The pages that build them are in [`store/scenes/`](store/scenes).

## Help

- Read the [FAQ](docs/FAQ.md)
- Report a bug on [GitHub Issues](https://github.com/marotherwise/Highlighter-Plus/issues)
- Or email me at omar.alhami@outlook.com

## Changelog

**1.2.0**
- New All highlights page: every highlight from every page, with search, a color filter and Markdown export
- Deleting a highlight anywhere removes it from any open tab of that page too
- Highlights now remember the page title
- A small "Rate it" note in the popup after your tenth highlight. Close it once and it's gone for good

**1.1.0**
- New look for the toolbar and popup, with dark mode
- Strikethrough, in the toolbar, the right-click menu and Markdown export
- `Alt+Shift+H` shortcut, using your last color
- Copy all of a page's highlights as Markdown from the popup
- `Esc` closes the toolbar, and the toolbar closes when you scroll and stays inside the window
- Page styles can no longer change how the toolbar looks
- Screen reader labels on every button

**1.0.1**
- New highlights no longer disappear if the page changes while they save
- Several quick highlights in a row are all kept
- Sites with their own `highlight` class are no longer broken
- Change a highlight's color from its right-click toolbar
- Repeated words are restored in the right place
- Links with tracking parameters, a `#section` or a trailing slash open the same highlights
- The colors in the right-click menu now work
- Highlights across several paragraphs no longer break the layout and survive a reload

**1.0.0**
- First release: highlights in several colors, saved on your device

## License

MIT

---

Made by mar (Omar Alhami).
