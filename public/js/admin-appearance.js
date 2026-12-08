const appearanceForm = document.getElementById('appearance-form');
const appearanceFields = document.getElementById('appearance-fields');
const appearanceStatus = document.getElementById('appearance-status');
const appearanceReload = document.getElementById('appearance-reload');
const appearanceTextFields = [
  'title', 'description', 'button_text', 'button_url', 'banner_alt', 'banner2_alt', 'banner3_alt',
  'contact_email', 'contact_phone', 'contact_address', 'whatsapp_number', 'about_text', 'returns_text',
  'newsletter_title', 'newsletter_description', 'footer_note'
];
const appearanceEditors = {
  logo: createProductImageEditor(appearanceForm, { selector: '[data-logo-image]', title: 'Logo', width: 512, height: 512, minWidth: 128, minHeight: 128, transparent: true }),
  banner: createProductImageEditor(appearanceForm, { selector: '[data-banner-image]', title: 'Slide 1', width: 1600, height: 1000, minWidth: 800, minHeight: 500 }),
  banner2: createProductImageEditor(appearanceForm, { selector: '[data-banner2-image]', title: 'Slide 2 (optional)', width: 1600, height: 1000, minWidth: 800, minHeight: 500 }),
  banner3: createProductImageEditor(appearanceForm, { selector: '[data-banner3-image]', title: 'Slide 3 (optional)', width: 1600, height: 1000, minWidth: 800, minHeight: 500 }),
  paypal_qr: createProductImageEditor(appearanceForm, { selector: '[data-paypal-qr-image]', title: 'PayPal payment QR code', width: 512, height: 512, minWidth: 128, minHeight: 128, transparent: true }),
  alipay_qr: createProductImageEditor(appearanceForm, { selector: '[data-alipay-qr-image]', title: 'Alipay payment QR code', width: 512, height: 512, minWidth: 128, minHeight: 128, transparent: true }),
  lianlian_qr: createProductImageEditor(appearanceForm, { selector: '[data-lianlian-qr-image]', title: 'Lianlian payment QR code', width: 512, height: 512, minWidth: 128, minHeight: 128, transparent: true })
};
let appearanceRevision = null;
const appearanceImageKinds = Object.keys(appearanceEditors);
const appearanceListFields = ['footer_links', 'social_links', 'faqs'];

function addSettingsRow(field, item = {}) {
  const row = document.createElement('div');
  row.className = 'settings-row';
  const fields = field === 'faqs' ? [['question', 'Question', 200], ['answer', 'Answer', 3000]] : [['label', 'Label', 60], ['url', 'Link', 500]];
  for (const [key, label, max] of fields) {
    const element = document.createElement('label');
    element.textContent = label;
    const input = document.createElement(key === 'answer' ? 'textarea' : 'input');
    input.className = 'form-control';
    input.dataset.settingField = key;
    input.required = !(field === 'social_links' && key === 'url');
    input.maxLength = max;
    input.value = item[key] || '';
    if (key === 'url') input.placeholder = field === 'social_links' ? 'https://…' : '/contact.html or https://…';
    if (key === 'answer') input.rows = 3;
    element.append(input);
    row.append(element);
  }
  const actions = document.createElement('div');
  actions.className = 'settings-row-actions';
  for (const [label, action] of [
    ['Move up', () => { if (row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling); }],
    ['Remove', () => row.remove()]
  ]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'text-button';
    button.textContent = label;
    button.addEventListener('click', action);
    actions.append(button);
  }
  row.append(actions);
  appearanceForm.querySelector(`[data-settings-list="${field}"]`).append(row);
}

function displayAppearance(settings) {
  appearanceRevision = settings.revision;
  appearanceForm.elements.namedItem('payment_methods').value = settings.payment_methods.join('\n');
  for (const field of appearanceTextFields) appearanceForm.elements.namedItem(field).value = settings[field];
  for (const field of appearanceListFields) {
    appearanceForm.querySelector(`[data-settings-list="${field}"]`).replaceChildren();
    for (const item of settings[field]) addSettingsRow(field, item);
  }
  for (const kind of appearanceImageKinds) {
    appearanceEditors[kind].reset(settings[`${kind}_url`]);
    appearanceEditors[kind].fieldset.disabled = false;
    appearanceForm.elements.namedItem(`reset_${kind}`).checked = false;
  }
  applySiteSettings(settings);
}

async function loadAppearance() {
  appearanceStatus.textContent = 'Loading appearance…';
  appearanceFields.disabled = appearanceReload.disabled = true;
  appearanceRevision = null;
  try {
    displayAppearance(await API.get('/api/admin/site-settings'));
    appearanceStatus.textContent = '';
    appearanceFields.disabled = false;
  } catch (error) {
    appearanceStatus.textContent = error.message || 'Appearance could not be loaded. Try reloading.';
  } finally {
    appearanceReload.disabled = false;
  }
}

appearanceForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (appearanceFields.disabled || appearanceRevision === null) return;
  const payload = { revision: appearanceRevision };
  payload.payment_methods = appearanceForm.elements.namedItem('payment_methods').value.split('\n').map(value => value.trim()).filter(Boolean);
  for (const field of appearanceTextFields) payload[field] = appearanceForm.elements.namedItem(field).value;
  for (const field of appearanceListFields) {
    payload[field] = [...appearanceForm.querySelector(`[data-settings-list="${field}"]`).children].map(row =>
      Object.fromEntries([...row.querySelectorAll('[data-setting-field]')].map(input => [input.dataset.settingField, input.value])));
  }
  appearanceFields.disabled = appearanceReload.disabled = true;
  appearanceStatus.textContent = 'Saving appearance…';
  try {
    for (const kind of appearanceImageKinds) {
      if (appearanceForm.elements.namedItem(`reset_${kind}`).checked) payload[`${kind}_image`] = null;
      else {
        const image = await appearanceEditors[kind].encode();
        if (image) payload[`${kind}_image`] = image;
      }
    }
    displayAppearance(await API.put('/api/admin/site-settings', payload));
    appearanceStatus.textContent = 'Website settings saved. Refresh the website to see your changes.';
  } catch (error) {
    appearanceStatus.textContent = error.message || 'Appearance could not be saved. Try again.';
  } finally {
    appearanceFields.disabled = appearanceReload.disabled = false;
  }
});

for (const kind of appearanceImageKinds) {
  const editor = appearanceEditors[kind];
  const reset = appearanceForm.elements.namedItem(`reset_${kind}`);
  reset.addEventListener('change', () => { editor.fieldset.disabled = reset.checked; });
  editor.fieldset.addEventListener('change', () => { reset.checked = false; });
}
appearanceReload.addEventListener('click', loadAppearance);
appearanceForm.querySelectorAll('[data-add-setting]').forEach(button => {
  button.addEventListener('click', () => {
    const field = button.dataset.addSetting;
    const list = appearanceForm.querySelector(`[data-settings-list="${field}"]`);
    if (list.children.length >= (field === 'faqs' ? 20 : 12)) {
      appearanceStatus.textContent = 'This list has reached its limit.';
      return;
    }
    addSettingsRow(field);
    list.lastElementChild.querySelector('input').focus();
  });
});
