// Lets the feedback page run on the website with the same code as the extension pages.
// The extension opens it with ?lang=<browser language>&v=<extension version>.

const params = new URLSearchParams(location.search);

function pickLanguage() {
  const wanted = [params.get('lang'), ...navigator.languages].filter(Boolean);
  for (const tag of wanted) {
    const parts = tag.replace('-', '_').split('_');
    const full = parts[1] ? `${parts[0]}_${parts[1].toUpperCase()}` : parts[0];
    if (MESSAGES[full]) return full;
    if (MESSAGES[parts[0]]) return parts[0];
    const sameLanguage = Object.keys(MESSAGES).find(code => code.split('_')[0] === parts[0]);
    if (sameLanguage) return sameLanguage;
  }
  return 'en';
}

const language = pickLanguage();
const version = /^[\d.]+$/.test(params.get('v') || '') ? params.get('v') : 'unknown';

function t(key, ...subs) {
  const text = MESSAGES[language][key] ?? MESSAGES.en[key] ?? key;
  return text.replace(/\$(\d)/g, (_, n) => subs[n - 1] ?? '');
}

// $1, $2 … are replaced by the given elements, so no translated text is parsed as HTML
function fillWithElements(target, key, ...elements) {
  const markers = elements.map((_, i) => `\u0001${i}\u0001`);
  const parts = t(key, ...markers).split(/\u0001(\d+)\u0001/);
  target.replaceChildren(...parts.map((part, i) => (i % 2 ? elements[Number(part)] : document.createTextNode(part))));
}

function translatePage() {
  document.documentElement.lang = language.replace('_', '-');
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-attr]').forEach(el => {
    for (const pair of el.dataset.i18nAttr.split(/\s+/)) {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    }
  });
}
