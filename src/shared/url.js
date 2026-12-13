// Turns a page URL into the key highlights are stored under, so the same page
// is recognised when it is opened with tracking parameters, a section link or a trailing slash.
// Loaded by the content script, the popup and the service worker.
(() => {
  if (globalThis.hpPageKey) return;

  // Query parameters that only track where a visit came from
  const TRACKING_PARAMS = new Set([
    'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'twclid', 'ttclid',
    'igshid', 'mc_cid', 'mc_eid', '_ga', '_gl', 'ref_src', 'ref_url', 'si', 'spm'
  ]);

  globalThis.hpPageKey = function hpPageKey(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return href;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return href;

    // Keep hash routes used by single-page apps (#/inbox, #!/page); drop section links (#intro)
    if (!/^#!?\//.test(url.hash)) url.hash = '';

    for (const name of [...url.searchParams.keys()]) {
      if (name.toLowerCase().startsWith('utm_') || TRACKING_PARAMS.has(name.toLowerCase())) {
        url.searchParams.delete(name);
      }
    }
    url.searchParams.sort();

    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      url.pathname = url.pathname.replace(/\/+$/, '');
    }
    url.hostname = url.hostname.toLowerCase();

    return url.toString();
  };
})();
