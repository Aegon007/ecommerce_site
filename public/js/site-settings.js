function applyBrandSettings(settings) {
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

let bannerTimer;
const inquiryEnvelopeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></svg>';

function renderSiteLinks(container, links) {
  container.replaceChildren();
  for (const item of links) {
    const link = document.createElement(item.url ? 'a' : 'span');
    link.textContent = item.label;
    if (item.icon === 'envelope') {
      link.classList.add('footer-inquiry-link');
      link.insertAdjacentHTML('beforeend', inquiryEnvelopeIcon);
    }
    if (item.url) link.href = item.url;
    if (item.url.startsWith('https://')) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    container.append(link);
  }
}

function mountPublicLayout() {
  const header = document.querySelector('[data-site-header]');
  if (header) header.innerHTML = `
    <div class="container fly-nav">
      <a href="/" class="nav-brand" aria-label="Freeflyice home"><span class="nav-brand-icon">F</span><span>Freeflyice</span></a>
      <nav class="fly-nav-links" aria-label="Main navigation"><a href="/products.html">Products</a><a href="/#new-arrivals">New Release</a><a href="/#newsletter">Newsletters</a><a href="/info.html?page=faq">FAQ</a></nav>
      <div class="fly-nav-actions">
        <a class="icon-link" href="/products.html#search-input" aria-label="Search products" title="Search products"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></a>
        <a class="icon-link" href="/contact.html" aria-label="Send an inquiry" title="Send an inquiry"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></svg></a>
        <a class="icon-link" href="/membership.html" aria-label="Membership registration" title="Membership registration — coming soon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="9" cy="7" r="3.5"/><path d="M2.5 21v-2a6.5 6.5 0 0 1 13 0v2M19 9v8m-4-4h8"/></svg></a>
      </div>
    </div>`;
  const footer = document.querySelector('[data-site-footer]');
  if (!footer) return;
  footer.innerHTML = `
    <div class="container footer-columns">
      <div class="footer-connect" id="newsletter">
        <h2 data-newsletter-title>New discoveries, straight to your inbox.</h2>
        <p data-newsletter-description>Sign up for product news and new arrivals.</p>
        <form class="newsletter-form">
          <label class="sr-only" for="newsletter-email">Your email address</label>
          <div class="newsletter-input"><input id="newsletter-email" name="email" type="email" autocomplete="email" placeholder="Your email address" maxlength="254" required /><button type="submit">Sign up <span aria-hidden="true">↗</span></button></div>
          <label class="newsletter-consent"><input type="checkbox" name="consent" required /> I'd like to receive product news by email.</label>
          <label class="newsletter-trap" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off" /></label>
          <p class="newsletter-status" role="status"></p>
        </form>
        <h3>Contact Freeflyice</h3><div data-footer-contact class="footer-link-list"><a class="footer-inquiry-link" href="/contact.html">Send an inquiry ${inquiryEnvelopeIcon}</a></div>
      </div>
      <div class="footer-directory">
        <div class="footer-about"><h3>About Freeflyice</h3><nav class="footer-link-list" data-footer-links aria-label="About Freeflyice"></nav></div>
        <div class="footer-payment"><h3>Payment</h3><div class="footer-payments" data-footer-payments aria-label="Payment options"></div></div>
        <div class="footer-social"><h3>Social</h3><nav class="footer-link-list" data-social-links aria-label="Social media"></nav></div>
      </div>
    </div>
    <dialog class="payment-dialog" data-payment-dialog aria-labelledby="payment-dialog-title"><button class="payment-dialog-close" type="button" data-payment-close aria-label="Close payment QR code">×</button><h2 id="payment-dialog-title" data-payment-title></h2><img data-payment-qr alt="" width="512" height="512"/><p data-payment-message></p></dialog>
    <div class="container footer-bottom"><span>© ${new Date().getFullYear()} Freeflyice</span><span data-footer-note></span><a href="/admin.html">Admin ↗</a></div>`;
  const paymentDialog = footer.querySelector('[data-payment-dialog]');
  paymentDialog.querySelector('[data-payment-close]').addEventListener('click', () => paymentDialog.close());
  paymentDialog.addEventListener('click', event => { if (event.target === paymentDialog) paymentDialog.close(); });
  footer.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = 'Saving your subscription…';
    try {
      const data = await API.post('/api/newsletter', { email: form.elements.email.value, consent: form.elements.consent.checked, website: form.elements.website.value });
      status.textContent = data.message;
      form.reset();
    } catch (error) { status.textContent = error.message || 'Please try again.'; }
    finally { button.disabled = false; }
  });
}

