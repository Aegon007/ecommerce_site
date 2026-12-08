const { db, queryOne, run } = require('./db');
const { text, assert } = require('./commerce');
const { prepareProductImage, saveProductImage, releaseProductImage } = require('./product-images');

const defaults = {
  logo_url: null,
  banner_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=1000&q=85',
  banner_alt: 'Over-ear headphones on a warm yellow background',
  title: 'Good gear. Better everyday.',
  description: 'Explore audio, workspace, and everyday carry products. Ask us about specifications, availability, or sourcing.',
  button_text: 'Browse products',
  button_url: '/#catalog',
  banner2_url: null,
  banner3_url: null,
  banner2_alt: '',
  banner3_alt: '',
  contact_email: '',
  contact_phone: '',
  contact_address: '',
  whatsapp_number: '',
  newsletter_title: 'New discoveries, straight to your inbox.',
  newsletter_description: 'Sign up for product news and new arrivals.',
  about_text: '',
  returns_text: '',
  footer_note: '',
  footer_links: [
    { label: 'Our Story', url: '/info.html?page=about' },
    { label: 'Become A Wholesaler', url: '/contact.html?topic=wholesale' },
    { label: 'Bulk Discount', url: '/contact.html?topic=bulk' },
    { label: 'Track Your Order', url: '/contact.html?topic=tracking' },
    { label: 'Refund/Return Policy', url: '/info.html?page=returns' }
  ],
  social_links: ['Facebook', 'YouTube', 'Instagram', 'TikTok', 'LinkedIn'].map(label => ({ label, url: '' })),
  payment_methods: ['PayPal', 'Alipay', 'Lianlian'],
  paypal_qr_url: null,
  alipay_qr_url: null,
  lianlian_qr_url: null,
  faqs: [
    { question: 'How do I ask about a product?', answer: 'Open a product and send an inquiry, or use our contact form. Include the product name and your question.' },
    { question: 'Can I ask about bulk orders?', answer: 'Yes. Send us an inquiry with the products, quantities and destination you have in mind.' },
    { question: 'How will you reply to my inquiry?', answer: 'We will reply to the email address you provide. Keep the inquiry reference shown after submitting your message.' }
  ]
};

function validateLink(value, localOnly = false) {
  const link = text(value, 'Link', 500);
  let url;
  try { url = new URL(link, 'https://freeflyice.example'); }
  catch { assert(false, 'Enter a valid link'); }
  const local = (link.startsWith('/') || link.startsWith('#')) &&
    url.origin === 'https://freeflyice.example';
  assert(!/[\\\s\u0000-\u001f]/.test(link) && (local || (!localOnly && /^https:\/\//i.test(link))),
    localOnly ? 'Button link must be a page on this website, such as /#catalog or /contact.html' : 'Use a website path or a complete https:// link');
  assert(!url.username && !url.password, 'Links cannot contain login credentials');
  return link;
}

function getSiteSettings() {
  const row = queryOne('SELECT settings_json, revision FROM site_settings WHERE id = 1');
  const settings = { ...defaults, ...(row ? JSON.parse(row.settings_json) : {}), revision: row?.revision || 0 };
  // Older databases may explicitly store empty lists. Resolve placeholders on
  // read so an upgrade does not rewrite the owner's settings or revision.
  for (const field of ['footer_links', 'social_links', 'payment_methods']) {
    if (!Array.isArray(settings[field]) || !settings[field].length) settings[field] = defaults[field];
  }
  for (const field of ['newsletter_title', 'newsletter_description']) {
    if (typeof settings[field] !== 'string' || !settings[field].trim()) settings[field] = defaults[field];
  }
  return settings;
}

async function updateSiteSettings(body) {
  assert(Number.isSafeInteger(body.revision) && body.revision >= 0, 'Reload the appearance settings before saving');
  const updates = {};
  const optionalFields = new Map([
    ['banner2_alt', 200], ['banner3_alt', 200], ['contact_email', 254], ['contact_phone', 60],
    ['contact_address', 500], ['whatsapp_number', 16], ['about_text', 10000], ['returns_text', 10000], ['footer_note', 300],
    ['newsletter_title', 120], ['newsletter_description', 400]
  ]);
  const requiredFields = [['title', 120], ['description', 600], ['button_text', 60], ['button_url', 500], ['banner_alt', 200]];
  for (const [field, max] of [...requiredFields, ...optionalFields]) {
    if (body[field] !== undefined) updates[field] = text(body[field], field.replaceAll('_', ' '), max, !optionalFields.has(field));
  }
  if (updates.button_url) updates.button_url = validateLink(updates.button_url, true);
  if (updates.contact_email) assert(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(updates.contact_email), 'Enter one valid contact email address');
  if (updates.whatsapp_number) assert(/^\+?[1-9]\d{6,14}$/.test(updates.whatsapp_number), 'Use a WhatsApp number with country code and digits only');
  for (const field of ['footer_links', 'social_links']) {
    if (body[field] === undefined) continue;
    assert(Array.isArray(body[field]) && body[field].length <= 12, 'Use at most 12 links per group');
    updates[field] = body[field].map(item => {
      assert(item && typeof item === 'object', 'Invalid link');
      const value = text(item.url, 'Link', 500, field !== 'social_links');
      const url = value ? validateLink(value) : '';
      if (field === 'social_links' && url) assert(/^https:\/\//i.test(url), 'Social links must start with https://');
      return { label: text(item.label, 'Link label', 60), url };
    });
  }
  if (body.payment_methods !== undefined) {
    assert(Array.isArray(body.payment_methods) && body.payment_methods.length <= 8, 'Use at most 8 payment names');
    updates.payment_methods = body.payment_methods.map(label => text(label, 'Payment name', 40));
  }
  if (body.faqs !== undefined) {
    assert(Array.isArray(body.faqs) && body.faqs.length <= 20, 'Use at most 20 FAQ entries');
    updates.faqs = body.faqs.map(item => {
      assert(item && typeof item === 'object', 'Invalid FAQ entry');
      return { question: text(item.question, 'Question', 200), answer: text(item.answer, 'Answer', 3000) };
    });
  }

  const images = [];
  const imageOptions = [
    ['logo', { width: 512, height: 512, format: 'png' }],
    ...['banner', 'banner2', 'banner3'].map(kind => [kind, { width: 1600, height: 1000 }]),
    ...['paypal_qr', 'alipay_qr', 'lianlian_qr'].map(kind => [kind, { width: 512, height: 512, format: 'png' }])
  ];
  for (const [kind, options] of imageOptions) {
    const value = body[`${kind}_image`];
    if (value === undefined) continue;
    const image = value === null ? null : await prepareProductImage(value, options);
    updates[`${kind}_url`] = image?.url || defaults[`${kind}_url`];
    if (image) images.push(image);
  }
  assert(Object.keys(updates).length, 'No appearance changes to save');

  db.exec('BEGIN IMMEDIATE');
  try {
    const current = getSiteSettings();
    assert(current.revision === body.revision, 'Appearance was updated in another window. Reload the settings and try again.', 409);
    const settings = { ...current, ...updates };
    delete settings.revision;
    for (const image of images) saveProductImage(image.url, image);
    run(`INSERT INTO site_settings (id, settings_json, revision) VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json, revision = excluded.revision`,
    [JSON.stringify(settings), current.revision + 1]);
    for (const [kind] of imageOptions) {
      if (current[`${kind}_url`] && current[`${kind}_url`] !== settings[`${kind}_url`]) releaseProductImage(current[`${kind}_url`]);
    }
    db.exec('COMMIT');
    return getSiteSettings();
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = { getSiteSettings, updateSiteSettings };
