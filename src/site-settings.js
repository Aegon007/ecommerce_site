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
  button_url: '/#catalog'
};

function getSiteSettings() {
  const row = queryOne('SELECT settings_json, revision FROM site_settings WHERE id = 1');
  return { ...defaults, ...(row ? JSON.parse(row.settings_json) : {}), revision: row?.revision || 0 };
}

async function updateSiteSettings(body) {
  assert(Number.isSafeInteger(body.revision) && body.revision >= 0, 'Reload the appearance settings before saving');
  const updates = {};
  for (const [field, max] of [['title', 120], ['description', 600], ['button_text', 60], ['button_url', 500], ['banner_alt', 200]]) {
    if (body[field] !== undefined) updates[field] = text(body[field], field.replaceAll('_', ' '), max);
  }
  if (updates.button_url) {
    const link = updates.button_url;
    assert((link.startsWith('/') || link.startsWith('#')) && !/[\\\s\u0000-\u001f]/.test(link) &&
      new URL(link, 'https://freeflyice.example').origin === 'https://freeflyice.example',
    'Button link must be a page on this website, such as /#catalog or /contact.html');
  }

  const images = [];
  for (const [kind, options] of [['logo', { width: 512, height: 512, format: 'png' }], ['banner', { width: 1600, height: 1000 }]]) {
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
    for (const kind of ['logo', 'banner']) {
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