function applyBannerSlides(settings) {
  const hero = document.querySelector('.scene-hero');
  if (!hero) return;
  clearInterval(bannerTimer);
  const slides = ['banner', 'banner2', 'banner3'].filter(kind => settings[`${kind}_url`]);
  const images = hero.querySelector('.hero-slides');
  images.replaceChildren();
  for (const [index, kind] of slides.entries()) {
    const image = document.createElement('img');
    image.src = imageAssetURL(settings[`${kind}_url`]);
    image.alt = settings[`${kind}_alt`] || 'Freeflyice product collection';
    image.width = 1600;
    image.height = 1000;
    image.hidden = index !== 0;
    if (index === 0) image.dataset.siteBanner = '';
    image.loading = index ? 'lazy' : 'eager';
    images.append(image);
  }
  hero.querySelector('.hero-controls').hidden = slides.length < 2;
  let index = 0;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const counter = hero.querySelector('[data-slide-count]');
  const play = hero.querySelector('[data-slide-play]');
  const show = offset => {
    index = (index + offset + slides.length) % slides.length;
    [...images.children].forEach((image, position) => { image.hidden = position !== index; });
    counter.textContent = `${index + 1} / ${slides.length}`;
  };
  const updatePlay = () => { play.textContent = playing ? 'Pause' : 'Play'; play.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow'); };
  hero.querySelector('[data-slide-prev]').onclick = () => show(-1);
  hero.querySelector('[data-slide-next]').onclick = () => show(1);
  play.onclick = () => { playing = !playing; updatePlay(); };
  show(0);
  updatePlay();
  if (slides.length > 1) bannerTimer = setInterval(() => {
    if (playing && !document.hidden && !hero.matches(':hover, :focus-within')) show(1);
  }, 6000);
}

function applySiteSettings(settings) {
  applyBrandSettings(settings);
  applyBannerSlides(settings);
  const footer = document.querySelector('[data-site-footer]');
  if (footer) {
    footer.querySelector('[data-newsletter-title]').textContent = settings.newsletter_title || 'New discoveries, straight to your inbox.';
    footer.querySelector('[data-newsletter-description]').textContent = settings.newsletter_description;
    footer.querySelector('[data-footer-note]').textContent = settings.footer_note;
    renderSiteLinks(footer.querySelector('[data-footer-links]'), settings.footer_links);
    renderSiteLinks(footer.querySelector('[data-social-links]'), settings.social_links);
    const social = footer.querySelector('.footer-social');
    social.hidden = !settings.social_links.length;
    const paymentColumn = footer.querySelector('.footer-payment');
    paymentColumn.hidden = !settings.payment_methods.length;
    const payments = footer.querySelector('[data-footer-payments]');
    payments.replaceChildren();
    payments.hidden = !settings.payment_methods.length;
    for (const label of settings.payment_methods) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'payment-row';
      row.setAttribute('aria-label', `View ${label} payment QR code`);
      const name = document.createElement('span');
      name.textContent = label;
      row.append(name);
      const logo = { paypal: 'paypal.svg', alipay: 'alipay.svg', lianlian: 'lianlian.png' }[label.trim().toLowerCase()];
      if (logo) {
        const image = document.createElement('img');
        image.src = `/images/payment-logos/${logo}`;
        image.alt = '';
        image.width = image.height = 24;
        image.loading = 'lazy';
        row.append(image);
      }
      row.addEventListener('click', () => {
        const dialog = footer.querySelector('[data-payment-dialog]');
        const code = { paypal: settings.paypal_qr_url, alipay: settings.alipay_qr_url, lianlian: settings.lianlian_qr_url }[label.trim().toLowerCase()];
        dialog.querySelector('[data-payment-title]').textContent = label;
        const qrImage = dialog.querySelector('[data-payment-qr]');
        qrImage.hidden = !code;
        if (code) { qrImage.src = imageAssetURL(code); qrImage.alt = `${label} payment QR code`; }
        else qrImage.removeAttribute('src');
        const message = dialog.querySelector('[data-payment-message]');
        message.textContent = code ? 'Scan this QR code with the corresponding payment app.' : 'QR code is not available yet. Please contact us for payment details.';
        dialog.showModal();
      });
      payments.append(row);
    }
    const contacts = [{ label: 'Send an inquiry', url: '/contact.html', icon: 'envelope' }];
    if (settings.whatsapp_number) contacts.push({ label: 'WhatsApp ↗', url: 'https://wa.me/' + settings.whatsapp_number.replace('+', '') });
    if (settings.contact_email) contacts.push({ label: settings.contact_email, url: 'mailto:' + encodeURIComponent(settings.contact_email).replace('%40', '@') });
    if (settings.contact_phone) contacts.push({ label: settings.contact_phone, url: 'tel:' + settings.contact_phone.replace(/[^+\d]/g, '') });
    const contact = footer.querySelector('[data-footer-contact]');
    renderSiteLinks(contact, contacts);
    if (settings.contact_address) {
      const address = document.createElement('p');
      address.textContent = settings.contact_address;
      contact.append(address);
    }
  }
  const info = document.querySelector('[data-info-content]');
  if (info) {
    if (new URLSearchParams(location.search).get('page') === 'faq') {
      document.querySelector('[data-info-title]').textContent = 'Frequently asked questions';
      info.replaceChildren();
      for (const item of settings.faqs) {
        const details = document.createElement('details');
        const question = document.createElement('summary');
        const answer = document.createElement('p');
        question.textContent = item.question;
        answer.textContent = item.answer;
        details.append(question, answer);
        info.append(details);
      }
    } else if (new URLSearchParams(location.search).get('page') === 'returns') {
      document.querySelector('[data-info-title]').textContent = 'Refund/Return Policy';
      info.textContent = settings.returns_text || 'Please contact our team for the current refund and return policy.';
    } else info.textContent = settings.about_text || 'Explore our product collection or get in touch with a product or sourcing question.';
  }
}

mountPublicLayout();
window.siteSettingsReady = API.get('/api/site-settings').then(settings => {
  applySiteSettings(settings);
  return settings;
}).catch(error => console.error('Could not load website appearance', error));
