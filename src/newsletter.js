const { assert, text } = require('./commerce');
const { queryAll, run } = require('./db');

function subscribe(body) {
  assert(body.consent === true && !body.website, 'Please agree to receive product updates');
  const email = text(body.email, 'Email', 254).toLowerCase();
  assert(/^[a-z0-9.!#$%&'*+\/=?^`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email), 'Enter a valid email address');
  run('INSERT INTO newsletter_subscribers (email) VALUES (?) ON CONFLICT(email) DO NOTHING', [email]);
  return { success: true, message: 'Thank you. Your subscription has been received.' };
}

function subscriberList() {
  return queryAll('SELECT id, email, consent_at FROM newsletter_subscribers ORDER BY id DESC');
}

function subscriberCSV() {
  const cell = value => '"' + String(value).replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"';
  return 'Email,Subscribed at\r\n' + subscriberList().map(row => [row.email, row.consent_at].map(cell).join(',')).join('\r\n');
}

module.exports = { subscribe, subscriberList, subscriberCSV };
