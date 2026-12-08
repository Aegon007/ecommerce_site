const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');

test('website content upgrades retain existing data, validate links, and keep subscriptions private', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'freeflyice-content-'));
  Object.assign(process.env, {
    DB_PATH: path.join(directory, 'test.db'), NODE_ENV: 'test', ADMIN_PASSWORD: 'content-test-password',
    APP_ORIGIN: '', TRUST_PROXY: 'false', SEED_DEMO_DATA: 'false', ENABLE_DEMO_CHECKOUT: 'false'
  });
  const { server } = require('../src/server');
  const { db, run, queryOne, initSchema } = require('../src/db');
  t.after(async () => {
    if (server.listening) await new Promise(resolve => server.close(resolve));
    db.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let cookie;
  async function request(route, method = 'GET', body, admin = false, extraHeaders = {}) {
    const response = await fetch(origin + route, {
      method,
      headers: { 'Content-Type': 'application/json', ...(method !== 'GET' ? { Origin: origin } : {}),
        ...(admin ? { Cookie: cookie } : {}), ...extraHeaders },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const content = response.headers.get('content-type');
    return { response, data: content?.includes('application/json') ? await response.json() : await response.text() };
  }
  const login = await request('/api/admin/login', 'POST', { password: process.env.ADMIN_PASSWORD });
  cookie = login.response.headers.get('set-cookie').split(';')[0];
  const password = queryOne('SELECT password_hash FROM admin_users').password_hash;
  const fresh = (await request('/api/site-settings')).data;
  assert.deepEqual(fresh.payment_methods, ['PayPal', 'Alipay', 'Lianlian']);
  assert.equal(queryOne('SELECT COUNT(*) AS n FROM site_settings').n, 0, 'reading placeholders does not create saved settings');
  const legacySettings = JSON.stringify({ title: 'Existing banner title', payment_methods: [], footer_links: [], social_links: [], newsletter_title: '', newsletter_description: '   ' });
  run('INSERT INTO site_settings (id, settings_json, revision) VALUES (1, ?, 7)', [legacySettings]);
  const initial = (await request('/api/site-settings')).data;
  assert.equal(initial.title, 'Existing banner title');
  assert.equal(initial.contact_email, '');
  assert.equal(initial.banner2_url, null);
  assert.equal(initial.footer_links.length, 5);
  assert.equal(initial.social_links.length, 5);
  assert.deepEqual(initial.payment_methods, ['PayPal', 'Alipay', 'Lianlian']);
  assert.equal(initial.newsletter_title, fresh.newsletter_title);
  assert.equal(initial.newsletter_description, fresh.newsletter_description);
  assert(initial.social_links.every(item => item.url === ''), 'placeholder social names have no invented destination');
  assert.equal(initial.paypal_qr_url, null);
  assert.deepEqual((await request('/api/admin/site-settings', 'GET', undefined, true)).data, initial);
  assert.deepEqual({ ...queryOne('SELECT settings_json, revision FROM site_settings') }, { settings_json: legacySettings, revision: 7 }, 'legacy empty settings are resolved without rewriting the database');
  assert(initial.faqs.length > 0);
  assert.equal((await request('/api/admin/site-settings', 'PUT', { revision: 7, contact_email: 'owner@example.com' })).response.status, 401);
  const banner2 = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#b4d5c0' } }).jpeg().toBuffer();
  const banner3 = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#edc9ce' } }).jpeg().toBuffer();
  const settings = {
    revision: 7, contact_email: 'owner@example.com', whatsapp_number: '+12025550123',
    social_links: [{ label: 'Our community', url: 'https://social.example/community' }, { label: 'Facebook', url: '   ' }],
    payment_methods: ['PayPal', 'Bank transfer'],
    newsletter_title: 'Our latest news', newsletter_description: 'Updates from our team.',
    returns_text: 'Contact our team about refunds and returns.',
    footer_links: [{ label: 'Wholesale', url: '/contact.html' }],
    faqs: [{ question: '<script>Question</script>', answer: 'A plain text answer' }],
    banner2_image: banner2.toString('base64'), banner3_image: banner3.toString('base64')
  };
  const saved = await request('/api/admin/site-settings', 'PUT', settings, true);
  assert.equal(saved.response.status, 200);
  assert.equal(saved.data.revision, 8);
  assert.equal(saved.data.social_links[1].url, '');
  assert.deepEqual(saved.data.payment_methods, ['PayPal', 'Bank transfer']);
  const persisted = JSON.parse(queryOne('SELECT settings_json FROM site_settings').settings_json);
  assert.deepEqual(persisted.payment_methods, settings.payment_methods);
  assert.equal(persisted.newsletter_title, settings.newsletter_title);
  initSchema();
  assert.deepEqual((await request('/api/site-settings')).data, saved.data);
  assert.equal(queryOne('SELECT password_hash FROM admin_users').password_hash, password);
  for (const payment_methods of [Array(9).fill('A name'), ['A'.repeat(41)]]) {
    assert.equal((await request('/api/admin/site-settings', 'PUT', { revision: 8, payment_methods }, true)).response.status, 400);
  }
  for (const url of ['javascript:alert(1)', '//evil.example', 'https://', 'https://user:secret@evil.example']) {
    const rejected = await request('/api/admin/site-settings', 'PUT', {
      revision: 8, contact_email: 'changed@example.com', social_links: [{ label: 'Bad', url }]
    }, true);
    assert.equal(rejected.response.status, 400);
    assert.equal((await request('/api/site-settings')).data.contact_email, 'owner@example.com');
  }
  const concurrency = await Promise.all([
    request('/api/admin/site-settings', 'PUT', { revision: 8, footer_note: 'First writer' }, true),
    request('/api/admin/site-settings', 'PUT', { revision: 8, footer_note: 'Second writer' }, true)
  ]);
  assert.deepEqual(concurrency.map(result => result.response.status).sort(), [200, 409]);
  assert.equal((await request('/api/admin/site-settings', 'PUT', { revision: 9, banner2_image: null }, true)).response.status, 200);
  assert.equal((await fetch(origin + saved.data.banner2_url)).status, 404);
  assert.equal((await fetch(origin + saved.data.banner3_url)).status, 200);
  const qrPng = await sharp({ create: { width: 512, height: 512, channels: 3, background: '#ffffff' } }).png().toBuffer();
  const qrSaved = await request('/api/admin/site-settings', 'PUT', {
    revision: 10, paypal_qr_image: qrPng.toString('base64'), alipay_qr_image: qrPng.toString('base64')
  }, true);
  assert.equal(qrSaved.response.status, 200);
  assert.match(qrSaved.data.paypal_qr_url, /^\/product-images\/[a-f0-9]{64}\.webp$/);
  assert.equal(qrSaved.data.alipay_qr_url, qrSaved.data.paypal_qr_url);
  assert.equal((await fetch(origin + qrSaved.data.paypal_qr_url)).status, 200);
  const qrRemoved = await request('/api/admin/site-settings', 'PUT', { revision: 11, paypal_qr_image: null }, true);
  assert.equal(qrRemoved.data.paypal_qr_url, null);
  assert.equal((await fetch(origin + qrSaved.data.paypal_qr_url)).status, 200, 'shared QR image still referenced');
  const qrCleared = await request('/api/admin/site-settings', 'PUT', { revision: 12, alipay_qr_image: null }, true);
  assert.equal(qrCleared.data.alipay_qr_url, null);
  assert.equal((await fetch(origin + qrSaved.data.paypal_qr_url)).status, 404);
  assert.equal((await request('/api/site-settings')).data.contact_email, 'owner@example.com');
  const resetFooter = await request('/api/admin/site-settings', 'PUT', {
    revision: 13, payment_methods: [], social_links: [], footer_links: [], newsletter_title: '', newsletter_description: ''
  }, true);
  assert.equal(resetFooter.response.status, 200);
  for (const field of ['payment_methods', 'social_links', 'footer_links', 'newsletter_title', 'newsletter_description']) {
    assert.deepEqual(resetFooter.data[field], fresh[field], 'clearing ' + field + ' restores its placeholder');
  }
  assert.equal(resetFooter.data.contact_email, 'owner@example.com');
  assert.equal(resetFooter.data.banner3_url, saved.data.banner3_url);
  const added = await request('/api/admin/products', 'POST', {
    name: 'New catalog item', category: 'Collection', price: 1, image_url: '/images/product-placeholder.svg', is_new: true
  }, true);
  assert.equal(added.response.status, 201);
  assert.equal((await request('/api/products')).data.products[0].is_new, 1);
  await request(`/api/admin/products/${added.data.id}`, 'PUT', { is_new: false }, true);
  assert.equal((await request('/api/products')).data.products[0].is_new, 0);
  db.exec('ALTER TABLE products DROP COLUMN is_new');
  initSchema();
  assert.equal(queryOne('SELECT name, is_new FROM products WHERE id = ?', [added.data.id]).name, 'New catalog item');
  assert.equal(queryOne('SELECT is_new FROM products WHERE id = ?', [added.data.id]).is_new, 0);
  assert.equal(queryOne('SELECT password_hash FROM admin_users').password_hash, password);
  assert.equal((await request('/api/newsletter', 'POST', { email: 'subscriber@example.com', consent: false })).response.status, 400);
  assert.equal((await request('/api/newsletter', 'POST', { email: 'invalid', consent: true })).response.status, 400);
  for (const email of ['Subscriber@example.com', 'subscriber@example.com']) {
    assert.equal((await request('/api/newsletter', 'POST', { email, consent: true })).response.status, 200);
  }
  assert.equal(queryOne('SELECT COUNT(*) AS n FROM newsletter_subscribers').n, 1);
  assert.equal((await request('/api/newsletter', 'POST', { email: 'bot@example.com', consent: true, website: 'spam' })).response.status, 400);
  assert.equal((await request('/api/newsletter', 'POST', { email: 'rate@example.com', consent: true })).response.status, 429);
  assert.equal((await request('/api/admin/subscribers')).response.status, 401);
  assert.equal((await request('/api/admin/subscribers.csv')).response.status, 401);
  const subscriber = (await request('/api/admin/subscribers', 'GET', undefined, true)).data.subscribers[0];
  run('INSERT INTO newsletter_subscribers (email) VALUES (?)', ['=formula@example.com']);
  const csv = await request('/api/admin/subscribers.csv', 'GET', undefined, true);
  assert(csv.data.includes('subscriber@example.com'));
  assert(csv.data.includes("'=formula@example.com"));
  assert.equal((await request(`/api/admin/subscribers/${subscriber.id}`, 'DELETE', undefined, true, { Origin: 'https://other.example' })).response.status, 403);
  assert.equal((await request(`/api/admin/subscribers/${subscriber.id}`, 'DELETE', undefined, true)).response.status, 200);
  for (const page of ['/products.html', '/info.html?page=faq', '/contact.html']) {
    assert.equal((await fetch(origin + page)).status, 200);
  }
});
