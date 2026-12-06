async function loadSubscribers() {
  const list = document.getElementById('subscribers-list');
  const status = document.getElementById('subscribers-status');
  status.textContent = 'Loading subscribers…';
  try {
    const { subscribers } = await API.get('/api/admin/subscribers');
    status.textContent = `${subscribers.length} subscribers`;
    list.innerHTML = subscribers.length ? subscribers.map(item => `
      <div class="subscriber-row"><div><strong>${escapeHTML(item.email)}</strong><small>Subscribed ${escapeHTML(item.consent_at)} UTC</small></div>
      <button class="text-button" type="button" data-remove-subscriber="${item.id}">Remove</button></div>`).join('') : '<p>No subscriptions yet.</p>';
  } catch (error) { status.textContent = error.message || 'Subscribers could not be loaded.'; }
}
document.getElementById('subscribers-refresh').addEventListener('click', loadSubscribers);
document.getElementById('subscribers-list').addEventListener('click', async event => {
  const button = event.target.closest('[data-remove-subscriber]');
  if (!button || button.disabled) return;
  button.disabled = true;
  try {
    await API.delete('/api/admin/subscribers/' + button.dataset.removeSubscriber);
    await loadSubscribers();
  } catch (error) {
    document.getElementById('subscribers-status').textContent = error.message;
    button.disabled = false;
  }
});
