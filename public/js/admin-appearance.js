const appearanceForm = document.getElementById('appearance-form');
const appearanceFields = document.getElementById('appearance-fields');
const appearanceStatus = document.getElementById('appearance-status');
const appearanceReload = document.getElementById('appearance-reload');
const appearanceTextFields = ['title', 'description', 'button_text', 'button_url', 'banner_alt'];
const appearanceEditors = {
  logo: createProductImageEditor(appearanceForm, { selector: '[data-logo-image]', title: 'Logo', width: 512, height: 512, minWidth: 128, minHeight: 128, transparent: true }),
  banner: createProductImageEditor(appearanceForm, { selector: '[data-banner-image]', title: 'Homepage banner', width: 1600, height: 1000, minWidth: 800, minHeight: 500 })
};
let appearanceRevision = null;

function displayAppearance(settings) {
  appearanceRevision = settings.revision;
  for (const field of appearanceTextFields) appearanceForm.elements.namedItem(field).value = settings[field];
  for (const kind of ['logo', 'banner']) {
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
  for (const field of appearanceTextFields) payload[field] = appearanceForm.elements.namedItem(field).value;
  appearanceFields.disabled = appearanceReload.disabled = true;
  appearanceStatus.textContent = 'Saving appearance…';
  try {
    for (const kind of ['logo', 'banner']) {
      if (appearanceForm.elements.namedItem(`reset_${kind}`).checked) payload[`${kind}_image`] = null;
      else {
        const image = await appearanceEditors[kind].encode();
        if (image) payload[`${kind}_image`] = image;
      }
    }
    displayAppearance(await API.put('/api/admin/site-settings', payload));
    appearanceStatus.textContent = 'Appearance saved. Refresh the website to see your changes.';
  } catch (error) {
    appearanceStatus.textContent = error.message || 'Appearance could not be saved. Try again.';
  } finally {
    appearanceFields.disabled = appearanceReload.disabled = false;
  }
});

for (const kind of ['logo', 'banner']) {
  const editor = appearanceEditors[kind];
  const reset = appearanceForm.elements.namedItem(`reset_${kind}`);
  reset.addEventListener('change', () => { editor.fieldset.disabled = reset.checked; });
  editor.fieldset.addEventListener('change', () => { reset.checked = false; });
}
appearanceReload.addEventListener('click', loadAppearance);
