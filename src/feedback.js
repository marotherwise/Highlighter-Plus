// Feedback page: checks the form, then sends it to the developer through FormSubmit
// (https://formsubmit.co), which emails it on. If sending fails, the user can open
// the message in their own email app instead.

const SUPPORT_EMAIL = 'omar.alhami@outlook.com';
const SUBJECT = 'Highlighter Plus Feedback';
const FORMSUBMIT_URL = `https://formsubmit.co/ajax/${SUPPORT_EMAIL}`;

document.addEventListener('DOMContentLoaded', () => {
  translatePage();
  document.querySelectorAll('[data-stars]').forEach(label => {
    const text = t('starsOutOfFive', label.dataset.stars);
    label.title = text;
    label.setAttribute('aria-label', text);
  });
  // Messages with links in them: the links keep their address, only their text is translated
  const note = document.getElementById('feedbackNote');
  const [formsubmitLink, policyLink] = note.querySelectorAll('a');
  fillWithElements(note, 'feedbackNote', formsubmitLink, policyLink);
  const sendErrorText = document.getElementById('sendError');
  fillWithElements(sendErrorText, 'sendFailed', document.getElementById('mailFallback'));

  const form = document.getElementById('feedbackForm');
  const done = document.getElementById('successMessage');
  const sendButton = document.getElementById('sendButton');
  const sendError = document.getElementById('sendError');
  const mailFallback = document.getElementById('mailFallback');
  const sendAnother = document.getElementById('sendAnother');

  const fields = {
    rating: document.getElementById('ratingField'),
    category: document.getElementById('categoryField'),
    message: document.getElementById('messageField'),
    email: document.getElementById('emailField')
  };

  function readForm() {
    return {
      rating: form.querySelector('input[name="rating"]:checked')?.value || '',
      category: document.getElementById('category').value,
      message: document.getElementById('message').value.trim(),
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim()
    };
  }

  const looksLikeEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  // Mark missing or wrong fields and move focus to the first one
  function validate(feedback) {
    const invalid = {
      rating: !feedback.rating,
      category: !feedback.category,
      message: !feedback.message,
      email: Boolean(feedback.email) && !looksLikeEmail(feedback.email)
    };
    for (const [key, isInvalid] of Object.entries(invalid)) {
      fields[key].classList.toggle('invalid', isInvalid);
    }
    const first = Object.keys(invalid).find(key => invalid[key]);
    if (first) {
      const focusTarget = first === 'rating'
        ? form.querySelector('input[name="rating"]')
        : fields[first].querySelector('select, textarea, input');
      focusTarget?.focus();
      return false;
    }
    return true;
  }

  // Clear a field's error as soon as it is fixed
  form.addEventListener('input', () => {
    const feedback = readForm();
    if (feedback.rating) fields.rating.classList.remove('invalid');
    if (feedback.category) fields.category.classList.remove('invalid');
    if (feedback.message) fields.message.classList.remove('invalid');
    if (!feedback.email || looksLikeEmail(feedback.email)) fields.email.classList.remove('invalid');
  });

  function emailBody(feedback) {
    return [
      `Rating: ${feedback.rating}/5`,
      `Type: ${feedback.category}`,
      '',
      feedback.message,
      '',
      `Name: ${feedback.name || '(not given)'}`,
      `Reply to: ${feedback.email || '(not given)'}`,
      `Version: ${chrome.runtime.getManifest().version}`
    ].join('\n');
  }

  async function sendFeedback(feedback) {
    const payload = {
      _subject: `${SUBJECT}: ${feedback.category}`,
      _template: 'table',
      _captcha: 'false',
      Rating: `${feedback.rating}/5`,
      Type: feedback.category,
      Message: feedback.message,
      Name: feedback.name || '(not given)',
      Version: chrome.runtime.getManifest().version
    };
    // FormSubmit uses the "email" field as the reply-to address
    if (feedback.email) payload.email = feedback.email;

    const response = await fetch(FORMSUBMIT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || String(result.success) !== 'true') {
      throw new Error(result.message || `HTTP ${response.status}`);
    }
  }

  // Firefox asks the user before an extension sends personal data. Chrome builds have no
  // data_collection_permissions in the manifest, so they skip this.
  async function allowedToSend(feedback) {
    const gecko = chrome.runtime.getManifest().browser_specific_settings?.gecko;
    if (!gecko?.data_collection_permissions) return true;
    const kinds = ['personalCommunications'];
    if (feedback.name || feedback.email) kinds.push('personallyIdentifyingInfo');
    try {
      return await chrome.permissions.request({ data_collection: kinds });
    } catch {
      return true; // Firefox before 140 has no data collection permissions
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const feedback = readForm();
    if (!validate(feedback)) return;
    // Must be the first await, while the click still counts as a user action
    if (!(await allowedToSend(feedback))) {
      sendError.hidden = false;
      return;
    }

    sendError.hidden = true;
    sendButton.disabled = true;
    sendButton.textContent = t('sending');
    try {
      await sendFeedback(feedback);
      form.reset();
      form.classList.add('hidden');
      done.classList.add('shown');
    } catch (error) {
      console.error('Error sending feedback:', error);
      sendError.hidden = false;
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = t('sendFeedback');
    }
  });

  // If sending failed, open the same message in the user's email app
  mailFallback.addEventListener('click', () => {
    const body = emailBody(readForm());
    window.location.href =
      `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
  });

  sendAnother.addEventListener('click', () => {
    done.classList.remove('shown');
    form.classList.remove('hidden');
  });
});
