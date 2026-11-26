function applySiteSettings(settings) {
  for (const icon of document.querySelectorAll('.nav-brand-icon')) {
    icon.classList.toggle('has-site-logo', Boolean(settings.logo_url));
    if (!settings.logo_url) {
      icon.textContent = 'F';
      continue;
    }
    const image = document.createElement('img');
    image.src = imageAssetURL(settings.logo_url);
    image.alt = '';
    image.width = image.height = 40;
    icon.replaceChildren(image);
  }
  const image = document.querySelector('[data-site-banner]');
  if (image) {
    image.src = imageAssetURL(settings.banner_url);
    image.alt = settings.banner_alt;
  }
  for (const field of ['title', 'description', 'button_text']) {
    const element = document.querySelector(`[data-site-${field.replaceAll('_', '-')}]`);
    if (element) element.textContent = settings[field];
  }
  const button = document.querySelector('[data-site-button]');
  if (button) button.href = settings.button_url;
}

API.get('/api/site-settings').then(applySiteSettings).catch(error => console.error('Could not load website appearance', error));
