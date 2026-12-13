# 🎨 Highlighter Plus

> A simple, powerful Chrome extension to highlight text in multiple colors while you read.

![image](https://github.com/user-attachments/assets/d9dadfd0-9b57-44ea-af0d-8f9821f52966)

🛍️ [it's Live on Chrome Store!](https://chromewebstore.google.com/detail/highlighter-plus/jacclkgeimefekmcpcefmbmiecdnbhaf)

## Features

-  5 highlight colors: Yellow, Green, Blue, Pink, Purple  
-  Strikethrough, to cross out text instead of highlighting it  
-  Floating color toolbar when you select text  
-  Right-click selected text and choose **Highlight** to pick a color  
-  Right-click a highlight to change its color, copy its text or delete it  
-  Toolbar popup lists the highlights on the current page and copies them as Markdown  
-  Keyboard shortcut `Alt+Shift+H` highlights the selection in your last color  
-  Highlights save locally and come back in the same place when you revisit the page, even from a link with tracking parameters or a `#section`  
-  Privacy-focused, no tracking  

## Perfect for

Students, pros, researchers, writers, or anyone who likes organizing info.

## How to Use

1. Install from Chrome Web Store  
2. Select text on any page  
3. Pick a color from the toolbar that appears under the selection  
4. To change the color of a highlight, copy it or delete it, right-click it and use the small toolbar that appears  
5. Click anywhere else on the page, or press `Esc`, to close a toolbar  

## Keyboard Shortcuts

- `Alt+Shift+H`: highlight the selected text in the last color you used  
- `Esc`: close the toolbar  

You can change the shortcut at `chrome://extensions/shortcuts`.  

## Development

The extension source is in [`src/`](src). To run it locally:

1. Open `chrome://extensions` and turn on **Developer mode**
2. Click **Load unpacked** and pick the `src` folder
3. After a code change, click the reload icon on the extension card and refresh the page

## Tech & Permissions

- Manifest V3, works on Chrome 102+ and Chromium browsers (Edge, Brave, Opera)  
- Permissions:  
  - `storage`: save highlights on your device  
  - `activeTab`: read the current tab's address and title when you open the popup, so it shows that page's highlights  
  - `scripting`: start the highlighter on a page that was already open when the extension was installed  
  - `contextMenus`: add **Highlight** to the right-click menu  
  - Content script on all sites: so you can highlight on any page  

## Privacy

All highlights stay on your device. The extension sends nothing anywhere, except a feedback message when you choose to send one from the feedback page. See the [privacy policy](https://marotherwise.github.io/Highlighter-Plus/privacy-policy.html).

## Support

1. Check the [FAQ](docs/FAQ.md)  
2. Report bugs: [GitHub Issues](https://github.com/marotherwise/Highlighter-Plus/issues)  
3. Contact: omar.alhami@outlook.com  

## Version History

- v1.1.0: Redesigned toolbar and popup, with dark mode; the toolbar is isolated from page styles; Strikethrough option (the **S** button), also in the right-click menu and Markdown export; Keyboard shortcut (`Alt+Shift+H`) in your last color; `Esc` closes the toolbar; "Copy as Markdown" in the popup; toolbars stay inside the window and close on scroll; screen reader labels on all buttons  
- v1.0.1: New highlights no longer vanish if the page changes while they save, and quick highlights in a row are all kept; No longer changes or removes a site's own elements that use the class `highlight`; change a highlight's color from its right-click toolbar; highlights of repeated words come back in the right place; links with tracking parameters, `#section` or a trailing slash now open the same page's highlights; right-click menu colors now highlight the selection; highlights that span several paragraphs no longer break the page layout and now come back after a reload; fixed errors when the script was injected twice; removed dead code  
- v1.0.0: Initial release with multi-color highlights and local saving  

## License

MIT License

<div align="center">

Made with ❤️ by mar (Omar Alhami)  
> Built with curiosity, caffeine, and late nights.  
Join the [Mar Terminal community](https://discord.gg/marx)

</div>
