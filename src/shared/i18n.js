// Translations. Text lives in _locales/<language>/messages.json; the browser picks the
// language that matches its own and falls back to English.

// A translated message, with $1, $2 … filled in
function t(key, ...subs) {
  return chrome.i18n.getMessage(key, subs.map(String)) || key;
}

// "1 highlight" or "5 highlights": keys come in pairs ending in One and Other
const pluralRules = new Intl.PluralRules(chrome.i18n.getUILanguage());
function tCount(key, n) {
  return t(`${key}${pluralRules.select(n) === 'one' ? 'One' : 'Other'}`, n);
}

// Fill a message that has links or buttons in it. $1, $2 … are replaced by the given elements,
// so no translated text is ever parsed as HTML.
function fillWithElements(target, key, ...elements) {
  const markers = elements.map((_, i) => `\u0001${i}\u0001`);
  const parts = t(key, ...markers).split(/\u0001(\d+)\u0001/);
  target.replaceChildren(...parts.map((part, i) => (i % 2 ? elements[Number(part)] : document.createTextNode(part))));
}

// Translate a page: data-i18n sets the text, data-i18n-attr="placeholder:key title:key" sets attributes
function translatePage(root = document) {
  if (root === document) {
    document.documentElement.lang = chrome.i18n.getUILanguage();
    document.documentElement.dir = chrome.i18n.getMessage('@@bidi_dir') || 'ltr';
  }
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    for (const pair of el.dataset.i18nAttr.split(/\s+/)) {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    }
  });
}
